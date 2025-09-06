import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import path from 'path';
import bcrypt from 'bcryptjs';
import { logger } from './logger';

declare const global: any;

// 数据库实例
let db: Database | null = null;

// SQLite数据库路径
const dbPath = path.join(process.cwd(), 'makerboard.db');

// 连接SQLite数据库
export async function connectDatabase(): Promise<Database> {
  try {
    if (db) {
      return db;
    }

    // 打开数据库连接
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database
    });

    // 启用外键约束
    await db.exec('PRAGMA foreign_keys = ON;');

    logger.info(`SQLite database connected: ${dbPath}`);
    
    // 初始化数据表
    await initializeTables();
    
    return db;
  } catch (error) {
    logger.error('Failed to connect to SQLite database:', error);
    throw error;
  }
}

// 初始化数据表结构
async function initializeTables() {
  if (!db) throw new Error('Database not connected');

  logger.info('Initializing database tables...');

  // 创建用户表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      nickname TEXT,
      avatar TEXT,
      status TEXT DEFAULT 'active' CHECK (status IN ('active', 'blocked', 'deleted')),
      is_system_admin BOOLEAN DEFAULT FALSE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 创建产品分类表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS product_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // 创建产品表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      content TEXT,
      product_url TEXT,
      images TEXT, -- JSON数组
      tags TEXT,   -- JSON数组
      status TEXT DEFAULT 'pending' CHECK (status IN ('active', 'pending', 'rejected')),
      category_id INTEGER,
      user_id INTEGER NOT NULL,
      upvote_count INTEGER DEFAULT 0,
      comment_count INTEGER DEFAULT 0,
      view_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES product_categories(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // 创建点赞表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS upvotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
  `);

  // 创建评论表
  await db.exec(`
    CREATE TABLE IF NOT EXISTS comments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      parent_id INTEGER,
      content TEXT NOT NULL,
      is_hidden BOOLEAN DEFAULT FALSE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (parent_id) REFERENCES comments(id) ON DELETE CASCADE
    );
  `);

  // 插入默认分类
  await db.exec(`
    INSERT OR IGNORE INTO product_categories (id, name, slug, description, sort_order) VALUES
    (1, '开发工具', 'dev-tools', '开发相关的工具和资源', 1),
    (2, '设计工具', 'design-tools', '设计相关的软件和资源', 2),
    (3, '生产力工具', 'productivity', '提高工作效率的工具', 3),
    (4, '娱乐应用', 'entertainment', '娱乐和游戏应用', 4),
    (5, '商业服务', 'business', '商业和企业服务', 5),
    (6, '其他', 'others', '其他类型的产品', 6);
  `);

  // 插入默认管理员账号 (密码: admin)
  const adminPasswordHash = await bcrypt.hash('admin', 10);
  await db.run(`
    INSERT OR IGNORE INTO users (id, phone, password_hash, nickname, is_system_admin) VALUES
    (1, '13800000000', ?, '系统管理员', 1);
  `, [adminPasswordHash]);

  logger.info('Database tables initialized successfully');
}

// 获取数据库实例
export function getDatabase(): Database {
  if (!db) {
    throw new Error('Database not connected. Call connectDatabase() first.');
  }
  return db;
}

// Redis连接 (可选，用内存缓存替代)
const cache = new Map<string, any>();

export async function connectRedis() {
  logger.info('Using in-memory cache instead of Redis for local development');
  return true;
}

export const redisClient = {
  get: (key: string) => Promise.resolve(cache.get(key)),
  set: (key: string, value: any, options?: any) => {
    cache.set(key, value);
    if (options?.EX) {
      global.setTimeout(() => cache.delete(key), options.EX * 1000);
    }
    return Promise.resolve('OK');
  },
  del: (key: string) => {
    cache.delete(key);
    return Promise.resolve(1);
  },
  exists: (key: string) => Promise.resolve(cache.has(key) ? 1 : 0),
};