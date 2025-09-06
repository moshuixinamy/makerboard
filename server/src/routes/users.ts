import express from 'express';
import { query, param, validationResult } from 'express-validator';
import interactionController from '@/controllers/interactionController';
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

// 互动限流（每分钟最多30次）
const interactionRateLimit = rateLimiter(30, 60 * 1000, (req) => `interaction:${req.user?.userId || req.ip}`);

// =======================================================
// 点赞相关接口
// =======================================================

// 切换产品点赞状态
router.post('/products/:id/upvote',
  authenticate,
  interactionRateLimit,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
  ],
  validate,
  interactionController.toggleUpvote
);

// 获取产品的点赞列表
router.get('/products/:id/upvotes',
  optionalAuth,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码必须是正整数'),
    query('pageSize')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('页面大小必须在1-50之间'),
  ],
  validate,
  interactionController.getProductUpvotes
);

// 获取用户的点赞列表
router.get('/my-upvotes',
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
  ],
  validate,
  interactionController.getUserUpvotes
);

// =======================================================
// 评论相关接口
// =======================================================

// 创建产品评论
router.post('/products/:id/comments',
  authenticate,
  interactionRateLimit,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
  ],
  validate,
  interactionController.createComment
);

// 获取产品的评论列表
router.get('/products/:id/comments',
  optionalAuth,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('产品ID必须是正整数'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码必须是正整数'),
    query('pageSize')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('页面大小必须在1-50之间'),
  ],
  validate,
  interactionController.getProductComments
);

// 获取评论的回复列表
router.get('/comments/:id/replies',
  optionalAuth,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('评论ID必须是正整数'),
    query('page')
      .optional()
      .isInt({ min: 1 })
      .withMessage('页码必须是正整数'),
    query('pageSize')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('页面大小必须在1-50之间'),
  ],
  validate,
  interactionController.getCommentReplies
);

// 更新评论
router.put('/comments/:id',
  authenticate,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('评论ID必须是正整数'),
  ],
  validate,
  interactionController.updateComment
);

// 删除评论
router.delete('/comments/:id',
  authenticate,
  [
    param('id')
      .isInt({ min: 1 })
      .withMessage('评论ID必须是正整数'),
  ],
  validate,
  interactionController.deleteComment
);

// 获取用户的评论列表
router.get('/my-comments',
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
  ],
  validate,
  interactionController.getUserComments
);

// =======================================================
// 统计相关接口
// =======================================================

// 获取用户互动统计
router.get('/interaction-stats',
  authenticate,
  interactionController.getUserInteractionStats
);

// 获取最近活动
router.get('/recent-activity',
  optionalAuth,
  [
    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('限制数量必须在1-50之间'),
  ],
  validate,
  interactionController.getRecentActivity
);

export default router;