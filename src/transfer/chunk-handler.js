/* 📝 4.3 任务：实现文件分片上传处理
现在我们有了存储 (disk-storage.js) 和可靠性机制 (ack-controller.js)，
可以实现文件传输的核心逻辑：src/transfer/chunk-handler.js。
文件路径： src/transfer/chunk-handler.js
功能目标：
处理 FILE_INIT 消息：创建文件元数据 (file-meta.js)，创建临时分片目录。
处理 CHUNK_DATA 消息：将分片数据写入临时目录，记录进度。
检查所有分片是否完成，如果完成，则进行分片合并、最终校验 (checksum.js)，并更新状态。
在关键步骤（如分片写入成功）后，调用 ack-controller.js 发送 ACK。 */


// src/transfer/chunk-handler.js

const Logger = require('../monitor/logger');
const fileMetaManager = require('../storage/file-meta');
const diskStorage = require('../storage/disk-storage');
const checksum = require('./checksum'); // 假设已实现
const clientManager = require('../server/websocket/clients');
const ackController = require('./ack-controller');

// ------------------- 内部状态管理（内存缓存，防止频繁查DB） -------------------
// 存储正在上传的文件进度信息: Map<fileId, { userId, chunkCount, receivedChunks }>
const activeUploads = new Map();
// -----------------------------------------------------------------------------


/**
 * 1. 处理文件上传初始化请求 (FILE_INIT)
 * @param {string} userId - 上传用户ID
 * @param {object} message - 消息对象，包含文件元数据
 */
async function handleFileInit(userId, message) {
    const { fileId, filename, size, chunkCount } = message.data;
    const messageId = message.messageId;

    if (activeUploads.has(fileId)) {
        Logger.warn(`File ${fileId} already in progress. Ignoring INIT.`);
        ackController.expectAck(userId, { type: 'ACK', messageId, success: false, reason: 'In Progress' });
        return;
    }

    try {
        // 1. 创建临时分片存储目录
        const tempDirPath = diskStorage.getTempChunkDirPath(fileId);
        await diskStorage.ensureDirectoryExists(tempDirPath);
        
        // 2. 创建文件元数据记录（状态: UPLOADING）
        await fileMetaManager.createFileMeta({
            id: fileId,
            user_id: userId,
            filename: filename,
            size: size,
            chunk_count: chunkCount,
            storage_path: tempDirPath, // 临时记录为临时目录
            status: fileMetaManager.FILE_STATUS.UPLOADING
        });
        
        // 3. 内存中记录上传进度
        activeUploads.set(fileId, {
            userId,
            chunkCount,
            receivedChunks: new Set(), // 记录已接收的分片索引
            filename
        });

        Logger.info(`Initialized file upload: ${filename} (${fileId}), chunks: ${chunkCount}`);
        
        // 4. 回复客户端 ACK
        ackController.expectAck(userId, { type: 'ACK', messageId, success: true, fileId });

    } catch (error) {
        Logger.error(`Error during FILE_INIT for ${fileId}:`, error);
        ackController.expectAck(userId, { type: 'ACK', messageId, success: false, reason: 'Server Error' });
    }
}


/**
 * 2. 处理文件分片数据 (CHUNK_DATA)
 * @param {string} userId - 上传用户ID
 * @param {object} message - 消息对象，包含分片数据
 */
async function handleChunkData(userId, message) {
    const { fileId, chunkIndex, data, totalChunks } = message.data;
    const messageId = message.messageId;

    const upload = activeUploads.get(fileId);
    if (!upload || upload.userId !== userId) {
        Logger.warn(`Received CHUNK_DATA for unknown or unauthorized file ${fileId}`);
        ackController.expectAck(userId, { type: 'ACK', messageId, success: false, reason: 'Invalid File ID' });
        return;
    }
    
    // 检查是否已接收过此分片
    if (upload.receivedChunks.has(chunkIndex)) {
        Logger.warn(`Duplicate chunk index ${chunkIndex} for file ${fileId}. Acknowledging anyway.`);
        ackController.expectAck(userId, { type: 'ACK', messageId, success: true, fileId });
        return;
    }

    try {
        // 1. 存储分片到临时目录
        const chunkDirPath = diskStorage.getTempChunkDirPath(fileId);
        const chunkPath = path.join(chunkDirPath, `${chunkIndex}`);
        
        // data 可能是 base64 字符串或 Buffer，取决于协议设计
        const chunkData = Buffer.from(data, 'base64'); 
        await diskStorage.writeFile(chunkPath, chunkData);

        // 2. 记录接收进度
        upload.receivedChunks.add(chunkIndex);
        Logger.debug(`Chunk ${chunkIndex}/${totalChunks} received for ${fileId}`);

        // 3. 回复客户端 ACK
        ackController.expectAck(userId, { type: 'ACK', messageId, success: true, fileId });

        // 4. 检查是否所有分片已完成
        if (upload.receivedChunks.size === upload.chunkCount) {
            await finalizeFile(fileId, upload);
        }

    } catch (error) {
        Logger.error(`Error processing CHUNK_DATA for ${fileId}, chunk ${chunkIndex}:`, error);
        // 通知客户端失败，并更新元数据状态
        await fileMetaManager.updateFileMeta(fileId, { status: fileMetaManager.FILE_STATUS.UPLOAD_FAILED });
        ackController.expectAck(userId, { type: 'ACK', messageId, success: false, reason: 'Server Write Failed' });
        activeUploads.delete(fileId); // 移除内存中的上传记录
    }
}

/**
 * 3. 分片完成后的最终处理：合并、校验和状态更新
 * @param {string} fileId 
 * @param {object} upload - 内存中的上传记录
 */
async function finalizeFile(fileId, upload) {
    Logger.info(`All chunks received for file ${fileId}. Starting finalization...`);
    
    const tempDirPath = diskStorage.getTempChunkDirPath(fileId);
    let finalPath = '';
    let calculatedChecksum = '';

    try {
        // 1. 合并文件
        const finalFilename = `${fileId}-${upload.filename}`;
        finalPath = diskStorage.getFinalFilePath(fileId, upload.filename);
        
        await mergeChunks(tempDirPath, upload.chunkCount, finalPath);
        Logger.info(`File ${fileId} successfully merged to ${finalPath}`);
        
        // 2. 最终校验
        calculatedChecksum = await checksum.calculateChecksum(finalPath); // 假设同步或异步返回校验码
        // TODO: 实际项目中，应比对客户端在 FILE_INIT 时提供的校验码！
        Logger.info(`Final checksum for ${fileId}: ${calculatedChecksum}`); 
        
        // 3. 更新文件元数据 (状态: READY)
        await fileMetaManager.updateFileMeta(fileId, {
            status: fileMetaManager.FILE_STATUS.READY,
            storage_path: finalPath, // 更新为最终存储路径
            crc32_checksum: calculatedChecksum
        });
        
        // 4. 清理临时分片目录
        await diskStorage.deletePath(tempDirPath, true);
        
        // 5. 通知用户上传成功
        clientManager.sendMessageToUser(upload.userId, { 
            type: 'FILE_COMPLETE', 
            fileId: fileId, 
            checksum: calculatedChecksum 
        });
        
    } catch (error) {
        Logger.error(`FATAL Error during finalization for ${fileId}:`, error);
        
        // 失败处理：更新状态并通知用户失败
        await fileMetaManager.updateFileMeta(fileId, { status: fileMetaManager.FILE_STATUS.UPLOAD_FAILED });
        clientManager.sendMessageToUser(upload.userId, { type: 'FILE_FAILED', fileId: fileId, reason: 'Server Finalization Error' });
        
        // 尝试清理合并失败的文件和临时目录
        await diskStorage.deletePath(finalPath);
        await diskStorage.deletePath(tempDirPath, true);
        
    } finally {
        // 无论成功或失败，都清除内存中的活动记录
        activeUploads.delete(fileId);
    }
}


/**
 * 辅助函数：按顺序读取分片并合并成一个文件。
 */
async function mergeChunks(sourceDir, chunkCount, destinationPath) {
    // 使用 Node.js 的流 (Streams) 来高效地合并文件
    const writeStream = fs.createWriteStream(destinationPath);
    
    for (let i = 0; i < chunkCount; i++) {
        const chunkPath = path.join(sourceDir, `${i}`);
        const readStream = fs.createReadStream(chunkPath);
        
        // 将读取流导向写入流
        await new Promise((resolve, reject) => {
            readStream.pipe(writeStream, { end: false }); // end: false 确保不会关闭写入流
            readStream.on('end', () => {
                // 删除已合并的分片 (可选，但推荐)
                diskStorage.deletePath(chunkPath); 
                resolve();
            });
            readStream.on('error', (err) => reject(err));
        });
    }
    
    writeStream.end();
    return new Promise(resolve => writeStream.on('close', resolve));
}

// -----------------------------------------------------------

module.exports = {
    handleFileInit,
    handleChunkData,
    // 导出 mergeChunks 供内部或测试使用
};