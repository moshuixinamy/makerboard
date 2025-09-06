'use client';

import React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProductDetail } from '@/types';
import ProductList from '@/components/product/ProductList';
import { SearchInput } from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import apiService from '@/lib/api';

export default function DiscoverPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [products, setProducts] = React.useState<ProductDetail[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState(searchParams.get('q') || '');
  const [selectedCategory, setSelectedCategory] = React.useState<number | null>(
    searchParams.get('category') ? parseInt(searchParams.get('category')!) : null
  );
  const [sortBy, setSortBy] = React.useState<'latest' | 'popular' | 'trending'>(
    (searchParams.get('sort') as 'latest' | 'popular' | 'trending') || 'popular'
  );
  
  const [pagination, setPagination] = React.useState({
    page: 1,
    hasMore: true,
  });

  const categories = [
    { id: 1, name: '开发工具', icon: '💻' },
    { id: 2, name: '设计工具', icon: '🎨' },
    { id: 3, name: '生产力工具', icon: '📊' },
    { id: 4, name: '娱乐应用', icon: '🎮' },
    { id: 5, name: '商业服务', icon: '💼' },
    { id: 6, name: '其他', icon: '📦' },
  ];

  // 获取产品列表
  const fetchProducts = React.useCallback(async (reset = false) => {
    try {
      setLoading(true);
      const page = reset ? 1 : pagination.page;
      
      let response;
      if (sortBy === 'trending') {
        response = await apiService.getTrendingProducts('weekly');
      } else {
        response = await apiService.getProducts({
          page,
          limit: 12,
          search: searchQuery,
          category: selectedCategory?.toString(),
          sort: sortBy === 'latest' ? 'created_at' : 'upvote_count',
          order: 'desc',
        });
      }

      if (response.data.code === 0) {
        const newProducts = sortBy === 'trending' ? response.data.data : response.data.data.products;
        
        if (reset || page === 1) {
          setProducts(newProducts);
        } else {
          setProducts(prev => [...prev, ...newProducts]);
        }
        
        // 更新分页信息
        if (sortBy !== 'trending' && response.data.data.pagination) {
          setPagination(prev => ({
            page,
            hasMore: page < response.data.data.pagination.totalPages,
          }));
        } else {
          setPagination(prev => ({ ...prev, hasMore: false }));
        }
      }
    } catch (error) {
      console.error('获取产品列表失败:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, sortBy, pagination.page]);

  // 初始加载和参数变化时重新加载
  React.useEffect(() => {
    setPagination({ page: 1, hasMore: true });
    fetchProducts(true);
  }, [searchQuery, selectedCategory, sortBy]);

  // 加载更多
  const loadMore = () => {
    if (pagination.hasMore && !loading) {
      setPagination(prev => ({ ...prev, page: prev.page + 1 }));
      fetchProducts();
    }
  };

  // 搜索处理
  const handleSearch = (query: string) => {
    setSearchQuery(query);
    // 更新URL
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (selectedCategory) params.set('category', selectedCategory.toString());
    params.set('sort', sortBy);
    router.push(`/discover?${params.toString()}`);
  };

  // 分类筛选
  const handleCategoryFilter = (categoryId: number | null) => {
    setSelectedCategory(categoryId);
    // 更新URL
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (categoryId) params.set('category', categoryId.toString());
    params.set('sort', sortBy);
    router.push(`/discover?${params.toString()}`);
  };

  // 排序切换
  const handleSortChange = (sort: 'latest' | 'popular' | 'trending') => {
    setSortBy(sort);
    // 更新URL
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (selectedCategory) params.set('category', selectedCategory.toString());
    params.set('sort', sort);
    router.push(`/discover?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container py-8">
        {/* 页面标题 */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            发现优秀产品
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            探索由中国独立开发者创造的优秀产品
          </p>
        </div>

        {/* 搜索栏 */}
        <div className="max-w-2xl mx-auto mb-8">
          <SearchInput
            placeholder="搜索产品名称、标签或描述..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onSearch={handleSearch}
            className="w-full"
          />
        </div>

        {/* 分类筛选 */}
        <div className="mb-8">
          <div className="flex flex-wrap justify-center gap-2">
            <button
              onClick={() => handleCategoryFilter(null)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                selectedCategory === null
                  ? 'bg-primary-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
              }`}
            >
              全部分类
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => handleCategoryFilter(category.id)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors flex items-center space-x-1 ${
                  selectedCategory === category.id
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-300'
                }`}
              >
                <span>{category.icon}</span>
                <span>{category.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 排序选项 */}
        <div className="flex justify-center mb-8">
          <div className="flex space-x-1 bg-gray-200 rounded-lg p-1">
            <button
              onClick={() => handleSortChange('popular')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                sortBy === 'popular'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              🔥 最受欢迎
            </button>
            <button
              onClick={() => handleSortChange('trending')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                sortBy === 'trending'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              📈 趋势产品
            </button>
            <button
              onClick={() => handleSortChange('latest')}
              className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                sortBy === 'latest'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              ✨ 最新发布
            </button>
          </div>
        </div>

        {/* 产品列表 */}
        <ProductList
          products={products}
          loading={loading && products.length === 0}
          emptyMessage={
            searchQuery 
              ? `没有找到包含 "${searchQuery}" 的产品` 
              : selectedCategory 
              ? '该分类下暂无产品'
              : '暂无产品'
          }
        />

        {/* 加载更多按钮 */}
        {products.length > 0 && pagination.hasMore && (
          <div className="text-center mt-12">
            <Button
              variant="outline"
              onClick={loadMore}
              loading={loading}
              className="px-8"
            >
              加载更多产品
            </Button>
          </div>
        )}

        {/* 底部信息 */}
        {products.length > 0 && !pagination.hasMore && (
          <div className="text-center mt-12 py-8 border-t border-gray-200">
            <p className="text-gray-500 mb-4">
              🎉 你已经浏览完所有产品了！
            </p>
            <div className="flex justify-center space-x-4">
              <Button
                variant="outline"
                onClick={() => router.push('/submit')}
              >
                提交你的产品
              </Button>
              <Button
                variant="ghost"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              >
                回到顶部
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}