import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';
import { authUtils } from '@/lib/auth';

// =======================================================
// UI 状态接口
// =======================================================

export type Theme = 'light' | 'dark' | 'system';
export type Language = 'zh' | 'en';

interface UIState {
  // 界面状态
  sidebarOpen: boolean;
  theme: Theme;
  language: Language;
  searchQuery: string;
  recentSearches: string[];

  // 模态框状态
  loginModalOpen: boolean;
  productModalOpen: boolean;
  
  // 加载状态
  pageLoading: boolean;
  
  // 操作方法
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: Theme) => void;
  setLanguage: (language: Language) => void;
  setSearchQuery: (query: string) => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;
  
  // 模态框方法
  openLoginModal: () => void;
  closeLoginModal: () => void;
  openProductModal: () => void;
  closeProductModal: () => void;
  
  // 页面状态方法
  setPageLoading: (loading: boolean) => void;
  
  // 初始化方法
  initializeUI: () => void;
}

// =======================================================
// 创建 UI Store
// =======================================================

export const useUIStore = create<UIState>()(
  devtools(
    persist(
      (set, get) => ({
        // 初始状态
        sidebarOpen: false,
        theme: 'system',
        language: 'zh',
        searchQuery: '',
        recentSearches: [],
        loginModalOpen: false,
        productModalOpen: false,
        pageLoading: false,

        // 侧边栏方法
        toggleSidebar: () => {
          set((state) => ({ sidebarOpen: !state.sidebarOpen }));
        },

        setSidebarOpen: (open: boolean) => {
          set({ sidebarOpen: open });
        },

        // 主题方法
        setTheme: (theme: Theme) => {
          set({ theme });
          authUtils.setStoredTheme(theme);
          authUtils.applyTheme(theme);
        },

        // 语言方法
        setLanguage: (language: Language) => {
          set({ language });
          authUtils.setStoredLanguage(language);
        },

        // 搜索方法
        setSearchQuery: (query: string) => {
          set({ searchQuery: query });
        },

        addRecentSearch: (query: string) => {
          if (!query.trim()) return;
          
          const { recentSearches } = get();
          const filteredSearches = recentSearches.filter(s => s !== query);
          const updatedSearches = [query, ...filteredSearches].slice(0, 10);
          
          set({ recentSearches: updatedSearches });
          authUtils.addRecentSearch(query);
        },

        clearRecentSearches: () => {
          set({ recentSearches: [] });
          authUtils.clearRecentSearches();
        },

        // 模态框方法
        openLoginModal: () => {
          set({ loginModalOpen: true });
        },

        closeLoginModal: () => {
          set({ loginModalOpen: false });
        },

        openProductModal: () => {
          set({ productModalOpen: true });
        },

        closeProductModal: () => {
          set({ productModalOpen: false });
        },

        // 页面状态方法
        setPageLoading: (loading: boolean) => {
          set({ pageLoading: loading });
        },

        // 初始化方法
        initializeUI: () => {
          // 从本地存储恢复设置
          const storedTheme = authUtils.getStoredTheme();
          const storedLanguage = authUtils.getStoredLanguage();
          const storedRecentSearches = authUtils.getRecentSearches();

          set({
            theme: storedTheme,
            language: storedLanguage,
            recentSearches: storedRecentSearches,
          });

          // 应用主题
          authUtils.applyTheme(storedTheme);

          // 监听系统主题变化
          if (typeof window !== 'undefined' && storedTheme === 'system') {
            const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
            const handleChange = () => {
              const { theme } = get();
              if (theme === 'system') {
                authUtils.applyTheme('system');
              }
            };
            
            mediaQuery.addEventListener('change', handleChange);
            
            // 清理函数
            return () => mediaQuery.removeEventListener('change', handleChange);
          }
        },
      }),
      {
        name: 'ui-storage',
        partialize: (state) => ({
          theme: state.theme,
          language: state.language,
          recentSearches: state.recentSearches,
        }),
      }
    ),
    {
      name: 'ui-store',
    }
  )
);

// =======================================================
// 选择器 Hooks
// =======================================================

// 侧边栏状态
export const useSidebarOpen = () => useUIStore((state) => state.sidebarOpen);

// 主题相关
export const useTheme = () => useUIStore((state) => state.theme);
export const useIsDarkMode = () => useUIStore((state) => {
  if (state.theme === 'system') {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  }
  return state.theme === 'dark';
});

// 语言相关
export const useLanguage = () => useUIStore((state) => state.language);
export const useIsEnglish = () => useUIStore((state) => state.language === 'en');

// 搜索相关
export const useSearchQuery = () => useUIStore((state) => state.searchQuery);
export const useRecentSearches = () => useUIStore((state) => state.recentSearches);

// 模态框状态
export const useLoginModalOpen = () => useUIStore((state) => state.loginModalOpen);
export const useProductModalOpen = () => useUIStore((state) => state.productModalOpen);

// 页面状态
export const usePageLoading = () => useUIStore((state) => state.pageLoading);

// 操作方法
export const useUIActions = () => useUIStore((state) => ({
  toggleSidebar: state.toggleSidebar,
  setSidebarOpen: state.setSidebarOpen,
  setTheme: state.setTheme,
  setLanguage: state.setLanguage,
  setSearchQuery: state.setSearchQuery,
  addRecentSearch: state.addRecentSearch,
  clearRecentSearches: state.clearRecentSearches,
  openLoginModal: state.openLoginModal,
  closeLoginModal: state.closeLoginModal,
  openProductModal: state.openProductModal,
  closeProductModal: state.closeProductModal,
  setPageLoading: state.setPageLoading,
  initializeUI: state.initializeUI,
}));

// =======================================================
// 自定义 Hook 组合
// =======================================================

// 完整的 UI 控制 hook
export const useUI = () => {
  const state = useUIStore();
  return state;
};

// 响应式断点 hook
export const useBreakpoint = () => {
  if (typeof window === 'undefined') return 'lg';
  
  const width = window.innerWidth;
  
  if (width < 640) return 'sm';
  if (width < 768) return 'md';
  if (width < 1024) return 'lg';
  if (width < 1280) return 'xl';
  return '2xl';
};

// 移动端检测
export const useIsMobile = () => {
  const breakpoint = useBreakpoint();
  return breakpoint === 'sm' || breakpoint === 'md';
};

// 导出默认 hook
export default useUIStore;