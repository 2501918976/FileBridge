// src/index.js
/* 2.2 任务：实现日志系统
现在我们有了配置和日志系统，可以着手实现项目启动文件 src/index.js，让服务器真正运行起来。
功能目标：引入 logger.js，确保所有操作都有日志记录。
获取配置。创建一个基本的 HTTP 服务器并监听配置的端口。 */

/* 📝 3.2 任务：集成到服务器入口
现在我们需要更新 src/index.js，使其能够识别和路由 /login 请求，并使用 auth.js。
我们需要在 http.createServer 的回调函数中加入路由判断。 */

/* 📝 3.5 任务：最终集成到 src/index.js
最后一步，更新 src/index.js，在 HTTP 服务器启动后，立即启动 WebSocket 服务器。 */

/* 📝 7.0 任务：最终集成到服务器入口
我们需要更新 src/index.js，以确保在服务器启动时，所有必要的服务（WebSocket、调度器）都被正确初始化。
功能更新点：
引入 scheduler.js 和 metrics.js。
在 httpServer 启动监听后，调用 wsInitializer.initializeWebSocketServer(httpServer)。
在 HTTP 路由中添加 /metrics 端点。
调用 scheduler.startScheduler() 启动维护任务 */

const express = require('express'); // ✅ 使用 Express 替代原生 http
const Logger = require('./monitor/logger'); 
const wsInitializer = require('./server/websocket/index');
const authHandler = require('./server/http/auth');
const scheduler = require('./utils/scheduler'); // 引入调度器
const metricsHandler = require('./monitor/metrics'); // 引入指标收集
const diskStorage = require('./storage/disk-storage');

// 获取配置
const config = Logger.getConfig();
const { port, env } = config.server;

// 创建 Express 应用
const app = express();

// ✅ 使用 Express JSON 中间件自动解析请求体
app.use(express.json());

// ✅ 跨域处理中间件
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
        res.sendStatus(204);
    } else {
        next();
    }
});

// 2. 路由 HTTP API

// 登录接口
app.post('/login', authHandler.handleLogin);

// 健康检查接口
app.get('/health', (req, res) => {
    res.json({ status: 'ok', version: '1.0', env: env });
});

// 【✅ 新增路由: 指标监控】
app.get('/metrics', metricsHandler.handleMetricsRequest);

// 3. 默认 404
app.use((req, res) => {
    res.status(404).send('Not Found');
});

/**
 * 启动 HTTP/WebSocket 服务器
 */
async function startServer() {

    // 先初始化磁盘存储，确保 TEMP_PATH 已可用
    await diskStorage.initializeDiskStorage();

    Logger.info(`Starting server in ${env} environment...`);
    Logger.debug('Configuration loaded successfully:', config);

    // 1. 启动 HTTP 服务器
    const httpServer = app.listen(port, () => {
        Logger.info(`HTTP Server listening on port ${port}.`);

        // 2. 【✅ 启动 WebSocket 服务】
        wsInitializer.initializeWebSocketServer(httpServer);

        // 3. 【✅ 启动定时调度器】
        scheduler.startScheduler();
    });

    // 4. 处理服务器错误
    httpServer.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
            Logger.error(`Port ${port} is already in use. Please choose a different port.`);
        } else {
            Logger.error('HTTP Server encountered an error:', error);
        }
        scheduler.stopScheduler(); 
        process.exit(1);
    });

    // 5. 确保程序关闭时执行清理工作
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
