import { query, withTransaction } from '@/utils/database';
import { logger } from '@/utils/logger';

// 点赞接口定义
export interface Upvote {
  id: number;
  product_id: number;
  user_id: number;
  created_at: Date;
}

// 点赞用户信息
export interface UpvoteWithUser {
  id: number;
  product_id: number;
  user_id: number;
  created_at: Date;
  user_nickname: string;
  user_avatar?: string;
}

// 点赞模型类
export class UpvoteModel {
  // 添加点赞
  static async create(productId: number, userId: number): Promise<Upvote> {
    return withTransaction(async () => {
      try {
        // 检查是否已经点赞
        const existingUpvote = await this.findByProductAndUser(productId, userId);
        if (existingUpvote) {
          throw new Error('已经点过赞了');
        }

        // 检查产品是否存在
        const productResult = await query(
          'SELECT id FROM products WHERE id = $1 AND status = $2',
          [productId, 'published']
        );
        
        if (productResult.rows.length === 0) {
          throw new Error('产品不存在或不可点赞');
        }

        // 插入点赞记录
        const result = await query(`
          INSERT INTO upvotes (product_id, user_id, created_at)
          VALUES ($1, $2, NOW())
          RETURNING *
        `, [productId, userId]);

        const newUpvote = result.rows[0];
        logger.info(`Upvote created: product ${productId} by user ${userId}`);
        
        return newUpvote;
      } catch (error) {
        logger.error('Create upvote failed:', error);
        throw error;
      }
    });
  }

  // 取消点赞
  static async remove(productId: number, userId: number): Promise<boolean> {
    return withTransaction(async () => {
      try {
        const result = await query(
          'DELETE FROM upvotes WHERE product_id = $1 AND user_id = $2 RETURNING id',
          [productId, userId]
        );

        if (result.rows.length === 0) {
          return false;
        }

        logger.info(`Upvote removed: product ${productId} by user ${userId}`);
        return true;
      } catch (error) {
        logger.error('Remove upvote failed:', error);
        throw error;
      }
    });
  }

  // 切换点赞状态
  static async toggle(productId: number, userId: number): Promise<{
    action: 'added' | 'removed';
    upvote?: Upvote;
  }> {
    try {
      // 检查是否已经点赞
      const existingUpvote = await this.findByProductAndUser(productId, userId);
      
      if (existingUpvote) {
        // 取消点赞
        const removed = await this.remove(productId, userId);
        if (!removed) {
          throw new Error('取消点赞失败');
        }
        return { action: 'removed' };
      } else {
        // 添加点赞
        const upvote = await this.create(productId, userId);
        return { action: 'added', upvote };
      }
    } catch (error) {
      logger.error('Toggle upvote failed:', error);
      throw error;
    }
  }

  // 查找特定产品和用户的点赞记录
  static async findByProductAndUser(productId: number, userId: number): Promise<Upvote | null> {
    try {
      const result = await query(
        'SELECT * FROM upvotes WHERE product_id = $1 AND user_id = $2',
        [productId, userId]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find upvote by product and user failed:', error);
      throw error;
    }
  }

  // 检查用户是否已点赞产品
  static async isUpvoted(productId: number, userId: number): Promise<boolean> {
    try {
      const upvote = await this.findByProductAndUser(productId, userId);
      return !!upvote;
    } catch (error) {
      logger.error('Check upvote status failed:', error);
      return false;
    }
  }

  // 获取产品的点赞列表（包含用户信息）
  static async getProductUpvotes(
    productId: number,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    upvotes: UpvoteWithUser[];
    total: number;
  }> {
    try {
      // 查询总数
      const countResult = await query(
        'SELECT COUNT(*) as total FROM upvotes WHERE product_id = $1',
        [productId]
      );
      const total = parseInt(countResult.rows[0].total);

      // 查询点赞列表
      const offset = (page - 1) * pageSize;
      const dataResult = await query(`
        SELECT 
          u.*,
          usr.nickname as user_nickname,
          usr.avatar as user_avatar
        FROM upvotes u
        LEFT JOIN users usr ON u.user_id = usr.id
        WHERE u.product_id = $1
        ORDER BY u.created_at DESC
        LIMIT $2 OFFSET $3
      `, [productId, pageSize, offset]);

      return {
        upvotes: dataResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Get product upvotes failed:', error);
      throw error;
    }
  }

  // 获取用户的点赞列表
  static async getUserUpvotes(
    userId: number,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    upvotes: Array<Upvote & {
      product_name: string;
      product_slogan: string;
      product_cover_image: string;
      product_url: string;
    }>;
    total: number;
  }> {
    try {
      // 查询总数
      const countResult = await query(
        'SELECT COUNT(*) as total FROM upvotes WHERE user_id = $1',
        [userId]
      );
      const total = parseInt(countResult.rows[0].total);

      // 查询点赞列表（包含产品信息）
      const offset = (page - 1) * pageSize;
      const dataResult = await query(`
        SELECT 
          u.*,
          p.name as product_name,
          p.slogan as product_slogan,
          p.cover_image as product_cover_image,
          p.url as product_url
        FROM upvotes u
        LEFT JOIN products p ON u.product_id = p.id
        WHERE u.user_id = $1 AND p.status = 'published'
        ORDER BY u.created_at DESC
        LIMIT $2 OFFSET $3
      `, [userId, pageSize, offset]);

      return {
        upvotes: dataResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Get user upvotes failed:', error);
      throw error;
    }
  }

  // 获取产品的点赞数
  static async getProductUpvoteCount(productId: number): Promise<number> {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM upvotes WHERE product_id = $1',
        [productId]
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Get product upvote count failed:', error);
      return 0;
    }
  }

  // 获取用户的点赞数统计
  static async getUserUpvoteCount(userId: number): Promise<number> {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM upvotes WHERE user_id = $1',
        [userId]
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Get user upvote count failed:', error);
      return 0;
    }
  }

  // 批量检查点赞状态
  static async checkMultipleUpvotes(
    productIds: number[],
    userId: number
  ): Promise<{ [key: number]: boolean }> {
    try {
      if (productIds.length === 0) {
        return {};
      }

      const result = await query(
        'SELECT product_id FROM upvotes WHERE product_id = ANY($1) AND user_id = $2',
        [productIds, userId]
      );

      const upvotedProducts: { [key: number]: boolean } = {};
      
      // 初始化所有产品为未点赞
      productIds.forEach(id => {
        upvotedProducts[id] = false;
      });

      // 标记已点赞的产品
      result.rows.forEach(row => {
        upvotedProducts[row.product_id] = true;
      });

      return upvotedProducts;
    } catch (error) {
      logger.error('Check multiple upvotes failed:', error);
      return {};
    }
  }

  // 获取最近的点赞活动
  static async getRecentUpvotes(limit: number = 10): Promise<Array<UpvoteWithUser & {
    product_name: string;
    product_slogan: string;
  }>> {
    try {
      const result = await query(`
        SELECT 
          u.*,
          usr.nickname as user_nickname,
          usr.avatar as user_avatar,
          p.name as product_name,
          p.slogan as product_slogan
        FROM upvotes u
        LEFT JOIN users usr ON u.user_id = usr.id
        LEFT JOIN products p ON u.product_id = p.id
        WHERE p.status = 'published'
        ORDER BY u.created_at DESC
        LIMIT $1
      `, [limit]);

      return result.rows;
    } catch (error) {
      logger.error('Get recent upvotes failed:', error);
      return [];
    }
  }

  // 删除产品相关的所有点赞（级联删除时使用）
  static async deleteByProduct(productId: number): Promise<number> {
    try {
      const result = await query(
        'DELETE FROM upvotes WHERE product_id = $1',
        [productId]
      );

      logger.info(`Deleted ${result.rowCount} upvotes for product ${productId}`);
      return result.rowCount || 0;
    } catch (error) {
      logger.error('Delete upvotes by product failed:', error);
      throw error;
    }
  }

  // 删除用户的所有点赞（用户删除时使用）
  static async deleteByUser(userId: number): Promise<number> {
    try {
      const result = await query(
        'DELETE FROM upvotes WHERE user_id = $1',
        [userId]
      );

      logger.info(`Deleted ${result.rowCount} upvotes for user ${userId}`);
      return result.rowCount || 0;
    } catch (error) {
      logger.error('Delete upvotes by user failed:', error);
      throw error;
    }
  }

  // 获取点赞趋势统计
  static async getUpvoteTrends(days: number = 7): Promise<Array<{
    date: string;
    count: number;
  }>> {
    try {
      const result = await query(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as count
        FROM upvotes 
        WHERE created_at >= NOW() - INTERVAL '${days} days'
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `);

      return result.rows.map(row => ({
        date: row.date,
        count: parseInt(row.count)
      }));
    } catch (error) {
      logger.error('Get upvote trends failed:', error);
      return [];
    }
  }
}

export default UpvoteModel;