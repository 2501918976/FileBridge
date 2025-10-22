/* 我们将创建 src/server/http/auth.js，它将处理用户登录、生成身份令牌（Token），并提供一个中间件函数来保护其他接口。
在 MVP 阶段，我们仅使用内存中的硬编码用户进行演示。
文件路径： src/server/http/auth.js
功能目标：
提供一个简单的用户验证方法（模拟）。
生成和验证会话 Token。
提供一个用于 HTTP 路由的认证中间件。
我们将使用 Node.js 的加密模块来模拟 Token 的生成和验证。 */

// src/server/http/auth.js

const crypto = require('crypto');
const Logger = require('../../monitor/logger');

const config = Logger.getConfig();
const sessionExpiryHours = config.websocket.sessionExpiryHours;

// --- 模拟用户数据和Token存储 (在实际项目中应使用DB/Redis) ---
// 模拟的用户数据
const MOCK_USERS = {
    "user_pc": { id: "user_pc", passwordHash: "e10adc3949ba59abbe56e057f20f883e" }, // 密码 '123456' 的 MD5
    "user_mobile": { id: "user_mobile", passwordHash: "e10adc3949ba59abbe56e057f20f883e" }
};

// 模拟Token存储: { token: { userId: '...', expiry: timestamp } }
const activeTokens = {}; 
// -----------------------------------------------------------------

/**
 * 模拟验证用户名和密码
 * @param {string} username 
 * @param {string} password 
 * @returns {string|null} 验证成功返回 userId, 否则返回 null
 */
function verifyCredentials(username, password) {
    const user = MOCK_USERS[username];
    if (!user) {
        return null;
    }
    
    // 实际项目中应使用 bcrypt 等安全哈希，这里使用 MD5 模拟
    const passwordHash = crypto.createHash('md5').update(password).digest('hex');
    
    if (passwordHash === user.passwordHash) {
        return user.id;
    }
    return null;
}

/**
 * 生成并存储一个新的会话 Token
 * @param {string} userId 
 * @returns {string} 新生成的 Token
 */
function generateToken(userId) {
    // 生成一个随机Token
    const token = crypto.randomBytes(32).toString('hex');
    const expiry = Date.now() + sessionExpiryHours * 60 * 60 * 1000;

    activeTokens[token] = { userId, expiry };
    Logger.info(`Generated new token for user ${userId}. Expires at ${new Date(expiry).toISOString()}`);
    
    // 模拟定期清理过期Token的机制（实际应由 scheduler.js 处理）
    setTimeout(() => {
        if (activeTokens[token] && activeTokens[token].expiry <= Date.now()) {
            delete activeTokens[token];
            Logger.debug(`Cleaned up expired token for user ${userId}.`);
        }
    }, sessionExpiryHours * 60 * 60 * 1000);

    return token;
}

/**
 * 验证 Token 的有效性
 * @param {string} token 
 * @returns {string|null} 验证成功返回 userId, 否则返回 null
 */
function verifyToken(token) {
    const session = activeTokens[token];
    if (!session) {
        return null;
    }
    if (session.expiry <= Date.now()) {
        delete activeTokens[token];
        return null; // Token 已过期
    }
    
    // 验证成功，返回用户ID
    return session.userId;
}

/**
 * [HTTP Router] 处理用户登录请求
 * @param {object} req Node.js HTTP Request
 * @param {object} res Node.js HTTP Response
 */
async function handleLogin(req, res) {
    // 假设已通过 HTTP Body 解析中间件获取了 body 数据
    // const { username, password } = req.body; 
    
    // 由于我们还没有实现 body 解析，这里使用模拟数据
    const [username, password] = ['user_pc', '123456']; 
    
    const userId = verifyCredentials(username, password);
    
    if (userId) {
        const token = generateToken(userId);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', token: token, userId: userId }));
        Logger.info(`User ${userId} logged in successfully.`);
    } else {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'error', message: 'Invalid credentials' }));
        Logger.warn(`Login failed for username: ${username}`);
    }
}

/**
 * [中间件] 验证 HTTP 请求的身份
 * @param {object} req 
 * @param {object} res 
 * @returns {string|null} 验证成功返回 userId
 */
function authenticateHttp(req) {
    const authHeader = req.headers['authorization'];
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    
    const token = authHeader.substring(7);
    return verifyToken(token);
}


module.exports = {
    handleLogin,
    verifyToken, // 供 WebSocket 模块使用
    authenticateHttp,
    // 临时导出的模拟数据（方便测试）
    MOCK_USERS 
};