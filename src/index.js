// src/index.js
/* 2.2 任务：实现日志系统
现在我们有了配置和日志系统，可以着手实现项目启动文件 src/index.js，让服务器真正运行起来。
功能目标：引入 logger.js，确保所有操作都有日志记录。
获取配置。创建一个基本的 HTTP 服务器并监听配置的端口。 */

/* 📝 3.2 任务：集成到服务器入口
现在我们需要更新 src/index.js，使其能够识别和路由 /login 请求，并使用 auth.js。
我们需要在 http.createServer 的回调函数中加入路由判断。 */

/* 📝 3.5 任务：最终集成到 src/index.js
最后一步，更新 src/index.js，在 HTTP 服务器启动后，立即启动 WebSocket 服务器。

/* 📝 7.0 任务：最终集成到服务器入口
我们需要更新 src/index.js，以确保在服务器启动时，所有必要的服务（WebSocket、调度器）都被正确初始化。
功能更新点：
引入 cheduler.js 和 metrics.js。
在 httpServer 启动监听后，调用 wsInitializer.initializeWebSocketServer(httpServer)。
在 HTTP 路由中添加 /metrics 端点。
调用 scheduler.startScheduler() 启动维护任务 */

const http = require('http');
const Logger = require('./monitor/logger'); 
const wsInitializer = require('./server/websocket/index');
const authHandler = require('./server/http/auth');
const scheduler = require('./utils/scheduler'); // 引入调度器
const metricsHandler = require('./monitor/metrics'); // 引入指标收集

// 获取配置
const config = Logger.getConfig();
const { port, env } = config.server;
const diskStorage = require('./storage/disk-storage');


// 辅助函数：解析请求体 (MVP 阶段的简化实现)
function parseBody(req) {
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk.toString(); 
        });
        req.on('end', () => {
            try {
                // 假设所有请求体都是 JSON
                resolve(JSON.parse(body));
            } catch (e) {
                resolve({}); // 解析失败返回空对象
            }
        });
    });
}

/**
 * 启动 HTTP/WebSocket 服务器
 */
async function startServer() {

    // 先初始化磁盘存储，确保 TEMP_PATH 已可用
    await diskStorage.initializeDiskStorage();


    Logger.info(`Starting server in ${env} environment...`);
    Logger.debug('Configuration loaded successfully:', config);

    // 1. 创建 HTTP 服务器
    const httpServer = http.createServer(async (req, res) => {
        const { url, method } = req;
        
        // 跨域预检处理 (保持不变)
        if (method === 'OPTIONS') {
            res.writeHead(204, {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
                'Access-Control-Allow-Headers': 'Content-Type, Authorization',
                'Access-Control-Max-Age': '86400'
            });
            res.end();
            return;
        }

        // 2. 路由 HTTP API
        if (url === '/login' && method === 'POST') {
            req.body = await parseBody(req);
            authHandler.handleLogin(req, res);
            return;
        } 
        
        if (url === '/health' && method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'ok', version: '1.0', env: env }));
            return;
        }
        
        // 【✅ 新增路由: 指标监控】
        if (url === '/metrics' && method === 'GET') {
            metricsHandler.handleMetricsRequest(req, res);
            return;
        }
        
        // 3. 默认 404
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
    });

    // 3. 监听端口
    httpServer.listen(port, () => {
        Logger.info(`HTTP Server listening on port ${port}.`);
        
        // 4. 【✅ 启动 WebSocket 服务】
        wsInitializer.initializeWebSocketServer(httpServer);
        
        // 5. 【✅ 启动定时调度器】
        scheduler.startScheduler();
    });

    // 6. 处理服务器错误
    httpServer.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
            Logger.error(`Port ${port} is already in use. Please choose a different port.`);
        } else {
            Logger.error('HTTP Server encountered an error:', error);
        }
        // 确保在致命错误时退出，避免僵尸进程
        scheduler.stopScheduler(); 
        process.exit(1);
    });

    // 确保程序关闭时执行清理工作
    process.on('SIGINT', () => {
        Logger.warn('Received SIGINT signal. Stopping services...');
        scheduler.stopScheduler();
        httpServer.close(() => {
            Logger.info('Server gracefully shut down.');
            process.exit(0);
        });
    });

    return httpServer;
}

// 启动应用程序
startServer();

module.exports = startServer;