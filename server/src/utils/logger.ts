import winston from 'winston';
import path from 'path';

// 日志级别配置
const logLevels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// 根据环境设置日志级别
const level = () => {
  const env = process.env.NODE_ENV || 'development';
  const isDevelopment = env === 'development';
  return isDevelopment ? 'debug' : 'warn';
};

// 日志颜色配置
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

winston.addColors(colors);

// 日志格式配置
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`,
  ),
);

// 文件传输配置
const transports = [
  // 控制台输出
  new winston.transports.Console(),
  
  // 错误日志文件
  new winston.transports.File({
    filename: path.join(process.cwd(), 'logs', 'error.log'),
    level: 'error',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
  }),
  
  // 所有日志文件
  new winston.transports.File({
    filename: path.join(process.cwd(), 'logs', 'combined.log'),
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
  }),
];

// 创建 logger 实例
export const logger = winston.createLogger({
  level: level(),
  levels: logLevels,
  format,
  transports,
});

// 开发环境额外配置
if (process.env.NODE_ENV === 'development') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// 日志工具函数
export const loggerUtils = {
  // 记录 API 请求
  logRequest: (method: string, url: string, userId?: number) => {
    logger.http(`${method} ${url}`, {
      method,
      url,
      userId,
      timestamp: new Date().toISOString(),
    });
  },

  // 记录 API 响应
  logResponse: (method: string, url: string, statusCode: number, duration: number) => {
    logger.http(`${method} ${url} - ${statusCode} (${duration}ms)`, {
      method,
      url,
      statusCode,
      duration,
      timestamp: new Date().toISOString(),
    });
  },

  // 记录数据库操作
  logDatabase: (operation: string, table: string, duration?: number) => {
    logger.debug(`Database ${operation} on ${table}`, {
      operation,
      table,
      duration,
      timestamp: new Date().toISOString(),
    });
  },

  // 记录安全事件
  logSecurity: (event: string, details: any) => {
    logger.warn(`Security event: ${event}`, {
      event,
      details,
      timestamp: new Date().toISOString(),
    });
  },

  // 记录业务事件
  logBusiness: (event: string, data: any) => {
    logger.info(`Business event: ${event}`, {
      event,
      data,
      timestamp: new Date().toISOString(),
    });
  },

  // 记录错误详情
  logError: (error: Error, context?: any) => {
    logger.error(error.message, {
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      context,
      timestamp: new Date().toISOString(),
    });
  },
};

export default logger;