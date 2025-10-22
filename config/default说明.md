{
    // =======================================================================
    // 1. 服务器运行配置 (Server Configuration)
    // =======================================================================
    "server": {
        "port": 8080,               // HTTP/WebSocket 服务器监听端口
        "env": "development",       // 运行环境 ('development', 'production' 等)
        "maxPayloadSize": "10mb"    // HTTP 请求（例如登录）的最大载荷大小
    },

    // =======================================================================
    // 2. WebSocket 协议和会话管理配置 (WebSocket & Session)
    // =======================================================================
    "websocket": {
        "heartbeatIntervalSeconds": 30, // 心跳间隔，用于检测连接是否存活
        "sessionExpiryHours": 24,       // Session Token 的有效时间
        "maxOfflineMessageQueue": 100,  // 每个用户最多缓存的离线消息数量
        
        // 传输可靠性配置
        "ackTimeoutMs": 5000,           // 消息/分片等待 ACK 确认的超时时间（毫秒）
        "maxRetries": 5                 // 消息/分片最大重传次数
    },

    // =======================================================================
    // 3. 存储配置 (Storage Configuration)
    // =======================================================================
    "storage": {
        // 小文件暂存配置 (Redis)
        "redis": {
            "host": "127.0.0.1",
            "port": 6379,
            "password": null,
            "smallFileTTLSeconds": 3600, // 小文件在 Redis 中暂存的生存时间 (1小时)
            "smallFileSizeLimitKB": 1024 // 小文件尺寸上限，超过此限制使用磁盘存储 (1MB)
        },
        
        // 大文件永久存储配置 (disk-storage.js)
        "disk": {
            // 存储文件的根目录，建议使用绝对路径或基于项目根目录的相对路径
            "uploadDir": "./data/uploads",
            // 存储临时分片文件的目录
            "tempDir": "./data/tmp"
        },

        // 元数据数据库配置 (file-meta.js)
        "database": {
            "type": "sqlite",       // 或 'mysql', 'postgres' 等
            "path": "./data/meta.db" // 如果是 SQLite，则为文件路径
            // "host": "127.0.0.1",   // 如果是远程数据库，需要更多字段
            // "port": 5432,
            // ...
        }
    },

    // =======================================================================
    // 4. 监控与维护配置 (Monitor & Maintenance)
    // =======================================================================
    "monitor": {
        "logLevel": "info",         // 日志级别：'debug', 'info', 'warn', 'error'
        "logFile": "./logs/app.log" // 日志文件路径
    },

    "maintenance": {
        "scheduleIntervalHours": 1, // 定期清理任务的执行间隔（小时）
        "tempFileRetentionHours": 72 // 临时分片文件最大保留时间（72小时后清理）
    }
}