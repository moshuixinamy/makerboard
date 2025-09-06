import { query, withTransaction } from '@/utils/database';
import { logger } from '@/utils/logger';

// 产品分类接口定义
export interface ProductCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  sort_order: number;
  created_at: Date;
}

// 分类统计信息
export interface CategoryStats {
  id: number;
  name: string;
  slug: string;
  description?: string;
  sort_order: number;
  product_count: number;
  created_at: Date;
}

// 创建分类时的数据
export interface CreateCategoryData {
  name: string;
  slug: string;
  description?: string;
  sort_order?: number;
}

// 更新分类时的数据
export interface UpdateCategoryData {
  name?: string;
  slug?: string;
  description?: string;
  sort_order?: number;
}

// 产品分类模型类
export class ProductCategoryModel {
  // 获取所有分类
  static async getAll(): Promise<ProductCategory[]> {
    try {
      const result = await query(`
        SELECT * FROM product_categories 
        ORDER BY sort_order ASC, created_at ASC
      `);
      
      return result.rows;
    } catch (error) {
      logger.error('Get all categories failed:', error);
      throw error;
    }
  }

  // 获取分类列表（包含产品数量统计）
  static async getListWithStats(): Promise<CategoryStats[]> {
    try {
      const result = await query(`
        SELECT 
          c.*,
          COUNT(p.id) as product_count
        FROM product_categories c
        LEFT JOIN products p ON c.id = p.category_id AND p.status = 'published'
        GROUP BY c.id
        ORDER BY c.sort_order ASC, c.created_at ASC
      `);
      
      return result.rows.map(row => ({
        ...row,
        product_count: parseInt(row.product_count)
      }));
    } catch (error) {
      logger.error('Get categories with stats failed:', error);
      throw error;
    }
  }

  // 通过ID查找分类
  static async findById(id: number): Promise<ProductCategory | null> {
    try {
      const result = await query(
        'SELECT * FROM product_categories WHERE id = $1',
        [id]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find category by ID failed:', error);
      throw error;
    }
  }

  // 通过slug查找分类
  static async findBySlug(slug: string): Promise<ProductCategory | null> {
    try {
      const result = await query(
        'SELECT * FROM product_categories WHERE slug = $1',
        [slug]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find category by slug failed:', error);
      throw error;
    }
  }

  // 创建新分类
  static async create(categoryData: CreateCategoryData): Promise<ProductCategory> {
    return withTransaction(async () => {
      try {
        // 检查名称是否已存在
        const existingName = await this.findByName(categoryData.name);
        if (existingName) {
          throw new Error('分类名称已存在');
        }

        // 检查slug是否已存在
        const existingSlug = await this.findBySlug(categoryData.slug);
        if (existingSlug) {
          throw new Error('分类标识已存在');
        }

        // 如果没有指定排序，设为最大值+1
        let sortOrder = categoryData.sort_order;
        if (sortOrder === undefined) {
          const maxResult = await query(
            'SELECT COALESCE(MAX(sort_order), 0) + 1 as next_sort FROM product_categories'
          );
          sortOrder = maxResult.rows[0].next_sort;
        }

        // 插入分类记录
        const result = await query(`
          INSERT INTO product_categories (name, slug, description, sort_order, created_at)
          VALUES ($1, $2, $3, $4, NOW())
          RETURNING *
        `, [
          categoryData.name,
          categoryData.slug,
          categoryData.description,
          sortOrder
        ]);

        const newCategory = result.rows[0];
        logger.info(`Category created successfully: ${newCategory.id}`);
        
        return newCategory;
      } catch (error) {
        logger.error('Create category failed:', error);
        throw error;
      }
    });
  }

  // 更新分类信息
  static async update(id: number, updateData: UpdateCategoryData): Promise<ProductCategory | null> {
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

      const sql = `
        UPDATE product_categories 
        SET ${setFields.join(', ')} 
        WHERE id = $${valueIndex}
        RETURNING *
      `;
      values.push(id);

      const result = await query(sql, values);
      
      if (result.rows.length === 0) {
        return null;
      }

      logger.info(`Category updated successfully: ${id}`);
      return result.rows[0];
    } catch (error) {
      logger.error('Update category failed:', error);
      throw error;
    }
  }

  // 删除分类
  static async delete(id: number): Promise<boolean> {
    return withTransaction(async () => {
      try {
        // 检查是否有产品使用此分类
        const productResult = await query(
          'SELECT COUNT(*) as count FROM products WHERE category_id = $1',
          [id]
        );
        
        const productCount = parseInt(productResult.rows[0].count);
        if (productCount > 0) {
          // 将使用此分类的产品的分类设为null
          await query(
            'UPDATE products SET category_id = NULL WHERE category_id = $1',
            [id]
          );
        }

        // 删除分类
        const result = await query(
          'DELETE FROM product_categories WHERE id = $1',
          [id]
        );

        if (result.rowCount === 0) {
          return false;
        }

        logger.info(`Category deleted successfully: ${id}, products updated: ${productCount}`);
        return true;
      } catch (error) {
        logger.error('Delete category failed:', error);
        throw error;
      }
    });
  }

  // 通过名称查找分类
  private static async findByName(name: string): Promise<ProductCategory | null> {
    try {
      const result = await query(
        'SELECT * FROM product_categories WHERE name = $1',
        [name]
      );
      
      return result.rows[0] || null;
    } catch (error) {
      logger.error('Find category by name failed:', error);
      throw error;
    }
  }

  // 调整分类排序
  static async updateSortOrder(id: number, newSortOrder: number): Promise<boolean> {
    return withTransaction(async () => {
      try {
        // 获取当前分类的排序值
        const currentResult = await query(
          'SELECT sort_order FROM product_categories WHERE id = $1',
          [id]
        );
        
        if (currentResult.rows.length === 0) {
          return false;
        }
        
        const currentSortOrder = currentResult.rows[0].sort_order;
        
        if (currentSortOrder === newSortOrder) {
          return true; // 排序未变化
        }

        // 调整其他分类的排序值
        if (newSortOrder > currentSortOrder) {
          // 向下移动：将中间的分类向上移动
          await query(`
            UPDATE product_categories 
            SET sort_order = sort_order - 1 
            WHERE sort_order > $1 AND sort_order <= $2 AND id != $3
          `, [currentSortOrder, newSortOrder, id]);
        } else {
          // 向上移动：将中间的分类向下移动
          await query(`
            UPDATE product_categories 
            SET sort_order = sort_order + 1 
            WHERE sort_order >= $1 AND sort_order < $2 AND id != $3
          `, [newSortOrder, currentSortOrder, id]);
        }

        // 更新目标分类的排序值
        const result = await query(
          'UPDATE product_categories SET sort_order = $1 WHERE id = $2',
          [newSortOrder, id]
        );

        logger.info(`Category sort order updated: ${id}, from ${currentSortOrder} to ${newSortOrder}`);
        return result.rowCount > 0;
      } catch (error) {
        logger.error('Update category sort order failed:', error);
        throw error;
      }
    });
  }

  // 获取分类的产品数量
  static async getProductCount(id: number): Promise<number> {
    try {
      const result = await query(`
        SELECT COUNT(*) as count 
        FROM products 
        WHERE category_id = $1 AND status = 'published'
      `, [id]);
      
      return parseInt(result.rows[0].count);
    } catch (error) {
      logger.error('Get category product count failed:', error);
      return 0;
    }
  }

  // 获取热门分类（按产品数量排序）
  static async getPopularCategories(limit: number = 10): Promise<CategoryStats[]> {
    try {
      const result = await query(`
        SELECT 
          c.*,
          COUNT(p.id) as product_count
        FROM product_categories c
        LEFT JOIN products p ON c.id = p.category_id AND p.status = 'published'
        GROUP BY c.id
        HAVING COUNT(p.id) > 0
        ORDER BY product_count DESC, c.name ASC
        LIMIT $1
      `, [limit]);
      
      return result.rows.map(row => ({
        ...row,
        product_count: parseInt(row.product_count)
      }));
    } catch (error) {
      logger.error('Get popular categories failed:', error);
      throw error;
    }
  }

  // 生成唯一的slug
  static generateUniqueSlug(name: string): string {
    // 将中文转换为拼音或英文的基础处理
    let slug = name
      .toLowerCase()
      .replace(/[^\w\s-]/g, '') // 移除特殊字符
      .replace(/\s+/g, '-')     // 空格替换为短横线
      .replace(/-+/g, '-')      // 多个短横线合并为一个
      .trim();

    // 如果是中文，使用简单的映射或保持原样
    if (/[\u4e00-\u9fff]/.test(slug)) {
      // 简单的中文到英文映射
      const chineseToEnglish: { [key: string]: string } = {
        '开发工具': 'dev-tools',
        '设计工具': 'design-tools',
        '效率工具': 'productivity',
        'AI工具': 'ai-tools',
        '营销工具': 'marketing',
        '其他': 'others'
      };
      
      slug = chineseToEnglish[name] || slug;
    }

    return slug || 'category';
  }

  // 验证slug格式
  static isValidSlug(slug: string): boolean {
    const slugRegex = /^[a-z0-9-]+$/;
    return slugRegex.test(slug) && slug.length > 0 && slug.length <= 50;
  }
}

export default ProductCategoryModel;