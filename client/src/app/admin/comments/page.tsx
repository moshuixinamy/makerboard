'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import adminApi, { AdminComment, PaginatedResponse } from '@/lib/adminApi';
import Button from '@/components/ui/Button';
import Input, { SearchInput } from '@/components/ui/Input';
import { formatRelativeTime, formatNumber } from '@/lib/utils';

export default function AdminCommentsPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [comments, setComments] = React.useState<AdminComment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'active' | 'hidden'>('all');
  const [pagination, setPagination] = React.useState({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 0,
  });

  // 检查管理员权限
  React.useEffect(() => {
    if (!isAuthenticated || !user?.is_system_admin) {
      router.push('/');
      return;
    }
    fetchComments();
  }, [isAuthenticated, user, router, pagination.page, statusFilter]);

  const fetchComments = async () => {
    try {
      setLoading(true);
      const response = await adminApi.getComments({
        page: pagination.page,
        limit: pagination.limit,
        search: searchQuery,
        status: statusFilter === 'all' ? '' : statusFilter,
        sort: 'created_at',
        order: 'desc',
      });

      if (response.data.code === 0) {
        setComments(response.data.data.comments);
        setPagination(prev => ({
          ...prev,
          total: response.data.data.pagination.total,
          totalPages: response.data.data.pagination.totalPages,
        }));
      }
    } catch (error) {
      console.error('获取评论列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    setPagination(prev => ({ ...prev, page: 1 }));
    fetchComments();
  };

  const handleStatusChange = async (commentId: number, isHidden: boolean) => {
    try {
      await adminApi.updateComment(commentId, { is_hidden: isHidden });
      fetchComments();
    } catch (error) {
      console.error('更新评论状态失败:', error);
      alert('更新失败，请重试');
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!confirm('确定要删除这条评论吗？此操作不可恢复。')) {
      return;
    }

    try {
      await adminApi.deleteComment(commentId);
      fetchComments();
      alert('评论删除成功');
    } catch (error) {
      console.error('删除评论失败:', error);
      alert('删除失败，请重试');
    }
  };

  const getStatusBadge = (isHidden: boolean) => {
    return isHidden ? (
      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800">
        已隐藏
      </span>
    ) : (
      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
        正常显示
      </span>
    );
  };

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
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
              <h1 className="text-2xl font-bold text-gray-900">评论管理</h1>
              <p className="text-gray-600">管理用户评论，处理不当内容</p>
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
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <SearchInput
                placeholder="搜索评论内容或用户..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onSearch={handleSearch}
              />
            </div>
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'hidden')}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="all">全部评论</option>
                <option value="active">正常显示</option>
                <option value="hidden">已隐藏</option>
              </select>
              <Button onClick={handleSearch}>
                搜索
              </Button>
            </div>
          </div>
        </div>

        {/* 评论列表 */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">
              评论列表 ({formatNumber(pagination.total)})
            </h3>
          </div>

          {loading ? (
            <div className="p-6 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">加载中...</p>
            </div>
          ) : comments.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-gray-500">没有找到符合条件的评论</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {comments.map((comment) => (
                <div key={comment.id} className="p-6 hover:bg-gray-50">
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      {/* 评论信息 */}
                      <div className="flex items-center space-x-4 mb-3">
                        <div className="flex-shrink-0">
                          <div className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center">
                            <span className="text-white font-medium text-sm">
                              {comment.user_nickname?.charAt(0) || comment.user_phone?.slice(-2)}
                            </span>
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center space-x-2">
                            <p className="text-sm font-medium text-gray-900">
                              {comment.user_nickname || '匿名用户'}
                            </p>
                            <span className="text-sm text-gray-500">
                              {comment.user_phone}
                            </span>
                            {getStatusBadge(comment.is_hidden)}
                          </div>
                          <div className="flex items-center space-x-4 text-xs text-gray-500">
                            <span>{formatRelativeTime(comment.created_at)}</span>
                            <span>产品: {comment.product_title}</span>
                          </div>
                        </div>
                      </div>

                      {/* 评论内容 */}
                      <div className="mb-3">
                        <p className="text-gray-900">
                          {truncateText(comment.content, 200)}
                        </p>
                        {comment.content.length > 200 && (
                          <button 
                            className="text-primary-600 text-sm hover:text-primary-700 mt-1"
                            onClick={() => alert(comment.content)}
                          >
                            查看完整内容
                          </button>
                        )}
                      </div>

                      {/* 回复信息 */}
                      {comment.parent_id && (
                        <div className="bg-gray-50 rounded-lg p-3 mb-3">
                          <p className="text-sm text-gray-600">
                            <span className="font-medium">回复:</span> {comment.parent_content && truncateText(comment.parent_content, 100)}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* 操作按钮 */}
                    <div className="flex items-center space-x-2 ml-4">
                      {comment.is_hidden ? (
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => handleStatusChange(comment.id, false)}
                        >
                          恢复显示
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStatusChange(comment.id, true)}
                        >
                          隐藏
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleDeleteComment(comment.id)}
                      >
                        删除
                      </Button>
                    </div>
                  </div>

                  {/* 产品链接 */}
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">关联产品:</span>
                        <a 
                          href={`/product/${comment.product_id}`}
                          target="_blank"
                          className="text-sm text-primary-600 hover:text-primary-700"
                        >
                          {comment.product_title}
                        </a>
                      </div>
                      <div className="text-xs text-gray-500">
                        ID: {comment.id}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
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