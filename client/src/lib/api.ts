import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { ApiResponse, ErrorResponse } from '@/types';
import { getToken, removeToken, isTokenExpired } from '@/lib/auth';
import toast from 'react-hot-toast';

// =======================================================
// API 客户端配置
// =======================================================

class ApiClient {
  private client: AxiosInstance;
  private refreshPromise: Promise<string> | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors() {
    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        const token = getToken();
        if (token && !isTokenExpired(token)) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // 添加请求时间戳
        config.metadata = { startTime: new Date() };

        return config;
      },
      (error) => {
        return Promise.reject(error);
      }
    );

    // 响应拦截器
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        // 计算请求耗时
        const endTime = new Date();
        const startTime = response.config.metadata?.startTime;
        if (startTime) {
          const duration = endTime.getTime() - startTime.getTime();
          console.log(`API ${response.config.method?.toUpperCase()} ${response.config.url}: ${duration}ms`);
        }

        return response;
      },
      async (error) => {
        const originalRequest = error.config;

        // 处理 401 错误（token 过期）
        if (error.response?.status === 401 && !originalRequest._retry) {
          originalRequest._retry = true;

          try {
            // 尝试刷新 token
            const newToken = await this.refreshToken();
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return this.client(originalRequest);
          } catch (refreshError) {
            // 刷新失败，清除认证信息并跳转登录
            removeToken();
            if (typeof window !== 'undefined') {
              window.location.href = '/login';
            }
            return Promise.reject(refreshError);
          }
        }

        // 处理其他错误
        this.handleError(error);
        return Promise.reject(error);
      }
    );
  }

  private async refreshToken(): Promise<string> {
    // 防止多个请求同时刷新 token
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
          throw new Error('No refresh token');
        }

        const response = await axios.post(`${this.client.defaults.baseURL}/api/auth/refresh`, {
          refreshToken,
        });

        const { accessToken } = response.data.data;
        localStorage.setItem('auth_token', accessToken);
        
        return accessToken;
      } catch (error) {
        removeToken();
        throw error;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  private handleError(error: any) {
    if (!error.response) {
      // 网络错误
      toast.error('网络连接失败，请检查网络设置');
      return;
    }

    const { status, data } = error.response;
    const errorMessage = data?.message || '请求失败';

    switch (status) {
      case 400:
        toast.error(errorMessage);
        break;
      case 401:
        toast.error('登录已过期，请重新登录');
        break;
      case 403:
        toast.error('没有权限执行此操作');
        break;
      case 404:
        toast.error('请求的资源不存在');
        break;
      case 429:
        toast.error('请求过于频繁，请稍后再试');
        break;
      case 500:
        toast.error('服务器内部错误，请稍后再试');
        break;
      default:
        toast.error(errorMessage);
    }
  }

  // =======================================================
  // HTTP 方法封装
  // =======================================================

  async get<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.client.get(url, config);
    return response.data;
  }

  async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.client.post(url, data, config);
    return response.data;
  }

  async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.client.put(url, data, config);
    return response.data;
  }

  async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.client.patch(url, data, config);
    return response.data;
  }

  async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<ApiResponse<T>> {
    const response = await this.client.delete(url, config);
    return response.data;
  }

  // 上传文件
  async upload<T = any>(url: string, file: File, onUploadProgress?: (progress: number) => void): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append('file', file);

    const response = await this.client.post(url, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onUploadProgress) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onUploadProgress(progress);
        }
      },
    });

    return response.data;
  }

  // 下载文件
  async download(url: string, filename?: string): Promise<void> {
    const response = await this.client.get(url, {
      responseType: 'blob',
    });

    const blob = new Blob([response.data]);
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = filename || 'download';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(downloadUrl);
  }

  // 取消请求
  createCancelToken() {
    return axios.CancelToken.source();
  }

  // 检查请求是否被取消
  isCancel(error: any) {
    return axios.isCancel(error);
  }
}

// =======================================================
// API 方法封装
// =======================================================

export class ApiService {
  private client: ApiClient;

  constructor() {
    this.client = new ApiClient();
  }

  // =======================================================
  // 认证相关 API
  // =======================================================

  async sendVerificationCode(phone: string, type: 'register' | 'login' | 'forgot_password') {
    return this.client.post('/api/auth/send-code', { phone, type });
  }

  async register(data: {
    phone: string;
    code: string;
    password: string;
    confirmPassword: string;
    nickname?: string;
  }) {
    return this.client.post('/api/auth/register', data);
  }

  async login(phone: string, password: string) {
    return this.client.post('/api/auth/login', { phone, password });
  }

  async loginWithCode(phone: string, code: string) {
    return this.client.post('/api/auth/login-code', { phone, code });
  }

  async resetPassword(data: {
    phone: string;
    code: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    return this.client.post('/api/auth/reset-password', data);
  }

  async logout() {
    return this.client.post('/api/auth/logout');
  }

  async getCurrentUser() {
    return this.client.get('/api/auth/me');
  }

  async updateProfile(data: { nickname?: string; avatar?: string }) {
    return this.client.put('/api/auth/profile', data);
  }

  async changePassword(data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) {
    return this.client.put('/api/auth/password', data);
  }

  // =======================================================
  // 产品相关 API
  // =======================================================

  async getProducts(params?: {
    page?: number;
    pageSize?: number;
    category?: string | number;
    search?: string;
    sort?: 'latest' | 'popular' | 'comments' | 'clicks';
    time_range?: 'day' | 'week' | 'month' | 'all';
  }) {
    return this.client.get('/api/products', { params });
  }

  async getProduct(id: number) {
    return this.client.get(`/api/products/${id}`);
  }

  async createProduct(data: {
    name: string;
    url: string;
    slogan: string;
    description?: string;
    cover_image: string;
    images?: string[];
    category_id?: number;
  }) {
    return this.client.post('/api/products', data);
  }

  async updateProduct(id: number, data: Partial<{
    name: string;
    url: string;
    slogan: string;
    description: string;
    cover_image: string;
    images: string[];
    category_id: number;
  }>) {
    return this.client.put(`/api/products/${id}`, data);
  }

  async deleteProduct(id: number) {
    return this.client.delete(`/api/products/${id}`);
  }

  async getRanking(type: 'daily' | 'weekly' | 'monthly', limit?: number) {
    return this.client.get('/api/products/ranking/list', {
      params: { type, limit },
    });
  }

  async getTrendingProducts(limit?: number) {
    return this.client.get('/api/products/trending/list', {
      params: { limit },
    });
  }

  async getCategories(withStats = false) {
    return this.client.get('/api/products/categories/list', {
      params: { with_stats: withStats },
    });
  }

  async trackClick(id: number) {
    return this.client.post(`/api/products/${id}/click`);
  }

  async getMyProducts(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
  }) {
    return this.client.get('/api/products/user/my-products', { params });
  }

  // =======================================================
  // 互动相关 API
  // =======================================================

  async toggleUpvote(productId: number) {
    return this.client.post(`/api/users/products/${productId}/upvote`);
  }

  async getProductUpvotes(productId: number, params?: { page?: number; pageSize?: number }) {
    return this.client.get(`/api/users/products/${productId}/upvotes`, { params });
  }

  async getMyUpvotes(params?: { page?: number; pageSize?: number }) {
    return this.client.get('/api/users/my-upvotes', { params });
  }

  async createComment(productId: number, data: { content: string; parent_id?: number }) {
    return this.client.post(`/api/users/products/${productId}/comments`, data);
  }

  async getProductComments(productId: number, params?: { page?: number; pageSize?: number }) {
    return this.client.get(`/api/users/products/${productId}/comments`, { params });
  }

  async getCommentReplies(commentId: number, params?: { page?: number; pageSize?: number }) {
    return this.client.get(`/api/users/comments/${commentId}/replies`, { params });
  }

  async updateComment(commentId: number, data: { content: string }) {
    return this.client.put(`/api/users/comments/${commentId}`, data);
  }

  async deleteComment(commentId: number) {
    return this.client.delete(`/api/users/comments/${commentId}`);
  }

  async getMyComments(params?: { page?: number; pageSize?: number }) {
    return this.client.get('/api/users/my-comments', { params });
  }

  async getInteractionStats() {
    return this.client.get('/api/users/interaction-stats');
  }

  async getRecentActivity(limit?: number) {
    return this.client.get('/api/users/recent-activity', {
      params: { limit },
    });
  }

  // =======================================================
  // 上传相关 API
  // =======================================================

  async uploadImage(formData: FormData, onUploadProgress?: (progress: number) => void) {
    return this.client.post('/api/upload/image', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: onUploadProgress ? (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
        onUploadProgress(percentCompleted);
      } : undefined,
    });
  }

  async uploadImages(formData: FormData, onUploadProgress?: (progress: number) => void) {
    return this.client.post('/api/upload/images', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: onUploadProgress ? (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
        onUploadProgress(percentCompleted);
      } : undefined,
    });
  }

  async deleteImage(filename: string) {
    return this.client.delete(`/api/upload/image/${encodeURIComponent(filename)}`);
  }

  async deleteImages(filenames: string[]) {
    return this.client.delete('/api/upload/images', {
      data: { filenames },
    });
  }

  async getImageInfo(filename: string) {
    return this.client.get(`/api/upload/image/${encodeURIComponent(filename)}/info`);
  }

  async generateSignedUrl(filename: string, expires?: number) {
    return this.client.get(`/api/upload/image/${encodeURIComponent(filename)}/signed-url`, {
      params: { expires },
    });
  }
}

// 创建全局 API 实例
export const apiService = new ApiService();
export default apiService;

// 扩展 AxiosRequestConfig 类型以支持 metadata
declare module 'axios' {
  interface AxiosRequestConfig {
    metadata?: {
      startTime: Date;
    };
  }
}