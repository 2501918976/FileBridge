/* 📝 6.2 任务：实现事件系统
接下来我们实现事件系统，用于解耦模块间的通信。虽然我们目前没有使用事件，但这是一个优秀架构的必要组成部分。
文件路径： src/events/observer.js 和 src/events/triggers.js
功能目标：
observer.js：实现事件的注册（on）、触发（emit）和取消（off）功能。
triggers.js：定义所有系统事件的名称常量。 */


// src/events/observer.js

const Logger = require('../monitor/logger');
// 引入 Node.js 内置的 EventEmitter
const EventEmitter = require('events'); 

// 实例化全局事件发射器
const GlobalEventObserver = new EventEmitter();

// 增加错误处理，防止事件处理器崩溃导致程序退出
GlobalEventObserver.on('error', (err) => {
    Logger.error('Global Event Observer Error:', err);
    // 这里的错误通常意味着某个事件监听器中代码有问题，不会退出程序
});


/**
 * 注册一个事件监听器。
 * @param {string} eventName - 事件名称
 * @param {Function} listener - 监听函数
 */
function on(eventName, listener) {
    GlobalEventObserver.on(eventName, listener);
}

/**
 * 注册一个只执行一次的事件监听器。
 * @param {string} eventName - 事件名称
 * @param {Function} listener - 监听函数
 */
function once(eventName, listener) {
    GlobalEventObserver.once(eventName, listener);
}

/**
 * 触发一个事件，并传递参数。
 * @param {string} eventName - 事件名称
 * @param {...any} args - 传递给监听函数的参数
 */
function emit(eventName, ...args) {
    Logger.debug(`Emitting event: ${eventName}`);
    // 使用 setImmediate 异步触发，避免阻塞调用栈
    setImmediate(() => {
        GlobalEventObserver.emit(eventName, ...args);
    });
}

/**
 * 移除一个事件监听器。
 * @param {string} eventName - 事件名称
 * @param {Function} listener - 监听函数
 */
function off(eventName, listener) {
    GlobalEventObserver.removeListener(eventName, listener);
}

module.exports = {
    on,
    once,
    emit,
    off
};