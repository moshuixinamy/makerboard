'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import Button from '@/components/ui/Button';
import Input, { Textarea } from '@/components/ui/Input';
import ImageUpload from '@/components/ui/ImageUpload';
import apiService from '@/lib/api';

export default function SubmitProductPage() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuthStore();
  const { openLoginModal } = useUIStore();
  
  const [formData, setFormData] = React.useState({
    title: '',
    description: '',
    content: '',
    product_url: '',
    category_id: 1,
    tags: '',
    images: [] as string[],
  });
  
  const [categories] = React.useState([
    { id: 1, name: '开发工具' },
    { id: 2, name: '设计工具' },
    { id: 3, name: '生产力工具' },
    { id: 4, name: '娱乐应用' },
    { id: 5, name: '商业服务' },
    { id: 6, name: '其他' },
  ]);
  
  const [submitting, setSubmitting] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});

  // 检查登录状态
  React.useEffect(() => {
    if (!isAuthenticated) {
      openLoginModal();
      router.push('/');
    }
  }, [isAuthenticated, openLoginModal, router]);

  // 表单验证
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = '请输入产品名称';
    } else if (formData.title.length < 2 || formData.title.length > 100) {
      newErrors.title = '产品名称长度应在 2-100 字符之间';
    }

    if (!formData.description.trim()) {
      newErrors.description = '请输入产品简介';
    } else if (formData.description.length < 10 || formData.description.length > 500) {
      newErrors.description = '产品简介长度应在 10-500 字符之间';
    }

    if (formData.content && formData.content.length > 2000) {
      newErrors.content = '详细介绍不能超过 2000 字符';
    }

    if (formData.product_url && !isValidUrl(formData.product_url)) {
      newErrors.product_url = '请输入有效的产品链接';
    }

    if (formData.images.length === 0) {
      newErrors.images = '请至少上传一张产品图片';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // URL 验证函数
  const isValidUrl = (url: string) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  // 提交表单
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      const tagsArray = formData.tags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      const response = await apiService.createProduct({
        title: formData.title,
        description: formData.description,
        content: formData.content || null,
        product_url: formData.product_url || null,
        category_id: formData.category_id,
        tags: tagsArray,
        images: formData.images,
      });

      if (response.data.code === 0) {
        alert('产品提交成功！我们会尽快审核您的产品。');
        router.push('/my-products');
      } else {
        throw new Error(response.data.message);
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || '提交失败，请重试';
      alert(errorMessage);
    } finally {
      setSubmitting(false);
    }
  };

  // 处理图片上传
  const handleImageUpload = (urls: string | string[]) => {
    const imageUrls = Array.isArray(urls) ? urls : [urls];
    setFormData(prev => ({
      ...prev,
      images: [...prev.images, ...imageUrls],
    }));
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">请先登录</h1>
          <p className="text-gray-600 mb-4">您需要登录后才能提交产品</p>
          <Button onClick={openLoginModal}>
            立即登录
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container py-8">
        <div className="max-w-2xl mx-auto">
          {/* 页面标题 */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">
              提交你的产品
            </h1>
            <p className="text-lg text-gray-600">
              与 MakerBoard 社区分享你的创作
            </p>
          </div>

          {/* 提交表单 */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* 产品名称 */}
              <Input
                label="产品名称 *"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="输入产品名称"
                error={errors.title}
                fullWidth
              />

              {/* 产品简介 */}
              <Textarea
                label="产品简介 *"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="用一两句话描述你的产品..."
                rows={3}
                error={errors.description}
                fullWidth
              />

              {/* 详细介绍 */}
              <Textarea
                label="详细介绍"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="详细介绍你的产品功能、特点等（可选）"
                rows={6}
                error={errors.content}
                fullWidth
                helperText="可以包含产品的详细功能、使用场景、技术特点等"
              />

              {/* 产品链接 */}
              <Input
                label="产品链接"
                type="url"
                value={formData.product_url}
                onChange={(e) => setFormData({ ...formData, product_url: e.target.value })}
                placeholder="https://your-product.com"
                error={errors.product_url}
                fullWidth
                helperText="产品官网、GitHub 地址或下载链接"
              />

              {/* 产品分类 */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  产品分类 *
                </label>
                <select
                  value={formData.category_id}
                  onChange={(e) => setFormData({ ...formData, category_id: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 产品标签 */}
              <Input
                label="产品标签"
                value={formData.tags}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                placeholder="React, 前端, 工具, 开源"
                fullWidth
                helperText="用逗号分隔多个标签，最多 5 个"
              />

              {/* 产品图片 */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  产品图片 *
                </label>
                <ImageUpload
                  value={formData.images}
                  onChange={(urls) => setFormData({ ...formData, images: Array.isArray(urls) ? urls : [urls] })}
                  multiple
                  maxFiles={5}
                  uploadType="product"
                  onUploadSuccess={handleImageUpload}
                  onUploadError={(error) => setErrors({ ...errors, images: error })}
                />
                {errors.images && (
                  <p className="text-sm text-error-600">{errors.images}</p>
                )}
                <p className="text-sm text-gray-500">
                  上传产品截图、Logo 或演示图片，支持 JPG、PNG、GIF 格式
                </p>
              </div>

              {/* 提交按钮 */}
              <div className="flex items-center justify-between pt-6 border-t border-gray-200">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => router.back()}
                >
                  取消
                </Button>
                <Button
                  type="submit"
                  loading={submitting}
                  disabled={!formData.title || !formData.description || formData.images.length === 0}
                >
                  提交产品
                </Button>
              </div>
            </form>
          </div>

          {/* 提示信息 */}
          <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-blue-600 mt-0.5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <h3 className="text-sm font-medium text-blue-800 mb-1">
                  产品审核流程
                </h3>
                <div className="text-sm text-blue-700 space-y-1">
                  <p>• 提交后，您的产品将进入审核队列</p>
                  <p>• 我们会在 1-3 个工作日内完成审核</p>
                  <p>• 审核通过后，产品将在主页展示</p>
                  <p>• 如有问题，我们会通过邮件联系您</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}