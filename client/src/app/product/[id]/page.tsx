'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { ProductDetail, Comment } from '@/types';
import { formatRelativeTime, formatNumber, isValidUrl } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import CommentList from '@/components/comment/CommentList';
import apiService from '@/lib/api';

export default function ProductDetailPage() {
  const params = useParams();
  const { user, isAuthenticated } = useAuthStore();
  const productId = parseInt(params.id as string);

  const [product, setProduct] = React.useState<ProductDetail | null>(null);
  const [comments, setComments] = React.useState<Comment[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isUpvoting, setIsUpvoting] = React.useState(false);
  const [currentImageIndex, setCurrentImageIndex] = React.useState(0);

  // 获取产品详情
  const fetchProductDetail = React.useCallback(async () => {
    if (!productId || isNaN(productId)) {
      setError('无效的产品ID');
      setLoading(false);
      return;
    }

    try {
      const [productRes, commentsRes] = await Promise.all([
        apiService.getProductDetail(productId),
        apiService.getComments(productId)
      ]);

      setProduct(productRes.data);
      setComments(commentsRes.data.comments);
    } catch (err: any) {
      setError(err.response?.data?.message || '获取产品详情失败');
    } finally {
      setLoading(false);
    }
  }, [productId]);

  // 初始加载
  React.useEffect(() => {
    fetchProductDetail();
  }, [fetchProductDetail]);

  // 处理点赞
  const handleUpvote = async () => {
    if (!isAuthenticated || !product || isUpvoting) return;

    setIsUpvoting(true);
    
    try {
      if (product.is_upvoted) {
        await apiService.removeUpvote(product.id);
        setProduct(prev => prev ? {
          ...prev,
          upvote_count: prev.upvote_count - 1,
          is_upvoted: false
        } : null);
      } else {
        await apiService.upvoteProduct(product.id);
        setProduct(prev => prev ? {
          ...prev,
          upvote_count: prev.upvote_count + 1,
          is_upvoted: true
        } : null);
      }
    } catch (error) {
      console.error('点赞操作失败:', error);
    } finally {
      setIsUpvoting(false);
    }
  };

  // 处理新增评论
  const handleCommentAdd = (comment: Comment) => {
    setComments(prev => [comment, ...prev]);
  };

  // 处理评论更新
  const handleCommentUpdate = () => {
    fetchProductDetail();
  };

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (error || !product) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="text-error-500 mb-4">
            <svg className="mx-auto h-24 w-24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
            加载失败
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            {error || '产品不存在'}
          </p>
          <Button onClick={() => window.history.back()}>
            返回上一页
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container py-8">
        <div className="max-w-4xl mx-auto">
          {/* 产品头部信息 */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden mb-8">
            <div className="p-6">
              {/* 产品标题和操作 */}
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                <div className="flex-1">
                  <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-4">
                    {product.title}
                  </h1>
                  
                  <p className="text-lg text-gray-600 dark:text-gray-400 mb-6">
                    {product.description}
                  </p>

                  {/* 分类和标签 */}
                  <div className="flex flex-wrap items-center gap-2 mb-6">
                    {product.category_name && (
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200">
                        {product.category_name}
                      </span>
                    )}
                    {product.tags && product.tags.map((tag, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  {/* 作者和时间信息 */}
                  <div className="flex items-center text-sm text-gray-500 dark:text-gray-400 mb-6">
                    <div className="h-8 w-8 rounded-full bg-primary-600 flex items-center justify-center mr-3">
                      <span className="text-white text-sm font-medium">
                        {product.author_name?.charAt(0) || 'U'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-gray-100">
                        {product.author_name}
                      </p>
                      <p>
                        发布于 {formatRelativeTime(product.created_at)}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 右侧操作区 */}
                <div className="flex flex-col items-stretch lg:items-end gap-4">
                  {/* 点赞按钮 */}
                  <Button
                    variant={product.is_upvoted ? 'primary' : 'outline'}
                    onClick={handleUpvote}
                    disabled={!isAuthenticated || isUpvoting}
                    loading={isUpvoting}
                    className="flex items-center justify-center gap-2 min-w-[120px]"
                  >
                    <svg
                      className="w-5 h-5"
                      fill={product.is_upvoted ? 'currentColor' : 'none'}
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                      />
                    </svg>
                    <span>{formatNumber(product.upvote_count)}</span>
                  </Button>

                  {/* 产品链接 */}
                  {product.product_url && isValidUrl(product.product_url) && (
                    <Button
                      as="a"
                      href={product.product_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-2 min-w-[120px]"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                        />
                      </svg>
                      访问产品
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* 产品图片轮播 */}
            {product.images && product.images.length > 0 && (
              <div className="relative">
                <div className="aspect-video bg-gray-100 dark:bg-gray-700 overflow-hidden">
                  <img
                    src={product.images[currentImageIndex]}
                    alt={product.title}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* 图片导航 */}
                {product.images.length > 1 && (
                  <>
                    <button
                      onClick={() => setCurrentImageIndex((prev) => 
                        prev === 0 ? product.images!.length - 1 : prev - 1
                      )}
                      className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/80 dark:bg-gray-800/80 rounded-full p-2 shadow-lg hover:bg-white dark:hover:bg-gray-800 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    
                    <button
                      onClick={() => setCurrentImageIndex((prev) => 
                        prev === product.images!.length - 1 ? 0 : prev + 1
                      )}
                      className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/80 dark:bg-gray-800/80 rounded-full p-2 shadow-lg hover:bg-white dark:hover:bg-gray-800 transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>

                    {/* 图片指示器 */}
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex space-x-2">
                      {product.images.map((_, index) => (
                        <button
                          key={index}
                          onClick={() => setCurrentImageIndex(index)}
                          className={`w-2 h-2 rounded-full transition-colors ${
                            index === currentImageIndex
                              ? 'bg-white'
                              : 'bg-white/50'
                          }`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 详细描述 */}
          {product.content && (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-8">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">
                产品详情
              </h2>
              <div className="prose prose-gray dark:prose-invert max-w-none">
                <p className="whitespace-pre-wrap">{product.content}</p>
              </div>
            </div>
          )}

          {/* 评论区 */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
            <CommentList
              comments={comments}
              productId={product.id}
              onCommentAdd={handleCommentAdd}
              onCommentUpdate={handleCommentUpdate}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

// 产品详情骨架屏
function ProductDetailSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="container py-8">
        <div className="max-w-4xl mx-auto">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden mb-8 animate-pulse">
            <div className="p-6">
              <div className="flex flex-col lg:flex-row lg:justify-between gap-6">
                <div className="flex-1">
                  <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-4" />
                  <div className="space-y-2 mb-6">
                    <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-full" />
                    <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
                  </div>
                  <div className="flex gap-2 mb-6">
                    <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-full w-20" />
                    <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-full w-16" />
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-gray-200 dark:bg-gray-700 rounded-full" />
                    <div className="space-y-1">
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-20" />
                      <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-24" />
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-4">
                  <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded w-32" />
                  <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded w-32" />
                </div>
              </div>
            </div>
            <div className="aspect-video bg-gray-200 dark:bg-gray-700" />
          </div>
        </div>
      </div>
    </div>
  );
}