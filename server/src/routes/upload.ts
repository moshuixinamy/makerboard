import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import {
  upload,
  uploadSingleImage,
  uploadMultipleImages,
  deleteImage,
  deleteMultipleImages,
  getImageInfo,
  generateSignedUrl
} from '../controllers/uploadController';

const router = Router();

// 所有上传接口都需要认证
router.use(authenticate);

// =======================================================
// 图片上传接口
// =======================================================

// 上传单个图片
router.post('/image', upload.single('file'), asyncHandler(uploadSingleImage));

// 上传多个图片
router.post('/images', upload.array('files', 5), asyncHandler(uploadMultipleImages));

// =======================================================
// 图片管理接口
// =======================================================

// 删除单个图片
router.delete('/image/:filename', asyncHandler(deleteImage));

// 批量删除图片
router.delete('/images', asyncHandler(deleteMultipleImages));

// 获取图片信息
router.get('/image/:filename/info', asyncHandler(getImageInfo));

// 生成图片签名URL（用于私有访问）
router.get('/image/:filename/signed-url', asyncHandler(generateSignedUrl));

export default router;