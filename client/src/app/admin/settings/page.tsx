'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import adminApi, { SystemSettings } from '@/lib/adminApi';
import Button from '@/components/ui/Button';
import Input, { Textarea } from '@/components/ui/Input';

interface SettingsForm {
  site_name: string;
  site_description: string;
  site_keywords: string;
  admin_email: string;
  max_upload_size: number;
  allowed_file_types: string;
  require_approval: boolean;
  enable_comments: boolean;
  enable_upvotes: boolean;
  daily_submit_limit: number;
  spam_check_enabled: boolean;
}

export default function AdminSettingsPage() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [settings, setSettings] = React.useState<SettingsForm>({
    site_name: 'MakerBoard',
    site_description: '中国独立开发者产品展示平台',
    site_keywords: '产品展示,独立开发者,创客,产品推荐',
    admin_email: 'admin@makerboard.cn',
    max_upload_size: 5,
    allowed_file_types: 'jpg,jpeg,png,gif',
    require_approval: true,
    enable_comments: true,
    enable_upvotes: true,
    daily_submit_limit: 3,
    spam_check_enabled: true,
  });
  
  const [categories, setCategories] = React.useState([
    { id: 1, name: '开发工具', slug: 'dev-tools' },
    { id: 2, name: '设计工具', slug: 'design-tools' },
    { id: 3, name: '生产力工具', slug: 'productivity' },
    { id: 4, name: '娱乐应用', slug: 'entertainment' },
    { id: 5, name: '商业服务', slug: 'business' },
    { id: 6, name: '其他', slug: 'others' },
  ]);
  
  const [newCategory, setNewCategory] = React.useState({ name: '', slug: '' });
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  // 检查管理员权限
  React.useEffect(() => {
    if (!isAuthenticated || !user?.is_system_admin) {
      router.push('/');
      return;
    }
    
    loadSettings();
  }, [isAuthenticated, user, router]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      // 这里应该从后端加载实际的系统设置
      // const response = await adminApi.getSystemSettings();
      // if (response.data.code === 0) {
      //   setSettings(response.data.data);
      // }
    } catch (error) {
      console.error('加载系统设置失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      setSaving(true);
      // 这里应该保存设置到后端
      // await adminApi.updateSystemSettings(settings);
      alert('设置保存成功');
    } catch (error) {
      console.error('保存设置失败:', error);
      alert('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = () => {
    if (!newCategory.name.trim()) {
      alert('请输入分类名称');
      return;
    }
    
    const slug = newCategory.slug.trim() || newCategory.name.toLowerCase().replace(/\s+/g, '-');
    const newId = Math.max(...categories.map(c => c.id)) + 1;
    
    setCategories(prev => [...prev, {
      id: newId,
      name: newCategory.name.trim(),
      slug: slug,
    }]);
    
    setNewCategory({ name: '', slug: '' });
  };

  const handleDeleteCategory = (categoryId: number) => {
    if (categories.length <= 1) {
      alert('至少需要保留一个分类');
      return;
    }
    
    if (confirm('确定要删除这个分类吗？')) {
      setCategories(prev => prev.filter(c => c.id !== categoryId));
    }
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
              <h1 className="text-2xl font-bold text-gray-900">系统设置</h1>
              <p className="text-gray-600">配置网站基本信息和功能参数</p>
            </div>
            <Button variant="outline" onClick={() => router.push('/admin')}>
              返回管理后台
            </Button>
          </div>
        </div>
      </div>

      <div className="px-6 py-6 max-w-4xl mx-auto">
        {/* 网站基本设置 */}
        <div className="bg-white rounded-lg shadow-sm mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">网站基本设置</h3>
          </div>
          <div className="p-6 space-y-4">
            <Input
              label="网站名称"
              value={settings.site_name}
              onChange={(e) => setSettings({ ...settings, site_name: e.target.value })}
              placeholder="MakerBoard"
              fullWidth
            />
            
            <Textarea
              label="网站描述"
              value={settings.site_description}
              onChange={(e) => setSettings({ ...settings, site_description: e.target.value })}
              placeholder="网站的简短描述"
              rows={3}
              fullWidth
            />
            
            <Input
              label="网站关键词"
              value={settings.site_keywords}
              onChange={(e) => setSettings({ ...settings, site_keywords: e.target.value })}
              placeholder="用逗号分隔的关键词"
              helperText="用于SEO优化，多个关键词用逗号分隔"
              fullWidth
            />
            
            <Input
              label="管理员邮箱"
              type="email"
              value={settings.admin_email}
              onChange={(e) => setSettings({ ...settings, admin_email: e.target.value })}
              placeholder="admin@makerboard.cn"
              helperText="用于接收重要通知"
              fullWidth
            />
          </div>
        </div>

        {/* 上传设置 */}
        <div className="bg-white rounded-lg shadow-sm mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">文件上传设置</h3>
          </div>
          <div className="p-6 space-y-4">
            <Input
              label="最大上传大小 (MB)"
              type="number"
              value={settings.max_upload_size}
              onChange={(e) => setSettings({ ...settings, max_upload_size: parseInt(e.target.value) })}
              min="1"
              max="50"
              helperText="单个文件的最大上传大小"
              fullWidth
            />
            
            <Input
              label="允许的文件类型"
              value={settings.allowed_file_types}
              onChange={(e) => setSettings({ ...settings, allowed_file_types: e.target.value })}
              placeholder="jpg,jpeg,png,gif"
              helperText="用逗号分隔，不包含点号"
              fullWidth
            />
          </div>
        </div>

        {/* 内容管理设置 */}
        <div className="bg-white rounded-lg shadow-sm mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">内容管理设置</h3>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700">产品审核</label>
                <p className="text-sm text-gray-500">新提交的产品是否需要审核后才能显示</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.require_approval}
                  onChange={(e) => setSettings({ ...settings, require_approval: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700">评论功能</label>
                <p className="text-sm text-gray-500">是否允许用户对产品发表评论</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enable_comments}
                  onChange={(e) => setSettings({ ...settings, enable_comments: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700">点赞功能</label>
                <p className="text-sm text-gray-500">是否允许用户为产品点赞</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.enable_upvotes}
                  onChange={(e) => setSettings({ ...settings, enable_upvotes: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>

            <Input
              label="每日提交限制"
              type="number"
              value={settings.daily_submit_limit}
              onChange={(e) => setSettings({ ...settings, daily_submit_limit: parseInt(e.target.value) })}
              min="1"
              max="10"
              helperText="每个用户每天最多可提交的产品数量"
              fullWidth
            />
            
            <div className="flex items-center justify-between">
              <div>
                <label className="text-sm font-medium text-gray-700">垃圾内容检查</label>
                <p className="text-sm text-gray-500">启用自动垃圾内容和敏感词检测</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.spam_check_enabled}
                  onChange={(e) => setSettings({ ...settings, spam_check_enabled: e.target.checked })}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              </label>
            </div>
          </div>
        </div>

        {/* 分类管理 */}
        <div className="bg-white rounded-lg shadow-sm mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">分类管理</h3>
          </div>
          <div className="p-6">
            {/* 添加新分类 */}
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h4 className="font-medium text-gray-900 mb-3">添加新分类</h4>
              <div className="flex gap-3">
                <Input
                  placeholder="分类名称"
                  value={newCategory.name}
                  onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
                  className="flex-1"
                />
                <Input
                  placeholder="URL标识 (可选)"
                  value={newCategory.slug}
                  onChange={(e) => setNewCategory({ ...newCategory, slug: e.target.value })}
                  className="flex-1"
                />
                <Button onClick={handleAddCategory}>
                  添加
                </Button>
              </div>
            </div>

            {/* 现有分类列表 */}
            <div className="space-y-3">
              {categories.map((category) => (
                <div key={category.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                  <div>
                    <div className="font-medium text-gray-900">{category.name}</div>
                    <div className="text-sm text-gray-500">URL标识: {category.slug}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => handleDeleteCategory(category.id)}
                  >
                    删除
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="bg-white rounded-lg shadow-sm">
          <div className="p-6">
            <div className="flex justify-end space-x-3">
              <Button 
                variant="outline" 
                onClick={() => router.push('/admin')}
              >
                取消
              </Button>
              <Button 
                onClick={handleSaveSettings}
                loading={saving}
              >
                保存设置
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}