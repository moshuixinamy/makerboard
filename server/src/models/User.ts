import { query, withTransaction } from '@/utils/database';
import { logger } from '@/utils/logger';
import PasswordUtils from '@/utils/password';

// 用户接口定义
export interface User {
  id: number;
  phone: string;
  password_hash: string;
  nickname?: string;
  avatar?: string;
  status: 'active' | 'blocked' | 'deleted';
  is_system_admin: boolean;
  last_login_at?: Date;
  created_at: Date;
  updated_at: Date;
}

// 创建用户时的数据
export interface CreateUserData {
  phone: string;
  password: string;
  nickname?: string;
  avatar?: string;
}

// 更新用户时的数据
export interface UpdateUserData {
  nickname?: string;
  avatar?: string;
  last_login_at?: Date;
  status?: 'active' | 'blocked' | 'deleted';
}

// 用户查询结果（不包含敏感信息）
export interface UserProfile {
  id: number;
  phone: string;
  nickname?: string;
  avatar?: string;
  status: string;
  is_system_admin: boolean;
  created_at: Date;
  updated_at: Date;
}

// 用户模型类
export class UserModel {
  // 通过手机号查找用户
  static async findByPhone(phone: string): Promise<User | null> {
    try {
      const result = await query(
        'SELECT * FROM users WHERE phone = $1 AND status != $2',
        [phone, 'deleted']
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find user by phone failed:', error);
      throw error;
    }
  }

  // 通过ID查找用户
  static async findById(id: number): Promise<User | null> {
    try {
      const result = await query(
        'SELECT * FROM users WHERE id = $1 AND status != $2',
        [id, 'deleted']
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find user by ID failed:', error);
      throw error;
    }
  }

  // 获取用户资料（不包含敏感信息）
  static async getProfile(id: number): Promise<UserProfile | null> {
    try {
      const result = await query(`
        SELECT 
          id, phone, nickname, avatar, status, is_system_admin, created_at, updated_at
        FROM users 
        WHERE id = $1 AND status != $2
      `, [id, 'deleted']);
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Get user profile failed:', error);
      throw error;
    }
  }

  // 创建新用户
  static async create(userData: CreateUserData): Promise<User> {
    return withTransaction(async () => {
      try {
        // 检查手机号是否已存在
        const existingUser = await this.findByPhone(userData.phone);
        if (existingUser) {
          throw new Error('手机号已被注册');
        }

        // 加密密码
        const hashedPassword = await PasswordUtils.hashPassword(userData.password);
        
        // 生成默认昵称
        const defaultNickname = userData.nickname || `用户${userData.phone.slice(-4)}`;

        // 插入用户记录
        const result = await query(`
          INSERT INTO users (phone, password_hash, nickname, avatar, created_at, updated_at)
          VALUES ($1, $2, $3, $4, NOW(), NOW())
          RETURNING *
        `, [
          userData.phone,
          hashedPassword,
          defaultNickname,
          userData.avatar
        ]);

        const newUser = result.rows[0];
        logger.info(`User created successfully: ${newUser.id}`);
        
        return newUser;
      } catch (error) {
        logger.error('Create user failed:', error);
        throw error;
      }
    });
  }

  // 更新用户信息
  static async update(id: number, updateData: UpdateUserData): Promise<User | null> {
    try {
      const setFields: string[] = [];
      const values: any[] = [];
      let valueIndex = 1;

      // 构建动态更新字段
      Object.entries(updateData).forEach(([key, value]) => {
        if (value !== undefined) {
          setFields.push(`${key} = $${valueIndex}`);
          values.push(value);
          valueIndex++;
        }
      });

      if (setFields.length === 0) {
        throw new Error('No fields to update');
      }

      // 添加 updated_at
      setFields.push(`updated_at = NOW()`);

      const sql = `
        UPDATE users 
        SET ${setFields.join(', ')} 
        WHERE id = $${valueIndex} AND status != 'deleted'
        RETURNING *
      `;
      values.push(id);

      const result = await query(sql, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      logger.info(`User updated successfully: ${id}`);
      return result.rows[0];
    } catch (error) {
      logger.error('Update user failed:', error);
      throw error;
    }
  }

  // 更新密码
  static async updatePassword(id: number, newPassword: string): Promise<boolean> {
    try {
      // 加密新密码
      const hashedPassword = await PasswordUtils.hashPassword(newPassword);

      const result = await query(`
        UPDATE users 
        SET password_hash = $1, updated_at = NOW()
        WHERE id = $2 AND status != 'deleted'
      `, [hashedPassword, id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`Password updated for user: ${id}`);
      return true;
    } catch (error) {
      logger.error('Update password failed:', error);
      throw error;
    }
  }

  // 验证用户密码
  static async verifyPassword(id: number, password: string): Promise<boolean> {
    try {
      const user = await this.findById(id);
      if (!user) {
        return false;
      }

      return await PasswordUtils.comparePassword(password, user.password_hash);
    } catch (error) {
      logger.error('Verify password failed:', error);
      return false;
    }
  }

  // 更新最后登录时间
  static async updateLastLogin(id: number): Promise<void> {
    try {
      await query(
        'UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1',
        [id]
      );
      
      logger.debug(`Last login updated for user: ${id}`);
    } catch (error) {
      logger.error('Update last login failed:', error);
      // 不抛出错误，因为这不是关键操作
    }
  }

  // 软删除用户
  static async softDelete(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE users 
        SET status = 'deleted', updated_at = NOW()
        WHERE id = $1 AND status != 'deleted'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`User soft deleted: ${id}`);
      return true;
    } catch (error) {
      logger.error('Soft delete user failed:', error);
      throw error;
    }
  }

  // 封禁用户
  static async blockUser(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE users 
        SET status = 'blocked', updated_at = NOW()
        WHERE id = $1 AND status = 'active'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`User blocked: ${id}`);
      return true;
    } catch (error) {
      logger.error('Block user failed:', error);
      throw error;
    }
  }

  // 解封用户
  static async unblockUser(id: number): Promise<boolean> {
    try {
      const result = await query(`
        UPDATE users 
        SET status = 'active', updated_at = NOW()
        WHERE id = $1 AND status = 'blocked'
      `, [id]);

      if (result.rowCount === 0) {
        return false;
      }

      logger.info(`User unblocked: ${id}`);
      return true;
    } catch (error) {
      logger.error('Unblock user failed:', error);
      throw error;
    }
  }

  // 获取用户统计信息
  static async getStats(id: number): Promise<{
    productsCount: number;
    upvotesCount: number;
    commentsCount: number;
  }> {
    try {
      const result = await query(`
        SELECT 
          (SELECT COUNT(*) FROM products WHERE author_id = $1 AND status = 'published') as products_count,
          (SELECT COUNT(*) FROM upvotes WHERE user_id = $1) as upvotes_count,
          (SELECT COUNT(*) FROM comments WHERE user_id = $1 AND status = 'published') as comments_count
      `, [id]);

      const stats = result.rows[0];
      return {
        productsCount: parseInt(stats.products_count),
        upvotesCount: parseInt(stats.upvotes_count),
        commentsCount: parseInt(stats.comments_count),
      };
    } catch (error) {
      logger.error('Get user stats failed:', error);
      return {
        productsCount: 0,
        upvotesCount: 0,
        commentsCount: 0,
      };
    }
  }

  // 检查用户是否为管理员
  static async isAdmin(id: number): Promise<boolean> {
    try {
      const result = await query(
        'SELECT is_system_admin FROM users WHERE id = $1',
        [id]
      );
      
      return result.rows[0]?.is_system_admin || false;
    } catch (error) {
      logger.error('Check admin status failed:', error);
      return false;
    }
  }

  // 获取用户列表（管理员功能）
  static async getList(
    page: number = 1,
    pageSize: number = 10,
    status?: string,
    search?: string
  ): Promise<{
    users: UserProfile[];
    total: number;
  }> {
    try {
      let whereConditions = ['status != $1'];
      let queryParams: any[] = ['deleted'];
      let paramIndex = 2;

      // 状态过滤
      if (status && status !== 'all') {
        whereConditions.push(`status = $${paramIndex}`);
        queryParams.push(status);
        paramIndex++;
      }

      // 搜索过滤
      if (search) {
        whereConditions.push(`(phone LIKE $${paramIndex} OR nickname LIKE $${paramIndex})`);
        queryParams.push(`%${search}%`);
        paramIndex++;
      }

      const whereClause = whereConditions.join(' AND ');

      // 查询总数
      const countResult = await query(`
        SELECT COUNT(*) as total FROM users WHERE ${whereClause}
      `, queryParams);
      const total = parseInt(countResult.rows[0].total);

      // 查询数据
      const offset = (page - 1) * pageSize;
      const dataResult = await query(`
        SELECT id, phone, nickname, avatar, status, is_system_admin, created_at, updated_at
        FROM users 
        WHERE ${whereClause}
        ORDER BY created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `, [...queryParams, pageSize, offset]);

      return {
        users: dataResult.rows,
        total,
      };
    } catch (error) {
      logger.error('Get user list failed:', error);
      throw error;
    }
  }
}

export default UserModel;