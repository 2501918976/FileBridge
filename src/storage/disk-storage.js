/* 📝 2.5 任务：实现本地磁盘存储模块
我们将创建 src/storage/disk-storage.js，它将负责所有大文件和临时分片文件在本地文件系统上的 I/O 操作。
这对于我们的“单机部署”特性至关重要。
文件路径： src/storage/disk-storage.js
功能目标：
确保配置中定义的存储目录 (uploadDir, tempDir) 存在。如果不存在，自动创建。
提供核心的文件操作方法，例如写入文件（用于文件合并）、删除文件。
提供生成文件路径和临时路径的工具函数。 */

// src/storage/disk-storage.js

const fs = require('fs/promises'); // 使用 promises API
const path = require('path');
const Logger = require('../monitor/logger');

const config = Logger.getConfig();
const { uploadDir, tempDir } = config.storage.disk;

// 使用可变对象存储路径，保证外部引用实时更新（fix-null-error分支新增）
const storagePaths = {
    UPLOAD_PATH: null,
    TEMP_PATH: null
};


/**
 * 确保指定的目录存在。如果不存在，则创建它。
 * @param {string} dirPath 要检查或创建的目录路径
 */
async function ensureDirectoryExists(dirPath) {
    try {
        await fs.mkdir(dirPath, { recursive: true });
        Logger.info(`Storage directory ensured: ${dirPath}`);
    } catch (error) {
        // 只有在无法创建且不是因为目录已存在而失败时才视为致命错误
        if (error.code !== 'EEXIST') {
            Logger.error(`FATAL: Failed to create storage directory ${dirPath}:`, error);
            // 存储目录不可用是致命错误，停止程序
            process.exit(1); 
        }
    }
}

/**
 * 初始化磁盘存储模块，检查并创建必要的目录。
 */
async function initializeDiskStorage() {
    // 将相对路径转换为绝对路径，确保操作准确
    const absoluteUploadDir = path.resolve(process.cwd(), uploadDir);
    const absoluteTempDir = path.resolve(process.cwd(), tempDir);

    await ensureDirectoryExists(absoluteUploadDir);
    await ensureDirectoryExists(absoluteTempDir);
    
    // 存储绝对路径，供模块内部使用
    module.exports.UPLOAD_PATH = absoluteUploadDir;
    module.exports.TEMP_PATH = absoluteTempDir;
    
    Logger.info(`Disk storage initialized. Upload: ${absoluteUploadDir}, Temp: ${absoluteTempDir}`);
}

/**
 * 生成文件的最终存储路径。
 * @param {string} fileId 文件唯一ID
 * @param {string} filename 原始文件名
 * @returns {string} 文件的完整绝对路径
 */
function getFinalFilePath(fileId, filename) {
    // 简单的路径生成：以 fileId 命名文件
    return path.join(module.exports.UPLOAD_PATH, `${fileId}-${filename}`);
}

/**
 * 生成临时分片文件的存储目录路径。
 * 每一个文件ID对应一个临时分片目录。
 * @param {string} fileId 文件唯一ID
 * @returns {string} 临时分片目录的完整绝对路径
 */
function getTempChunkDirPath(fileId) {
    return path.join(module.exports.TEMP_PATH, fileId);
}

/**
 * 将数据（如合并后的文件或单个分片）写入磁盘。
 * @param {string} filePath 要写入的完整路径
 * @param {Buffer} data 待写入的数据
 */
async function writeFile(filePath, data) {
    try {
        await fs.writeFile(filePath, data);
        Logger.debug(`File written successfully: ${filePath}`);
    } catch (error) {
        Logger.error(`Failed to write file ${filePath}:`, error);
        throw new Error(`Disk write failed: ${error.message}`);
    }
}

/**
 * 删除磁盘上的文件或目录。
 * @param {string} targetPath 要删除的文件或目录路径
 * @param {boolean} isDirectory 是否为目录
 */
async function deletePath(targetPath, isDirectory = false) {
    try {
        if (isDirectory) {
            await fs.rm(targetPath, { recursive: true, force: true });
            Logger.debug(`Directory deleted successfully: ${targetPath}`);
        } else {
            await fs.unlink(targetPath);
            Logger.debug(`File deleted successfully: ${targetPath}`);
        }
    } catch (error) {
        // 通常情况下，如果文件不存在，我们不认为是错误
        if (error.code !== 'ENOENT') {
            Logger.error(`Failed to delete ${targetPath}:`, error);
            // 抛出错误以便调用方知晓
            throw new Error(`Disk deletion failed: ${error.message}`);
        }
    }
}

// 模块启动时初始化目录
initializeDiskStorage();

module.exports = {
    // 初始化完成后会挂载到 module.exports
    UPLOAD_PATH: null, 
    TEMP_PATH: null,
    
    initializeDiskStorage,
    getFinalFilePath,
    getTempChunkDirPath,
    writeFile,
    deletePath,
    // TODO: 可以在此添加 readFile, createReadStream 等操作
};