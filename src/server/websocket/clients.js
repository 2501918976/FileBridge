/* 📝 3.3 任务：实现 WebSocket 连接管理
我们将创建 src/server/websocket/clients.js，该模块是实现消息中转和离线投递的基础。
它将维护一个用户 ID 到其活动 WebSocket 连接的映射。
文件路径： src/server/websocket/clients.js
功能目标：
存储活跃连接：Map<UserID, WebSocket实例>。
提供根据 UserID 发送消息的能力。
处理连接的添加和删除（包括断线清理）。
检查用户是否在线。 */

/* 📝 5.1 任务：修改
集成说明： 
为了使上述逻辑生效，我们已经在您上一步确认的 src/server/websocket/clients.js 模块中进行了两处关键集成：
在 addClient(userId, ws) 中，调用 offlineManager.deliverOfflineItems(userId) 来投递离线内容。
在 sendMessageToUser(userId, message) 中，当用户离线时
调用 offlineManager.storeOfflineItem(userId, message) 来存储消息。
 */

// src/server/websocket/clients.js

const Logger = require('../../monitor/logger');
// 引入离线管理器
const offlineManager = require('../../storage/offline-manager');
const clients = new Map(); // Map<string, WebSocket> 存储 UserId -> WebSocket 实例

/**
 * 将一个新的 WebSocket 连接添加到管理器中。
 */
function addClient(userId, ws) {
    if (clients.has(userId)) {
        Logger.warn(`User ${userId} already has an active connection. Replacing old connection.`);
    }
    
    clients.set(userId, ws);
    Logger.info(`Client connected: ${userId}. Total active clients: ${clients.size}`);
    
    // 【✅ 关键集成点 1: 用户上线时投递离线消息】
    offlineManager.deliverOfflineItems(userId); 
    
    return true;
}

/**
 * 从管理器中移除一个 WebSocket 连接。
 * 通常在连接关闭或断开时调用。
 * @param {string} userId - 用户的唯一ID
 */
function removeClient(userId) {
    if (clients.has(userId)) {
        clients.delete(userId);
        Logger.info(`Client disconnected: ${userId}. Total active clients: ${clients.size}`);
        
        // TODO: 触发 User_Offline 事件，用于触发离线消息存储/清理
    }
}

/**
 * 检查用户当前是否在线。
 * @param {string} userId - 用户的唯一ID
 * @returns {boolean}
 */
function isOnline(userId) {
    return clients.has(userId);
}

/**
 * 向指定用户发送一条 JSON 格式的消息。
 */
function sendMessageToUser(userId, message) {
    const ws = clients.get(userId);
    
    if (ws && ws.readyState === ws.OPEN) {
        try {
            const messageString = JSON.stringify(message);
            ws.send(messageString, (err) => {
                if (err) {
                    Logger.error(`Error sending message to ${userId}:`, err);
                }
            });
            Logger.debug(`Message sent to ${userId}:`, message.type || 'unknown');
            return true;
        } catch (e) {
            Logger.error(`Failed to stringify message for ${userId}:`, e);
            return false;
        }
    } else {
        Logger.warn(`Attempted to send message to offline user: ${userId}. 正在存储离线项目...`);
        // 【✅ 关键集成点 2: 用户不在线时存储离线消息】
        offlineManager.storeOfflineItem(userId, message); 
        return false;
    }
}

module.exports = {
    addClient,
    removeClient,
    isOnline,
    sendMessageToUser,
    getConnectedCount: () => clients.size
};