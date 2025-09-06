import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { UserProfile, UserAuth } from '@/types';
import { authUtils } from '@/lib/auth';
import apiService from '@/lib/api';

// =======================================================
// 认证状态接口
// =======================================================

interface AuthState {
  // 状态
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // 操作方法
  login: (phone: string, password: string) => Promise<void>;
  loginWithCode: (phone: string, code: string) => Promise<void>;
  register: (data: {
    phone: string;
    code: string;
    password: string;
    confirmPassword: string;
    nickname?: string;
  }) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  updateProfile: (data: { nickname?: string; avatar?: string }) => Promise<void>;
  changePassword: (data: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }) => Promise<void>;
  setUser: (user: UserProfile) => void;
  setToken: (token: string) => void;
  clearAuth: () => void;
  checkAuth: () => void;
  clearError: () => void;
}

// =======================================================
// 创建认证 Store
// =======================================================

export const useAuthStore = create<AuthState>()(
  devtools(
    persist(
      (set, get) => ({
        // 初始状态
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,

        // 登录（密码）
        login: async (phone: string, password: string) => {
          set({ isLoading: true, error: null });
          
          try {
            const response = await apiService.login(phone, password);
            const authData: UserAuth = response.data;
            
            // 更新状态
            set({
              user: authData.user,
              token: authData.tokens.accessToken,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });

            // 保存到本地存储
            authUtils.setToken(authData.tokens.accessToken);
            authUtils.setStoredUserProfile(authData.user);
            
            // 保存 refresh token
            if (authData.tokens.refreshToken) {
              localStorage.setItem('refresh_token', authData.tokens.refreshToken);
            }
          } catch (error: any) {
            set({
              isLoading: false,
              error: error.response?.data?.message || '登录失败',
            });
            throw error;
          }
        },

        // 登录（验证码）
        loginWithCode: async (phone: string, code: string) => {
          set({ isLoading: true, error: null });
          
          try {
            const response = await apiService.loginWithCode(phone, code);
            const authData: UserAuth = response.data;
            
            set({
              user: authData.user,
              token: authData.tokens.accessToken,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });

            authUtils.setToken(authData.tokens.accessToken);
            authUtils.setStoredUserProfile(authData.user);
            
            if (authData.tokens.refreshToken) {
              localStorage.setItem('refresh_token', authData.tokens.refreshToken);
            }
          } catch (error: any) {
            set({
              isLoading: false,
              error: error.response?.data?.message || '登录失败',
            });
            throw error;
          }
        },

        // 注册
        register: async (data) => {
          set({ isLoading: true, error: null });
          
          try {
            const response = await apiService.register(data);
            const authData: UserAuth = response.data;
            
            set({
              user: authData.user,
              token: authData.tokens.accessToken,
              isAuthenticated: true,
              isLoading: false,
              error: null,
            });

            authUtils.setToken(authData.tokens.accessToken);
            authUtils.setStoredUserProfile(authData.user);
            
            if (authData.tokens.refreshToken) {
              localStorage.setItem('refresh_token', authData.tokens.refreshToken);
            }
          } catch (error: any) {
            set({
              isLoading: false,
              error: error.response?.data?.message || '注册失败',
            });
            throw error;
          }
        },

        // 登出
        logout: () => {
          try {
            // 调用登出 API（不等待结果）
            apiService.logout().catch(() => {
              // 忽略登出 API 错误
            });
          } catch (error) {
            // 忽略错误，继续执行本地登出
          }

          // 清除本地状态和存储
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });

          authUtils.removeToken();
          authUtils.removeStoredUserProfile();
        },

        // 刷新用户信息
        refreshUser: async () => {
          const { token } = get();
          if (!token) return;

          set({ isLoading: true });

          try {
            const response = await apiService.getCurrentUser();
            const userData: UserProfile = response.data;
            
            set({
              user: userData,
              isLoading: false,
            });

            authUtils.setStoredUserProfile(userData);
          } catch (error: any) {
            set({ isLoading: false });
            
            // 如果是认证错误，清除认证状态
            if (error.response?.status === 401) {
              get().clearAuth();
            }
          }
        },

        // 更新用户资料
        updateProfile: async (data) => {
          set({ isLoading: true, error: null });
          
          try {
            const response = await apiService.updateProfile(data);
            const userData: UserProfile = response.data;
            
            set({
              user: userData,
              isLoading: false,
            });

            authUtils.setStoredUserProfile(userData);
          } catch (error: any) {
            set({
              isLoading: false,
              error: error.response?.data?.message || '更新资料失败',
            });
            throw error;
          }
        },

        // 修改密码
        changePassword: async (data) => {
          set({ isLoading: true, error: null });
          
          try {
            await apiService.changePassword(data);
            set({ isLoading: false });
          } catch (error: any) {
            set({
              isLoading: false,
              error: error.response?.data?.message || '修改密码失败',
            });
            throw error;
          }
        },

        // 设置用户信息
        setUser: (user: UserProfile) => {
          set({ user });
          authUtils.setStoredUserProfile(user);
        },

        // 设置 token
        setToken: (token: string) => {
          set({ token, isAuthenticated: true });
          authUtils.setToken(token);
        },

        // 清除认证状态
        clearAuth: () => {
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            error: null,
          });
          authUtils.removeToken();
          authUtils.removeStoredUserProfile();
        },

        // 检查认证状态
        checkAuth: () => {
          const token = authUtils.getToken();
          const storedUser = authUtils.getStoredUserProfile();
          
          if (token && !authUtils.isTokenExpired(token)) {
            set({
              token,
              user: storedUser,
              isAuthenticated: true,
            });

            // 异步刷新用户信息
            get().refreshUser().catch(() => {
              // 如果刷新失败，可能 token 已过期
              get().clearAuth();
            });
          } else {
            get().clearAuth();
          }
        },

        // 清除错误
        clearError: () => {
          set({ error: null });
        },
      }),
      {
        name: 'auth-storage', // 持久化 key
        partialize: (state) => ({
          // 只持久化这些字段
          user: state.user,
          token: state.token,
          isAuthenticated: state.isAuthenticated,
        }),
      }
    ),
    {
      name: 'auth-store', // devtools 名称
    }
  )
);

// =======================================================
// 选择器 Hooks
// =======================================================

// 获取当前用户
export const useCurrentUser = () => useAuthStore((state) => state.user);

// 获取认证状态
export const useIsAuthenticated = () => useAuthStore((state) => state.isAuthenticated);

// 获取加载状态
export const useAuthLoading = () => useAuthStore((state) => state.isLoading);

// 获取错误信息
export const useAuthError = () => useAuthStore((state) => state.error);

// 获取是否为管理员
export const useIsAdmin = () => useAuthStore((state) => state.user?.is_system_admin || false);

// 获取认证操作方法
export const useAuthActions = () => useAuthStore((state) => ({
  login: state.login,
  loginWithCode: state.loginWithCode,
  register: state.register,
  logout: state.logout,
  refreshUser: state.refreshUser,
  updateProfile: state.updateProfile,
  changePassword: state.changePassword,
  clearError: state.clearError,
  checkAuth: state.checkAuth,
}));

// =======================================================
// 工具函数
// =======================================================

// 检查是否可以编辑资源
export const useCanEdit = (resourceUserId: number) => {
  return useAuthStore((state) => {
    if (!state.user || !state.isAuthenticated) return false;
    return state.user.is_system_admin || state.user.id === resourceUserId;
  });
};

// 检查是否可以删除资源
export const useCanDelete = (resourceUserId: number) => {
  return useCanEdit(resourceUserId);
};

// 获取用户 ID
export const useUserId = () => useAuthStore((state) => state.user?.id);

// 获取用户手机号
export const useUserPhone = () => useAuthStore((state) => state.user?.phone);

// 导出默认 hook
export default useAuthStore;