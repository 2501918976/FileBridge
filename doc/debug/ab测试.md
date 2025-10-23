# 更新日志 / CHANGELOG

## [2025-10-23] 修复 WebSocket 消息格式

### 修改文件
- `test/client-b.js`
- `test/client-a.js`（可选）

### 修改内容
1. 服务器发送的 WebSocket `MESSAGE` 消息将 `content` 放在顶层。
2. 客户端 `client-b.js` 修改解析逻辑：
   ```js
   console.log(`[${USERNAME_B}] >>> RECEIVED [${message.type}]:`, message.content || message.message);
可选兼容 future data 字段：

const content = message.content || message.data?.content || message.message;
确保客户端收到的消息能正确显示文本内容，而不是 undefined。

测试结果
user_A 发送消息给 user_B 后，user_B 控制台正确显示：

>>> RECEIVED [MESSAGE]: Hello B! Are you there?
其他消息类型 (CONNECTED, ERROR) 也能正常显示。