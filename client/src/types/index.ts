// =======================================================
// 通用类型定义
// =======================================================

// API 响应基础结构
export interface ApiResponse<T = any> {
  code: number;
  message: string;
  data: T;
}

// 分页响应结构
export interface PaginatedResponse<T> {
  code: number;
  message: string;
  data: {
    items: T[];
    pagination: {
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  };
}

// 错误响应结构
export interface ErrorResponse {
  code: number;
  message: string;
  data: null;
  stack?: string; // 仅开发环境
  details?: any; // 仅开发环境
}

// =======================================================
// 用户相关类型
// =======================================================

export interface User {
  id: number;
  phone: string;
  nickname?: string;
  avatar?: string;
  status: 'active' | 'blocked' | 'deleted';
  is_system_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface UserProfile extends User {
  stats?: {
    productsCount: number;
    upvotesCount: number;
    commentsCount: number;
  };
}

export interface UserAuth {
  user: UserProfile;
  tokens: {
    accessToken: string;
    refreshToken?: string;
    expiresIn: number;
  };
}

// =======================================================
// 产品相关类型
// =======================================================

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
  created_at: string;
  updated_at: string;
}

export interface ProductDetail extends Product {
  category_name?: string;
  category_slug?: string;
  author_name?: string;
  author_avatar?: string;
  is_upvoted?: boolean;
}

export interface ProductCategory {
  id: number;
  name: string;
  slug: string;
  description?: string;
  sort_order: number;
  created_at: string;
}

export interface CategoryWithStats extends ProductCategory {
  product_count: number;
}

// =======================================================
// 互动相关类型
// =======================================================

export interface Upvote {
  id: number;
  product_id: number;
  user_id: number;
  created_at: string;
}

export interface UpvoteWithUser extends Upvote {
  user_nickname: string;
  user_avatar?: string;
}

export interface Comment {
  id: number;
  product_id: number;
  user_id: number;
  parent_id?: number;
  content: string;
  status: 'published' | 'deleted' | 'hidden';
  created_at: string;
  updated_at: string;
}

export interface CommentDetail extends Comment {
  user_nickname: string;
  user_avatar?: string;
  reply_count?: number;
  replies?: CommentDetail[];
}

// =======================================================
// 表单相关类型
// =======================================================

export interface LoginForm {
  phone: string;
  password: string;
}

export interface LoginWithCodeForm {
  phone: string;
  code: string;
}

export interface RegisterForm {
  phone: string;
  code: string;
  password: string;
  confirmPassword: string;
  nickname?: string;
}

export interface ResetPasswordForm {
  phone: string;
  code: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface SendCodeForm {
  phone: string;
  type: 'register' | 'login' | 'forgot_password';
}

export interface ProductForm {
  name: string;
  url: string;
  slogan: string;
  description?: string;
  cover_image: string;
  images?: string[];
  category_id?: number;
}

export interface CommentForm {
  content: string;
  parent_id?: number;
}

export interface ProfileForm {
  nickname?: string;
  avatar?: string;
}

// =======================================================
// 应用状态相关类型
// =======================================================

export interface AuthState {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}

export interface UIState {
  sidebarOpen: boolean;
  theme: 'light' | 'dark' | 'system';
  language: 'zh' | 'en';
}

// =======================================================
// 查询参数类型
// =======================================================

export interface ProductListParams {
  page?: number;
  pageSize?: number;
  category?: string | number;
  search?: string;
  sort?: 'latest' | 'popular' | 'comments' | 'clicks';
  time_range?: 'day' | 'week' | 'month' | 'all';
}

export interface RankingParams {
  type: 'daily' | 'weekly' | 'monthly';
  limit?: number;
}

export interface CommentListParams {
  page?: number;
  pageSize?: number;
}

// =======================================================
// 组件 Props 类型
// =======================================================

export interface ProductCardProps {
  product: ProductDetail;
  showAuthor?: boolean;
  showCategory?: boolean;
  onUpvote?: (productId: number) => void;
  onComment?: (productId: number) => void;
}

export interface CommentItemProps {
  comment: CommentDetail;
  onReply?: (commentId: number) => void;
  onEdit?: (commentId: number) => void;
  onDelete?: (commentId: number) => void;
}

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  type?: 'button' | 'submit' | 'reset';
  className?: string;
}

// =======================================================
// 工具类型
// =======================================================

export type SortOption = 'latest' | 'popular' | 'comments' | 'clicks';
export type TimeRange = 'day' | 'week' | 'month' | 'all';
export type RankingType = 'daily' | 'weekly' | 'monthly';
export type UserStatus = 'active' | 'blocked' | 'deleted';
export type ProductStatus = 'published' | 'pending' | 'down' | 'deleted';
export type CommentStatus = 'published' | 'deleted' | 'hidden';
export type VerificationCodeType = 'register' | 'login' | 'forgot_password';

// =======================================================
// 活动相关类型
// =======================================================

export interface Activity {
  type: 'upvote' | 'comment';
  id: number;
  user_nickname: string;
  user_avatar?: string;
  product_name: string;
  product_id: number;
  content?: string; // 仅评论类型有
  created_at: string;
}

// =======================================================
// 路由相关类型
// =======================================================

export interface RouteParams {
  id?: string;
  slug?: string;
  category?: string;
}

export interface SearchParams {
  [key: string]: string | string[] | undefined;
}

// =======================================================
// 本地存储相关类型
// =======================================================

export interface StorageKeys {
  AUTH_TOKEN: string;
  USER_PROFILE: string;
  THEME: string;
  LANGUAGE: string;
  RECENT_SEARCHES: string;
  DRAFT_PRODUCT: string;
}

// =======================================================
// 常量定义
// =======================================================

export const STORAGE_KEYS: StorageKeys = {
  AUTH_TOKEN: 'makerboard_auth_token',
  USER_PROFILE: 'makerboard_user_profile',
  THEME: 'makerboard_theme',
  LANGUAGE: 'makerboard_language',
  RECENT_SEARCHES: 'makerboard_recent_searches',
  DRAFT_PRODUCT: 'makerboard_draft_product',
};

export const API_ENDPOINTS = {
  // 认证相关
  SEND_CODE: '/auth/send-code',
  REGISTER: '/auth/register',
  LOGIN: '/auth/login',
  LOGIN_CODE: '/auth/login-code',
  RESET_PASSWORD: '/auth/reset-password',
  REFRESH_TOKEN: '/auth/refresh',
  LOGOUT: '/auth/logout',
  PROFILE: '/auth/me',
  UPDATE_PROFILE: '/auth/profile',
  CHANGE_PASSWORD: '/auth/password',

  // 产品相关
  PRODUCTS: '/products',
  PRODUCT_DETAIL: (id: number) => `/products/${id}`,
  PRODUCT_RANKING: '/products/ranking/list',
  PRODUCT_TRENDING: '/products/trending/list',
  PRODUCT_CATEGORIES: '/products/categories/list',
  PRODUCT_CLICK: (id: number) => `/products/${id}/click`,
  MY_PRODUCTS: '/products/user/my-products',

  // 互动相关
  TOGGLE_UPVOTE: (id: number) => `/users/products/${id}/upvote`,
  PRODUCT_UPVOTES: (id: number) => `/users/products/${id}/upvotes`,
  MY_UPVOTES: '/users/my-upvotes',
  PRODUCT_COMMENTS: (id: number) => `/users/products/${id}/comments`,
  COMMENT_REPLIES: (id: number) => `/users/comments/${id}/replies`,
  UPDATE_COMMENT: (id: number) => `/users/comments/${id}`,
  DELETE_COMMENT: (id: number) => `/users/comments/${id}`,
  MY_COMMENTS: '/users/my-comments',
  INTERACTION_STATS: '/users/interaction-stats',
  RECENT_ACTIVITY: '/users/recent-activity',

  // 上传相关
  UPLOAD_IMAGE: '/upload/image',

  // 管理后台
  ADMIN_DASHBOARD: '/admin/dashboard',
} as const;