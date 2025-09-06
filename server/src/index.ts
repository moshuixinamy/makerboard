// 加载环境变量 - 必须在所有其他导入之前
import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import rateLimit from 'express-rate-limit';

// 本地开发使用SQLite数据库
import { connectDatabase, connectRedis } from '@/utils/database';
import { logger } from '@/utils/logger';
import { errorHandler, notFoundHandler } from '@/middleware/errorHandler';
import { requestLogger } from '@/middleware/requestLogger';

// 导入路由
import authRoutes from '@/routes/auth';
import productRoutes from '@/routes/products';
import userRoutes from '@/routes/users';
import adminRoutes from '@/routes/admin';
import uploadRoutes from '@/routes/upload';

const app = express();
const PORT = process.env.PORT || 3000;

// =======================================================
// 中间件配置
// =======================================================

// 安全头
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// CORS 配置
app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3001'],
  credentials: true,
  optionsSuccessStatus: 200,
}));

// 压缩响应
app.use(compression());

// 请求解析
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 请求日志
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

app.use(requestLogger);

// 限流中间件
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15分钟
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'), // 限制每个IP 100个请求
  message: {
    code: 429,
    message: '请求过于频繁，请稍后再试',
    data: null,
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// =======================================================
// 路由配置
// =======================================================

// 健康检查
app.get('/health', (req, res) => {
  res.json({
    code: 0,
    message: 'MakerBoard API is running',
    data: {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      environment: process.env.NODE_ENV,
    },
  });
});

// API 路由
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/users', userRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);

// 根路径
app.get('/', (req, res) => {
  res.json({
    code: 0,
    message: '欢迎使用 MakerBoard API',
    data: {
      name: 'MakerBoard API',
      version: '1.0.0',
      description: '中国独立创业者和科技发烧友的新品发布与发现平台',
      documentation: '/api/docs',
    },
  });
});

// =======================================================
// 错误处理
// =======================================================

// 404 处理
app.use(notFoundHandler);

// 全局错误处理
app.use(errorHandler);

// =======================================================
// 启动服务器
// =======================================================

async function startServer() {
  try {
    // 连接数据库
    await connectDatabase();
    logger.info('✅ Database connected successfully');

    // 连接 Redis
    await connectRedis();
    logger.info('✅ Redis connected successfully');

    // 启动服务器
    app.listen(PORT, () => {
      logger.info(`🚀 MakerBoard API Server running on port ${PORT}`);
      logger.info(`🌍 Environment: ${process.env.NODE_ENV}`);
      logger.info(`📝 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// 处理未捕获的异常
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// 优雅关闭
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

startServer();

export default app;