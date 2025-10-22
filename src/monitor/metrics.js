/* 📝 6.3 任务：实现性能指标收集（骨架）
最后，我们为监控模块添加性能指标收集的骨架，后续可以集成 Prometheus/Grafana 或其他监控系统。
文件路径： src/monitor/metrics.js
功能目标：
提供一个 collectMetrics 方法，收集 CPU、内存、连接数等关键指标。
提供一个 HTTP 接口（例如 /metrics），用于导出指标。 */

// src/monitor/metrics.js

const os = require('os');
const Logger = require('./logger');
const clientManager = require('../server/websocket/clients'); // 引入客户端管理器

/**
 * 收集当前服务器的性能和业务指标
 * @returns {object} 包含所有指标的对象
 */
function collectMetrics() {
    // 1. 系统指标
    const memoryUsage = process.memoryUsage();
    
    // 2. 业务指标
    const wsConnections = clientManager.getConnectedCount();
    
    const metrics = {
        timestamp: Date.now(),
        system: {
            uptimeSeconds: os.uptime(),
            cpuUsage: process.cpuUsage(),
            memory: {
                rssMB: (memoryUsage.rss / (1024 * 1024)).toFixed(2), // 进程常驻内存
                heapUsedMB: (memoryUsage.heapUsed / (1024 * 1024)).toFixed(2)
            }
        },
        application: {
            ws_active_connections: wsConnections,
            // TODO: file_uploads_in_progress: chunkHandler.getActiveUploadCount(),
            // TODO: offline_queue_size: offlineManager.getQueueSize(),
        }
    };
    
    Logger.debug('Metrics collected:', metrics.application);
    return metrics;
}

/**
 * [HTTP Router] 处理 metrics 导出请求 (例如给 Prometheus)
 * 在 src/server/http/index.js 中调用
 * @param {object} req 
 * @param {object} res 
 */
function handleMetricsRequest(req, res) {
    const metrics = collectMetrics();
    
    // 在实际生产中，这里会输出 Prometheus 文本格式，这里简化为 JSON
    res.writeHead(200, { 'Content-Type': 'application/json' }); 
    res.end(JSON.stringify(metrics));
}


module.exports = {
    collectMetrics,
    handleMetricsRequest
};