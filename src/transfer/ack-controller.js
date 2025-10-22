/* 📝 4.2 任务：实现 ACK/重传机制
接下来，我们实现项目的关键可靠性保障模块：src/transfer/ack-controller.js。
文件路径： src/transfer/ack-controller.js
功能目标：
管理待确认消息的队列：Map<messageId, { message, timestamp, retries, targetId }>。
实现定时器，定期检查超时的消息并触发重传。
提供 sendAck 方法给 handlers.js，用于向客户端确认消息或分片。
提供 handleAck 方法，用于客户端发送确认时，从队列中移除待确认消息。 */


// src/transfer/ack-controller.js

const Logger = require('../monitor/logger');
const clientManager = require('../server/websocket/clients'); // 用于重传消息

const config = Logger.getConfig();
const ACK_TIMEOUT = config.websocket.ackTimeoutMs; // 消息超时时间
const MAX_RETRIES = config.websocket.maxRetries;   // 最大重试次数

// 存储待确认消息: Map<messageId, { message, userId, timestamp, retries }>
const pendingAcks = new Map();
let retryTimer = null;

/**
 * 启动定时器，定期检查并处理超时的消息。
 * 定时器的间隔可以设定为 ACK_TIMEOUT 的一部分。
 */
function startRetryTimer() {
    if (retryTimer) {
        clearInterval(retryTimer);
    }
    
    // 检查间隔设为超时时间的一半，以避免延迟太久
    const interval = ACK_TIMEOUT / 2; 

    retryTimer = setInterval(checkTimeouts, interval);
    Logger.info(`ACK Retry Timer started with interval ${interval}ms.`);
}

/**
 * 检查待确认队列，处理超时的消息。
 */
function checkTimeouts() {
    const now = Date.now();
    
    for (const [messageId, record] of pendingAcks.entries()) {
        if (now > record.timestamp + ACK_TIMEOUT) {
            
            // --- 消息已超时 ---
            record.retries++;
            
            if (record.retries > MAX_RETRIES) {
                // 达到最大重试次数，放弃
                Logger.error(`Message ${messageId} reached max retries. Giving up delivery to ${record.userId}.`);
                
                // TODO: 如果是文件分片，需要通知 chunk-handler 传输失败
                // TODO: 如果是普通消息，可能需要写入永久失败日志
                
                pendingAcks.delete(messageId);
            } else {
                // 执行重传
                Logger.warn(`Message ${messageId} timeout. Retrying delivery to ${record.userId}. Attempt: ${record.retries}`);
                
                // 尝试重新发送消息
                const sent = clientManager.sendMessageToUser(record.userId, record.message);
                
                if (sent) {
                    // 如果成功发送，更新时间戳并等待下一个周期
                    record.timestamp = now;
                } else {
                    // 如果用户已离线，则直接放弃本次重试（交由离线管理器处理）
                    Logger.warn(`User ${record.userId} went offline during retry for ${messageId}. Aborting further retry.`);
                    pendingAcks.delete(messageId);
                }
            }
        }
    }
}

/**
 * 记录一条消息，等待客户端的 ACK 确认。
 * @param {string} userId - 目标用户ID
 * @param {object} message - 待发送的消息对象 (必须包含 messageId)
 */
function expectAck(userId, message) {
    if (!message || !message.messageId) {
        Logger.error('Cannot expect ACK: Message is missing messageId.');
        return;
    }
    
    pendingAcks.set(message.messageId, {
        message: message,
        userId: userId,
        timestamp: Date.now(),
        retries: 0
    });
    Logger.debug(`Expecting ACK for ${message.messageId} to user ${userId}.`);
}


/**
 * 处理客户端发来的 ACK 确认消息。
 * @param {string} senderId - 发送 ACK 的用户ID
 * @param {object} ackMessage - ACK 消息对象，应包含 { messageId, success, type }
 */
function handleAck(senderId, ackMessage) {
    const { messageId, success, type } = ackMessage;

    if (pendingAcks.has(messageId)) {
        // 从待确认队列中移除
        pendingAcks.delete(messageId);
        
        Logger.debug(`ACK received for ${type} [${messageId}] from ${senderId}. Success: ${success}`);
        
        if (!success) {
            // 如果客户端明确回复失败，则需要根据类型进行处理
            Logger.warn(`Negative ACK received for ${type} [${messageId}] from ${senderId}.`);
            
            if (type === 'CHUNK_DATA') {
                // TODO: 如果是分片数据，通知 chunk-handler 重新发送该分片
                // chunkHandler.resendChunk(senderId, messageId); 
            }
        }
        
    } else {
        // 收到一个不期望的 ACK，可能已经超时重试或已被处理
        Logger.debug(`Received unexpected or duplicate ACK [${messageId}] from ${senderId}.`);
    }
}

// 模块启动时启动定时器
startRetryTimer();

module.exports = {
    expectAck,
    handleAck,
    // 导出 startRetryTimer 以便在测试或特定场景下控制
    startRetryTimer 
};