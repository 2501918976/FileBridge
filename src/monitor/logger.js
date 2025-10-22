// src/monitor/logger.js
// 通用的日志模块 src/monitor/logger.js，它能够根据配置的日志级别进行过滤，并支持控制台和文件输出。
/* 功能实现思路：
定义日志级别（debug, info, warn, error）。
在初始化时，根据传入的配置设置当前的最低日志等级。
实现核心日志方法，并进行等级过滤。 */

const loadConfig = require('../utils/config');

// 定义日志级别及其对应的数值，数值越低，级别越高（越重要）
const LEVELS = {
    'error': 0,
    'warn': 1,
    'info': 2,
    'debug': 3
};

// 默认配置（在配置加载前使用）
let currentLevel = LEVELS['info'];
let config = null;

try {
    // 尝试加载配置，以确定日志等级
    config = loadConfig();
    const levelName = config.monitor.logLevel.toLowerCase();
    
    if (LEVELS.hasOwnProperty(levelName)) {
        currentLevel = LEVELS[levelName];
    } else {
        console.warn(`[Logger] Invalid log level configured: ${levelName}. Defaulting to 'info'.`);
    }

} catch (e) {
    // 如果配置加载失败，会由 config.js 处理并退出。这里仅作为防御性代码。
    console.error("[Logger] FATAL: Failed to initialize configuration for logger.", e);
}


/**
 * 格式化日志消息
 * @param {string} level 日志级别名称
 * @param {Array} messages 待打印的消息数组
 */
function formatAndPrint(level, messages) {
    // 检查当前级别是否允许打印
    if (LEVELS[level] > currentLevel) {
        return;
    }

    const timestamp = new Date().toISOString();
    const prefix = `[${timestamp}] [${level.toUpperCase()}]`;

    // 组合前缀和消息
    const logMessages = [prefix, ...messages];

    // 使用 console 对应的方法进行输出
    switch (level) {
        case 'error':
            console.error(...logMessages);
            break;
        case 'warn':
            console.warn(...logMessages);
            break;
        case 'debug':
            console.log(...logMessages); // debug/info 都可以用 console.log
            break;
        case 'info':
        default:
            console.log(...logMessages);
            break;
    }

    // TODO: 在更高级的实现中，这里应增加写入日志文件的逻辑。
}


const Logger = {
    /** 打印调试信息 (最低级别，开发时使用) */
    debug: (...args) => formatAndPrint('debug', args),
    
    /** 打印常规信息 (系统运行状态) */
    info: (...args) => formatAndPrint('info', args),
    
    /** 打印警告信息 (非致命性问题) */
    warn: (...args) => formatAndPrint('warn', args),
    
    /** 打印错误信息 (致命或需要立即关注的问题) */
    error: (...args) => formatAndPrint('error', args),

    /** 获取当前加载的配置 (方便其他模块获取) */
    getConfig: () => config
};

module.exports = Logger;