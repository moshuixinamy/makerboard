import { Request, Response, NextFunction } from 'express';
import { logger } from '@/utils/logger';

// 统一 API 响应格式
interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T | null;
}

// 自定义错误类
export class AppError extends Error {
  public statusCode: number;
  public code: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, code: number = 5000) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// 常用错误类型
export class ValidationError extends AppError {
  constructor(message: string = '参数验证失败') {
    super(message, 400, 4000);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = '未授权访问') {
    super(message, 401, 4010);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = '禁止访问') {
    super(message, 403, 4030);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = '资源不存在') {
    super(message, 404, 4040);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = '资源冲突') {
    super(message, 409, 4090);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message: string = '请求过于频繁') {
    super(message, 429, 4290);
  }
}

export class InternalServerError extends AppError {
  constructor(message: string = '服务器内部错误') {
    super(message, 500, 5000);
  }
}

// 全局错误处理中间件
export const errorHandler = (
  error: Error,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  let appError: AppError;

  // 如果已经是 AppError，直接使用
  if (error instanceof AppError) {
    appError = error;
  } else {
    // 处理各种类型的错误
    if (error.name === 'ValidationError') {
      appError = new ValidationError(error.message);
    } else if (error.name === 'JsonWebTokenError') {
      appError = new UnauthorizedError('无效的访问令牌');
    } else if (error.name === 'TokenExpiredError') {
      appError = new UnauthorizedError('访问令牌已过期');
    } else if (error.name === 'MulterError') {
      appError = new ValidationError('文件上传失败: ' + error.message);
    } else if (error.message?.includes('duplicate key')) {
      appError = new ConflictError('数据已存在');
    } else if (error.message?.includes('foreign key')) {
      appError = new ValidationError('关联数据不存在');
    } else {
      // 未知错误
      appError = new InternalServerError('服务器内部错误');
    }
  }

  // 记录错误日志
  if (appError.statusCode >= 500) {
    logger.error('Server Error:', {
      error: {
        name: error.name,
        message: error.message,
        stack: error.stack,
      },
      request: {
        method: req.method,
        url: req.url,
        headers: req.headers,
        body: req.body,
        params: req.params,
        query: req.query,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
      },
      timestamp: new Date().toISOString(),
    });
  } else {
    logger.warn('Client Error:', {
      error: error.message,
      statusCode: appError.statusCode,
      url: req.url,
      method: req.method,
      ip: req.ip,
      timestamp: new Date().toISOString(),
    });
  }

  // 返回错误响应
  const response: ApiResponse = {
    code: appError.code,
    message: appError.message,
    data: null,
  };

  // 开发环境返回错误堆栈
  if (process.env.NODE_ENV === 'development') {
    (response as any).stack = error.stack;
    (response as any).details = error;
  }

  res.status(appError.statusCode).json(response);
};

// 404 处理中间件
export const notFoundHandler = (req: Request, res: Response, next: NextFunction) => {
  const error = new NotFoundError(`路径 ${req.originalUrl} 不存在`);
  next(error);
};

// 异步错误捕获装饰器
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 成功响应工具函数
export const sendSuccess = <T>(
  res: Response,
  data: T = null as T,
  message: string = 'success',
  code: number = 0
) => {
  const response: ApiResponse<T> = {
    code,
    message,
    data,
  };
  
  res.json(response);
};

// 分页响应工具函数
export const sendPaginatedResponse = <T>(
  res: Response,
  data: T[],
  total: number,
  page: number,
  pageSize: number,
  message: string = 'success'
) => {
  const response = {
    code: 0,
    message,
    data: {
      items: data,
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
        hasNext: page * pageSize < total,
        hasPrev: page > 1,
      },
    },
  };
  
  res.json(response);
};

export default {
  errorHandler,
  notFoundHandler,
  asyncHandler,
  sendSuccess,
  sendPaginatedResponse,
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  TooManyRequestsError,
  InternalServerError,
};