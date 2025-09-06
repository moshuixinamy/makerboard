'use client';

import React from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';

interface ClientProviderProps {
  children: React.ReactNode;
}

export default function ClientProvider({ children }: ClientProviderProps) {
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const initializeUI = useUIStore((state) => state.initializeUI);
  const [mounted, setMounted] = React.useState(false);

  // 初始化应用状态
  React.useEffect(() => {
    // 检查认证状态
    checkAuth();
    
    // 初始化 UI 设置
    initializeUI();
    
    setMounted(true);
  }, [checkAuth, initializeUI]);

  // 避免水合不匹配，在客户端挂载前不渲染
  if (!mounted) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return <>{children}</>;
}