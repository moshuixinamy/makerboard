'use client';

import React from 'react';
import { ProductDetail } from '@/types';
import ProductCard from './ProductCard';
import { cn } from '@/lib/utils';

interface ProductListProps {
  products: ProductDetail[];
  loading?: boolean;
  onUpvote?: (productId: number) => void;
  className?: string;
  emptyMessage?: string;
}

export default function ProductList({ 
  products, 
  loading = false, 
  onUpvote,
  className,
  emptyMessage = '暂无产品'
}: ProductListProps) {
  if (loading) {
    return (
      <div className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className)}>
        {Array.from({ length: 6 }).map((_, index) => (
          <ProductCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="mx-auto h-24 w-24 text-gray-300">
          <svg fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z"
            />
          </svg>
        </div>
        <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-gray-100">
          {emptyMessage}
        </h3>
        <p className="mt-2 text-gray-500 dark:text-gray-400">
          还没有符合条件的产品，快来发布第一个吧！
        </p>
      </div>
    );
  }

  return (
    <div className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className)}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onUpvote={onUpvote}
        />
      ))}
    </div>
  );
}

// 产品卡片骨架屏
function ProductCardSkeleton() {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 animate-pulse">
      {/* 图片骨架 */}
      <div className="aspect-video w-full bg-gray-200 dark:bg-gray-700 rounded-t-lg" />
      
      <div className="p-4">
        {/* 标题骨架 */}
        <div className="h-5 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2" />
        
        {/* 描述骨架 */}
        <div className="space-y-2 mb-3">
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-full" />
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3" />
        </div>
        
        {/* 分类标签骨架 */}
        <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-full w-20 mb-3" />
        
        {/* 底部信息骨架 */}
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <div className="h-6 w-6 bg-gray-200 dark:bg-gray-700 rounded-full mr-2" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16" />
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-12 ml-2" />
          </div>
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-16" />
        </div>
      </div>
    </div>
  );
}