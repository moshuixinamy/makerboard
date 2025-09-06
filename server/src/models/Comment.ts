import { query, withTransaction } from '@/utils/database';
import { logger } from '@/utils/logger';

// 评论接口定义
export interface Comment {
  id: number;
  product_id: number;
  user_id: number;
  parent_id?: number;
  content: string;
  status: 'published' | 'deleted' | 'hidden';
  created_at: Date;
  updated_at: Date;
}

// 评论详情（包含用户信息）
export interface CommentDetail extends Comment {
  user_nickname: string;
  user_avatar?: string;
  reply_count?: number;
  replies?: CommentDetail[];
}

// 创建评论时的数据
export interface CreateCommentData {
  product_id: number;
  user_id: number;
  parent_id?: number;
  content: string;
}

// 更新评论时的数据
export interface UpdateCommentData {
  content?: string;
  status?: 'published' | 'deleted' | 'hidden';
}

// 评论查询过滤器
export interface CommentFilter {
  product_id?: number;
  user_id?: number;
  status?: string;
  parent_id?: number | null; // null 表示顶级评论
}

// 评论模型类
export class CommentModel {
  // 创建新评论
  static async create(commentData: CreateCommentData): Promise<Comment> {
    return withTransaction(async () => {
      try {
        // 检查产品是否存在
        const productResult = await query(
          'SELECT id FROM products WHERE id = $1 AND status = $2',
          [commentData.product_id, 'published']
        );
        
        if (productResult.rows.length === 0) {
          throw new Error('产品不存在或不可评论');
        }

        // 如果是回复评论，检查父评论是否存在
        if (commentData.parent_id) {
          const parentResult = await query(
            'SELECT id FROM comments WHERE id = $1 AND product_id = $2 AND status = $3',
            [commentData.parent_id, commentData.product_id, 'published']
          );
          
          if (parentResult.rows.length === 0) {
            throw new Error('父评论不存在');
          }
        }

        // 插入评论记录
        const result = await query(`
          INSERT INTO comments (product_id, user_id, parent_id, content, status, created_at, updated_at)
          VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
          RETURNING *
        `, [
          commentData.product_id,
          commentData.user_id,
          commentData.parent_id,
          commentData.content.trim(),
          'published'
        ]);

        const newComment = result.rows[0];
        logger.info(`Comment created: ${newComment.id} for product ${commentData.product_id} by user ${commentData.user_id}`);
        
        return newComment;
      } catch (error) {
        logger.error('Create comment failed:', error);
        throw error;
      }
    });
  }

  // 通过ID查找评论
  static async findById(id: number): Promise<CommentDetail | null> {
    try {
      const result = await query(`
        SELECT 
          c.*,
          u.nickname as user_nickname,
          u.avatar as user_avatar
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.id = $1 AND c.status != 'deleted'
      `, [id]);
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find comment by ID failed:', error);
      throw error;
    }
  }

  // 获取产品的评论列表（包含回复）
  static async getProductComments(
    productId: number,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    comments: CommentDetail[];
    total: number;
  }> {
    try {
      // 查询顶级评论总数
      const countResult = await query(
        'SELECT COUNT(*) as total FROM comments WHERE product_id = $1 AND parent_id IS NULL AND status = $2',
        [productId, 'published']
      );
      const total = parseInt(countResult.rows[0].total);

      // 查询顶级评论
      const offset = (page - 1) * pageSize;
      const commentsResult = await query(`
        SELECT 
          c.*,
          u.nickname as user_nickname,
          u.avatar as user_avatar,
          (SELECT COUNT(*) FROM comments WHERE parent_id = c.id AND status = 'published') as reply_count
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.product_id = $1 AND c.parent_id IS NULL AND c.status = $2
        ORDER BY c.created_at ASC
        LIMIT $3 OFFSET $4
      `, [productId, 'published', pageSize, offset]);

      const comments = commentsResult.rows;

      // 为每个顶级评论获取回复（最多显示3条最新回复）
      for (const comment of comments) {
        const repliesResult = await query(`
          SELECT 
            c.*,
            u.nickname as user_nickname,
            u.avatar as user_avatar
          FROM comments c
          LEFT JOIN users u ON c.user_id = u.id
          WHERE c.parent_id = $1 AND c.status = $2
          ORDER BY c.created_at ASC
          LIMIT 3
        `, [comment.id, 'published']);
        
        comment.replies = repliesResult.rows;
      }

      return {
        comments,
        total,
      };
    } catch (error) {
      logger.error('Get product comments failed:', error);
      throw error;
    }
  }

  // 获取评论的回复列表
  static async getCommentReplies(
    commentId: number,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    replies: CommentDetail[];
    total: number;
  }> {
    try {
      // 查询回复总数
      const countResult = await query(
        'SELECT COUNT(*) as total FROM comments WHERE parent_id = $1 AND status = $2',
        [commentId, 'published']
      );
      const total = parseInt(countResult.rows[0].total);

      // 查询回复列表
      const offset = (page - 1) * pageSize;
      const repliesResult = await query(`
        SELECT 
          c.*,
          u.nickname as user_nickname,
          u.avatar as user_avatar
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        WHERE c.parent_id = $1 AND c.status = $2
        ORDER BY c.created_at ASC
        LIMIT $3 OFFSET $4
      `, [commentId, 'published', pageSize, offset]);

      return {
        replies: repliesResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Get comment replies failed:', error);
      throw error;
    }
  }

  // 更新评论
  static async update(id: number, updateData: UpdateCommentData): Promise<Comment | null> {
    try {
      const setFields: string[] = [];
      const values: any[] = [];
      let valueIndex = 1;

      // 构建动态更新字段
      Object.entries(updateData).forEach(([key, value]) => {
        if (value !== undefined) {
          if (key === 'content') {
            setFields.push(`${key} = $${valueIndex}`);
            values.push(value.trim());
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
        UPDATE comments 
        SET ${setFields.join(', ')} 
        WHERE id = $${valueIndex} AND status != 'deleted'
        RETURNING *
      `;
      values.push(id);

      const result = await query(sql, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      logger.info(`Comment updated successfully: ${id}`);
      return result.rows[0];
    } catch (error) {
      logger.error('Update comment failed:', error);
      throw error;
    }
  }

  // 软删除评论
  static async softDelete(id: number): Promise<boolean> {
    return withTransaction(async () => {
      try {
        // 软删除评论
        const result = await query(`
          UPDATE comments 
          SET status = 'deleted', updated_at = NOW()
          WHERE id = $1 AND status != 'deleted'
        `, [id]);

        if (result.rowCount === 0) {
          return false;
        }

        // 软删除所有子回复
        await query(`
          UPDATE comments 
          SET status = 'deleted', updated_at = NOW()
          WHERE parent_id = $1 AND status != 'deleted'
        `, [id]);

        logger.info(`Comment soft deleted: ${id}`);
        return true;
      } catch (error) {
        logger.error('Soft delete comment failed:', error);
        throw error;
      }
    });
  }

  // 隐藏评论
  static async hide(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE comments 
        SET status = 'hidden', updated_at = NOW()
        WHERE id = $1 AND status = 'published'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`Comment hidden: ${id}`);
      return true;
    } catch (error) {
      logger.error('Hide comment failed:', error);
      throw error;
    }
  }

  // 恢复评论
  static async restore(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE comments 
        SET status = 'published', updated_at = NOW()
        WHERE id = $1 AND status = 'hidden'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`Comment restored: ${id}`);
      return true;
    } catch (error) {
      logger.error('Restore comment failed:', error);
      throw error;
    }
  }

  // 获取用户的评论列表
  static async getUserComments(
    userId: number,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    comments: Array<CommentDetail & {
      product_name: string;
      product_slogan: string;
    }>;
    total: number;
  }> {
    try {
      // 查询总数
      const countResult = await query(
        'SELECT COUNT(*) as total FROM comments WHERE user_id = $1 AND status != $2',
        [userId, 'deleted']
      );
      const total = parseInt(countResult.rows[0].total);

      // 查询评论列表（包含产品信息）
      const offset = (page - 1) * pageSize;
      const dataResult = await query(`
        SELECT 
          c.*,
          u.nickname as user_nickname,
          u.avatar as user_avatar,
          p.name as product_name,
          p.slogan as product_slogan
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        LEFT JOIN products p ON c.product_id = p.id
        WHERE c.user_id = $1 AND c.status != $2 AND p.status = 'published'
        ORDER BY c.created_at DESC
        LIMIT $3 OFFSET $4
      `, [userId, 'deleted', pageSize, offset]);

      return {
        comments: dataResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Get user comments failed:', error);
      throw error;
    }
  }

  // 获取评论数统计
  static async getProductCommentCount(productId: number): Promise<number> {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM comments WHERE product_id = $1 AND status = $2',
        [productId, 'published']
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Get product comment count failed:', error);
      return 0;
    }
  }

  // 获取用户评论数统计
  static async getUserCommentCount(userId: number): Promise<number> {
    try {
      const result = await query(
        'SELECT COUNT(*) as count FROM comments WHERE user_id = $1 AND status = $2',
        [userId, 'published']
      );
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Get user comment count failed:', error);
      return 0;
    }
  }

  // 获取最近的评论活动
  static async getRecentComments(limit: number = 10): Promise<Array<CommentDetail & {
    product_name: string;
    product_slogan: string;
  }>> {
    try {
      const result = await query(`
        SELECT 
          c.*,
          u.nickname as user_nickname,
          u.avatar as user_avatar,
          p.name as product_name,
          p.slogan as product_slogan
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        LEFT JOIN products p ON c.product_id = p.id
        WHERE c.status = 'published' AND p.status = 'published'
        ORDER BY c.created_at DESC
        LIMIT $1
      `, [limit]);

      return result.rows;
    } catch (error) {
      logger.error('Get recent comments failed:', error);
      return [];
    }
  }

  // 删除产品相关的所有评论（级联删除时使用）
  static async deleteByProduct(productId: number): Promise<number> {
    try {
      const result = await query(
        'DELETE FROM comments WHERE product_id = $1',
        [productId]
      );

      logger.info(`Deleted ${result.rowCount} comments for product ${productId}`);
      return result.rowCount || 0;
    } catch (error) {
      logger.error('Delete comments by product failed:', error);
      throw error;
    }
  }

  // 删除用户的所有评论（用户删除时使用）
  static async deleteByUser(userId: number): Promise<number> {
    try {
      const result = await query(
        'DELETE FROM comments WHERE user_id = $1',
        [userId]
      );

      logger.info(`Deleted ${result.rowCount} comments for user ${userId}`);
      return result.rowCount || 0;
    } catch (error) {
      logger.error('Delete comments by user failed:', error);
      throw error;
    }
  }

  // 检查用户是否可以编辑评论（5分钟内）
  static async canUserEdit(commentId: number, userId: number): Promise<boolean> {
    try {
      const result = await query(`
        SELECT id FROM comments 
        WHERE id = $1 AND user_id = $2 AND status = 'published'
        AND created_at > NOW() - INTERVAL '5 minutes'
      `, [commentId, userId]);
      
      return result.rows.length > 0;
    } catch (error) {
      logger.error('Check user edit permission failed:', error);
      return false;
    }
  }

  // 获取评论趋势统计
  static async getCommentTrends(days: number = 7): Promise<Array<{
    date: string;
    count: number;
  }>> {
    try {
      const result = await query(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as count
        FROM comments 
        WHERE created_at >= NOW() - INTERVAL '${days} days' AND status = 'published'
        GROUP BY DATE(created_at)
        ORDER BY date ASC
      `);

      return result.rows.map(row => ({
        date: row.date,
        count: parseInt(row.count)
      }));
    } catch (error) {
      logger.error('Get comment trends failed:', error);
      return [];
    }
  }

  // 搜索评论
  static async searchComments(
    keyword: string,
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    comments: Array<CommentDetail & {
      product_name: string;
      product_slogan: string;
    }>;
    total: number;
  }> {
    try {
      // 查询总数
      const countResult = await query(`
        SELECT COUNT(*) as total 
        FROM comments c
        LEFT JOIN products p ON c.product_id = p.id
        WHERE c.content ILIKE $1 AND c.status = 'published' AND p.status = 'published'
      `, [`%${keyword}%`]);
      const total = parseInt(countResult.rows[0].total);

      // 查询搜索结果
      const offset = (page - 1) * pageSize;
      const dataResult = await query(`
        SELECT 
          c.*,
          u.nickname as user_nickname,
          u.avatar as user_avatar,
          p.name as product_name,
          p.slogan as product_slogan
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        LEFT JOIN products p ON c.product_id = p.id
        WHERE c.content ILIKE $1 AND c.status = 'published' AND p.status = 'published'
        ORDER BY c.created_at DESC
        LIMIT $2 OFFSET $3
      `, [`%${keyword}%`, pageSize, offset]);

      return {
        comments: dataResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Search comments failed:', error);
      throw error;
    }
  }
}

export default CommentModel;