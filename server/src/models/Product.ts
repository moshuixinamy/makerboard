import { query, withTransaction } from '@/utils/database';
import { logger } from '@/utils/logger';

// 产品接口定义
export interface Product {
  id: number;
  name: string;
  url: string;
  slogan: string;
  description?: string;
  cover_image: string;
  images?: string[];
  category_id?: number;
  author_id: number;
  status: 'published' | 'pending' | 'down' | 'deleted';
  upvote_count: number;
  comment_count: number;
  outlink_clicks: number;
  created_at: Date;
  updated_at: Date;
}

// 产品详情（包含关联数据）
export interface ProductDetail extends Product {
  category_name?: string;
  category_slug?: string;
  author_name?: string;
  author_avatar?: string;
  is_upvoted?: boolean; // 当前用户是否已点赞
}

// 创建产品时的数据
export interface CreateProductData {
  name: string;
  url: string;
  slogan: string;
  description?: string;
  cover_image: string;
  images?: string[];
  category_id?: number;
  author_id: number;
}

// 更新产品时的数据
export interface UpdateProductData {
  name?: string;
  url?: string;
  slogan?: string;
  description?: string;
  cover_image?: string;
  images?: string[];
  category_id?: number;
  status?: 'published' | 'pending' | 'down';
}

// 产品查询过滤器
export interface ProductFilter {
  status?: string;
  category_id?: number;
  author_id?: number;
  search?: string;
  time_range?: 'day' | 'week' | 'month' | 'all';
}

// 排序选项
export type ProductSort = 'latest' | 'popular' | 'comments' | 'clicks';

// 产品模型类
export class ProductModel {
  // 通过ID查找产品
  static async findById(id: number, userId?: number): Promise<ProductDetail | null> {
    try {
      const sql = `
        SELECT 
          p.*,
          c.name as category_name,
          c.slug as category_slug,
          u.nickname as author_name,
          u.avatar as author_avatar
          ${userId ? ', (SELECT COUNT(*) > 0 FROM upvotes WHERE product_id = p.id AND user_id = $2) as is_upvoted' : ''}
        FROM products p
        LEFT JOIN product_categories c ON p.category_id = c.id
        LEFT JOIN users u ON p.author_id = u.id
        WHERE p.id = $1 AND p.status != 'deleted'
      `;
      
      const params = [id];
      if (userId) params.push(userId);
      
      const result = await query(sql, params);
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find product by ID failed:', error);
      throw error;
    }
  }

  // 通过URL查找产品
  static async findByUrl(url: string): Promise<Product | null> {
    try {
      const result = await query(
        'SELECT * FROM products WHERE url = $1 AND status != $2',
        [url, 'deleted']
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find product by URL failed:', error);
      throw error;
    }
  }

  // 创建新产品
  static async create(productData: CreateProductData): Promise<Product> {
    return withTransaction(async () => {
      try {
        // 检查URL是否已存在
        const existingProduct = await this.findByUrl(productData.url);
        if (existingProduct) {
          throw new Error('产品URL已存在');
        }

        // 插入产品记录
        const result = await query(`
          INSERT INTO products (
            name, url, slogan, description, cover_image, images, 
            category_id, author_id, status, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
          RETURNING *
        `, [
          productData.name,
          productData.url,
          productData.slogan,
          productData.description,
          productData.cover_image,
          productData.images ? JSON.stringify(productData.images) : null,
          productData.category_id,
          productData.author_id,
          'published'
        ]);

        const newProduct = result.rows[0];
        logger.info(`Product created successfully: ${newProduct.id}`);
        
        return newProduct;
      } catch (error) {
        logger.error('Create product failed:', error);
        throw error;
      }
    });
  }

  // 更新产品信息
  static async update(id: number, updateData: UpdateProductData): Promise<Product | null> {
    try {
      const setFields: string[] = [];
      const values: any[] = [];
      let valueIndex = 1;

      // 构建动态更新字段
      Object.entries(updateData).forEach(([key, value]) => {
        if (value !== undefined) {
          if (key === 'images' && Array.isArray(value)) {
            setFields.push(`${key} = $${valueIndex}`);
            values.push(JSON.stringify(value));
          } else {
            setFields.push(`${key} = $${valueIndex}`);
            values.push(value);
          }
          valueIndex++;
        }
      });

      if (setFields.length === 0) {
        throw new Error('No fields to update');
      }

      // 添加 updated_at
      setFields.push(`updated_at = NOW()`);

      const sql = `
        UPDATE products 
        SET ${setFields.join(', ')} 
        WHERE id = $${valueIndex} AND status != 'deleted'
        RETURNING *
      `;
      values.push(id);

      const result = await query(sql, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      logger.info(`Product updated successfully: ${id}`);
      return result.rows[0];
    } catch (error) {
      logger.error('Update product failed:', error);
      throw error;
    }
  }

  // 获取产品列表
  static async getList(
    filter: ProductFilter = {},
    sort: ProductSort = 'latest',
    page: number = 1,
    pageSize: number = 10,
    userId?: number
  ): Promise<{
    products: ProductDetail[];
    total: number;
    hasNext: boolean;
  }> {
    try {
      let whereConditions = ["p.status = 'published'"];
      let queryParams: any[] = [];
      let paramIndex = 1;

      // 构建查询条件
      if (filter.category_id) {
        whereConditions.push(`p.category_id = $${paramIndex}`);
        queryParams.push(filter.category_id);
        paramIndex++;
      }

      if (filter.author_id) {
        whereConditions.push(`p.author_id = $${paramIndex}`);
        queryParams.push(filter.author_id);
        paramIndex++;
      }

      if (filter.search) {
        whereConditions.push(`(p.name ILIKE $${paramIndex} OR p.slogan ILIKE $${paramIndex})`);
        queryParams.push(`%${filter.search}%`);
        paramIndex++;
      }

      // 时间范围过滤
      if (filter.time_range) {
        let timeCondition = '';
        switch (filter.time_range) {
          case 'day':
            timeCondition = "p.created_at >= NOW() - INTERVAL '24 hours'";
            break;
          case 'week':
            timeCondition = "p.created_at >= NOW() - INTERVAL '7 days'";
            break;
          case 'month':
            timeCondition = "p.created_at >= NOW() - INTERVAL '30 days'";
            break;
        }
        if (timeCondition) {
          whereConditions.push(timeCondition);
        }
      }

      const whereClause = whereConditions.join(' AND ');

      // 构建排序条件
      let orderClause = '';
      switch (sort) {
        case 'popular':
          orderClause = 'ORDER BY p.upvote_count DESC, p.created_at DESC';
          break;
        case 'comments':
          orderClause = 'ORDER BY p.comment_count DESC, p.created_at DESC';
          break;
        case 'clicks':
          orderClause = 'ORDER BY p.outlink_clicks DESC, p.created_at DESC';
          break;
        case 'latest':
        default:
          orderClause = 'ORDER BY p.created_at DESC';
          break;
      }

      // 查询总数
      const countResult = await query(`
        SELECT COUNT(*) as total 
        FROM products p 
        WHERE ${whereClause}
      `, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // 查询数据
      const offset = (page - 1) * pageSize;
      const dataParams = [...queryParams, pageSize, offset];
      if (userId) dataParams.push(userId);

      const dataResult = await query(`
        SELECT 
          p.*,
          c.name as category_name,
          c.slug as category_slug,
          u.nickname as author_name,
          u.avatar as author_avatar
          ${userId ? `, (SELECT COUNT(*) > 0 FROM upvotes WHERE product_id = p.id AND user_id = $${dataParams.length}) as is_upvoted` : ''}
        FROM products p
        LEFT JOIN product_categories c ON p.category_id = c.id
        LEFT JOIN users u ON p.author_id = u.id
        WHERE ${whereClause}
        ${orderClause}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `, dataParams);

      return {
        products: dataResult.rows,
        total,
        hasNext: page * pageSize < total,
      };
    } catch (error) {
      logger.error('Get product list failed:', error);
      throw error;
    }
  }

  // 获取榜单（日榜、周榜、月榜）
  static async getRanking(
    type: 'daily' | 'weekly' | 'monthly',
    limit: number = 50,
    userId?: number
  ): Promise<ProductDetail[]> {
    try {
      let timeCondition = '';
      switch (type) {
        case 'daily':
          timeCondition = "p.created_at >= NOW() - INTERVAL '24 hours'";
          break;
        case 'weekly':
          timeCondition = "p.created_at >= NOW() - INTERVAL '7 days'";
          break;
        case 'monthly':
          timeCondition = "p.created_at >= NOW() - INTERVAL '30 days'";
          break;
      }

      const params = [limit];
      if (userId) params.push(userId);

      const result = await query(`
        SELECT 
          p.*,
          c.name as category_name,
          c.slug as category_slug,
          u.nickname as author_name,
          u.avatar as author_avatar
          ${userId ? `, (SELECT COUNT(*) > 0 FROM upvotes WHERE product_id = p.id AND user_id = $${params.length}) as is_upvoted` : ''}
        FROM products p
        LEFT JOIN product_categories c ON p.category_id = c.id
        LEFT JOIN users u ON p.author_id = u.id
        WHERE p.status = 'published' AND ${timeCondition}
        ORDER BY p.upvote_count DESC, p.created_at ASC
        LIMIT $1
      `, params);

      return result.rows;
    } catch (error) {
      logger.error('Get product ranking failed:', error);
      throw error;
    }
  }

  // 软删除产品
  static async softDelete(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE products 
        SET status = 'deleted', updated_at = NOW()
        WHERE id = $1 AND status != 'deleted'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`Product soft deleted: ${id}`);
      return true;
    } catch (error) {
      logger.error('Soft delete product failed:', error);
      throw error;
    }
  }

  // 下架产品
  static async takeDown(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE products 
        SET status = 'down', updated_at = NOW()
        WHERE id = $1 AND status = 'published'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`Product taken down: ${id}`);
      return true;
    } catch (error) {
      logger.error('Take down product failed:', error);
      throw error;
    }
  }

  // 恢复产品
  static async restore(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE products 
        SET status = 'published', updated_at = NOW()
        WHERE id = $1 AND status = 'down'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`Product restored: ${id}`);
      return true;
    } catch (error) {
      logger.error('Restore product failed:', error);
      throw error;
    }
  }

  // 增加外链点击数
  static async incrementClicks(id: number, userId?: number, ipAddress?: string, userAgent?: string): Promise<boolean> {
    return withTransaction(async () => {
      try {
        // 记录点击行为
        if (ipAddress) {
          await query(`
            INSERT INTO product_clicks (product_id, user_id, ip_address, user_agent, clicked_at)
            VALUES ($1, $2, $3, $4, NOW())
          `, [id, userId, ipAddress, userAgent]);
        }

        // 更新点击计数（通过触发器自动处理）
        logger.debug(`Product click recorded: ${id}, user: ${userId}, ip: ${ipAddress}`);
        return true;
      } catch (error) {
        logger.error('Increment product clicks failed:', error);
        throw error;
      }
    });
  }

  // 获取用户的产品列表
  static async getUserProducts(
    userId: number,
    status?: string,
    page: number = 1,
    pageSize: number = 10
  ): Promise<{
    products: ProductDetail[];
    total: number;
  }> {
    try {
      let whereConditions = ['p.author_id = $1', "p.status != 'deleted'"];
      let queryParams: any[] = [userId];
      let paramIndex = 2;

      if (status && status !== 'all') {
        whereConditions.push(`p.status = $${paramIndex}`);
        queryParams.push(status);
        paramIndex++;
      }

      const whereClause = whereConditions.join(' AND ');

      // 查询总数
      const countResult = await query(`
        SELECT COUNT(*) as total 
        FROM products p 
        WHERE ${whereClause}
      `, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // 查询数据
      const offset = (page - 1) * pageSize;
      const dataResult = await query(`
        SELECT 
          p.*,
          c.name as category_name,
          c.slug as category_slug,
          u.nickname as author_name,
          u.avatar as author_avatar
        FROM products p
        LEFT JOIN product_categories c ON p.category_id = c.id
        LEFT JOIN users u ON p.author_id = u.id
        WHERE ${whereClause}
        ORDER BY p.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `, [...queryParams, pageSize, offset]);

      return {
        products: dataResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Get user products failed:', error);
      throw error;
    }
  }

  // 检查用户今日发布产品数量
  static async getDailyProductCount(userId: number): Promise<number> {
    try {
      const result = await query(`
        SELECT COUNT(*) as count
        FROM products 
        WHERE author_id = $1 
          AND status != 'deleted'
          AND created_at >= CURRENT_DATE
      `, [userId]);

      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Get daily product count failed:', error);
      return 0;
    }
  }

  // 获取热门产品（基于多个指标）
  static async getTrendingProducts(limit: number = 10, userId?: number): Promise<ProductDetail[]> {
    try {
      const params = [limit];
      if (userId) params.push(userId);

      const result = await query(`
        SELECT 
          p.*,
          c.name as category_name,
          c.slug as category_slug,
          u.nickname as author_name,
          u.avatar as author_avatar,
          (p.upvote_count * 2 + p.comment_count * 1.5 + p.outlink_clicks * 0.5) as score
          ${userId ? `, (SELECT COUNT(*) > 0 FROM upvotes WHERE product_id = p.id AND user_id = $${params.length}) as is_upvoted` : ''}
        FROM products p
        LEFT JOIN product_categories c ON p.category_id = c.id
        LEFT JOIN users u ON p.author_id = u.id
        WHERE p.status = 'published' 
          AND p.created_at >= NOW() - INTERVAL '7 days'
        ORDER BY score DESC, p.created_at DESC
        LIMIT $1
      `, params);

      return result.rows;
    } catch (error) {
      logger.error('Get trending products failed:', error);
      throw error;
    }
  }
}

export default ProductModel;