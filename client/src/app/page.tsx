'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ProductDetail, ProductsResponse } from '@/types';
import ProductList from '@/components/product/ProductList';
import Button from '@/components/ui/Button';
import { useUIStore } from '@/stores/uiStore';
import { useAuthStore } from '@/stores/authStore';
import apiService from '@/lib/api';

export default function HomePage() {
  const router = useRouter();
  const { openProductModal, openLoginModal } = useUIStore();
  const { isAuthenticated } = useAuthStore();
  
  const [products, setProducts] = React.useState<ProductDetail[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [currentTab, setCurrentTab] = React.useState<'hot' | 'latest' | 'trending'>('hot');

  // 获取产品列表
  const fetchProducts = React.useCallback(async (type: string = 'hot') => {
    setLoading(true);
    setError(null);
    
    try {
      let response;
      switch (type) {
        case 'latest':
          response = await apiService.getProducts({ page: 1, limit: 12, sort: 'created_at' });
          break;
        case 'trending':
          response = await apiService.getTrendingProducts('weekly');
          break;
        case 'hot':
        default:
          response = await apiService.getTrendingProducts('daily');
          break;
      }
      
      const data = response.data as ProductsResponse;
      setProducts(data.products);
    } catch (err: any) {
      setError(err.response?.data?.message || '获取产品列表失败');
    } finally {
      setLoading(false);
    }
  }, []);

  // 初始加载
  React.useEffect(() => {
    fetchProducts(currentTab);
  }, [currentTab, fetchProducts]);

  // 处理点赞
  const handleUpvote = (productId: number) => {
    // 刷新产品列表以获取最新数据
    fetchProducts(currentTab);
  };

  // 处理发布产品
  const handlePublishProduct = () => {
    if (isAuthenticated) {
      openProductModal();
    } else {
      openLoginModal();
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* 头部横幅 */}
      <section className="bg-gradient-to-r from-primary-600 to-primary-800 text-white">
        <div className="container py-16">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              发现优秀的
              <span className="block bg-gradient-to-r from-yellow-400 to-orange-400 bg-clip-text text-transparent">
                中国制造
              </span>
            </h1>
            <p className="text-xl md:text-2xl text-primary-100 mb-8 max-w-2xl mx-auto">
              MakerBoard 是为中国独立开发者和技术爱好者打造的产品展示平台
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button
                size="lg"
                variant="secondary"
                onClick={handlePublishProduct}
                className="px-8"
              >
                🚀 发布你的产品
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => router.push('/discover')}
                className="px-8 border-white text-white hover:bg-white hover:text-primary-600"
              >
                🔍 探索产品
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 产品展示区 */}
      <section className="container py-12">
        {/* 标签页导航 */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex space-x-1 bg-gray-200 dark:bg-gray-800 rounded-lg p-1">
            <button
              onClick={() => setCurrentTab('hot')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                currentTab === 'hot'
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
            >
              🔥 今日热门
            </button>
            <button
              onClick={() => setCurrentTab('trending')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                currentTab === 'trending'
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
            >
              📈 本周趋势
            </button>
            <button
              onClick={() => setCurrentTab('latest')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                currentTab === 'latest'
                  ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
              }`}
            >
              ✨ 最新产品
            </button>
          </div>

          <Button
            variant="outline"
            onClick={() => router.push('/discover')}
          >
            查看更多
          </Button>
        </div>

        {/* 错误状态 */}
        {error && (
          <div className="text-center py-12">
            <div className="text-error-500 mb-4">
              <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
                />
              </svg>
            </div>
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 mb-2">
              加载失败
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              {error}
            </p>
            <Button onClick={() => fetchProducts(currentTab)}>
              重试
            </Button>
          </div>
        )}

        {/* 产品列表 */}
        {!error && (
          <ProductList
            products={products}
            loading={loading}
            onUpvote={handleUpvote}
            emptyMessage={
              currentTab === 'hot' ? '今天还没有热门产品' :
              currentTab === 'trending' ? '本周还没有趋势产品' :
              '还没有最新产品'
            }
          />
        )}
      </section>

      {/* 特性介绍 */}
      <section className="bg-white dark:bg-gray-800 py-16">
        <div className="container">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              为什么选择 MakerBoard？
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              我们致力于为中国的独立开发者提供最好的产品展示和发现平台
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="h-12 w-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🎯</span>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                精准定位
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                专为中国独立开发者和技术爱好者打造，更懂你的需求
              </p>
            </div>

            <div className="text-center">
              <div className="h-12 w-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🚀</span>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                快速曝光
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                智能排行算法，让优秀产品快速获得关注和用户
              </p>
            </div>

            <div className="text-center">
              <div className="h-12 w-12 bg-primary-100 dark:bg-primary-900 rounded-lg flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl">🤝</span>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
                社区互动
              </h3>
              <p className="text-gray-600 dark:text-gray-400">
                与志同道合的开发者交流，获得宝贵的反馈和建议
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 行动号召 */}
      <section className="bg-gray-50 dark:bg-gray-900 py-16">
        <div className="container">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-4">
              准备好展示你的作品了吗？
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-400 mb-8 max-w-2xl mx-auto">
              加入 MakerBoard 社区，让你的产品被更多人发现
            </p>
            <Button
              size="lg"
              onClick={handlePublishProduct}
              className="px-8"
            >
              立即发布产品
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}