/* 📝 3.4 任务：实现 WebSocket 服务初始化
现在我们有了连接管理器 (clients.js) 和认证逻辑 (auth.js)，我们需要启动 WebSocket 服务器并处理连接建立时的认证流程。
文件路径： src/server/websocket/index.js
功能目标：
启动 WebSocket 服务器，并绑定到现有的 httpServer。
在连接建立时，获取客户端传递的 Token。
调用 auth.js 验证 Token。
验证失败则立即关闭连接；成功则调用 clients.js 注册连接。
绑定 message, close, error 事件。 */

// src/server/websocket/index.js

const { WebSocketServer } = require('ws'); // 假设使用 ws 库
const Logger = require('../../monitor/logger');
const authHandler = require('../http/auth');
const clientManager = require('./clients');
const messageHandler = require('./handlers'); // 即将要实现的模块

/**
 * 启动 WebSocket 服务器并绑定到 HTTP 服务器。
 * @param {http.Server} httpServer - Node.js HTTP 服务器实例
 */
function initializeWebSocketServer(httpServer) {
    // 创建 WebSocket 服务器实例，挂载到现有的 HTTP 服务器
    const wss = new WebSocketServer({ server: httpServer });

    wss.on('connection', (ws, req) => {
        // --- 1. 连接认证 (Authentication) ---
        
        // 通常从查询参数中获取 token: ws://host:port/?token=...
        const urlParams = new URLSearchParams(req.url.split('?')[1]);
        const token = urlParams.get('token');
        
        const userId = authHandler.verifyToken(token);
        
        if (!userId) {
            Logger.warn(`WebSocket connection rejected: Invalid or missing token from ${req.socket.remoteAddress}`);
            ws.close(1008, 'Authentication Failed'); // 1008: 违反策略
            return;
        }

        // 将 userId 挂载到 ws 实例上，方便后续使用
        ws.userId = userId;
        clientManager.addClient(userId, ws);
        Logger.info(`Authenticated WebSocket connection established for User: ${userId}`);


        // --- 2. 绑定事件 (Event Handling) ---

        // 接收消息事件
        ws.on('message', (data) => {
            // 将 Buffer/ArrayBuffer 转换为字符串或 JSON
            const message = data.toString(); 
            // 将处理交给 messageHandler.js
            messageHandler.handleIncoming(ws, message); 
        });

        // 连接关闭事件
        ws.on('close', (code, reason) => {
            Logger.debug(`WebSocket closed for ${userId}. Code: ${code}`);
            clientManager.removeClient(userId);
        });

        // 错误事件
        ws.on('error', (error) => {
            Logger.error(`WebSocket error for ${userId}:`, error);
            // 错误发生时，通常也会触发 'close' 事件
        });

        // 客户端上线后，可以立即发送欢迎消息或离线消息检查请求
        clientManager.sendMessageToUser(userId, { type: 'CONNECTED', message: 'Welcome to the system.' });
        
    });

    Logger.info('WebSocket Server initialized.');
    return wss;
}

module.exports = {
    initializeWebSocketServer
};