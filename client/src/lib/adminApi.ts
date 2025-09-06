import axios from 'axios';
import { authUtils } from './auth';

// =======================================================
// 管理后台 API 服务
// =======================================================

// 创建管理后台专用的 axios 实例
const adminApi = axios.create({
  baseURL: `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/admin`,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器 - 自动添加认证头
adminApi.interceptors.request.use(
  (config) => {
    const token = authUtils.getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// 响应拦截器 - 统一错误处理
adminApi.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // 处理认证错误
    if (error.response?.status === 401) {
      authUtils.removeToken();
      authUtils.removeStoredUserProfile();
      // 重定向到登录页
      if (typeof window !== 'undefined') {
        window.location.href = '/';
      }
    }
    
    // 处理权限错误
    if (error.response?.status === 403) {
      if (typeof window !== 'undefined') {
        alert('没有管理员权限');
        window.location.href = '/';
      }
    }
    
    return Promise.reject(error);
  }
);

// =======================================================
// 系统统计接口
// =======================================================

// 获取系统统计信息
export const getSystemStats = () => {
  return adminApi.get('/stats');
};

// =======================================================
// 用户管理接口
// =======================================================

// 用户查询参数类型
interface UserQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'admin' | 'regular' | '';
  sort?: string;
  order?: 'asc' | 'desc';
}

// 获取用户列表
export const getUsers = (params: UserQueryParams = {}) => {
  return adminApi.get('/users', { params });
};

// 更新用户信息
export const updateUser = (id: number, data: {
  nickname?: string;
  is_system_admin?: boolean;
}) => {
  return adminApi.put(`/users/${id}`, data);
};

// 删除用户
export const deleteUser = (id: number) => {
  return adminApi.delete(`/users/${id}`);
};

// =======================================================
// 产品管理接口
// =======================================================

// 产品查询参数类型
interface ProductQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'pending' | 'rejected' | '';
  category?: string;
  sort?: string;
  order?: 'asc' | 'desc';
}

// 获取产品管理列表
export const getProducts = (params: ProductQueryParams = {}) => {
  return adminApi.get('/products', { params });
};

// 更新产品信息
export const updateProduct = (id: number, data: {
  status?: 'active' | 'pending' | 'rejected';
  title?: string;
  description?: string;
  rejection_reason?: string;
}) => {
  return adminApi.put(`/products/${id}`, data);
};

// 更新产品状态（保留兼容性）
export const updateProductStatus = (id: number, data: {
  status: 'active' | 'pending' | 'rejected';
  rejection_reason?: string;
}) => {
  return adminApi.put(`/products/${id}/status`, data);
};

// 删除产品
export const deleteProduct = (id: number) => {
  return adminApi.delete(`/products/${id}`);
};

// =======================================================
// 评论管理接口
// =======================================================

// 评论查询参数类型
interface CommentQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'active' | 'hidden' | '';
  product_id?: number;
  sort?: string;
  order?: 'asc' | 'desc';
}

// 获取评论管理列表
export const getComments = (params: CommentQueryParams = {}) => {
  return adminApi.get('/comments', { params });
};

// 更新评论信息
export const updateComment = (id: number, data: {
  is_hidden?: boolean;
  content?: string;
}) => {
  return adminApi.put(`/comments/${id}`, data);
};

// 删除评论
export const deleteComment = (id: number) => {
  return adminApi.delete(`/comments/${id}`);
};

// =======================================================
// 系统设置接口
// =======================================================

// 获取系统设置
export const getSystemSettings = () => {
  return adminApi.get('/settings');
};

// 更新系统设置
export const updateSystemSettings = (settings: Record<string, any>) => {
  return adminApi.put('/settings', settings);
};

// =======================================================
// 响应数据类型定义
// =======================================================

// 系统统计数据类型
export interface SystemStats {
  users: {
    total_users: number;
    new_users_today: number;
    new_users_week: number;
    new_users_month: number;
    admin_users: number;
  };
  products: {
    total_products: number;
    new_products_today: number;
    new_products_week: number;
    new_products_month: number;
    active_products: number;
    pending_products: number;
    rejected_products: number;
  };
  comments: {
    total_comments: number;
    new_comments_today: number;
    new_comments_week: number;
    new_comments_month: number;
  };
  upvotes: {
    total_upvotes: number;
    new_upvotes_today: number;
    new_upvotes_week: number;
    new_upvotes_month: number;
  };
}

// 管理员用户数据类型
export interface AdminUser {
  id: number;
  phone: string;
  nickname: string;
  avatar: string | null;
  is_system_admin: boolean;
  created_at: string;
  updated_at: string;
  product_count: number;
  comment_count: number;
}

// 管理员产品数据类型
export interface AdminProduct {
  id: number;
  title: string;
  description: string;
  product_url: string | null;
  images: string[] | null;
  status: 'active' | 'pending' | 'rejected';
  created_at: string;
  updated_at: string;
  upvote_count: number;
  user_id: number;
  author_name: string;
  author_phone: string;
  category_id: number | null;
  category_name: string | null;
  comment_count: number;
}

// 管理员评论数据类型
export interface AdminComment {
  id: number;
  content: string;
  parent_id: number | null;
  parent_content?: string | null;
  is_hidden: boolean;
  created_at: string;
  updated_at: string;
  user_id: number;
  user_nickname: string;
  user_phone: string;
  product_id: number;
  product_title: string;
}

// 分页响应类型
export interface PaginatedResponse<T> {
  code: number;
  message: string;
  data: {
    [key: string]: T[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  };
}

// API 响应类型
export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
}

// 导出所有管理后台 API 接口
export default {
  // 系统统计
  getSystemStats,
  
  // 用户管理
  getUsers,
  updateUser,
  deleteUser,
  
  // 产品管理
  getProducts,
  updateProduct,
  updateProductStatus,
  deleteProduct,
  
  // 评论管理
  getComments,
  updateComment,
  deleteComment,
  
  // 系统设置
  getSystemSettings,
  updateSystemSettings,
};