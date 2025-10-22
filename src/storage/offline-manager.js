/* 📝 5.1 任务：实现离线管理器模块
我们将创建 src/storage/offline-manager.js，该模块利用 Redis 列表结构来存储所有发送给当前离线用户的消息和任务请求。
同时，我们将在用户连接管理器 (clients.js) 中集成此模块，确保用户上线时能立即收到离线内容。
文件路径： src/storage/offline-manager.js
功能目标：
提供 storeOfflineItem 方法，将消息/任务存储到 Redis。
提供 deliverOfflineItems 方法，在用户上线时投递存储的内容。 */

/* 集成说明： 为了使上述逻辑生效，
我们已经在您上一步确认的 src/server/websocket/clients.js 模块中进行了两处关键集成：
在 addClient(userId, ws) 中，
调用 offlineManager.deliverOfflineItems(userId) 来投递离线内容。
在 sendMessageToUser(userId, message) 中，
当用户离线时，调用 offlineManager.storeOfflineItem(userId, message) 来存储消息。
 */

// src/storage/offline-manager.js

const Logger = require('../monitor/logger');
const redisClient = require('./redis'); 
const clientManager = require('../server/websocket/clients'); 

// Redis Key 前缀，用于存储离线消息/任务，使用 List 结构
const OFFLINE_KEY_PREFIX = 'offline:user:';

/**
 * 构造用于存储的 Redis Key
 * @param {string} userId - 用户的唯一ID
 * @returns {string} 完整的 Redis Key
 */
function getOfflineKey(userId) {
    return `${OFFLINE_KEY_PREFIX}${userId}`;
}

/**
 * 存储一条离线消息或任务请求。
 * @param {string} userId - 接收者的用户ID
 * @param {object} item - 待存储的消息或任务请求对象
 * @param {boolean} isHighPriority - 是否为高优先级（使用 L.PUSH）
 * @returns {Promise<number|null>} Redis 操作结果
 */
async function storeOfflineItem(userId, item, isHighPriority = false) {
    const key = getOfflineKey(userId);
    try {
        const itemString = JSON.stringify(item);
        
        // L.PUSH (左侧插入): 用于高优先级任务，确保先投递
        // R.PUSH (右侧插入): 用于默认消息，通常保证顺序
        if (isHighPriority) {
            return await redisClient.client.lPush(key, itemString);
        } else {
            return await redisClient.client.rPush(key, itemString);
        }
    } catch (error) {
        Logger.error(`Failed to store offline item for ${userId}:`, error);
        return null;
    }
}

/**
 * 检查并投递所有存储的离线消息/任务给重新上线的用户。
 * 此函数在客户端连接认证成功后（在 clients.js 中）被调用。
 * @param {string} userId - 重新上线的用户ID
 */
async function deliverOfflineItems(userId) {
    // 再次确认用户在线，防止连接在检查时瞬间断开
    if (!clientManager.isOnline(userId)) {
        return;
    }

    const key = getOfflineKey(userId);
    let count = 0;
    
    try {
        // 循环使用 LPOP 取出所有消息，直到列表为空
        while (true) {
            const itemString = await redisClient.client.lPop(key);

            if (!itemString) {
                break; // 列表为空
            }

            try {
                const item = JSON.parse(itemString);
                
                // 尝试通过 clientManager 发送消息
                const sent = clientManager.sendMessageToUser(userId, item);
                
                if (sent) {
                    count++;
                } else {
                    // 如果投递失败，将消息重新存回 Redis 列表的左侧，并退出本次投递循环
                    await redisClient.client.lPush(key, itemString);
                    Logger.error(`Re-delivery failed immediately for ${userId}. Pushed item back.`);
                    break; 
                }

            } catch (e) {
                Logger.error(`Failed to parse or process offline item for ${userId}:`, e);
                // 忽略损坏的记录
            }
        }

        if (count > 0) {
            Logger.info(`Successfully re-delivered ${count} offline items to user ${userId}.`);
        } else {
            Logger.debug(`No offline items found for user ${userId}.`);
        }

    } catch (error) {
        Logger.error(`Error during offline item delivery for ${userId}:`, error);
    }
}

module.exports = {
    storeOfflineItem,
    deliverOfflineItems,
};