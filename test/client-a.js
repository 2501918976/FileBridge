// client-a.js
const axios = require('axios');
const WebSocket = require('ws');

const USERNAME_A = "user_A";
const PASSWORD_A = "123456";
const USER_ID_B = "user_B";

async function main() {
    try {
        // 登录获取 token
        const loginRes = await axios.post('http://localhost:8080/login', {
            username: USERNAME_A,
            password: PASSWORD_A
        });
        const TOKEN_A = loginRes.data.token;
        console.log(`[${USERNAME_A}] Logged in, token: ${TOKEN_A}`);

        // 建立 WebSocket 连接
        const ws = new WebSocket(`ws://localhost:8080/?token=${TOKEN_A}`);

        ws.on('open', () => {
            console.log(`[${USERNAME_A}] Connected! Sending message to ${USER_ID_B}...`);

            // ✅ 修改后的标准消息格式
            const chatMessage = {
                type: 'MESSAGE',
                messageId: 'chat-' + Date.now(),
                recipientId: USER_ID_B,
                content: "Hello B! Are you there?",
                timestamp: Date.now()
            };


            // 延迟发送，确保 WebSocket 连接完成
            setTimeout(() => {
                ws.send(JSON.stringify(chatMessage));
                console.log(`[${USERNAME_A}] Sent MESSAGE to ${USER_ID_B}: ${chatMessage.content}`);
            }, 1000);
        });

        ws.on('message', (data) => {
            console.log(`[${USERNAME_A}] Received:`, data.toString());
        });

        ws.on('error', (err) => console.error(`[${USERNAME_A}] Error:`, err.message));
        ws.on('close', () => console.log(`[${USERNAME_A}] Closed`));

    } catch (err) {
        console.error(`[${USERNAME_A}] Login failed:`, err.message);
    }
}

main();
