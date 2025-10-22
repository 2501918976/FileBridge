/* 📝 4.1 任务：实现 WebSocket 消息处理模块
我们将创建 src/server/websocket/handlers.js。
这个模块是 WebSocket 协议的业务逻辑中枢，它负责解析所有入站消息，识别消息类型，并将处理分派给相应的业务模块（如文件传输、离线管理器、ACK 控制器等）。
文件路径： src/server/websocket/handlers.js
功能目标：
解析传入的 JSON 消息。
根据消息中的 type 字段路由到不同的处理函数。
处理核心消息类型，如 MESSAGE, FILE_INIT, CHUNK_DATA, ACK, PONG。
集成 ack-controller.js（尽管该模块尚未编写，但我们先预留其调用）。 */

// src/server/websocket/handlers.js

const Logger = require('../../monitor/logger');
const clientManager = require('./clients');
const ackController = require('../../transfer/ack-controller'); // 假设已实现
const chunkHandler = require('../../transfer/chunk-handler');   // 假设已实现
// const offlineManager = require('../../storage/offline-manager'); // 假设已实现

/**
 * 处理所有来自客户端的 WebSocket 消息。
 * @param {WebSocket} ws - 客户端的 WebSocket 实例 (带有 ws.userId)
 * @param {string} messageString - 接收到的原始字符串消息
 */
function handleIncoming(ws, messageString) {
    const { userId } = ws;
    let message;

    try {
        message = JSON.parse(messageString);
    } catch (e) {
        Logger.error(`Invalid JSON received from ${userId}: ${messageString.substring(0, 100)}...`);
        // 可选：向客户端发送错误通知
        clientManager.sendMessageToUser(userId, { type: 'ERROR', message: 'Invalid JSON format' });
        return;
    }

    if (!message || !message.type) {
        Logger.warn(`Message from ${userId} is missing 'type' field.`);
        return;
    }

    Logger.debug(`Received [${message.type}] message from ${userId}`);

    // --- 消息路由 ---
    switch (message.type) {
        
        // 1. 实时通信和数据确认
        case 'MESSAGE':
            handleChatMessage(userId, message);
            break;

        case 'ACK':
            // 客户端确认收到消息/分片
            ackController.handleAck(userId, message);
            break;
            
        case 'PONG':
            // 心跳响应，重置心跳计时器
            // ackController.resetHeartbeat(userId); 
            break;

        // 2. 文件传输初始化与分片
        case 'FILE_INIT':
            // 客户端请求开始上传新文件，包含文件元数据
            chunkHandler.handleFileInit(userId, message);
            break;

        case 'CHUNK_DATA':
            // 客户端发送文件分片数据 (可能需要优化为 Binary Type 处理)
            chunkHandler.handleChunkData(userId, message);
            break;

        // 3. 离线/恢复请求
        case 'OFFLINE_REQUEST':
            // 用户请求一个离线任务的开始或状态查询
            // offlineManager.handleRequest(userId, message);
            break;

        default:
            Logger.warn(`Unknown message type received from ${userId}: ${message.type}`);
            clientManager.sendMessageToUser(userId, { type: 'ERROR', message: `Unknown type: ${message.type}` });
    }
}


/**
 * 示例：处理用户的聊天/投递消息
 * @param {string} senderId - 发送者ID
 * @param {object} message - 消息内容
 */
function handleChatMessage(senderId, message) {
    const { recipientId, content, messageId } = message;
    
    if (!recipientId || !content) {
        Logger.warn(`Invalid MESSAGE format from ${senderId}. Missing recipient/content.`);
        // 发送一个 ACK_REQUIRED 消息回客户端
        // ackController.sendAck(senderId, messageId, false, 'Invalid format');
        return;
    }
    
    const forwardMessage = {
        type: 'MESSAGE',
        senderId: senderId,
        content: content,
        messageId: messageId // 保持 messageId, 用于对方回复 ACK
    };
    
    // 尝试向目标用户投递消息
    const sent = clientManager.sendMessageToUser(recipientId, forwardMessage);
    
    if (sent) {
        Logger.info(`Real-time message sent from ${senderId} to ${recipientId}`);
        // 投递成功后，向发送者发送一个 ACK 确认
        // ackController.sendAck(senderId, messageId, true, 'Delivered');
    } else {
        Logger.info(`Recipient ${recipientId} is offline. Storing message.`);
        // 投递失败，调用离线管理器存储消息
        // offlineManager.storeOfflineMessage(recipientId, forwardMessage);
        // ackController.sendAck(senderId, messageId, true, 'Stored_Offline');
    }
}

// -----------------------------------------------------------

module.exports = {
    handleIncoming,
    // 导出内部处理函数，方便在其他模块中调用（如离线管理器）
    handleChatMessage
};