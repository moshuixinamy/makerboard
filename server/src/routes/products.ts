import express from 'express';
import { body, query, param, validationResult } from 'express-validator';
import productController from '@/controllers/productController';
import { authenticate, optionalAuth, rateLimiter } from '@/middleware/auth';
import { ValidationError } from '@/middleware/errorHandler';

const router = express.Router();

// 验证中间件
const validate = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(errors.array()[0].msg);
  }
  next();
};

// 产品创建限流（每小时最多5个）
const createRateLimit = rateLimiter(5, 60 * 60 * 1000, (req) => `create_product:${req.user?.userId}`);

// 产品更新限流（每小时最多20次）
const updateRateLimit = rateLimiter(20, 60 * 60 * 1000, (req) => `update_product:${req.user?.userId}`);

// =======================================================
// 公开接口（可选认证）
// =======================================================

// 获取产品列表
router.get('/',
  optionalAuth,
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码必须是正整数'),
    query('pageSize')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('页面大小必须在1-50之间'),
    query('category')
      .optional()
      .isLength({ min: 1, max: 50 })
      .withMessage('分类参数格式不正确'),
    query('search')
      .optional()
      .isLength({ min: 1, max: 100 })
      .trim()
      .withMessage('搜索关键词长度必须在1-100个字符之间'),
    query('sort')
      .optional()
      .isIn(['latest', 'popular', 'comments', 'clicks'])
      .withMessage('排序方式无效'),
    query('time_range')
      .optional()
      .isIn(['day', 'week', 'month', 'all'])
      .withMessage('时间范围无效'),
  ],
  validate,
  productController.getProducts
);

// 获取产品详情
router.get('/:id',
  optionalAuth,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
  ],
  validate,
  productController.getProduct
);

// 获取榜单
router.get('/ranking/list',
  optionalAuth,
  [
    query('type')
      .optional()
      .isIn(['daily', 'weekly', 'monthly'])
      .withMessage('榜单类型无效'),
    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('限制数量必须在1-100之间'),
  ],
  validate,
  productController.getRanking
);

// 获取热门产品
router.get('/trending/list',
  optionalAuth,
  [
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('限制数量必须在1-50之间'),
  ],
  validate,
  productController.getTrendingProducts
);

// 获取产品分类列表
router.get('/categories/list',
  [
    query('with_stats')
      .optional()
      .isBoolean()
      .withMessage('统计参数必须是布尔值'),
  ],
  validate,
  productController.getCategories
);

// 记录外链点击（无需认证）
router.post('/:id/click',
  optionalAuth,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
  ],
  validate,
  productController.trackClick
);

// =======================================================
// 需要认证的接口
// =======================================================

// 创建新产品
router.post('/',
  authenticate,
  createRateLimit,
  [
    body('name')
      .trim()
      .isLength({ min: 1, max: 40 })
      .withMessage('产品名称长度必须在1-40个字符之间')
      .escape(),
    body('url')
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('产品URL格式不正确')
      .isLength({ min: 1, max: 255 })
      .withMessage('产品URL长度不能超过255个字符'),
    body('slogan')
      .trim()
      .isLength({ min: 1, max: 80 })
      .withMessage('一句话介绍长度必须在1-80个字符之间')
      .escape(),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('产品描述不能超过1000个字符'),
    body('cover_image')
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('封面图片URL格式不正确')
      .isLength({ min: 1, max: 500 })
      .withMessage('封面图片URL长度不能超过500个字符'),
    body('images')
      .optional()
      .isArray({ max: 5 })
      .withMessage('产品图片最多5张'),
    body('images.*')
      .optional()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('图片URL格式不正确'),
    body('category_id')
      .optional()
      .isInt({ min: 1 })
      .withMessage('分类ID必须是正整数'),
  ],
  validate,
  productController.createProduct
);

// 更新产品信息
router.put('/:id',
  authenticate,
  updateRateLimit,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
    body('name')
      .optional()
      .trim()
      .isLength({ min: 1, max: 40 })
      .withMessage('产品名称长度必须在1-40个字符之间')
      .escape(),
    body('url')
      .optional()
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('产品URL格式不正确')
      .isLength({ min: 1, max: 255 })
      .withMessage('产品URL长度不能超过255个字符'),
    body('slogan')
      .optional()
      .trim()
      .isLength({ min: 1, max: 80 })
      .withMessage('一句话介绍长度必须在1-80个字符之间')
      .escape(),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('产品描述不能超过1000个字符'),
    body('cover_image')
      .optional()
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('封面图片URL格式不正确')
      .isLength({ min: 1, max: 500 })
      .withMessage('封面图片URL长度不能超过500个字符'),
    body('images')
      .optional()
      .isArray({ max: 5 })
      .withMessage('产品图片最多5张'),
    body('images.*')
      .optional()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('图片URL格式不正确'),
    body('category_id')
      .optional()
      .isInt({ min: 1 })
      .withMessage('分类ID必须是正整数'),
  ],
  validate,
  productController.updateProduct
);

// 删除产品
router.delete('/:id',
  authenticate,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
  ],
  validate,
  productController.deleteProduct
);

// 获取用户的产品列表
router.get('/user/my-products',
  authenticate,
  [
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码必须是正整数'),
    query('pageSize')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('页面大小必须在1-50之间'),
    query('status')
      .optional()
      .isIn(['all', 'published', 'pending', 'down'])
      .withMessage('状态参数无效'),
  ],
  validate,
  productController.getUserProducts
);

export default router;