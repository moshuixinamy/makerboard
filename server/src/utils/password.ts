import bcrypt from 'bcryptjs';
import { logger } from './logger';

// 密码工具类
export class PasswordUtils {
  private static readonly saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS || '10');

  // 密码强度验证
  static validatePassword(password: string): { isValid: boolean; message?: string } {
    // 密码长度检查 (6-8位)
    if (password.length < 6 || password.length > 8) {
      return {
        isValid: false,
        message: '密码长度必须在6-8位之间',
      };
    }

    // 必须包含数字和字母
    const hasNumber = /\d/.test(password);
    const hasLetter = /[a-zA-Z]/.test(password);

    if (!hasNumber || !hasLetter) {
      return {
        isValid: false,
        message: '密码必须包含数字和字母',
      };
    }

    // 不允许纯数字或纯字母
    if (/^\d+$/.test(password) || /^[a-zA-Z]+$/.test(password)) {
      return {
        isValid: false,
        message: '密码不能为纯数字或纯字母',
      };
    }

    // 不允许常见弱密码
    const weakPasswords = [
      '123456', '123456789', 'password', '12345678',
      'qwerty', '123123', '111111', '1234567',
      'abc123', 'password1', 'admin123', '654321'
    ];

    if (weakPasswords.includes(password.toLowerCase())) {
      return {
        isValid: false,
        message: '密码过于简单，请使用更安全的密码',
      };
    }

    return { isValid: true };
  }

  // 加密密码
  static async hashPassword(password: string): Promise<string> {
    try {
      // 先验证密码强度
      const validation = this.validatePassword(password);
      if (!validation.isValid) {
        throw new Error(validation.message);
      }

      const salt = await bcrypt.genSalt(this.saltRounds);
      const hashedPassword = await bcrypt.hash(password, salt);
      
      logger.debug('Password hashed successfully');
      return hashedPassword;
    } catch (error) {
      logger.error('Password hashing failed:', error);
      throw error;
    }
  }

  // 验证密码
  static async comparePassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
    try {
      const isMatch = await bcrypt.compare(plainPassword, hashedPassword);
      logger.debug(`Password comparison result: ${isMatch}`);
      return isMatch;
    } catch (error) {
      logger.error('Password comparison failed:', error);
      return false;
    }
  }

  // 生成随机密码
  static generateRandomPassword(length: number = 8): string {
    const numbers = '0123456789';
    const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const allChars = numbers + letters;

    let result = '';
    
    // 确保至少有一个数字和一个字母
    result += numbers[Math.floor(Math.random() * numbers.length)];
    result += letters[Math.floor(Math.random() * letters.length)];
    
    // 填充剩余位数
    for (let i = 2; i < length; i++) {
      result += allChars[Math.floor(Math.random() * allChars.length)];
    }
    
    // 打乱字符顺序
    return result.split('').sort(() => 0.5 - Math.random()).join('');
  }

  // 检查密码是否需要更新（基于哈希强度）
  static async needsRehash(hashedPassword: string): Promise<boolean> {
    try {
      // 检查当前哈希是否使用了正确的 saltRounds
      return bcrypt.getRounds(hashedPassword) < this.saltRounds;
    } catch (error) {
      logger.error('Password rehash check failed:', error);
      return true; // 如果检查失败，建议重新哈希
    }
  }

  // 生成密码重置码（6位数字）
  static generateResetCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }
}

export default PasswordUtils;