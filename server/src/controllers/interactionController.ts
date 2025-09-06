import { Request, Response } from 'express';
import UpvoteModel from '@/models/Upvote';
import CommentModel, { CreateCommentData } from '@/models/Comment';
import ProductModel from '@/models/Product';
import { asyncHandler, sendSuccess, sendPaginatedResponse, ValidationError, NotFoundError, ForbiddenError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';
import { redisUtils } from '@/utils/database';

// =======================================================
// 点赞相关接口
// =======================================================

// 切换点赞状态
export const toggleUpvote = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { id } = req.params;
  const productId = parseInt(id);

  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  // 检查产品是否存在
  const product = await ProductModel.findById(productId);
  if (!product) {
    throw new NotFoundError('产品不存在');
  }

  if (product.status !== 'published') {
    throw new ValidationError('产品不可点赞');
  }

  // 防止重复点赞限流
  const rateLimitKey = `upvote_rate:${req.user.userId}:${productId}`;
  const recentAttempt = await redisUtils.exists(rateLimitKey);
  if (recentAttempt) {
    throw new ValidationError('操作过于频繁，请稍后再试');
  }

  // 设置限流（2秒内不能重复操作同一产品）
  await redisUtils.set(rateLimitKey, '1', 2);

  // 切换点赞状态
  const result = await UpvoteModel.toggle(productId, req.user.userId);

  // 清除相关缓存
  await redisUtils.del(`product:${productId}`);
  await redisUtils.del(`ranking:*`);

  // 记录点赞日志
  logger.info(`Upvote ${result.action}: product ${productId} by user ${req.user.userId}`);

  sendSuccess(res, {
    action: result.action,
    upvoted: result.action === 'added',
  }, result.action === 'added' ? '点赞成功' : '取消点赞成功');
});

// 获取产品的点赞列表
export const getProductUpvotes = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { page = 1, pageSize = 20 } = req.query;

  const productId = parseInt(id);
  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50);

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  // 检查产品是否存在
  const product = await ProductModel.findById(productId);
  if (!product) {
    throw new NotFoundError('产品不存在');
  }

  const result = await UpvoteModel.getProductUpvotes(productId, pageNum, pageSizeNum);

  sendPaginatedResponse(
    res,
    result.upvotes,
    result.total,
    pageNum,
    pageSizeNum,
    '获取点赞列表成功'
  );
});

// 获取用户的点赞列表
export const getUserUpvotes = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { page = 1, pageSize = 20 } = req.query;

  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50);

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  const result = await UpvoteModel.getUserUpvotes(req.user.userId, pageNum, pageSizeNum);

  sendPaginatedResponse(
    res,
    result.upvotes,
    result.total,
    pageNum,
    pageSizeNum,
    '获取点赞列表成功'
  );
});

// =======================================================
// 评论相关接口
// =======================================================

// 创建评论
export const createComment = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { id } = req.params;
  const { content, parent_id } = req.body;

  const productId = parseInt(id);
  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  // 验证评论内容
  if (!content || content.trim().length === 0) {
    throw new ValidationError('评论内容不能为空');
  }

  if (content.trim().length > 500) {
    throw new ValidationError('评论内容不能超过500个字符');
  }

  // 检查产品是否存在
  const product = await ProductModel.findById(productId);
  if (!product) {
    throw new NotFoundError('产品不存在');
  }

  if (product.status !== 'published') {
    throw new ValidationError('产品不可评论');
  }

  // 防止刷评论限流
  const rateLimitKey = `comment_rate:${req.user.userId}`;
  const recentCount = await redisUtils.get<number>(rateLimitKey) || 0;
  if (recentCount >= 10) { // 每分钟最多10条评论
    throw new ValidationError('评论过于频繁，请稍后再试');
  }

  // 更新限流计数
  await redisUtils.incrWithExpire(rateLimitKey, 60);

  // 验证父评论（如果是回复）
  let parentId: number | undefined = undefined;
  if (parent_id) {
    parentId = parseInt(parent_id as string);
    if (isNaN(parentId)) {
      throw new ValidationError('父评论ID格式不正确');
    }

    const parentComment = await CommentModel.findById(parentId);
    if (!parentComment || parentComment.product_id !== productId) {
      throw new ValidationError('父评论不存在');
    }
  }

  // 简单的敏感词过滤
  const sensitiveWords = ['垃圾', '广告', '加微信', '加QQ']; // 这里应该从数据库读取
  const hasSensitiveWord = sensitiveWords.some(word => content.includes(word));
  if (hasSensitiveWord) {
    throw new ValidationError('评论包含敏感词，请重新输入');
  }

  // 创建评论数据
  const commentData: CreateCommentData = {
    product_id: productId,
    user_id: req.user.userId,
    parent_id: parentId,
    content: content.trim(),
  };

  // 创建评论
  const newComment = await CommentModel.create(commentData);

  // 清除相关缓存
  await redisUtils.del(`product:${productId}`);

  // 获取完整的评论信息
  const commentDetail = await CommentModel.findById(newComment.id);

  // 记录评论日志
  logger.info(`Comment created: ${newComment.id} for product ${productId} by user ${req.user.userId}`);

  sendSuccess(res, commentDetail, '评论发布成功');
});

// 获取产品的评论列表
export const getProductComments = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { page = 1, pageSize = 20 } = req.query;

  const productId = parseInt(id);
  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50);

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  // 检查产品是否存在
  const product = await ProductModel.findById(productId);
  if (!product) {
    throw new NotFoundError('产品不存在');
  }

  // 检查缓存
  const cacheKey = `comments:${productId}:${pageNum}:${pageSizeNum}`;
  const cachedResult = await redisUtils.get(cacheKey);
  
  if (cachedResult) {
    return sendPaginatedResponse(
      res,
      cachedResult.comments,
      cachedResult.total,
      pageNum,
      pageSizeNum,
      '获取评论列表成功（缓存）'
    );
  }

  const result = await CommentModel.getProductComments(productId, pageNum, pageSizeNum);

  // 缓存结果（2分钟）
  await redisUtils.set(cacheKey, result, 120);

  sendPaginatedResponse(
    res,
    result.comments,
    result.total,
    pageNum,
    pageSizeNum,
    '获取评论列表成功'
  );
});

// 获取评论的回复列表
export const getCommentReplies = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { page = 1, pageSize = 20 } = req.query;

  const commentId = parseInt(id);
  if (isNaN(commentId)) {
    throw new ValidationError('评论ID格式不正确');
  }

  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50);

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  // 检查评论是否存在
  const comment = await CommentModel.findById(commentId);
  if (!comment) {
    throw new NotFoundError('评论不存在');
  }

  const result = await CommentModel.getCommentReplies(commentId, pageNum, pageSizeNum);

  sendPaginatedResponse(
    res,
    result.replies,
    result.total,
    pageNum,
    pageSizeNum,
    '获取回复列表成功'
  );
});

// 更新评论
export const updateComment = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { id } = req.params;
  const { content } = req.body;

  const commentId = parseInt(id);
  if (isNaN(commentId)) {
    throw new ValidationError('评论ID格式不正确');
  }

  // 检查评论是否存在
  const existingComment = await CommentModel.findById(commentId);
  if (!existingComment) {
    throw new NotFoundError('评论不存在');
  }

  // 检查权限
  if (existingComment.user_id !== req.user.userId && !req.user.isSystemAdmin) {
    throw new ForbiddenError('无权限修改此评论');
  }

  // 检查是否可以编辑（5分钟内）
  if (!req.user.isSystemAdmin) {
    const canEdit = await CommentModel.canUserEdit(commentId, req.user.userId);
    if (!canEdit) {
      throw new ForbiddenError('评论发布超过5分钟，无法修改');
    }
  }

  // 验证评论内容
  if (!content || content.trim().length === 0) {
    throw new ValidationError('评论内容不能为空');
  }

  if (content.trim().length > 500) {
    throw new ValidationError('评论内容不能超过500个字符');
  }

  // 简单的敏感词过滤
  const sensitiveWords = ['垃圾', '广告', '加微信', '加QQ'];
  const hasSensitiveWord = sensitiveWords.some(word => content.includes(word));
  if (hasSensitiveWord) {
    throw new ValidationError('评论包含敏感词，请重新输入');
  }

  // 更新评论
  const updatedComment = await CommentModel.update(commentId, {
    content: content.trim(),
  });

  if (!updatedComment) {
    throw new Error('评论更新失败');
  }

  // 清除缓存
  await redisUtils.del(`comments:${existingComment.product_id}:*`);

  // 获取完整的评论信息
  const commentDetail = await CommentModel.findById(commentId);

  // 记录更新日志
  logger.info(`Comment updated: ${commentId} by user ${req.user.userId}`);

  sendSuccess(res, commentDetail, '评论更新成功');
});

// 删除评论
export const deleteComment = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { id } = req.params;
  const commentId = parseInt(id);

  if (isNaN(commentId)) {
    throw new ValidationError('评论ID格式不正确');
  }

  // 检查评论是否存在
  const existingComment = await CommentModel.findById(commentId);
  if (!existingComment) {
    throw new NotFoundError('评论不存在');
  }

  // 检查权限
  if (existingComment.user_id !== req.user.userId && !req.user.isSystemAdmin) {
    throw new ForbiddenError('无权限删除此评论');
  }

  // 软删除评论
  const success = await CommentModel.softDelete(commentId);
  if (!success) {
    throw new Error('评论删除失败');
  }

  // 清除缓存
  await redisUtils.del(`comments:${existingComment.product_id}:*`);
  await redisUtils.del(`product:${existingComment.product_id}`);

  // 记录删除日志
  logger.info(`Comment deleted: ${commentId} by user ${req.user.userId}`);

  sendSuccess(res, null, '评论删除成功');
});

// 获取用户的评论列表
export const getUserComments = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { page = 1, pageSize = 20 } = req.query;

  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50);

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  const result = await CommentModel.getUserComments(req.user.userId, pageNum, pageSizeNum);

  sendPaginatedResponse(
    res,
    result.comments,
    result.total,
    pageNum,
    pageSizeNum,
    '获取评论列表成功'
  );
});

// =======================================================
// 综合统计接口
// =======================================================

// 获取用户互动统计
export const getUserInteractionStats = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  // 获取用户的点赞数和评论数
  const [upvoteCount, commentCount] = await Promise.all([
    UpvoteModel.getUserUpvoteCount(req.user.userId),
    CommentModel.getUserCommentCount(req.user.userId),
  ]);

  sendSuccess(res, {
    upvote_count: upvoteCount,
    comment_count: commentCount,
  }, '获取用户互动统计成功');
});

// 获取最近的互动活动
export const getRecentActivity = asyncHandler(async (req: Request, res: Response) => {
  const { limit = 20 } = req.query;
  const limitNum = Math.min(parseInt(limit as string) || 20, 50);

  // 检查缓存
  const cacheKey = `recent_activity:${limitNum}`;
  const cachedResult = await redisUtils.get(cacheKey);
  
  if (cachedResult) {
    return sendSuccess(res, cachedResult, '获取最近活动成功（缓存）');
  }

  // 获取最近的点赞和评论
  const [recentUpvotes, recentComments] = await Promise.all([
    UpvoteModel.getRecentUpvotes(Math.ceil(limitNum / 2)),
    CommentModel.getRecentComments(Math.ceil(limitNum / 2)),
  ]);

  // 合并并按时间排序
  const activities = [
    ...recentUpvotes.map(upvote => ({
      type: 'upvote',
      id: upvote.id,
      user_nickname: upvote.user_nickname,
      user_avatar: upvote.user_avatar,
      product_name: upvote.product_name,
      product_id: upvote.product_id,
      created_at: upvote.created_at,
    })),
    ...recentComments.map(comment => ({
      type: 'comment',
      id: comment.id,
      user_nickname: comment.user_nickname,
      user_avatar: comment.user_avatar,
      product_name: comment.product_name,
      product_id: comment.product_id,
      content: comment.content.substring(0, 100) + (comment.content.length > 100 ? '...' : ''),
      created_at: comment.created_at,
    })),
  ]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, limitNum);

  // 缓存结果（1分钟）
  await redisUtils.set(cacheKey, activities, 60);

  sendSuccess(res, activities, '获取最近活动成功');
});

export default {
  toggleUpvote,
  getProductUpvotes,
  getUserUpvotes,
  createComment,
  getProductComments,
  getCommentReplies,
  updateComment,
  deleteComment,
  getUserComments,
  getUserInteractionStats,
  getRecentActivity,
};