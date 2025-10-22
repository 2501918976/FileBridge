// 📝 2.4 任务：实现 Redis 连接
// 现在我们已经有了一个可以启动的服务器骨架。接下来实现数据层的第一个连接：Redis。
// 文件路径： src/storage/redis.js

// 功能目标：
// 封装 Redis 客户端的连接逻辑。
// 提供连接状态监控和错误处理。
// 暴露常用的操作方法（get, set 等）。

// src/storage/redis.js

// 假设我们使用官方推荐的 'redis' 客户端库
// 在实际项目中，您需要先运行 npm install redis
const { createClient } = require('redis');
const Logger = require('../monitor/logger');

const config = Logger.getConfig();
const redisConfig = config.storage.redis;

let client = null;

/**
 * 初始化并连接 Redis 客户端
 */
function connectRedis() {
    if (client) {
        Logger.warn('Redis client already initialized. Returning existing client.');
        return client;
    }

    try {
        const clientOptions = {
            url: `redis://${redisConfig.host}:${redisConfig.port}`,
            password: redisConfig.password || undefined,
            // 更多高级配置，例如断线重连策略可以在这里设置
            socket: {
                reconnectStrategy: (retries) => {
                    if (retries > 10) {
                        Logger.error('Redis: Too many connection attempts. Giving up.');
                        return null; // 停止重连
                    }
                    Logger.warn(`Redis: Reconnecting... (Attempt ${retries})`);
                    return Math.min(retries * 50, 2000); // 阶梯式延迟重连
                }
            }
        };

        client = createClient(clientOptions);

        // 绑定事件处理器
        client.on('error', (err) => Logger.error('Redis Client Error:', err));
        client.on('connect', () => Logger.info('Redis Client connected successfully.'));
        client.on('ready', () => Logger.info('Redis Client is ready to use.'));
        client.on('end', () => Logger.warn('Redis Client connection has closed.'));
        
        // 建立连接
        client.connect();

        return client;

    } catch (error) {
        Logger.error('Failed to create Redis client:', error);
        // 这里的失败通常是配置或客户端库问题，但连接失败不会阻止服务器启动
        return null;
    }
}

/**
 * 核心操作：设置键值对，支持设置 TTL
 * @param {string} key 键
 * @param {string} value 值 (通常是序列化后的 JSON 字符串)
 * @param {number} ttlSeconds 可选的生存时间（秒）
 * @returns {Promise<string|null>} 
 */
async function set(key, value, ttlSeconds = 0) {
    if (!client) {
        Logger.error(`Cannot set key ${key}: Redis client not connected.`);
        return null;
    }
    try {
        if (ttlSeconds > 0) {
            // 使用 SETEX 或 SET 结合 EX 选项设置带 TTL 的键
            return await client.set(key, value, { EX: ttlSeconds });
        } else {
            return await client.set(key, value);
        }
    } catch (err) {
        Logger.error(`Redis SET error for key ${key}:`, err);
        return null;
    }
}

/**
 * 核心操作：获取键值对
 * @param {string} key 键
 * @returns {Promise<string|null>}
 */
async function get(key) {
    if (!client) {
        Logger.error(`Cannot get key ${key}: Redis client not connected.`);
        return null;
    }
    try {
        return await client.get(key);
    } catch (err) {
        Logger.error(`Redis GET error for key ${key}:`, err);
        return null;
    }
}

// 模块初始化时连接 Redis
connectRedis();

module.exports = {
    connectRedis,
    client: client, // 导出原始客户端实例（可选，供高级操作使用）
    set,
    get,
    // TODO: 可以在此添加 del, hset, hget 等更多操作
};