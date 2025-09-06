import OSS from 'ali-oss';
import { v4 as uuidv4 } from 'uuid';
import path from 'path';
import { logger } from '../utils/logger';

// =======================================================
// 阿里云 OSS 服务
// =======================================================

// OSS 配置
const ossConfig = {
  region: process.env.OSS_REGION || 'oss-cn-hangzhou',
  accessKeyId: process.env.OSS_ACCESS_KEY_ID || '',
  accessKeySecret: process.env.OSS_ACCESS_KEY_SECRET || '',
  bucket: process.env.OSS_BUCKET_NAME || '',
  endpoint: process.env.OSS_ENDPOINT,
  internal: process.env.OSS_INTERNAL === 'true', // 是否使用内网端点
  secure: process.env.OSS_SECURE !== 'false', // 是否使用 HTTPS
  cname: process.env.OSS_CNAME === 'true', // 是否使用自定义域名
};

// 创建 OSS 客户端
let ossClient: OSS | null = null;

try {
  if (ossConfig.accessKeyId && ossConfig.accessKeySecret && ossConfig.bucket) {
    ossClient = new OSS(ossConfig);
    logger.info('OSS client initialized successfully');
  } else {
    logger.warn('OSS configuration incomplete, upload service disabled');
  }
} catch (error) {
  logger.error('Failed to initialize OSS client:', error);
}

// =======================================================
// 文件上传相关类型和常量
// =======================================================

// 支持的图片格式
const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/jpg', 
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp'
];

// 最大文件大小 (10MB)
const MAX_FILE_SIZE = 10 * 1024 * 1024;

// 上传结果类型
interface UploadResult {
  success: boolean;
  url?: string;
  filename?: string;
  error?: string;
}

// 批量上传结果类型
interface BatchUploadResult {
  success: boolean;
  results: UploadResult[];
  failedCount: number;
  successCount: number;
}

// =======================================================
// 工具函数
// =======================================================

// 生成唯一文件名
function generateUniqueFilename(originalName: string): string {
  const ext = path.extname(originalName).toLowerCase();
  const uuid = uuidv4();
  const timestamp = Date.now();
  return `${timestamp}_${uuid}${ext}`;
}

// 获取文件夹路径（按日期组织）
function getUploadPath(type: 'avatar' | 'product' | 'other' = 'other'): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  
  return `${type}/${year}/${month}/${day}`;
}

// 验证文件类型和大小
function validateFile(file: Express.Multer.File): { valid: boolean; error?: string } {
  // 检查文件类型
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    return {
      valid: false,
      error: `不支持的文件类型: ${file.mimetype}。支持的类型: ${ALLOWED_IMAGE_TYPES.join(', ')}`
    };
  }

  // 检查文件大小
  if (file.size > MAX_FILE_SIZE) {
    return {
      valid: false,
      error: `文件太大: ${(file.size / 1024 / 1024).toFixed(2)}MB。最大允许: ${MAX_FILE_SIZE / 1024 / 1024}MB`
    };
  }

  return { valid: true };
}

// =======================================================
// OSS 上传服务
// =======================================================

class OSSService {
  private client: OSS;

  constructor() {
    if (!ossClient) {
      throw new Error('OSS client not initialized');
    }
    this.client = ossClient;
  }

  // 上传单个文件
  async uploadFile(
    file: Express.Multer.File, 
    type: 'avatar' | 'product' | 'other' = 'other'
  ): Promise<UploadResult> {
    try {
      // 验证文件
      const validation = validateFile(file);
      if (!validation.valid) {
        return {
          success: false,
          error: validation.error
        };
      }

      // 生成文件路径和名称
      const folderPath = getUploadPath(type);
      const filename = generateUniqueFilename(file.originalname);
      const objectKey = `${folderPath}/${filename}`;

      logger.info('Uploading file to OSS:', {
        filename: file.originalname,
        objectKey,
        size: file.size,
        mimetype: file.mimetype
      });

      // 上传到 OSS
      const result = await this.client.put(objectKey, file.buffer, {
        headers: {
          'Content-Type': file.mimetype,
          'Cache-Control': 'max-age=31536000', // 1年缓存
        },
        meta: {
          originalName: file.originalname,
          uploadTime: new Date().toISOString(),
        } as unknown as OSS.UserMeta
      });

      // 构建访问URL
      let url = result.url;
      
      // 如果使用自定义域名
      if (ossConfig.cname && process.env.OSS_CUSTOM_DOMAIN) {
        url = result.url.replace(result.url.split('/')[2], process.env.OSS_CUSTOM_DOMAIN);
      }

      // 确保使用HTTPS
      if (ossConfig.secure && url.startsWith('http://')) {
        url = url.replace('http://', 'https://');
      }

      logger.info('File uploaded successfully:', {
        objectKey,
        url,
        size: file.size
      });

      return {
        success: true,
        url,
        filename: objectKey
      };

    } catch (error) {
      logger.error('Failed to upload file to OSS:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '上传失败'
      };
    }
  }

  // 批量上传文件
  async uploadFiles(
    files: Express.Multer.File[],
    type: 'avatar' | 'product' | 'other' = 'other'
  ): Promise<BatchUploadResult> {
    const results: UploadResult[] = [];
    let successCount = 0;
    let failedCount = 0;

    // 并发上传文件（限制并发数为3）
    const batchSize = 3;
    for (let i = 0; i < files.length; i += batchSize) {
      const batch = files.slice(i, i + batchSize);
      const batchPromises = batch.map(file => this.uploadFile(file, type));
      const batchResults = await Promise.all(batchPromises);
      
      results.push(...batchResults);
      
      // 统计结果
      batchResults.forEach(result => {
        if (result.success) {
          successCount++;
        } else {
          failedCount++;
        }
      });
    }

    return {
      success: failedCount === 0,
      results,
      successCount,
      failedCount
    };
  }

  // 删除文件
  async deleteFile(objectKey: string): Promise<{ success: boolean; error?: string }> {
    try {
      await this.client.delete(objectKey);
      
      logger.info('File deleted successfully:', { objectKey });
      
      return { success: true };
    } catch (error) {
      logger.error('Failed to delete file from OSS:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '删除失败'
      };
    }
  }

  // 批量删除文件
  async deleteFiles(objectKeys: string[]): Promise<{
    success: boolean;
    successCount: number;
    failedCount: number;
    errors: Array<{ key: string; error: string }>;
  }> {
    const errors: Array<{ key: string; error: string }> = [];
    let successCount = 0;

    try {
      // 使用 OSS 批量删除 API
      const result = await this.client.deleteMulti(objectKeys);
      
      // 检查删除结果
      if (result.deleted) {
        successCount = result.deleted.length;
      }
      
      // 记录删除失败的文件
      if (result.deleted && result.deleted.length < objectKeys.length) {
        const deletedKeys = result.deleted.map((item: any) => item.Key);
        const failedKeys = objectKeys.filter(key => !deletedKeys.includes(key));
        failedKeys.forEach(key => {
          errors.push({ key, error: '删除失败' });
        });
      }

      logger.info('Batch delete completed:', {
        total: objectKeys.length,
        success: successCount,
        failed: errors.length
      });

    } catch (error) {
      logger.error('Failed to batch delete files:', error);
      // 如果批量删除失败，标记所有文件删除失败
      objectKeys.forEach(key => {
        errors.push({ 
          key, 
          error: error instanceof Error ? error.message : '删除失败' 
        });
      });
    }

    return {
      success: errors.length === 0,
      successCount,
      failedCount: errors.length,
      errors
    };
  }

  // 生成签名URL（用于私有文件访问）
  async generateSignedUrl(
    objectKey: string, 
    expireSeconds: number = 3600
  ): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
      const url = this.client.signatureUrl(objectKey, {
        expires: expireSeconds,
        method: 'GET'
      });

      return {
        success: true,
        url
      };
    } catch (error) {
      logger.error('Failed to generate signed URL:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : '生成签名URL失败'
      };
    }
  }

  // 检查文件是否存在
  async fileExists(objectKey: string): Promise<boolean> {
    try {
      await this.client.head(objectKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  // 获取文件信息
  async getFileInfo(objectKey: string): Promise<{
    success: boolean;
    info?: {
      size: number;
      lastModified: Date;
      contentType: string;
      etag: string;
    };
    error?: string;
  }> {
    try {
      const result = await this.client.head(objectKey);
      
      const headers = result.res.headers as Record<string, any>;
      return {
        success: true,
        info: {
          size: parseInt(headers['content-length'] || '0'),
          lastModified: new Date(headers['last-modified'] || ''),
          contentType: headers['content-type'] || '',
          etag: headers['etag'] || ''
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : '获取文件信息失败'
      };
    }
  }
}

// =======================================================
// 导出服务实例
// =======================================================

let ossService: OSSService | null = null;

try {
  if (ossClient) {
    ossService = new OSSService();
  }
} catch (error) {
  logger.error('Failed to create OSSService instance:', error);
}

export { OSSService, ossService };
export default ossService;