'use client';

import React, { useState, useRef } from 'react';
import { cn } from '@/lib/utils';
import Button from './Button';
import apiService from '@/lib/api';

// =======================================================
// 图片上传组件
// =======================================================

interface ImageUploadProps {
  value?: string | string[];
  onChange?: (value: string | string[]) => void;
  multiple?: boolean;
  maxFiles?: number;
  maxFileSize?: number; // MB
  uploadType?: 'avatar' | 'product' | 'other';
  className?: string;
  disabled?: boolean;
  accept?: string;
  preview?: boolean;
  onUploadStart?: () => void;
  onUploadSuccess?: (urls: string[]) => void;
  onUploadError?: (error: string) => void;
}

export default function ImageUpload({
  value = multiple ? [] : '',
  onChange,
  multiple = false,
  maxFiles = 5,
  maxFileSize = 10,
  uploadType = 'other',
  className,
  disabled = false,
  accept = 'image/*',
  preview = true,
  onUploadStart,
  onUploadSuccess,
  onUploadError,
}: ImageUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 当前图片列表
  const currentImages = Array.isArray(value) ? value : value ? [value] : [];
  
  // 处理文件选择
  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    const fileArray = Array.from(files);
    
    // 验证文件数量
    if (multiple && currentImages.length + fileArray.length > maxFiles) {
      onUploadError?.(`最多只能上传 ${maxFiles} 个文件`);
      return;
    }
    
    if (!multiple && fileArray.length > 1) {
      onUploadError?.('只能上传一个文件');
      return;
    }
    
    // 验证文件大小和类型
    for (const file of fileArray) {
      if (file.size > maxFileSize * 1024 * 1024) {
        onUploadError?.(`文件 "${file.name}" 超过 ${maxFileSize}MB 限制`);
        return;
      }
      
      if (!file.type.startsWith('image/')) {
        onUploadError?.(`文件 "${file.name}" 不是有效的图片格式`);
        return;
      }
    }
    
    // 上传文件
    uploadFiles(fileArray);
  };

  // 上传文件
  const uploadFiles = async (files: File[]) => {
    setUploading(true);
    onUploadStart?.();
    
    try {
      let response;
      
      if (files.length === 1) {
        // 单文件上传
        const formData = new FormData();
        formData.append('file', files[0]);
        formData.append('type', uploadType);
        
        response = await apiService.uploadImage(formData);
      } else {
        // 多文件上传
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        formData.append('type', uploadType);
        
        response = await apiService.uploadImages(formData);
      }
      
      if (response.data.code === 0) {
        const newUrls = files.length === 1 
          ? [response.data.data.url]
          : response.data.data.files
              .filter((file: any) => file.success)
              .map((file: any) => file.url);
        
        // 更新值
        if (multiple) {
          const updatedImages = [...currentImages, ...newUrls];
          onChange?.(updatedImages);
        } else {
          onChange?.(newUrls[0]);
        }
        
        onUploadSuccess?.(newUrls);
      } else {
        throw new Error(response.data.message || '上传失败');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || '上传失败';
      onUploadError?.(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  // 删除图片
  const removeImage = (index: number) => {
    if (multiple) {
      const updatedImages = currentImages.filter((_, i) => i !== index);
      onChange?.(updatedImages);
    } else {
      onChange?.('');
    }
  };

  // 拖拽处理
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragIn = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragOut = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (disabled || uploading) return;
    
    const files = e.dataTransfer.files;
    handleFileSelect(files);
  };

  // 点击选择文件
  const handleClick = () => {
    if (disabled || uploading) return;
    fileInputRef.current?.click();
  };

  const canAddMore = multiple ? currentImages.length < maxFiles : currentImages.length === 0;

  return (
    <div className={cn('space-y-4', className)}>
      {/* 上传区域 */}
      {canAddMore && (
        <div
          className={cn(
            'relative border-2 border-dashed rounded-lg p-6 transition-colors cursor-pointer',
            dragActive ? 'border-primary-500 bg-primary-50 dark:bg-primary-950' : 'border-gray-300 dark:border-gray-700',
            disabled ? 'cursor-not-allowed opacity-50' : 'hover:border-primary-400 hover:bg-gray-50 dark:hover:bg-gray-800',
            uploading && 'pointer-events-none'
          )}
          onDragEnter={handleDragIn}
          onDragLeave={handleDragOut}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={handleClick}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            multiple={multiple}
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files)}
            disabled={disabled || uploading}
          />

          <div className="text-center">
            {uploading ? (
              <div className="space-y-2">
                <div className="animate-spin mx-auto h-8 w-8 border-2 border-primary-600 border-t-transparent rounded-full" />
                <p className="text-sm text-gray-600 dark:text-gray-400">上传中...</p>
              </div>
            ) : (
              <div className="space-y-2">
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  stroke="currentColor"
                  fill="none"
                  viewBox="0 0 48 48"
                >
                  <path
                    d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="space-y-1">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    <span className="font-medium text-primary-600 hover:text-primary-500">
                      点击上传
                    </span>
                    {' 或拖拽文件到这里'}
                  </p>
                  <p className="text-xs text-gray-500">
                    支持 JPG, PNG, GIF, WebP 格式，最大 {maxFileSize}MB
                    {multiple && ` (最多 ${maxFiles} 个文件)`}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 图片预览 */}
      {preview && currentImages.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">
            已上传的图片 ({currentImages.length}{multiple ? `/${maxFiles}` : ''})
          </h4>
          <div className={cn(
            'grid gap-4',
            multiple ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' : 'grid-cols-1 max-w-xs'
          )}>
            {currentImages.map((url, index) => (
              <div key={index} className="relative group">
                <div className="relative aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800">
                  <img
                    src={url}
                    alt={`上传的图片 ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  
                  {/* 删除按钮 */}
                  {!disabled && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeImage(index);
                      }}
                      className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-700"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                  
                  {/* 查看大图按钮 */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(url, '_blank');
                    }}
                    className="absolute bottom-2 right-2 p-1 bg-black bg-opacity-50 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-opacity-70"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 添加更多按钮（多文件模式下） */}
      {multiple && currentImages.length > 0 && canAddMore && (
        <Button
          type="button"
          variant="outline"
          onClick={handleClick}
          disabled={disabled || uploading}
          className="w-full"
        >
          <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          添加更多图片 ({currentImages.length}/{maxFiles})
        </Button>
      )}
    </div>
  );
}