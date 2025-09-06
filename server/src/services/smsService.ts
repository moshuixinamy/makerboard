import Dysmsapi20170525, * as $Dysmsapi20170525 from '@alicloud/dysmsapi20170525';
import * as $OpenApi from '@alicloud/openapi-client';
import * as $Util from '@alicloud/tea-util';
import { logger } from '@/utils/logger';
import { redisUtils } from '@/utils/database';

// 短信服务配置
interface SmsConfig {
  accessKeyId: string;
  accessKeySecret: string;
  signName: string;
  templateCode: string;
  endpoint?: string;
}

// 验证码类型
export type VerificationCodeType = 'register' | 'login' | 'forgot_password';

// 短信服务类
export class SmsService {
  private client: Dysmsapi20170525;
  private config: SmsConfig;

  constructor() {
    this.config = {
      accessKeyId: process.env.ALIYUN_SMS_ACCESS_KEY_ID!,
      accessKeySecret: process.env.ALIYUN_SMS_ACCESS_KEY_SECRET!,
      signName: process.env.ALIYUN_SMS_SIGN_NAME || 'MakerBoard',
      templateCode: process.env.ALIYUN_SMS_TEMPLATE_CODE!,
      endpoint: 'dysmsapi.aliyuncs.com',
    };

    // 初始化阿里云短信客户端
    const config = new $OpenApi.Config({
      accessKeyId: this.config.accessKeyId,
      accessKeySecret: this.config.accessKeySecret,
    });
    config.endpoint = this.config.endpoint;
    
    this.client = new Dysmsapi20170525(config);
  }

  // 生成验证码
  private generateVerificationCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  // 获取验证码缓存键
  private getCodeCacheKey(phone: string, type: VerificationCodeType): string {
    return `sms:${type}:${phone}`;
  }

  // 获取发送频率限制键
  private getRateLimitKey(phone: string): string {
    return `sms:rate_limit:${phone}`;
  }

  // 检查发送频率限制
  async checkRateLimit(phone: string): Promise<{ allowed: boolean; remaining?: number }> {
    const key = this.getRateLimitKey(phone);
    const count = await redisUtils.get<number>(key) || 0;
    const maxSmsPerHour = 10; // 每小时最多发送10条

    if (count >= maxSmsPerHour) {
      const ttl = await redisUtils.ttl(key);
      return {
        allowed: false,
        remaining: ttl > 0 ? ttl : 0,
      };
    }

    return { allowed: true };
  }

  // 发送验证码
  async sendVerificationCode(
    phone: string,
    type: VerificationCodeType
  ): Promise<{ success: boolean; code?: string; message: string }> {
    try {
      // 验证手机号格式
      if (!this.isValidPhone(phone)) {
        return {
          success: false,
          message: '手机号格式不正确',
        };
      }

      // 检查发送频率限制
      const rateLimit = await this.checkRateLimit(phone);
      if (!rateLimit.allowed) {
        return {
          success: false,
          message: `发送过于频繁，请等待 ${Math.ceil((rateLimit.remaining || 0) / 60)} 分钟后重试`,
        };
      }

      // 检查是否已发送未过期的验证码
      const cacheKey = this.getCodeCacheKey(phone, type);
      const existingCode = await redisUtils.get<string>(cacheKey);
      if (existingCode) {
        const ttl = await redisUtils.ttl(cacheKey);
        return {
          success: false,
          message: `验证码已发送，请等待 ${Math.ceil(ttl / 60)} 分钟后重试`,
        };
      }

      // 生成验证码
      const code = this.generateVerificationCode();

      // 开发环境直接返回验证码，不实际发送短信
      if (process.env.NODE_ENV === 'development') {
        // 存储验证码到缓存
        await redisUtils.set(cacheKey, code, 300); // 5分钟有效期
        
        // 更新发送频率计数
        const rateLimitKey = this.getRateLimitKey(phone);
        await redisUtils.incrWithExpire(rateLimitKey, 3600); // 1小时过期

        logger.info(`Development SMS code for ${phone}: ${code}`);
        return {
          success: true,
          code, // 开发环境返回验证码
          message: '验证码发送成功（开发环境）',
        };
      }

      // 生产环境发送真实短信
      const templateParam = JSON.stringify({ code });
      
      const sendSmsRequest = new $Dysmsapi20170525.SendSmsRequest({
        phoneNumbers: phone,
        signName: this.config.signName,
        templateCode: this.config.templateCode,
        templateParam,
      });

      const runtime = new $Util.RuntimeOptions({});
      const response = await this.client.sendSmsWithOptions(sendSmsRequest, runtime);

      if (response.body.code === 'OK') {
        // 存储验证码到缓存
        await redisUtils.set(cacheKey, code, 300); // 5分钟有效期
        
        // 更新发送频率计数
        const rateLimitKey = this.getRateLimitKey(phone);
        await redisUtils.incrWithExpire(rateLimitKey, 3600); // 1小时过期

        logger.info(`SMS sent successfully to ${phone}`);
        return {
          success: true,
          message: '验证码发送成功',
        };
      } else {
        logger.error('SMS send failed:', response.body);
        return {
          success: false,
          message: '验证码发送失败，请稍后重试',
        };
      }

    } catch (error) {
      logger.error('SMS service error:', error);
      return {
        success: false,
        message: '验证码发送失败，请稍后重试',
      };
    }
  }

  // 验证验证码
  async verifyCode(
    phone: string,
    code: string,
    type: VerificationCodeType
  ): Promise<{ valid: boolean; message: string }> {
    try {
      const cacheKey = this.getCodeCacheKey(phone, type);
      const storedCode = await redisUtils.get<string>(cacheKey);

      if (!storedCode) {
        return {
          valid: false,
          message: '验证码不存在或已过期',
        };
      }

      if (storedCode !== code) {
        logger.warn(`Invalid SMS code attempt for ${phone}`);
        return {
          valid: false,
          message: '验证码不正确',
        };
      }

      // 验证成功后删除验证码
      await redisUtils.del(cacheKey);

      logger.info(`SMS code verified successfully for ${phone}`);
      return {
        valid: true,
        message: '验证码验证成功',
      };

    } catch (error) {
      logger.error('SMS verification error:', error);
      return {
        valid: false,
        message: '验证码验证失败',
      };
    }
  }

  // 验证手机号格式
  private isValidPhone(phone: string): boolean {
    // 中国大陆手机号正则
    const phoneRegex = /^1[3-9]\d{9}$/;
    return phoneRegex.test(phone);
  }

  // 清理过期验证码（定时任务调用）
  async cleanExpiredCodes(): Promise<number> {
    try {
      // 这个方法由定时任务调用，Redis 的 TTL 会自动处理过期数据
      // 这里可以添加额外的清理逻辑
      logger.info('SMS code cleanup completed');
      return 0;
    } catch (error) {
      logger.error('SMS code cleanup failed:', error);
      return 0;
    }
  }

  // 获取短信发送统计
  async getSmsStats(phone: string): Promise<{
    dailyCount: number;
    hourlyCount: number;
    canSend: boolean;
  }> {
    try {
      const hourlyKey = this.getRateLimitKey(phone);
      const dailyKey = `sms:daily:${phone}`;
      
      const hourlyCount = await redisUtils.get<number>(hourlyKey) || 0;
      const dailyCount = await redisUtils.get<number>(dailyKey) || 0;
      
      const canSend = hourlyCount < 10 && dailyCount < 20; // 每小时10条，每天20条
      
      return {
        dailyCount,
        hourlyCount,
        canSend,
      };
    } catch (error) {
      logger.error('Get SMS stats failed:', error);
      return {
        dailyCount: 0,
        hourlyCount: 0,
        canSend: false,
      };
    }
  }
}

// 创建单例实例
export const smsService = new SmsService();
export default smsService;