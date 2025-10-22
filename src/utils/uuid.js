/* 📝 6.1 任务：补充 UUID 生成器
文件路径： src/utils/uuid.js

功能目标：
提供一个生成 V4 版本 UUID 的方法，用于文件 ID、消息 ID 等唯一标识。
使用 crypto 模块（Node.js 内置）实现。 */

// src/utils/uuid.js

const crypto = require('crypto');
const Logger = require('../monitor/logger');

/**
 * 生成一个符合 RFC4122 V4 规范的 UUID。
 * V4 UUID 是基于伪随机数生成的。
 * @returns {string} 格式化的 UUID 字符串
 */
function generateUUIDv4() {
    try {
        // 使用 crypto.randomUUID (Node.js 14.17+ 或 16+)
        if (crypto.randomUUID) {
            return crypto.randomUUID();
        }

        // 兼容旧版本 Node.js 的实现
        const rnds = crypto.randomBytes(16);

        // 设置版本 (4) 和变体 (2)
        rnds[6] = (rnds[6] & 0x0f) | 0x40; // Version 4
        rnds[8] = (rnds[8] & 0x3f) | 0x80; // Variant 10 (RFC4122)

        // 格式化为标准的 UUID 字符串 (xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx)
        const hex = rnds.toString('hex');
        return [
            hex.substring(0, 8),
            hex.substring(8, 12),
            hex.substring(12, 16),
            hex.substring(16, 20),
            hex.substring(20, 32)
        ].join('-');

    } catch (error) {
        Logger.error('Failed to generate UUID:', error);
        // 如果加密随机数生成失败，则使用时间戳作为备用（但在生产中不推荐）
        return `uuid-fallback-${Date.now()}`; 
    }
}

module.exports = {
    generateUUIDv4
};