/* 5.2 任务：实现文件校验模块
现在我们继续进行第五阶段的下一个任务：实现文件校验模块。这个模块将在分片合并后，用于验证文件的完整性。
文件路径： src/transfer/checksum.js
功能目标：
提供一个异步方法 calculateChecksum，接受文件路径作为输入。
使用 Node.js 的 Read Stream 来流式处理大文件，以避免一次性加载到内存中。
使用 crypto 模块计算哈希值（这里我们选择常用的 sha256 算法，而不是较慢的 CRC32）。 */

// src/transfer/checksum.js

const fs = require('fs');
const crypto = require('crypto');
const Logger = require('../monitor/logger');

const HASH_ALGORITHM = 'sha256'; // 选用安全的哈希算法

/**
 * 通过流式读取文件来计算文件的哈希校验码。
 * @param {string} filePath - 文件的绝对路径
 * @returns {Promise<string>} - 文件的校验码（Hex 格式）
 */
function calculateChecksum(filePath) {
    return new Promise((resolve, reject) => {
        try {
            // 1. 创建读取流
            const stream = fs.createReadStream(filePath);
            
            // 2. 创建哈希对象
            const hash = crypto.createHash(HASH_ALGORITHM);
            
            // 3. 绑定事件：数据流经时更新哈希
            stream.on('data', (data) => {
                hash.update(data);
            });

            // 4. 绑定事件：读取完成，计算并返回结果
            stream.on('end', () => {
                const checksum = hash.digest('hex');
                Logger.debug(`Calculated ${HASH_ALGORITHM} checksum for ${filePath}: ${checksum}`);
                resolve(checksum);
            });
            
            // 5. 绑定事件：处理文件读取错误
            stream.on('error', (err) => {
                Logger.error(`Checksum calculation failed for ${filePath}:`, err);
                reject(new Error(`Failed to read file for checksum: ${err.message}`));
            });

        } catch (error) {
            reject(error);
        }
    });
}

/**
 * 辅助函数：校验两个校验码是否匹配
 * @param {string} calculatedChecksum - 计算出的校验码
 * @param {string} expectedChecksum - 期望的校验码（来自客户端）
 * @returns {boolean}
 */
function verifyChecksum(calculatedChecksum, expectedChecksum) {
    return calculatedChecksum === expectedChecksum;
}

module.exports = {
    calculateChecksum,
    verifyChecksum,
    HASH_ALGORITHM
};