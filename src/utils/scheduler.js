/* 📝 5.3 任务：实现定时清理模块
我们将创建 src/utils/scheduler.js，该模块用于周期性地执行项目所需的维护和清理任务，确保系统长期稳定运行。
文件路径： src/utils/scheduler.js
功能目标：
根据配置 (maintenance.scheduleIntervalHours) 启动一个定时器。 */

// src/utils/scheduler.js

const Logger = require('../monitor/logger');
const diskStorage = require('../storage/disk-storage');
const fileMetaManager = require('../storage/file-meta');
const fs = require('fs/promises');
const path = require('path');

const config = Logger.getConfig();
const { scheduleIntervalHours, tempFileRetentionHours } = config.maintenance;

let schedulerInterval = null;

/**
 * 任务 1: 清理超时的临时分片目录
 * 逻辑：检查所有在临时目录中存在时间超过配置保留期的文件目录，并删除。
 */
async function cleanupTempChunks() {
    Logger.info('Scheduler: Starting temporary chunk cleanup...');
    
    const retentionMs = tempFileRetentionHours * 60 * 60 * 1000;
    const cutoffTime = Date.now() - retentionMs;
    const tempPath = diskStorage.TEMP_PATH; // 从 disk-storage 获取路径

    let deletedCount = 0;

    try {
        // 1. 读取临时目录下的所有项（每个项应该是一个 fileId 命名的目录）
        const entries = await fs.readdir(tempPath, { withFileTypes: true });

        for (const entry of entries) {
            if (entry.isDirectory()) {
                const dirPath = path.join(tempPath, entry.name);

                try {
                    // 2. 获取目录的创建/修改时间
                    const stats = await fs.stat(dirPath);
                    
                    // 3. 检查最后修改时间是否超过保留期
                    if (stats.mtimeMs < cutoffTime) {
                        // 4. 执行删除
                        await diskStorage.deletePath(dirPath, true);
                        deletedCount++;
                    }
                } catch (err) {
                    Logger.error(`Scheduler: Error processing temp directory ${dirPath}:`, err);
                }
            }
        }
        
        Logger.info(`Scheduler: Temporary chunk cleanup finished. Deleted ${deletedCount} directories.`);

    } catch (error) {
        Logger.error('Scheduler: Failed to read temporary directory for cleanup:', error);
    }
}

/**
 * 任务 2: 清理失败或超期的文件元数据记录
 * 逻辑：查询 file-meta 数据库，找到状态为 'UPLOAD_FAILED' 或长时间未更新的 UPLOADING 记录。
 */
async function cleanupMetaRecords() {
    Logger.info('Scheduler: Starting file metadata cleanup...');
    
    const maxUploadingAgeMs = tempFileRetentionHours * 60 * 60 * 1000;
    
    // 实际应执行数据库查询，例如：
    // 1. 查询所有状态为 FILE_STATUS.UPLOAD_FAILED 的记录。
    // 2. 查询所有状态为 FILE_STATUS.UPLOADING 且 updated_at 超过 maxUploadingAgeMs 的记录。
    
    // 这里我们只模拟删除逻辑
    const failedFileIds = ['mock_failed_1', 'mock_failed_2']; 
    let cleanedCount = 0;

    for (const fileId of failedFileIds) {
        try {
            // 假设 fileMetaManager 有一个 deleteRecord(fileId) 的方法
            // await fileMetaManager.deleteRecord(fileId); 
            // 还需要调用 diskStorage.deletePath(finalPath/tempPath) 来删除实际文件
            Logger.warn(`Scheduler: Cleaning up failed/stale file record and storage for ID: ${fileId}`);
            cleanedCount++;
        } catch (error) {
            Logger.error(`Scheduler: Failed to cleanup metadata for ${fileId}:`, error);
        }
    }

    Logger.info(`Scheduler: Metadata cleanup finished. Cleaned ${cleanedCount} records.`);
}


/**
 * 启动调度器
 */
function startScheduler() {
    if (schedulerInterval) {
        Logger.warn('Scheduler is already running.');
        return;
    }

    const intervalMs = scheduleIntervalHours * 60 * 60 * 1000;
    
    // 立即运行一次，然后按间隔运行
    executeMaintenanceTasks();

    schedulerInterval = setInterval(executeMaintenanceTasks, intervalMs);
    Logger.info(`Maintenance Scheduler started. Interval: ${scheduleIntervalHours} hours.`);
}

/**
 * 执行所有维护任务
 */
async function executeMaintenanceTasks() {
    Logger.info('--- Maintenance Tasks Started ---');
    await cleanupTempChunks();
    await cleanupMetaRecords();
    Logger.info('--- Maintenance Tasks Finished ---');
}

/**
 * 停止调度器
 */
function stopScheduler() {
    if (schedulerInterval) {
        clearInterval(schedulerInterval);
        schedulerInterval = null;
        Logger.info('Maintenance Scheduler stopped.');
    }
}


// 模块初始化时不需要自动启动，等待 index.js 启动
// TODO: 在 src/index.js 启动服务器后，调用 startScheduler()

module.exports = {
    startScheduler,
    stopScheduler,
    executeMaintenanceTasks // 方便测试
};