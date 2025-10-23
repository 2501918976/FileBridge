// src/storage/file-meta.js
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');
const Logger = require('../monitor/logger');

const config = Logger.getConfig();
const dbConfig = config.storage.database;

// 确保 data 目录存在
const dbDir = path.dirname(dbConfig.path);
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true });

// 定义文件状态枚举
const FILE_STATUS = {
    UPLOADING: 'UPLOADING',
    UPLOAD_FAILED: 'UPLOAD_FAILED',
    READY: 'READY',
    OFFLINE_QUEUED: 'OFFLINE_QUEUED',
    OFFLINE_FAILED: 'OFFLINE_FAILED',
    DELETED: 'DELETED'
};

// 定义表 SQL
const CREATE_FILES_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    filename TEXT NOT NULL,
    size INTEGER NOT NULL,
    crc32_checksum TEXT,
    storage_path TEXT NOT NULL,
    chunk_count INTEGER DEFAULT 0,
    uploaded_chunks_mask TEXT DEFAULT '',
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
);
`;

let db = null;

// 初始化数据库
function initializeMetaDatabase() {
    const dbPath = path.resolve(process.cwd(), dbConfig.path);
    try {
        db = new Database(dbPath);
        db.pragma('journal_mode = WAL');
        db.exec(CREATE_FILES_TABLE_SQL);
        Logger.info(`Connected to Meta Database: ${dbPath}`);
    } catch (err) {
        Logger.error('FATAL: Failed to initialize Meta Database:', err);
        process.exit(1);
    }
}

// CRUD 方法
function createFileMeta(meta) {
    const now = Date.now();
    const stmt = db.prepare(`
        INSERT INTO files (id, user_id, filename, size, storage_path, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
        meta.id,
        meta.user_id,
        meta.filename,
        meta.size,
        meta.storage_path,
        FILE_STATUS.UPLOADING,
        now,
        now
    );
    return { success: true, id: meta.id };
}

function getFileMetaById(fileId) {
    const stmt = db.prepare(`SELECT * FROM files WHERE id = ?`);
    return stmt.get(fileId) || null;
}

function updateFileMeta(fileId, updates) {
    const now = Date.now();
    const fields = [];
    const values = [];

    for (const key in updates) {
        fields.push(`${key} = ?`);
        values.push(updates[key]);
    }
    fields.push(`updated_at = ?`);
    values.push(now);
    values.push(fileId);

    const stmt = db.prepare(`UPDATE files SET ${fields.join(', ')} WHERE id = ?`);
    const info = stmt.run(...values);
    return { success: info.changes > 0, updatedFields: Object.keys(updates) };
}

// 初始化
initializeMetaDatabase();

module.exports = {
    FILE_STATUS,
    initializeMetaDatabase,
    createFileMeta,
    getFileMetaById,
    updateFileMeta
};
