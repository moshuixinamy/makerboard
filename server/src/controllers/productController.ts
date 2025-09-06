import { Request, Response } from 'express';
import ProductModel, { CreateProductData, UpdateProductData, ProductSort } from '@/models/Product';
import ProductCategoryModel from '@/models/ProductCategory';
import { asyncHandler, sendSuccess, sendPaginatedResponse, ValidationError, NotFoundError, ConflictError, ForbiddenError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';
import { redisUtils } from '@/utils/database';

// 获取产品列表
export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const {
    page = 1,
    pageSize = 10,
    category,
    search,
    sort = 'latest',
    time_range = 'all'
  } = req.query;

  // 参数验证
  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50); // 限制最大页面大小

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  // 构建过滤器
  const filter: any = {};
  
  if (category) {
    // 如果是数字，按ID查询；否则按slug查询
    if (/^\d+$/.test(category as string)) {
      filter.category_id = parseInt(category as string);
    } else {
      const categoryInfo = await ProductCategoryModel.findBySlug(category as string);
      if (categoryInfo) {
        filter.category_id = categoryInfo.id;
      } else {
        // 分类不存在，返回空结果
        return sendPaginatedResponse(res, [], 0, pageNum, pageSizeNum, '获取产品列表成功');
      }
    }
  }

  if (search) {
    filter.search = search as string;
  }

  if (time_range && ['day', 'week', 'month', 'all'].includes(time_range as string)) {
    filter.time_range = time_range as string;
  }

  // 获取用户ID（如果已登录）
  const userId = req.user?.userId;

  // 获取产品列表
  const result = await ProductModel.getList(
    filter,
    sort as ProductSort,
    pageNum,
    pageSizeNum,
    userId
  );

  sendPaginatedResponse(
    res,
    result.products,
    result.total,
    pageNum,
    pageSizeNum,
    '获取产品列表成功'
  );
});

// 获取产品详情
export const getProduct = asyncHandler(async (req: Request, res: Response) => {
  const { id } = req.params;
  const productId = parseInt(id);

  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  const userId = req.user?.userId;
  const product = await ProductModel.findById(productId, userId);

  if (!product) {
    throw new NotFoundError('产品不存在');
  }

  // 缓存产品详情（5分钟）
  await redisUtils.set(`product:${productId}`, product, 300);

  sendSuccess(res, product, '获取产品详情成功');
});

// 创建新产品
export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const {
    name,
    url,
    slogan,
    description,
    cover_image,
    images,
    category_id
  } = req.body;

  // 验证必填字段
  if (!name || !url || !slogan || !cover_image) {
    throw new ValidationError('产品名称、URL、一句话介绍和封面图片不能为空');
  }

  // 验证字段长度
  if (name.length > 40) {
    throw new ValidationError('产品名称不能超过40个字符');
  }

  if (slogan.length > 80) {
    throw new ValidationError('一句话介绍不能超过80个字符');
  }

  if (url.length > 255) {
    throw new ValidationError('产品URL过长');
  }

  // 验证URL格式
  try {
    new URL(url);
  } catch (error) {
    throw new ValidationError('产品URL格式不正确');
  }

  // 验证分类是否存在
  if (category_id) {
    const category = await ProductCategoryModel.findById(category_id);
    if (!category) {
      throw new ValidationError('产品分类不存在');
    }
  }

  // 验证图片数组
  if (images && (!Array.isArray(images) || images.length > 5)) {
    throw new ValidationError('产品图片最多5张');
  }

  // 检查每日发布限制
  const dailyCount = await ProductModel.getDailyProductCount(req.user.userId);
  const maxProductsPerDay = parseInt(process.env.MAX_PRODUCTS_PER_DAY || '3');
  
  if (dailyCount >= maxProductsPerDay) {
    throw new ValidationError(`每日最多发布${maxProductsPerDay}个产品`);
  }

  // 检查URL是否已存在
  const existingProduct = await ProductModel.findByUrl(url);
  if (existingProduct) {
    throw new ConflictError('产品URL已存在');
  }

  // 创建产品数据
  const productData: CreateProductData = {
    name: name.trim(),
    url: url.trim(),
    slogan: slogan.trim(),
    description: description?.trim(),
    cover_image: cover_image.trim(),
    images: images?.map((img: string) => img.trim()) || [],
    category_id: category_id || null,
    author_id: req.user.userId,
  };

  // 创建产品
  const newProduct = await ProductModel.create(productData);

  // 记录创建日志
  logger.info(`Product created: ${newProduct.id} by user ${req.user.userId}`);

  // 获取完整的产品信息
  const productDetail = await ProductModel.findById(newProduct.id, req.user.userId);

  sendSuccess(res, productDetail, '产品发布成功');
});

// 更新产品信息
export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { id } = req.params;
  const productId = parseInt(id);

  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  // 检查产品是否存在
  const existingProduct = await ProductModel.findById(productId);
  if (!existingProduct) {
    throw new NotFoundError('产品不存在');
  }

  // 检查权限（只有作者或管理员可以修改）
  if (existingProduct.author_id !== req.user.userId && !req.user.isSystemAdmin) {
    throw new ForbiddenError('无权限修改此产品');
  }

  const {
    name,
    url,
    slogan,
    description,
    cover_image,
    images,
    category_id
  } = req.body;

  // 构建更新数据
  const updateData: UpdateProductData = {};

  if (name !== undefined) {
    if (name.length === 0 || name.length > 40) {
      throw new ValidationError('产品名称长度必须在1-40个字符之间');
    }
    updateData.name = name.trim();
  }

  if (url !== undefined) {
    if (url.length === 0 || url.length > 255) {
      throw new ValidationError('产品URL长度不正确');
    }
    try {
      new URL(url);
    } catch (error) {
      throw new ValidationError('产品URL格式不正确');
    }
    
    // 检查URL是否与其他产品冲突
    if (url !== existingProduct.url) {
      const duplicateProduct = await ProductModel.findByUrl(url);
      if (duplicateProduct && duplicateProduct.id !== productId) {
        throw new ConflictError('产品URL已存在');
      }
    }
    updateData.url = url.trim();
  }

  if (slogan !== undefined) {
    if (slogan.length === 0 || slogan.length > 80) {
      throw new ValidationError('一句话介绍长度必须在1-80个字符之间');
    }
    updateData.slogan = slogan.trim();
  }

  if (description !== undefined) {
    updateData.description = description ? description.trim() : null;
  }

  if (cover_image !== undefined) {
    if (cover_image.length === 0) {
      throw new ValidationError('封面图片不能为空');
    }
    updateData.cover_image = cover_image.trim();
  }

  if (images !== undefined) {
    if (!Array.isArray(images) || images.length > 5) {
      throw new ValidationError('产品图片最多5张');
    }
    updateData.images = images.map((img: string) => img.trim());
  }

  if (category_id !== undefined) {
    if (category_id) {
      const category = await ProductCategoryModel.findById(category_id);
      if (!category) {
        throw new ValidationError('产品分类不存在');
      }
    }
    updateData.category_id = category_id;
  }

  // 更新产品
  const updatedProduct = await ProductModel.update(productId, updateData);
  if (!updatedProduct) {
    throw new Error('产品更新失败');
  }

  // 清除缓存
  await redisUtils.del(`product:${productId}`);

  // 记录更新日志
  logger.info(`Product updated: ${productId} by user ${req.user.userId}`);

  // 获取完整的产品信息
  const productDetail = await ProductModel.findById(productId, req.user.userId);

  sendSuccess(res, productDetail, '产品更新成功');
});

// 删除产品
export const deleteProduct = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const { id } = req.params;
  const productId = parseInt(id);

  if (isNaN(productId)) {
    throw new ValidationError('产品ID格式不正确');
  }

  // 检查产品是否存在
  const existingProduct = await ProductModel.findById(productId);
  if (!existingProduct) {
    throw new NotFoundError('产品不存在');
  }

  // 检查权限（只有作者或管理员可以删除）
  if (existingProduct.author_id !== req.user.userId && !req.user.isSystemAdmin) {
    throw new ForbiddenError('无权限删除此产品');
  }

  // 软删除产品
  const success = await ProductModel.softDelete(productId);
  if (!success) {
    throw new Error('产品删除失败');
  }

  // 清除缓存
  await redisUtils.del(`product:${productId}`);

  // 记录删除日志
  logger.info(`Product deleted: ${productId} by user ${req.user.userId}`);

  sendSuccess(res, null, '产品删除成功');
});

// 获取榜单
export const getRanking = asyncHandler(async (req: Request, res: Response) => {
  const { type = 'daily', limit = 50 } = req.query;

  if (!['daily', 'weekly', 'monthly'].includes(type as string)) {
    throw new ValidationError('榜单类型无效');
  }

  const limitNum = Math.min(parseInt(limit as string) || 50, 100); // 最大100条
  const userId = req.user?.userId;

  // 检查缓存
  const cacheKey = `ranking:${type}:${limitNum}:${userId || 'anonymous'}`;
  const cachedResult = await redisUtils.get(cacheKey);
  
  if (cachedResult) {
    return sendSuccess(res, cachedResult, '获取榜单成功（缓存）');
  }

  // 获取榜单数据
  const products = await ProductModel.getRanking(type as any, limitNum, userId);

  // 缓存结果（5分钟）
  await redisUtils.set(cacheKey, products, 300);

  sendSuccess(res, products, '获取榜单成功');
});

// 获取热门产品
export const getTrendingProducts = asyncHandler(async (req: Request, res: Response) => {
  const { limit = 10 } = req.query;
  const limitNum = Math.min(parseInt(limit as string) || 10, 50);
  const userId = req.user?.userId;

  // 检查缓存
  const cacheKey = `trending:${limitNum}:${userId || 'anonymous'}`;
  const cachedResult = await redisUtils.get(cacheKey);
  
  if (cachedResult) {
    return sendSuccess(res, cachedResult, '获取热门产品成功（缓存）');
  }

  const products = await ProductModel.getTrendingProducts(limitNum, userId);

  // 缓存结果（10分钟）
  await redisUtils.set(cacheKey, products, 600);

  sendSuccess(res, products, '获取热门产品成功');
});

// 记录外链点击
export const trackClick = asyncHandler(async (req: Request, res: Response) => {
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
    throw new ValidationError('产品不可访问');
  }

  // 记录点击
  const userId = req.user?.userId;
  const ipAddress = req.ip;
  const userAgent = req.get('User-Agent');

  await ProductModel.incrementClicks(productId, userId, ipAddress, userAgent);

  // 记录点击日志
  logger.info(`Product click tracked: ${productId}, user: ${userId}, ip: ${ipAddress}`);

  sendSuccess(res, null, '点击记录成功');
});

// 获取用户的产品列表
export const getUserProducts = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ValidationError('用户未登录');
  }

  const {
    page = 1,
    pageSize = 10,
    status = 'all'
  } = req.query;

  const pageNum = parseInt(page as string);
  const pageSizeNum = Math.min(parseInt(pageSize as string), 50);

  if (pageNum < 1 || pageSizeNum < 1) {
    throw new ValidationError('页码和页面大小必须为正整数');
  }

  const result = await ProductModel.getUserProducts(
    req.user.userId,
    status as string,
    pageNum,
    pageSizeNum
  );

  sendPaginatedResponse(
    res,
    result.products,
    result.total,
    pageNum,
    pageSizeNum,
    '获取用户产品列表成功'
  );
});

// 获取产品分类列表
export const getCategories = asyncHandler(async (req: Request, res: Response) => {
  const { with_stats = false } = req.query;

  // 检查缓存
  const cacheKey = `categories:${with_stats}`;
  const cachedResult = await redisUtils.get(cacheKey);
  
  if (cachedResult) {
    return sendSuccess(res, cachedResult, '获取分类列表成功（缓存）');
  }

  let categories;
  if (with_stats === 'true') {
    categories = await ProductCategoryModel.getListWithStats();
  } else {
    categories = await ProductCategoryModel.getAll();
  }

  // 缓存结果（10分钟）
  await redisUtils.set(cacheKey, categories, 600);

  sendSuccess(res, categories, '获取分类列表成功');
});

export default {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  getRanking,
  getTrendingProducts,
  trackClick,
  getUserProducts,
  getCategories,
};