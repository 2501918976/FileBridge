const WebSocket = require('ws');

const token = "614e2165f4883c9a60790f28f4268d430cb21fbe341cc4c0622b1259fe64dff0";
const ws = new WebSocket(`ws://localhost:8080/?token=${token}`);

ws.on('open', () => {
  console.log('Connected!');
  ws.send(JSON.stringify({ action: "ping" }));
});

ws.on('message', (data) => {
  console.log('Received:', data.toString());
});

ws.on('error', (err) => console.error('Error:', err));
ws.on('close', () => console.log('Closed'));
