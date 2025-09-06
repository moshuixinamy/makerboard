import { jwtDecode } from 'jwt-decode';
import { STORAGE_KEYS } from '@/types';

// =======================================================
// JWT Token 相关工具函数
// =======================================================

interface JwtPayload {
  userId: number;
  phone: string;
  isSystemAdmin?: boolean;
  iat: number;
  exp: number;
}

// 获取存储的 token
export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
}

// 设置 token
export function setToken(token: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
}

// 移除 token
export function removeToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
  localStorage.removeItem('refresh_token');
}

// 解析 JWT token
export function decodeToken(token: string): JwtPayload | null {
  try {
    return jwtDecode<JwtPayload>(token);
  } catch (error) {
    console.error('Failed to decode token:', error);
    return null;
  }
}

// 检查 token 是否过期
export function isTokenExpired(token: string): boolean {
  const decoded = decodeToken(token);
  if (!decoded) return true;
  
  const currentTime = Date.now() / 1000;
  return decoded.exp < currentTime;
}

// 检查 token 是否即将过期（1小时内）
export function isTokenExpiringSoon(token: string): boolean {
  const decoded = decodeToken(token);
  if (!decoded) return true;
  
  const currentTime = Date.now() / 1000;
  const oneHour = 60 * 60; // 1小时的秒数
  
  return decoded.exp - currentTime < oneHour;
}

// 获取用户信息从 token
export function getUserFromToken(token: string): {
  id: number;
  phone: string;
  isSystemAdmin: boolean;
} | null {
  const decoded = decodeToken(token);
  if (!decoded) return null;
  
  return {
    id: decoded.userId,
    phone: decoded.phone,
    isSystemAdmin: decoded.isSystemAdmin || false,
  };
}

// 检查用户是否已认证
export function isAuthenticated(): boolean {
  const token = getToken();
  if (!token) return false;
  return !isTokenExpired(token);
}

// 检查用户是否为管理员
export function isAdmin(): boolean {
  const token = getToken();
  if (!token || isTokenExpired(token)) return false;
  
  const user = getUserFromToken(token);
  return user?.isSystemAdmin || false;
}

// =======================================================
// 本地存储工具函数
// =======================================================

// 获取用户资料
export function getStoredUserProfile() {
  if (typeof window === 'undefined') return null;
  
  try {
    const profile = localStorage.getItem(STORAGE_KEYS.USER_PROFILE);
    return profile ? JSON.parse(profile) : null;
  } catch (error) {
    console.error('Failed to parse user profile from storage:', error);
    return null;
  }
}

// 设置用户资料
export function setStoredUserProfile(profile: any): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.USER_PROFILE, JSON.stringify(profile));
}

// 移除用户资料
export function removeStoredUserProfile(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.USER_PROFILE);
}

// =======================================================
// 主题相关工具函数
// =======================================================

export type Theme = 'light' | 'dark' | 'system';

// 获取主题设置
export function getStoredTheme(): Theme {
  if (typeof window === 'undefined') return 'system';
  return (localStorage.getItem(STORAGE_KEYS.THEME) as Theme) || 'system';
}

// 设置主题
export function setStoredTheme(theme: Theme): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

// 应用主题
export function applyTheme(theme: Theme): void {
  if (typeof document === 'undefined') return;
  
  const root = document.documentElement;
  
  if (theme === 'system') {
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    root.classList.toggle('dark', systemTheme === 'dark');
  } else {
    root.classList.toggle('dark', theme === 'dark');
  }
}

// =======================================================
// 语言相关工具函数
// =======================================================

export type Language = 'zh' | 'en';

// 获取语言设置
export function getStoredLanguage(): Language {
  if (typeof window === 'undefined') return 'zh';
  return (localStorage.getItem(STORAGE_KEYS.LANGUAGE) as Language) || 'zh';
}

// 设置语言
export function setStoredLanguage(language: Language): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.LANGUAGE, language);
}

// =======================================================
// 搜索历史工具函数
// =======================================================

// 获取搜索历史
export function getRecentSearches(): string[] {
  if (typeof window === 'undefined') return [];
  
  try {
    const searches = localStorage.getItem(STORAGE_KEYS.RECENT_SEARCHES);
    return searches ? JSON.parse(searches) : [];
  } catch (error) {
    console.error('Failed to parse recent searches:', error);
    return [];
  }
}

// 添加搜索记录
export function addRecentSearch(query: string): void {
  if (typeof window === 'undefined') return;
  if (!query.trim()) return;
  
  const searches = getRecentSearches();
  const filteredSearches = searches.filter(s => s !== query);
  const updatedSearches = [query, ...filteredSearches].slice(0, 10); // 最多保存10个
  
  localStorage.setItem(STORAGE_KEYS.RECENT_SEARCHES, JSON.stringify(updatedSearches));
}

// 清除搜索历史
export function clearRecentSearches(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.RECENT_SEARCHES);
}

// =======================================================
// 产品草稿相关工具函数
// =======================================================

// 获取产品草稿
export function getProductDraft() {
  if (typeof window === 'undefined') return null;
  
  try {
    const draft = localStorage.getItem(STORAGE_KEYS.DRAFT_PRODUCT);
    return draft ? JSON.parse(draft) : null;
  } catch (error) {
    console.error('Failed to parse product draft:', error);
    return null;
  }
}

// 保存产品草稿
export function saveProductDraft(draft: any): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEYS.DRAFT_PRODUCT, JSON.stringify(draft));
}

// 清除产品草稿
export function clearProductDraft(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.DRAFT_PRODUCT);
}

// =======================================================
// Cookie 工具函数（可选）
// =======================================================

// 设置 cookie
export function setCookie(name: string, value: string, days = 7): void {
  if (typeof document === 'undefined') return;
  
  const expires = new Date();
  expires.setTime(expires.getTime() + days * 24 * 60 * 60 * 1000);
  
  document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/`;
}

// 获取 cookie
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  
  const nameEQ = name + '=';
  const cookies = document.cookie.split(';');
  
  for (let cookie of cookies) {
    while (cookie.charAt(0) === ' ') {
      cookie = cookie.substring(1, cookie.length);
    }
    if (cookie.indexOf(nameEQ) === 0) {
      return cookie.substring(nameEQ.length, cookie.length);
    }
  }
  
  return null;
}

// 删除 cookie
export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; Max-Age=-99999999; path=/`;
}

// =======================================================
// 权限检查工具函数
// =======================================================

// 检查用户是否可以编辑资源
export function canEditResource(resourceUserId: number): boolean {
  const token = getToken();
  if (!token || isTokenExpired(token)) return false;
  
  const user = getUserFromToken(token);
  if (!user) return false;
  
  // 管理员或资源所有者可以编辑
  return user.isSystemAdmin || user.id === resourceUserId;
}

// 检查用户是否可以删除资源
export function canDeleteResource(resourceUserId: number): boolean {
  return canEditResource(resourceUserId); // 目前与编辑权限相同
}

// =======================================================
// 初始化函数
// =======================================================

// 初始化认证状态
export function initAuth(): void {
  if (typeof window === 'undefined') return;
  
  // 应用主题
  const theme = getStoredTheme();
  applyTheme(theme);
  
  // 监听系统主题变化
  if (theme === 'system') {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', () => {
      if (getStoredTheme() === 'system') {
        applyTheme('system');
      }
    });
  }
  
  // 检查 token 有效性
  const token = getToken();
  if (token && isTokenExpired(token)) {
    removeToken();
  }
}

// =======================================================
// 导出常用工具
// =======================================================

export const authUtils = {
  getToken,
  setToken,
  removeToken,
  decodeToken,
  isTokenExpired,
  isTokenExpiringSoon,
  getUserFromToken,
  isAuthenticated,
  isAdmin,
  getStoredUserProfile,
  setStoredUserProfile,
  removeStoredUserProfile,
  getStoredTheme,
  setStoredTheme,
  applyTheme,
  getStoredLanguage,
  setStoredLanguage,
  getRecentSearches,
  addRecentSearch,
  clearRecentSearches,
  getProductDraft,
  saveProductDraft,
  clearProductDraft,
  canEditResource,
  canDeleteResource,
  initAuth,
};