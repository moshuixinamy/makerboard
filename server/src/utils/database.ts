import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import bcrypt from 'bcryptjs';
import { logger } from './logger';
import path from 'path';

// SQLite数据库实例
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

  try {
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
  } catch (error) {
    logger.error('Failed to initialize database tables:', error);
    throw error;
  }
}

// 获取数据库实例
export function getDatabase(): Database {
  if (!db) {
    throw new Error('Database not connected. Call connectDatabase() first.');
  }
  return db;
}

// PostgreSQL兼容的查询函数
export async function query(text: string, params?: any[]) {
  const database = getDatabase();
  
  // 模拟PostgreSQL的结果格式
  try {
    if (params && params.length > 0) {
      const result = await database.all(text, params);
      return {
        rows: result,
        rowCount: result.length
      };
    } else {
      const result = await database.all(text);
      return {
        rows: result,
        rowCount: result.length
      };
    }
  } catch (error) {
    throw error;
  }
}

// PostgreSQL兼容的事务函数
export async function withTransaction<T>(callback: () => Promise<T>): Promise<T> {
  const database = getDatabase();
  
  try {
    await database.exec('BEGIN TRANSACTION');
    const result = await callback();
    await database.exec('COMMIT');
    return result;
  } catch (error) {
    await database.exec('ROLLBACK');
    throw error;
  }
}

// Redis连接
import Redis from 'redis';

let redisClient: any = null;

export async function connectRedis() {
  try {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    
    redisClient = Redis.createClient({
      url: redisUrl,
      password: process.env.REDIS_PASSWORD
    });

    redisClient.on('error', (err: any) => {
      logger.error('Redis connection error:', err);
    });

    await redisClient.connect();
    logger.info(`Redis connected: ${redisUrl}`);
    return redisClient;
  } catch (error) {
    logger.warn('Redis connection failed, using memory cache instead:', error);
    
    // 使用内存缓存作为后备方案
    const cache = new Map<string, any>();
    const expiry = new Map<string, number>();
    
    redisClient = {
      get: (key: string) => Promise.resolve(cache.get(key)),
      set: (key: string, value: any, options?: any) => {
        cache.set(key, value);
        if (options?.EX) {
          const expiryTime = Date.now() + options.EX * 1000;
          expiry.set(key, expiryTime);
          setTimeout(() => {
            cache.delete(key);
            expiry.delete(key);
          }, options.EX * 1000);
        }
        return Promise.resolve('OK');
      },
      del: (key: string) => {
        cache.delete(key);
        expiry.delete(key);
        return Promise.resolve(1);
      },
      exists: (key: string) => Promise.resolve(cache.has(key) ? 1 : 0),
      ttl: (key: string) => {
        const expiryTime = expiry.get(key);
        if (!expiryTime || !cache.has(key)) {
          return Promise.resolve(-2); // key不存在
        }
        const remaining = Math.ceil((expiryTime - Date.now()) / 1000);
        return Promise.resolve(remaining > 0 ? remaining : -2);
      },
      incr: (key: string) => {
        const current = parseInt(cache.get(key) || '0');
        const newValue = current + 1;
        cache.set(key, newValue.toString());
        return Promise.resolve(newValue);
      }
    };
    return redisClient;
  }
}

export { redisClient };

// Redis工具函数兼容接口
export const redisUtils = {
  get: <T = any>(key: string): Promise<T | null> => redisClient?.get(key) || Promise.resolve(null),
  set: (key: string, value: any, options?: any) => redisClient?.set(key, value, options),
  del: (key: string) => redisClient?.del(key),
  exists: (key: string) => redisClient?.exists(key),
  ttl: (key: string) => redisClient?.ttl ? redisClient.ttl(key) : Promise.resolve(-2),
  incrWithExpire: async (key: string, seconds: number) => {
    if (redisClient?.incr) {
      const result = await redisClient.incr(key);
      if (result === 1) {
        // 如果是新key，设置过期时间
        await redisClient.expire?.(key, seconds);
      }
      return result;
    }
    // 内存缓存后备方案
    const current = parseInt(await redisUtils.get<string>(key) || '0');
    const newValue = current + 1;
    await redisUtils.set(key, newValue.toString(), { EX: seconds });
    return newValue;
  }
};

// PostgreSQL连接池兼容接口（用于SQLite）
export const pool = {
  connect: async () => ({
    query: (text: string, params?: any[]) => query(text, params),
    release: () => {} // SQLite不需要释放连接
  })
};