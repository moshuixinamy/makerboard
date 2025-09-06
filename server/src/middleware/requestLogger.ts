import { Request, Response, NextFunction } from 'express';
import { loggerUtils } from '@/utils/logger';

// 扩展 Request 类型，添加开始时间
interface RequestWithTiming extends Request {
  startTime?: number;
  userId?: number;
}

// 请求日志中间件
export const requestLogger = (
  req: RequestWithTiming,
  res: Response,
  next: NextFunction
) => {
  // 记录请求开始时间
  req.startTime = Date.now();

  // 从 Authorization header 中提取用户信息（如果有的话）
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    try {
      // 这里可以解析 JWT token 获取用户ID
      // const token = authHeader.substring(7);
      // const decoded = jwt.decode(token) as any;
      // req.userId = decoded?.userId;
    } catch (error) {
      // 忽略解析错误
    }
  }

  // 记录请求开始
  loggerUtils.logRequest(req.method, req.url, req.userId);

  // 监听响应结束事件
  res.on('finish', () => {
    const duration = Date.now() - (req.startTime || Date.now());
    
    // 记录响应
    loggerUtils.logResponse(
      req.method,
      req.url,
      res.statusCode,
      duration
    );

    // 记录慢请求
    if (duration > 3000) { // 超过3秒的请求
      loggerUtils.logSecurity('slow_request', {
        method: req.method,
        url: req.url,
        duration,
        statusCode: res.statusCode,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.userId,
      });
    }

    // 记录错误请求
    if (res.statusCode >= 400) {
      const logLevel = res.statusCode >= 500 ? 'error' : 'warn';
      const logData = {
        method: req.method,
        url: req.url,
        statusCode: res.statusCode,
        duration,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.userId,
        body: req.body,
        params: req.params,
        query: req.query,
      };

      if (logLevel === 'error') {
        loggerUtils.logSecurity('server_error', logData);
      } else {
        loggerUtils.logSecurity('client_error', logData);
      }
    }
  });

  next();
};

export default requestLogger;