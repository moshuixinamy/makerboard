import { Request, Response, NextFunction } from 'express';

// =======================================================
// 异步处理器工具
// 用于包装异步路由处理器，自动捕获异常并传递给错误处理中间件
// =======================================================

export type AsyncRequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;

export const asyncHandler = (fn: AsyncRequestHandler) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export default asyncHandler;