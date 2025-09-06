import { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler';
import { pool } from '../utils/database';


// =======================================================
// 管理员控制器
// =======================================================

// 获取系统统计信息
export const getSystemStats = async (req: Request, res: Response) => {
  try {
    const client = await pool.connect();
    
    try {
      // 获取各项统计数据
      const [
        userStats,
        productStats,
        commentStats,
        upvoteStats
      ] = await Promise.all([
        // 用户统计
        client.query(`
          SELECT 
            COUNT(*) as total_users,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 day' THEN 1 END) as new_users_today,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_users_week,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_users_month,
            COUNT(CASE WHEN is_system_admin = true THEN 1 END) as admin_users
          FROM users
        `),
        
        // 产品统计
        client.query(`
          SELECT 
            COUNT(*) as total_products,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 day' THEN 1 END) as new_products_today,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_products_week,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_products_month,
            COUNT(CASE WHEN status = 'active' THEN 1 END) as active_products,
            COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_products,
            COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_products
          FROM products
        `),
        
        // 评论统计
        client.query(`
          SELECT 
            COUNT(*) as total_comments,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 day' THEN 1 END) as new_comments_today,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_comments_week,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_comments_month
          FROM comments
        `),
        
        // 点赞统计
        client.query(`
          SELECT 
            COUNT(*) as total_upvotes,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '1 day' THEN 1 END) as new_upvotes_today,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '7 days' THEN 1 END) as new_upvotes_week,
            COUNT(CASE WHEN created_at >= NOW() - INTERVAL '30 days' THEN 1 END) as new_upvotes_month
          FROM upvotes
        `)
      ]);

      const stats = {
        users: userStats.rows[0],
        products: productStats.rows[0],
        comments: commentStats.rows[0],
        upvotes: upvoteStats.rows[0]
      };

      res.json({
        code: 0,
        message: '获取系统统计成功',
        data: stats
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('获取系统统计失败:', error);
    throw new AppError('获取系统统计失败', 500);
  }
};

// 获取用户列表
export const getUsers = async (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      limit = '20',
      search = '',
      status = '',
      sort = 'created_at',
      order = 'desc'
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    let whereClause = 'WHERE 1=1';
    const queryParams: any[] = [];

    // 搜索条件
    if (search) {
      queryParams.push(`%${search}%`);
      whereClause += ` AND (nickname ILIKE $${queryParams.length} OR phone ILIKE $${queryParams.length})`;
    }

    // 状态筛选
    if (status === 'admin') {
      whereClause += ' AND is_system_admin = true';
    } else if (status === 'regular') {
      whereClause += ' AND is_system_admin = false';
    }

    // 排序
    const validSorts = ['created_at', 'updated_at', 'nickname', 'phone'];
    const sortField = validSorts.includes(sort) ? sort : 'created_at';
    const orderDirection = order === 'asc' ? 'ASC' : 'DESC';

    const client = await pool.connect();
    
    try {
      // 获取总数
      const countQuery = `SELECT COUNT(*) FROM users ${whereClause}`;
      const countResult = await client.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].count);

      // 获取用户列表
      queryParams.push(limitNum, offset);
      const usersQuery = `
        SELECT 
          id,
          phone,
          nickname,
          avatar,
          is_system_admin,
          created_at,
          updated_at,
          (SELECT COUNT(*) FROM products WHERE user_id = users.id) as product_count,
          (SELECT COUNT(*) FROM comments WHERE user_id = users.id) as comment_count
        FROM users
        ${whereClause}
        ORDER BY ${sortField} ${orderDirection}
        LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}
      `;
      
      const usersResult = await client.query(usersQuery, queryParams);

      res.json({
        code: 0,
        message: '获取用户列表成功',
        data: {
          users: usersResult.rows,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages: Math.ceil(total / limitNum)
          }
        }
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('获取用户列表失败:', error);
    throw new AppError('获取用户列表失败', 500);
  }
};

// 更新用户信息
export const updateUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { nickname, is_system_admin } = req.body;

    const userId = parseInt(id);
    if (isNaN(userId)) {
      throw new AppError('无效的用户ID', 400);
    }

    const client = await pool.connect();
    
    try {
      // 检查用户是否存在
      const userCheck = await client.query('SELECT id FROM users WHERE id = $1', [userId]);
      if (userCheck.rows.length === 0) {
        throw new AppError('用户不存在', 404);
      }

      // 更新用户信息
      const updateFields: string[] = [];
      const updateValues: any[] = [];
      let paramCount = 1;

      if (nickname !== undefined) {
        updateFields.push(`nickname = $${paramCount++}`);
        updateValues.push(nickname);
      }

      if (is_system_admin !== undefined) {
        updateFields.push(`is_system_admin = $${paramCount++}`);
        updateValues.push(is_system_admin);
      }

      if (updateFields.length === 0) {
        throw new AppError('没有要更新的字段', 400);
      }

      updateFields.push(`updated_at = $${paramCount++}`);
      updateValues.push(new Date());
      updateValues.push(userId);

      const updateQuery = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramCount}
        RETURNING id, phone, nickname, avatar, is_system_admin, created_at, updated_at
      `;

      const result = await client.query(updateQuery, updateValues);

      res.json({
        code: 0,
        message: '更新用户信息成功',
        data: result.rows[0]
      });
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('更新用户信息失败:', error);
    throw new AppError('更新用户信息失败', 500);
  }
};

// 删除用户
export const deleteUser = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = parseInt(id);
    
    if (isNaN(userId)) {
      throw new AppError('无效的用户ID', 400);
    }

    // 不能删除自己
    if (userId === req.user!.id) {
      throw new AppError('不能删除自己的账户', 400);
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // 检查用户是否存在
      const userCheck = await client.query('SELECT id, is_system_admin FROM users WHERE id = $1', [userId]);
      if (userCheck.rows.length === 0) {
        throw new AppError('用户不存在', 404);
      }

      const targetUser = userCheck.rows[0];
      
      // 不允许删除其他管理员
      if (targetUser.is_system_admin) {
        throw new AppError('不能删除管理员账户', 400);
      }

      // 删除用户相关的数据
      await client.query('DELETE FROM upvotes WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM comments WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM products WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM users WHERE id = $1', [userId]);

      await client.query('COMMIT');

      res.json({
        code: 0,
        message: '用户删除成功'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('删除用户失败:', error);
    throw new AppError('删除用户失败', 500);
  }
};

// 获取产品管理列表
export const getProductsForAdmin = async (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      limit = '20',
      search = '',
      status = '',
      category = '',
      sort = 'created_at',
      order = 'desc'
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    let whereClause = 'WHERE 1=1';
    const queryParams: any[] = [];

    // 搜索条件
    if (search) {
      queryParams.push(`%${search}%`);
      whereClause += ` AND (p.title ILIKE $${queryParams.length} OR p.description ILIKE $${queryParams.length})`;
    }

    // 状态筛选
    if (status) {
      queryParams.push(status);
      whereClause += ` AND p.status = $${queryParams.length}`;
    }

    // 分类筛选
    if (category) {
      queryParams.push(parseInt(category));
      whereClause += ` AND p.category_id = $${queryParams.length}`;
    }

    // 排序
    const validSorts = ['created_at', 'updated_at', 'title', 'upvote_count'];
    const sortField = validSorts.includes(sort) ? sort : 'created_at';
    const orderDirection = order === 'asc' ? 'ASC' : 'DESC';

    const client = await pool.connect();
    
    try {
      // 获取总数
      const countQuery = `
        SELECT COUNT(*) 
        FROM products p
        LEFT JOIN users u ON p.user_id = u.id
        LEFT JOIN categories c ON p.category_id = c.id
        ${whereClause}
      `;
      const countResult = await client.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].count);

      // 获取产品列表
      queryParams.push(limitNum, offset);
      const productsQuery = `
        SELECT 
          p.id,
          p.title,
          p.description,
          p.product_url,
          p.images,
          p.status,
          p.created_at,
          p.updated_at,
          p.upvote_count,
          u.id as user_id,
          u.nickname as author_name,
          u.phone as author_phone,
          c.id as category_id,
          c.name as category_name,
          (SELECT COUNT(*) FROM comments WHERE product_id = p.id) as comment_count
        FROM products p
        LEFT JOIN users u ON p.user_id = u.id
        LEFT JOIN categories c ON p.category_id = c.id
        ${whereClause}
        ORDER BY p.${sortField} ${orderDirection}
        LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}
      `;
      
      const productsResult = await client.query(productsQuery, queryParams);

      res.json({
        code: 0,
        message: '获取产品列表成功',
        data: {
          products: productsResult.rows,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages: Math.ceil(total / limitNum)
          }
        }
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('获取产品管理列表失败:', error);
    throw new AppError('获取产品管理列表失败', 500);
  }
};

// 更新产品状态
export const updateProductStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, rejection_reason } = req.body;

    const productId = parseInt(id);
    if (isNaN(productId)) {
      throw new AppError('无效的产品ID', 400);
    }

    const validStatuses = ['active', 'pending', 'rejected'];
    if (!validStatuses.includes(status)) {
      throw new AppError('无效的产品状态', 400);
    }

    const client = await pool.connect();
    
    try {
      // 检查产品是否存在
      const productCheck = await client.query('SELECT id FROM products WHERE id = $1', [productId]);
      if (productCheck.rows.length === 0) {
        throw new AppError('产品不存在', 404);
      }

      // 更新产品状态
      const updateQuery = `
        UPDATE products 
        SET status = $1, rejection_reason = $2, updated_at = $3
        WHERE id = $4
        RETURNING id, title, status, rejection_reason, updated_at
      `;

      const result = await client.query(updateQuery, [
        status,
        status === 'rejected' ? rejection_reason : null,
        new Date(),
        productId
      ]);

      res.json({
        code: 0,
        message: '更新产品状态成功',
        data: result.rows[0]
      });
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('更新产品状态失败:', error);
    throw new AppError('更新产品状态失败', 500);
  }
};

// 删除产品
export const deleteProduct = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const productId = parseInt(id);
    
    if (isNaN(productId)) {
      throw new AppError('无效的产品ID', 400);
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // 检查产品是否存在
      const productCheck = await client.query('SELECT id FROM products WHERE id = $1', [productId]);
      if (productCheck.rows.length === 0) {
        throw new AppError('产品不存在', 404);
      }

      // 删除相关数据
      await client.query('DELETE FROM upvotes WHERE product_id = $1', [productId]);
      await client.query('DELETE FROM comments WHERE product_id = $1', [productId]);
      await client.query('DELETE FROM products WHERE id = $1', [productId]);

      await client.query('COMMIT');

      res.json({
        code: 0,
        message: '产品删除成功'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('删除产品失败:', error);
    throw new AppError('删除产品失败', 500);
  }
};

// 获取评论管理列表
export const getCommentsForAdmin = async (req: Request, res: Response) => {
  try {
    const {
      page = '1',
      limit = '20',
      search = '',
      product_id = '',
      sort = 'created_at',
      order = 'desc'
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (pageNum - 1) * limitNum;

    let whereClause = 'WHERE 1=1';
    const queryParams: any[] = [];

    // 搜索条件
    if (search) {
      queryParams.push(`%${search}%`);
      whereClause += ` AND c.content ILIKE $${queryParams.length}`;
    }

    // 产品筛选
    if (product_id) {
      queryParams.push(parseInt(product_id));
      whereClause += ` AND c.product_id = $${queryParams.length}`;
    }

    // 排序
    const validSorts = ['created_at', 'updated_at'];
    const sortField = validSorts.includes(sort) ? sort : 'created_at';
    const orderDirection = order === 'asc' ? 'ASC' : 'DESC';

    const client = await pool.connect();
    
    try {
      // 获取总数
      const countQuery = `
        SELECT COUNT(*) 
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        LEFT JOIN products p ON c.product_id = p.id
        ${whereClause}
      `;
      const countResult = await client.query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].count);

      // 获取评论列表
      queryParams.push(limitNum, offset);
      const commentsQuery = `
        SELECT 
          c.id,
          c.content,
          c.parent_id,
          c.created_at,
          c.updated_at,
          u.id as user_id,
          u.nickname as user_nickname,
          u.phone as user_phone,
          p.id as product_id,
          p.title as product_title
        FROM comments c
        LEFT JOIN users u ON c.user_id = u.id
        LEFT JOIN products p ON c.product_id = p.id
        ${whereClause}
        ORDER BY c.${sortField} ${orderDirection}
        LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}
      `;
      
      const commentsResult = await client.query(commentsQuery, queryParams);

      res.json({
        code: 0,
        message: '获取评论列表成功',
        data: {
          comments: commentsResult.rows,
          pagination: {
            page: pageNum,
            limit: limitNum,
            total,
            totalPages: Math.ceil(total / limitNum)
          }
        }
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('获取评论管理列表失败:', error);
    throw new AppError('获取评论管理列表失败', 500);
  }
};

// 删除评论
export const deleteComment = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const commentId = parseInt(id);
    
    if (isNaN(commentId)) {
      throw new AppError('无效的评论ID', 400);
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      // 检查评论是否存在
      const commentCheck = await client.query('SELECT id FROM comments WHERE id = $1', [commentId]);
      if (commentCheck.rows.length === 0) {
        throw new AppError('评论不存在', 404);
      }

      // 删除子评论
      await client.query('DELETE FROM comments WHERE parent_id = $1', [commentId]);
      
      // 删除主评论
      await client.query('DELETE FROM comments WHERE id = $1', [commentId]);

      await client.query('COMMIT');

      res.json({
        code: 0,
        message: '评论删除成功'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('删除评论失败:', error);
    throw new AppError('删除评论失败', 500);
  }
};

// 获取系统设置
export const getSystemSettings = async (req: Request, res: Response) => {
  try {
    const client = await pool.connect();
    
    try {
      const result = await client.query('SELECT key, value, description FROM system_settings ORDER BY key');
      
      const settings: Record<string, any> = {};
      result.rows.forEach((row: any) => {
        settings[row.key] = {
          value: row.value,
          description: row.description
        };
      });

      res.json({
        code: 0,
        message: '获取系统设置成功',
        data: settings
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('获取系统设置失败:', error);
    throw new AppError('获取系统设置失败', 500);
  }
};

// 更新系统设置
export const updateSystemSettings = async (req: Request, res: Response) => {
  try {
    const settings = req.body;
    
    if (!settings || typeof settings !== 'object') {
      throw new AppError('无效的设置数据', 400);
    }

    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      for (const [key, value] of Object.entries(settings)) {
        await client.query(`
          INSERT INTO system_settings (key, value, updated_at)
          VALUES ($1, $2, $3)
          ON CONFLICT (key) 
          DO UPDATE SET value = $2, updated_at = $3
        `, [key, value, new Date()]);
      }

      await client.query('COMMIT');

      res.json({
        code: 0,
        message: '系统设置更新成功'
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    console.error('更新系统设置失败:', error);
    throw new AppError('更新系统设置失败', 500);
  }
};