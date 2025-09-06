'use client';

import React from 'react';
import Link from 'next/link';
import { ProductDetail } from '@/types';
import { formatRelativeTime, formatNumber } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import apiService from '@/lib/api';

interface ProductCardProps {
  product: ProductDetail;
  onUpvote?: (productId: number) => void;
  className?: string;
}

export default function ProductCard({ product, onUpvote, className }: ProductCardProps) {
  const { isAuthenticated } = useAuthStore();
  const [isUpvoting, setIsUpvoting] = React.useState(false);
  const [upvoteCount, setUpvoteCount] = React.useState(product.upvote_count);
  const [isUpvoted, setIsUpvoted] = React.useState(product.is_upvoted || false);

  const handleUpvote = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated || isUpvoting) return;

    setIsUpvoting(true);
    
    try {
      if (isUpvoted) {
        await apiService.removeUpvote(product.id);
        setUpvoteCount(prev => prev - 1);
        setIsUpvoted(false);
      } else {
        await apiService.upvoteProduct(product.id);
        setUpvoteCount(prev => prev + 1);
        setIsUpvoted(true);
      }
      
      if (onUpvote) {
        onUpvote(product.id);
      }
    } catch (error) {
      console.error('点赞操作失败:', error);
    } finally {
      setIsUpvoting(false);
    }
  };

  return (
    <Link href={`/product/${product.id}`} className="block">
      <div className={`group bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 transition-all duration-200 hover:shadow-md ${className}`}>
        {/* 产品图片 */}
        <div className="aspect-video w-full overflow-hidden rounded-t-lg bg-gray-100 dark:bg-gray-700">
          {product.images && product.images.length > 0 ? (
            <img
              src={product.images[0]}
              alt={product.title}
              className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
            />
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-4xl font-bold text-gray-300 dark:text-gray-600">
                {product.title.charAt(0)}
              </div>
            </div>
          )}
        </div>

        <div className="p-4">
          {/* 产品标题和描述 */}
          <div className="mb-3">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 group-hover:text-primary-600 transition-colors line-clamp-1">
              {product.title}
            </h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
              {product.description}
            </p>
          </div>

          {/* 分类标签 */}
          {product.category_name && (
            <div className="mb-3">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-200">
                {product.category_name}
              </span>
            </div>
          )}

          {/* 底部信息 */}
          <div className="flex items-center justify-between">
            {/* 作者和时间 */}
            <div className="flex items-center text-sm text-gray-500 dark:text-gray-400">
              <div className="h-6 w-6 rounded-full bg-primary-600 flex items-center justify-center mr-2">
                <span className="text-white text-xs font-medium">
                  {product.author_name?.charAt(0) || 'U'}
                </span>
              </div>
              <span className="truncate">
                {product.author_name}
              </span>
              <span className="mx-1">·</span>
              <span className="whitespace-nowrap">
                {formatRelativeTime(product.created_at)}
              </span>
            </div>

            {/* 点赞按钮 */}
            <Button
              variant={isUpvoted ? 'primary' : 'ghost'}
              size="sm"
              onClick={handleUpvote}
              disabled={!isAuthenticated || isUpvoting}
              className="flex items-center space-x-1 hover:scale-105 transition-transform"
            >
              <svg
                className={`w-4 h-4 ${isUpvoted ? 'text-white' : 'text-gray-400'}`}
                fill={isUpvoted ? 'currentColor' : 'none'}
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
              <span className={`text-sm ${isUpvoted ? 'text-white' : 'text-gray-600 dark:text-gray-400'}`}>
                {formatNumber(upvoteCount)}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </Link>
  );
}