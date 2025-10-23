// client-b.js
const axios = require('axios');
const WebSocket = require('ws');

const USERNAME_B = "user_B";
const PASSWORD_B = "123456";

// true 测试实时消息，false 测试离线投递
let shouldKeepAlive = true;

async function main() {
    try {
        // 登录获取 token
        const loginRes = await axios.post('http://localhost:8080/login', {
            username: USERNAME_B,
            password: PASSWORD_B
        });
        const TOKEN_B = loginRes.data.token;
        console.log(`[${USERNAME_B}] Logged in, token: ${TOKEN_B}`);

        // 建立 WebSocket 连接
        const ws = new WebSocket(`ws://localhost:8080/?token=${TOKEN_B}`);

        ws.on('open', () => {
            console.log(`[${USERNAME_B}] Connected!`);
        });

        ws.on('message', (data) => {
            const message = JSON.parse(data.toString());
            // 读取顶层 content 而不是 message.data.content
            console.log(`[${USERNAME_B}] >>> RECEIVED [${message.type}]:`, message.content || message.message);

            if (message.type === 'CONNECTED' && !shouldKeepAlive) {
                console.log(`[${USERNAME_B}] Test complete, closing connection.`);
                ws.close();
            }
        });


        ws.on('error', (err) => console.error(`[${USERNAME_B}] Error:`, err.message));
        ws.on('close', () => console.log(`[${USERNAME_B}] Closed`));

    } catch (err) {
        console.error(`[${USERNAME_B}] Login failed:`, err.message);
    }
}

main();
