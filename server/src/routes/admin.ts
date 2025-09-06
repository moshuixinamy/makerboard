import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth';
import {
  getSystemStats,
  getUsers,
  updateUser,
  deleteUser,
  getProductsForAdmin,
  updateProductStatus,
  deleteProduct,
  getCommentsForAdmin,
  deleteComment,
  getSystemSettings,
  updateSystemSettings
} from '../controllers/adminController';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

// =======================================================
// 管理员路由
// 所有路由都需要管理员权限
// =======================================================

// 应用认证和管理员权限中间件
router.use(authenticate);
router.use(requireAdmin);

// =======================================================
// 系统统计
// =======================================================

// 获取系统统计信息
router.get('/stats', asyncHandler(getSystemStats));

// =======================================================
// 用户管理
// =======================================================

// 获取用户列表
router.get('/users', asyncHandler(getUsers));

// 更新用户信息
router.put('/users/:id', asyncHandler(updateUser));

// 删除用户
router.delete('/users/:id', asyncHandler(deleteUser));

// =======================================================
// 产品管理
// =======================================================

// 获取产品管理列表
router.get('/products', asyncHandler(getProductsForAdmin));

// 更新产品状态（审核）
router.put('/products/:id/status', asyncHandler(updateProductStatus));

// 删除产品
router.delete('/products/:id', asyncHandler(deleteProduct));

// =======================================================
// 评论管理
// =======================================================

// 获取评论管理列表
router.get('/comments', asyncHandler(getCommentsForAdmin));

// 删除评论
router.delete('/comments/:id', asyncHandler(deleteComment));

// =======================================================
// 系统设置
// =======================================================

// 获取系统设置
router.get('/settings', asyncHandler(getSystemSettings));

// 更新系统设置
router.put('/settings', asyncHandler(updateSystemSettings));

export default router;