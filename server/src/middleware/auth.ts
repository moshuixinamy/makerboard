import { Request, Response, NextFunction } from 'express';
import JwtUtils, { JwtPayload } from '@/utils/jwt';
import UserModel from '@/models/User';
import { UnauthorizedError, ForbiddenError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';
import { redisUtils } from '@/utils/database';

// 扩展 Request 类型，添加用户信息
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload & {
        id: number;
      };
    }
  }
}

// 认证中间件
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('缺少访问令牌');
    }

    const token = authHeader.substring(7);
    
    // 检查 token 是否在黑名单中
    const isBlacklisted = await redisUtils.exists(`blacklist:${token}`);
    if (isBlacklisted) {
      throw new UnauthorizedError('访问令牌已失效');
    }

    // 验证 JWT token
    const decoded = JwtUtils.verifyToken(token);
    
    // 验证用户是否存在且状态正常
    const user = await UserModel.findById(decoded.userId);
    if (!user) {
      throw new UnauthorizedError('用户不存在');
    }

    if (user.status === 'blocked') {
      throw new ForbiddenError('账号已被封禁');
    }

    if (user.status === 'deleted') {
      throw new UnauthorizedError('账号已被删除');
    }

    // 将用户信息附加到请求对象
    req.user = {
      ...decoded,
      id: decoded.userId,
    };

    next();
  } catch (error) {
    next(error);
  }
};

// 可选认证中间件（允许匿名访问）
export const optionalAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      // 没有 token，继续执行，但 req.user 为 undefined
      return next();
    }

    const token = authHeader.substring(7);
    
    // 检查 token 是否在黑名单中
    const isBlacklisted = await redisUtils.exists(`blacklist:${token}`);
    if (isBlacklisted) {
      return next();
    }

    try {
      // 验证 JWT token
      const decoded = JwtUtils.verifyToken(token);
      
      // 验证用户是否存在且状态正常
      const user = await UserModel.findById(decoded.userId);
      if (user && user.status === 'active') {
        req.user = {
          ...decoded,
          id: decoded.userId,
        };
      }
    } catch (tokenError) {
      // Token 验证失败，忽略错误，允许匿名访问
      logger.debug('Optional auth token validation failed:', tokenError);
    }

    next();
  } catch (error) {
    // 发生其他错误，记录但不阻止请求
    logger.warn('Optional auth middleware error:', error);
    next();
  }
};

// 管理员权限中间件
export const requireAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    if (!req.user) {
      throw new UnauthorizedError('需要登录');
    }

    // 检查是否为系统管理员
    if (!req.user.isSystemAdmin) {
      // 从数据库再次验证管理员状态
      const isAdmin = await UserModel.isAdmin(req.user.userId);
      if (!isAdmin) {
        throw new ForbiddenError('需要管理员权限');
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};

// 用户权限验证中间件（只能操作自己的资源）
export const requireOwnership = (resourceUserIdField: string = 'userId') => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('需要登录');
      }

      // 从请求参数或请求体中获取资源的用户ID
      const resourceUserId = req.params[resourceUserIdField] || 
                           req.body[resourceUserIdField] ||
                           req.query[resourceUserIdField];

      if (!resourceUserId) {
        throw new ForbiddenError('无法确定资源所有者');
      }

      // 检查是否为资源所有者或管理员
      if (req.user.userId !== parseInt(resourceUserId) && !req.user.isSystemAdmin) {
        throw new ForbiddenError('无权限操作此资源');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};

// 速率限制中间件
export const rateLimiter = (
  maxRequests: number = 100,
  windowMs: number = 15 * 60 * 1000, // 15分钟
  keyGenerator?: (req: Request) => string
) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // 生成限制键
      const key = keyGenerator ? keyGenerator(req) : `rate_limit:${req.ip}`;
      
      // 获取当前请求数
      const currentRequests = await redisUtils.incrWithExpire(key, windowMs / 1000);
      
      // 设置响应头
      res.set({
        'X-RateLimit-Limit': maxRequests.toString(),
        'X-RateLimit-Remaining': Math.max(0, maxRequests - currentRequests).toString(),
        'X-RateLimit-Reset': new Date(Date.now() + windowMs).toISOString(),
      });

      // 检查是否超过限制
      if (currentRequests > maxRequests) {
        throw new Error('请求过于频繁，请稍后再试');
      }

      next();
    } catch (error) {
      if (error instanceof Error && error.message.includes('请求过于频繁')) {
        res.status(429).json({
          code: 4290,
          message: error.message,
          data: null,
        });
      } else {
        next(error);
      }
    }
  };
};

// JWT Token 黑名单管理
export const tokenBlacklist = {
  // 将 token 加入黑名单
  async addToBlacklist(token: string, expiredAt?: Date): Promise<void> {
    try {
      const key = `blacklist:${token}`;
      const ttl = expiredAt ? Math.floor((expiredAt.getTime() - Date.now()) / 1000) : 86400; // 默认24小时
      
      if (ttl > 0) {
        await redisUtils.set(key, 'blacklisted', ttl);
      }
    } catch (error) {
      logger.error('Add token to blacklist failed:', error);
    }
  },

  // 检查 token 是否在黑名单中
  async isBlacklisted(token: string): Promise<boolean> {
    try {
      return await redisUtils.exists(`blacklist:${token}`);
    } catch (error) {
      logger.error('Check token blacklist failed:', error);
      return false;
    }
  },

  // 清理过期的黑名单记录（由 Redis TTL 自动处理）
  async cleanup(): Promise<void> {
    // Redis 会自动清理过期的键，这里可以添加额外的清理逻辑
    logger.debug('Token blacklist cleanup completed');
  },
};

// 刷新 token 中间件
export const refreshToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('缺少刷新令牌');
    }

    const token = authHeader.substring(7);
    
    // 验证刷新令牌
    const decoded = JwtUtils.verifyToken(token);
    
    // 验证用户状态
    const user = await UserModel.findById(decoded.userId);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedError('用户状态异常');
    }

    // 生成新的访问令牌
    const newToken = JwtUtils.generateAccessToken({
      userId: user.id,
      phone: user.phone,
      isSystemAdmin: user.is_system_admin,
    });

    // 将旧令牌加入黑名单
    await tokenBlacklist.addToBlacklist(token);

    res.json({
      code: 0,
      message: '令牌刷新成功',
      data: {
        accessToken: newToken,
        expiresIn: 7 * 24 * 60 * 60, // 7天（秒）
      },
    });
  } catch (error) {
    next(error);
  }
};

export default {
  authenticate,
  optionalAuth,
  requireAdmin,
  requireOwnership,
  rateLimiter,
  tokenBlacklist,
  refreshToken,
};