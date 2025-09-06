'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import adminApi, { AdminProduct, PaginatedResponse } from '@/lib/adminApi';
import Button from '@/components/ui/Button';
import Input, { SearchInput } from '@/components/ui/Input';
import { formatRelativeTime, formatNumber } from '@/lib/utils';

export default function AdminProductsPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [products, setProducts] = React.useState<AdminProduct[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'pending' | 'rejected'>('all');
  const [categoryFilter, setCategoryFilter] = React.useState<number | null>(null);
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  const categories = [
    { id: 1, name: '开发工具' },
    { id: 2, name: '设计工具' },
    { id: 3, name: '生产力工具' },
    { id: 4, name: '娱乐应用' },
    { id: 5, name: '商业服务' },
    { id: 6, name: '其他' },
  ];

  // 检查管理员权限
  React.useEffect(() => {
    if (!isAuthenticated || !user?.is_system_admin) {
      router.push('/');
      return;
    }
    fetchProducts();
  }, [isAuthenticated, user, router, pagination.page, statusFilter, categoryFilter]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await adminApi.getProducts({
        page: pagination.page,
        limit: pagination.limit,
        search: searchQuery,
        status: statusFilter === 'all' ? '' : statusFilter,
        category: categoryFilter?.toString() || '',
        sort: 'created_at',
        order: 'desc',
      });

      if (response.data.code === 0) {
        setProducts(response.data.data.products);
        setPagination(prev => ({
          ...prev,
          total: response.data.data.pagination.total,
          totalPages: response.data.data.pagination.totalPages,
        }));
      }
    } catch (error) {
      console.error('获取产品列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchProducts();
  };

  const handleStatusChange = async (productId: number, status: 'active' | 'rejected') => {
    try {
      await adminApi.updateProduct(productId, { status });
      fetchProducts();
    } catch (error) {
      console.error('更新产品状态失败:', error);
      alert('更新失败，请重试');
    }
  };

  const handleDeleteProduct = async (productId: number, productTitle: string) => {
    if (!confirm(`确定要删除产品 "${productTitle}" 吗？此操作不可恢复。`)) {
      return;
    }

    try {
      await adminApi.deleteProduct(productId);
      fetchProducts();
      alert('产品删除成功');
    } catch (error) {
      console.error('删除产品失败:', error);
      alert('删除失败，请重试');
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      active: { color: 'bg-green-100 text-green-800', text: '已发布' },
      pending: { color: 'bg-yellow-100 text-yellow-800', text: '待审核' },
      rejected: { color: 'bg-red-100 text-red-800', text: '已拒绝' },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;
    
    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${config.color}`}>
        {config.text}
      </span>
    );
  };

  if (!isAuthenticated || !user?.is_system_admin) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <div className="bg-white shadow-sm border-b">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">产品管理</h1>
              <p className="text-gray-600">审核和管理用户提交的产品</p>
            </div>
            <Button variant="outline" onClick={() => router.push('/admin')}>
              返回管理后台
            </Button>
          </div>
        </div>
      </div>

      <div className="px-6 py-6">
        {/* 搜索和筛选 */}
        <div className="bg-white rounded-lg p-6 mb-6 shadow-sm">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <SearchInput
                placeholder="搜索产品名称、标签或作者..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onSearch={handleSearch}
              />
            </div>
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'pending' | 'rejected')}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="all">全部状态</option>
                <option value="pending">待审核</option>
                <option value="active">已发布</option>
                <option value="rejected">已拒绝</option>
              </select>
              
              <select
                value={categoryFilter || ''}
                onChange={(e) => setCategoryFilter(e.target.value ? parseInt(e.target.value) : null)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">全部分类</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              
              <Button onClick={handleSearch}>
                搜索
              </Button>
            </div>
          </div>
        </div>

        {/* 产品列表 */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">
              产品列表 ({formatNumber(pagination.total)})
            </h3>
          </div>

          {loading ? (
            <div className="p-6 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">加载中...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-gray-500">没有找到符合条件的产品</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      产品信息
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      作者
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      分类
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      状态
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      统计
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      提交时间
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      操作
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center">
                          {product.images && product.images.length > 0 ? (
                            <img
                              src={product.images[0]}
                              alt={product.title}
                              className="h-12 w-12 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="h-12 w-12 rounded-lg bg-gray-200 flex items-center justify-center">
                              <span className="text-gray-400 text-xs">No Image</span>
                            </div>
                          )}
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {product.title}
                            </div>
                            <div className="text-sm text-gray-500 max-w-xs truncate">
                              {product.description}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {product.author_name || '未知用户'}
                        </div>
                        <div className="text-sm text-gray-500">
                          {product.author_phone}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {categories.find(cat => cat.id === product.category_id)?.name || '未知'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {getStatusBadge(product.status)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div>点赞: {product.upvote_count}</div>
                        <div>评论: {product.comment_count}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {formatRelativeTime(product.created_at)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex justify-end space-x-2">
                          {product.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                variant="success"
                                onClick={() => handleStatusChange(product.id, 'active')}
                              >
                                通过
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => handleStatusChange(product.id, 'rejected')}
                              >
                                拒绝
                              </Button>
                            </>
                          )}
                          
                          {product.status === 'rejected' && (
                            <Button
                              size="sm"
                              variant="success"
                              onClick={() => handleStatusChange(product.id, 'active')}
                            >
                              恢复
                            </Button>
                          )}
                          
                          {product.status === 'active' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusChange(product.id, 'rejected')}
                            >
                              下架
                            </Button>
                          )}
                          
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={() => handleDeleteProduct(product.id, product.title)}
                          >
                            删除
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 分页 */}
          {pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200">
              <div className="flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  显示第 {(pagination.page - 1) * pagination.limit + 1} - {Math.min(pagination.page * pagination.limit, pagination.total)} 条，
                  共 {formatNumber(pagination.total)} 条
                </div>
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page === 1}
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                  >
                    上一页
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pagination.page === pagination.totalPages}
                    onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                  >
                    下一页
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}