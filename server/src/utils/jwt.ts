import jwt from 'jsonwebtoken';
import { logger } from './logger';
import { UnauthorizedError } from '@/middleware/errorHandler';

// JWT 载荷类型
export interface JwtPayload {
  userId: number;
  phone: string;
  isSystemAdmin?: boolean;
  iat?: number;
  exp?: number;
}

// JWT 工具类
export class JwtUtils {
  private static readonly secret = (() => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET environment variable is required');
    }
    return secret;
  })();
  private static readonly expiresIn: string = process.env.JWT_EXPIRES_IN || '7d';

  // 生成 Access Token
  static generateAccessToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    try {
      return jwt.sign(payload, this.secret, {
        expiresIn: this.expiresIn,
        issuer: 'makerboard',
        audience: 'makerboard-users',
      } as jwt.SignOptions);
    } catch (error) {
      logger.error('Failed to generate access token:', error);
      throw new Error('Token generation failed');
    }
  }

  // 生成 Refresh Token（有效期更长）
  static generateRefreshToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    try {
      return jwt.sign(payload, this.secret, {
        expiresIn: '30d', // 30天
        issuer: 'makerboard',
        audience: 'makerboard-refresh',
      } as jwt.SignOptions);
    } catch (error) {
      logger.error('Failed to generate refresh token:', error);
      throw new Error('Refresh token generation failed');
    }
  }

  // 验证并解析 Token
  static verifyToken(token: string): JwtPayload {
    try {
      const decoded = jwt.verify(token, this.secret) as JwtPayload;
      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('访问令牌已过期');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError('无效的访问令牌');
      } else {
        logger.error('Token verification failed:', error);
        throw new UnauthorizedError('令牌验证失败');
      }
    }
  }

  // 解析 Token（不验证签名）
  static decodeToken(token: string): JwtPayload | null {
    try {
      return jwt.decode(token) as JwtPayload;
    } catch (error) {
      logger.error('Token decode failed:', error);
      return null;
    }
  }

  // 检查 Token 是否即将过期（1小时内）
  static isTokenExpiringSoon(token: string): boolean {
    try {
      const decoded = this.decodeToken(token);
      if (!decoded || !decoded.exp) return true;
      
      const expirationTime = decoded.exp * 1000; // 转换为毫秒
      const currentTime = Date.now();
      const timeUntilExpiration = expirationTime - currentTime;
      
      // 如果1小时内过期，返回 true
      return timeUntilExpiration < 60 * 60 * 1000;
    } catch (error) {
      return true;
    }
  }

  // 生成密码重置 Token（短期有效）
  static generatePasswordResetToken(userId: number): string {
    try {
      return jwt.sign(
        { userId, type: 'password_reset' },
        this.secret,
        {
          expiresIn: '30m', // 30分钟
          issuer: 'makerboard',
          audience: 'makerboard-reset',
        } as jwt.SignOptions
      );
    } catch (error) {
      logger.error('Failed to generate password reset token:', error);
      throw new Error('Reset token generation failed');
    }
  }

  // 验证密码重置 Token
  static verifyPasswordResetToken(token: string): { userId: number } {
    try {
      const decoded = jwt.verify(token, this.secret) as any;
      
      if (decoded.type !== 'password_reset') {
        throw new UnauthorizedError('无效的重置令牌');
      }
      
      return { userId: decoded.userId };
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedError('重置令牌已过期');
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedError('无效的重置令牌');
      } else {
        throw error;
      }
    }
  }
}

export default JwtUtils;