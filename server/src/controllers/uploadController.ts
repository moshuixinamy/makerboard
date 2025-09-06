import { Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../middleware/errorHandler';
import { ossService } from '../services/ossService';
import { logger } from '../utils/logger';


// =======================================================
// Multer 配置
// =======================================================

// 内存存储配置
const storage = multer.memoryStorage();

// 文件过滤器
const fileFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  // 允许的图片类型
  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/bmp'
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`不支持的文件类型: ${file.mimetype}`));
  }
};

// Multer 实例
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 5, // 最多5个文件
  }
});

// =======================================================
// 上传控制器
// =======================================================

// 上传单个图片
export const uploadSingleImage = async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      throw new AppError('没有上传文件', 400);
    }

    // 检查 OSS 服务是否可用
    if (!ossService) {
      throw new AppError('图片上传服务暂时不可用', 503);
    }

    // 获取上传类型
    const uploadType = (req.body.type as 'avatar' | 'product' | 'other') || 'other';

    // 记录上传请求
    logger.info('Single image upload request:', {
      userId: req.user?.id,
      filename: req.file.originalname,
      size: req.file.size,
      type: uploadType
    });

    // 上传到 OSS
    const result = await ossService.uploadFile(req.file, uploadType);

    if (!result.success) {
      throw new AppError(result.error || '上传失败', 500);
    }

    res.json({
      code: 0,
      message: '图片上传成功',
      data: {
        url: result.url,
        filename: result.filename,
        originalName: req.file.originalname,
        size: req.file.size,
        type: uploadType
      }
    });

  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    
    logger.error('Single image upload failed:', error);
    
    if (error instanceof Error && error.message.includes('不支持的文件类型')) {
      throw new AppError(error.message, 400);
    }
    
    throw new AppError('图片上传失败', 500);
  }
};

// 上传多个图片
export const uploadMultipleImages = async (req: Request, res: Response) => {
  try {
    if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
      throw new AppError('没有上传文件', 400);
    }

    // 检查 OSS 服务是否可用
    if (!ossService) {
      throw new AppError('图片上传服务暂时不可用', 503);
    }

    const files = req.files as Express.Multer.File[];
    const uploadType = (req.body.type as 'avatar' | 'product' | 'other') || 'other';

    // 记录批量上传请求
    logger.info('Multiple images upload request:', {
      userId: req.user?.id,
      fileCount: files.length,
      totalSize: files.reduce((sum, file) => sum + file.size, 0),
      type: uploadType
    });

    // 批量上传到 OSS
    const result = await ossService.uploadFiles(files, uploadType);

    // 整理返回数据
    const uploadedFiles = result.results
      .map((uploadResult, index) => ({
        success: uploadResult.success,
        url: uploadResult.url,
        filename: uploadResult.filename,
        originalName: files[index].originalname,
        size: files[index].size,
        error: uploadResult.error,
        type: uploadType
      }));

    res.json({
      code: result.success ? 0 : 1,
      message: result.success 
        ? '所有图片上传成功' 
        : `${result.successCount}个成功，${result.failedCount}个失败`,
      data: {
        files: uploadedFiles,
        summary: {
          total: files.length,
          successCount: result.successCount,
          failedCount: result.failedCount,
          success: result.success
        }
      }
    });

  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    
    logger.error('Multiple images upload failed:', error);
    
    if (error instanceof Error && error.message.includes('不支持的文件类型')) {
      throw new AppError(error.message, 400);
    }
    
    throw new AppError('图片上传失败', 500);
  }
};

// 删除图片
export const deleteImage = async (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    
    if (!filename) {
      throw new AppError('缺少文件名参数', 400);
    }

    // 检查 OSS 服务是否可用
    if (!ossService) {
      throw new AppError('图片删除服务暂时不可用', 503);
    }

    // 记录删除请求
    logger.info('Image delete request:', {
      userId: req.user?.id,
      filename
    });

    // 从 OSS 删除文件
    const result = await ossService.deleteFile(filename);

    if (!result.success) {
      throw new AppError(result.error || '删除失败', 500);
    }

    res.json({
      code: 0,
      message: '图片删除成功',
      data: {
        filename,
        deleted: true
      }
    });

  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    
    logger.error('Image delete failed:', error);
    throw new AppError('图片删除失败', 500);
  }
};

// 批量删除图片
export const deleteMultipleImages = async (req: Request, res: Response) => {
  try {
    const { filenames } = req.body;

    if (!filenames || !Array.isArray(filenames) || filenames.length === 0) {
      throw new AppError('缺少文件名列表', 400);
    }

    // 检查 OSS 服务是否可用
    if (!ossService) {
      throw new AppError('图片删除服务暂时不可用', 503);
    }

    // 记录批量删除请求
    logger.info('Multiple images delete request:', {
      userId: req.user?.id,
      fileCount: filenames.length
    });

    // 批量删除文件
    const result = await ossService.deleteFiles(filenames);

    res.json({
      code: result.success ? 0 : 1,
      message: result.success 
        ? '所有图片删除成功' 
        : `${result.successCount}个成功，${result.failedCount}个失败`,
      data: {
        summary: {
          total: filenames.length,
          successCount: result.successCount,
          failedCount: result.failedCount,
          success: result.success
        },
        errors: result.errors
      }
    });

  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    
    logger.error('Multiple images delete failed:', error);
    throw new AppError('批量删除图片失败', 500);
  }
};

// 获取图片信息
export const getImageInfo = async (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    
    if (!filename) {
      throw new AppError('缺少文件名参数', 400);
    }

    // 检查 OSS 服务是否可用
    if (!ossService) {
      throw new AppError('图片服务暂时不可用', 503);
    }

    // 获取文件信息
    const result = await ossService.getFileInfo(filename);

    if (!result.success) {
      throw new AppError(result.error || '获取文件信息失败', 404);
    }

    res.json({
      code: 0,
      message: '获取图片信息成功',
      data: {
        filename,
        ...result.info
      }
    });

  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    
    logger.error('Get image info failed:', error);
    throw new AppError('获取图片信息失败', 500);
  }
};

// 生成签名URL（用于私有访问）
export const generateSignedUrl = async (req: Request, res: Response) => {
  try {
    const { filename } = req.params;
    const { expires = 3600 } = req.query; // 默认1小时过期
    
    if (!filename) {
      throw new AppError('缺少文件名参数', 400);
    }

    // 检查 OSS 服务是否可用
    if (!ossService) {
      throw new AppError('图片服务暂时不可用', 503);
    }

    const expireSeconds = parseInt(expires as string) || 3600;

    // 生成签名URL
    const result = await ossService.generateSignedUrl(filename, expireSeconds);

    if (!result.success) {
      throw new AppError(result.error || '生成签名URL失败', 500);
    }

    res.json({
      code: 0,
      message: '生成签名URL成功',
      data: {
        filename,
        signedUrl: result.url,
        expires: expireSeconds,
        expiresAt: new Date(Date.now() + expireSeconds * 1000).toISOString()
      }
    });

  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    
    logger.error('Generate signed URL failed:', error);
    throw new AppError('生成签名URL失败', 500);
  }
};