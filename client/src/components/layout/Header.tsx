'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import Button from '@/components/ui/Button';
import { SearchInput } from '@/components/ui/Input';
import { cn } from '@/lib/utils';

export default function Header() {
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuthStore();
  const { 
    sidebarOpen, 
    toggleSidebar, 
    searchQuery, 
    setSearchQuery,
    openLoginModal,
    openProductModal 
  } = useUIStore();

  const handleSearch = (query: string) => {
    if (query.trim()) {
      router.push(`/search?q=${encodeURIComponent(query)}`);
    }
  };

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:bg-gray-900/95 dark:supports-[backdrop-filter]:bg-gray-900/60">
      <div className="container flex h-16 items-center">
        {/* 左侧：Logo 和菜单 */}
        <div className="mr-4 hidden md:flex">
          <Link href="/" className="mr-6 flex items-center space-x-2">
            <div className="h-8 w-8 rounded-lg bg-primary-600 flex items-center justify-center">
              <span className="text-white font-bold text-lg">M</span>
            </div>
            <span className="hidden font-bold sm:inline-block text-xl">
              MakerBoard
            </span>
          </Link>
          <nav className="flex items-center space-x-6 text-sm font-medium">
            <Link href="/discover" className="transition-colors hover:text-primary-600">
              发现
            </Link>
            <Link href="/categories" className="transition-colors hover:text-primary-600">
              分类
            </Link>
            <Link href="/ranking" className="transition-colors hover:text-primary-600">
              排行榜
            </Link>
          </nav>
        </div>

        {/* 移动端：汉堡菜单 */}
        <button
          className="inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-background hover:bg-accent hover:text-accent-foreground h-10 py-2 mr-2 px-0 text-base hover:bg-transparent focus-visible:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 md:hidden"
          onClick={toggleSidebar}
        >
          <svg
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d={sidebarOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"}
            />
          </svg>
        </button>

        {/* 中间：搜索框 */}
        <div className="flex flex-1 items-center justify-between space-x-2 md:justify-end">
          <div className="w-full flex-1 md:w-auto md:flex-none">
            <SearchInput
              placeholder="搜索产品..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onSearch={handleSearch}
              className="w-full md:w-72"
            />
          </div>

          {/* 右侧：用户操作 */}
          <div className="flex items-center space-x-4">
            {isAuthenticated ? (
              <>
                {/* 发布产品按钮 */}
                <Button
                  size="sm"
                  onClick={openProductModal}
                  className="hidden sm:flex"
                >
                  发布产品
                </Button>

                {/* 用户菜单 */}
                <div className="relative group">
                  <button className="flex items-center space-x-2 rounded-full p-1 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                    <div className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center">
                      <span className="text-white text-sm font-medium">
                        {user?.nickname?.[0] || user?.phone?.slice(-2)}
                      </span>
                    </div>
                  </button>

                  {/* 下拉菜单 */}
                  <div className="absolute right-0 mt-2 w-48 rounded-md shadow-lg bg-white dark:bg-gray-800 ring-1 ring-black ring-opacity-5 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200">
                    <div className="py-1">
                      <Link
                        href="/profile"
                        className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                      >
                        个人资料
                      </Link>
                      <Link
                        href="/my-products"
                        className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                      >
                        我的产品
                      </Link>
                      <Link
                        href="/settings"
                        className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                      >
                        设置
                      </Link>
                      {user?.is_system_admin && (
                        <Link
                          href="/admin"
                          className="block px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          管理后台
                        </Link>
                      )}
                      <div className="border-t border-gray-100 dark:border-gray-700">
                        <button
                          onClick={handleLogout}
                          className="block w-full text-left px-4 py-2 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          退出登录
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex items-center space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={openLoginModal}
                >
                  登录
                </Button>
                <Button
                  size="sm"
                  onClick={openLoginModal}
                  className="hidden sm:flex"
                >
                  注册
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 移动端侧边栏 */}
      {sidebarOpen && (
        <div className="fixed inset-0 top-16 z-50 grid h-[calc(100vh-4rem)] w-full grid-cols-1 overflow-auto bg-white dark:bg-gray-900 md:hidden">
          <div className="p-6">
            <nav className="grid gap-6 text-lg font-medium">
              <Link
                href="/discover"
                className="flex items-center gap-2 text-lg font-semibold"
                onClick={toggleSidebar}
              >
                发现
              </Link>
              <Link
                href="/categories"
                className="text-muted-foreground transition-colors hover:text-foreground"
                onClick={toggleSidebar}
              >
                分类
              </Link>
              <Link
                href="/ranking"
                className="text-muted-foreground transition-colors hover:text-foreground"
                onClick={toggleSidebar}
              >
                排行榜
              </Link>
              {isAuthenticated && (
                <>
                  <div className="border-t pt-6">
                    <Link
                      href="/profile"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                      onClick={toggleSidebar}
                    >
                      个人资料
                    </Link>
                  </div>
                  <Link
                    href="/my-products"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                    onClick={toggleSidebar}
                  >
                    我的产品
                  </Link>
                  <Button
                    className="justify-start"
                    onClick={() => {
                      openProductModal();
                      toggleSidebar();
                    }}
                  >
                    发布产品
                  </Button>
                </>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}