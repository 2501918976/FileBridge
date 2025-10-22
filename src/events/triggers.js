/* 📝 6.2 任务：实现事件系统
接下来我们实现事件系统，用于解耦模块间的通信。虽然我们目前没有使用事件，但这是一个优秀架构的必要组成部分。
文件路径： src/events/observer.js 和 src/events/triggers.js
功能目标：
observer.js：实现事件的注册（on）、触发（emit）和取消（off）功能。
triggers.js：定义所有系统事件的名称常量。 */

// src/events/triggers.js

/**
 * 系统中使用的所有事件名称常量
 */
const SYSTEM_EVENTS = {
    // 用户连接状态变化
    USER_ONLINE: 'user:online',
    USER_OFFLINE: 'user:offline',
    
    // 文件传输状态变化
    FILE_INITIATED: 'file:initiated',          // 文件上传开始
    FILE_COMPLETE: 'file:complete',            // 文件合并校验完成
    FILE_FAILED: 'file:failed',                // 文件上传/处理失败
    
    // 维护与清理
    MAINTENANCE_START: 'maintenance:start',
    MAINTENANCE_END: 'maintenance:end',
};

module.exports = SYSTEM_EVENTS;