'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import adminApi, { SystemStats } from '@/lib/adminApi';
import Button from '@/components/ui/Button';
import { formatNumber } from '@/lib/utils';

export default function AdminDashboard() {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [stats, setStats] = React.useState<SystemStats | null>(null);
  const [loading, setLoading] = React.useState(true);

  // 检查管理员权限
  React.useEffect(() => {
    if (!isAuthenticated || !user?.is_system_admin) {
      router.push('/');
      return;
    }
    
    fetchStats();
  }, [isAuthenticated, user, router]);

  const fetchStats = async () => {
    try {
      const response = await adminApi.getSystemStats();
      if (response.data.code === 0) {
        setStats(response.data.data);
      }
    } catch (error) {
      console.error('获取统计数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated || !user?.is_system_admin) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">访问被拒绝</h1>
          <p className="text-gray-600 mb-4">您没有管理员权限</p>
          <Button onClick={() => router.push('/')}>返回首页</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 顶部导航 */}
      <div className="bg-white shadow-sm border-b">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">管理后台</h1>
              <p className="text-gray-600">MakerBoard 系统管理</p>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                欢迎，{user?.nickname || '管理员'}
              </span>
              <Button variant="outline" size="sm" onClick={() => router.push('/')}>
                返回前台
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="px-6 py-6">
        {/* 统计卡片 */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="bg-white rounded-lg p-6 shadow-sm animate-pulse">
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-8 bg-gray-200 rounded w-3/4"></div>
              </div>
            ))}
          </div>
        ) : stats ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {/* 用户统计 */}
            <StatCard
              title="总用户数"
              value={formatNumber(stats.users.total_users)}
              subtitle={`今日新增: ${stats.users.new_users_today}`}
              color="blue"
            />

            {/* 产品统计 */}
            <StatCard
              title="总产品数"
              value={formatNumber(stats.products.total_products)}
              subtitle={`今日新增: ${stats.products.new_products_today}`}
              color="green"
            />

            {/* 评论统计 */}
            <StatCard
              title="总评论数"
              value={formatNumber(stats.comments.total_comments)}
              subtitle={`今日新增: ${stats.comments.new_comments_today}`}
              color="purple"
            />

            {/* 点赞统计 */}
            <StatCard
              title="总点赞数"
              value={formatNumber(stats.upvotes.total_upvotes)}
              subtitle={`今日新增: ${stats.upvotes.new_upvotes_today}`}
              color="red"
            />
          </div>
        ) : null}

        {/* 快捷操作 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <QuickActionCard
            title="用户管理"
            description="管理用户账户，查看用户统计"
            icon="👥"
            onClick={() => router.push('/admin/users')}
          />
          <QuickActionCard
            title="产品管理"
            description="审核产品，管理产品内容"
            icon="📦"
            onClick={() => router.push('/admin/products')}
          />
          <QuickActionCard
            title="评论管理"
            description="管理用户评论，处理举报"
            icon="💬"
            onClick={() => router.push('/admin/comments')}
          />
          <QuickActionCard
            title="系统设置"
            description="配置系统参数和功能"
            icon="⚙️"
            onClick={() => router.push('/admin/settings')}
          />
          <QuickActionCard
            title="数据统计"
            description="查看详细的数据分析报告"
            icon="📊"
            onClick={() => router.push('/admin/analytics')}
          />
          <QuickActionCard
            title="系统日志"
            description="查看系统运行日志"
            icon="📋"
            onClick={() => router.push('/admin/logs')}
          />
        </div>

        {/* 最近活动 */}
        {stats && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">系统概览</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-medium text-gray-900 mb-3">产品状态分布</h4>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">已发布</span>
                    <span className="text-sm font-medium text-green-600">
                      {formatNumber(stats.products.active_products)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">待审核</span>
                    <span className="text-sm font-medium text-yellow-600">
                      {formatNumber(stats.products.pending_products)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">已拒绝</span>
                    <span className="text-sm font-medium text-red-600">
                      {formatNumber(stats.products.rejected_products)}
                    </span>
                  </div>
                </div>
              </div>
              
              <div>
                <h4 className="font-medium text-gray-900 mb-3">最近趋势</h4>
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">本周新用户</span>
                    <span className="text-sm font-medium text-blue-600">
                      {formatNumber(stats.users.new_users_week)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">本周新产品</span>
                    <span className="text-sm font-medium text-green-600">
                      {formatNumber(stats.products.new_products_week)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">管理员数量</span>
                    <span className="text-sm font-medium text-purple-600">
                      {formatNumber(stats.users.admin_users)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// 统计卡片组件
interface StatCardProps {
  title: string;
  value: string;
  subtitle: string;
  color: 'blue' | 'green' | 'purple' | 'red';
}

function StatCard({ title, value, subtitle, color }: StatCardProps) {
  const colorClasses = {
    blue: 'text-blue-600 bg-blue-50',
    green: 'text-green-600 bg-green-50',
    purple: 'text-purple-600 bg-purple-50',
    red: 'text-red-600 bg-red-50',
  };

  return (
    <div className="bg-white rounded-lg p-6 shadow-sm border border-gray-200">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-600">{title}</h3>
        <div className={`w-3 h-3 rounded-full ${colorClasses[color]}`}></div>
      </div>
      <div className="mb-2">
        <div className={`text-2xl font-bold ${colorClasses[color].split(' ')[0]}`}>
          {value}
        </div>
      </div>
      <div className="text-xs text-gray-500">
        {subtitle}
      </div>
    </div>
  );
}

// 快捷操作卡片组件
interface QuickActionCardProps {
  title: string;
  description: string;
  icon: string;
  onClick: () => void;
}

function QuickActionCard({ title, description, icon, onClick }: QuickActionCardProps) {
  return (
    <div 
      onClick={onClick}
      className="bg-white rounded-lg p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow cursor-pointer group"
    >
      <div className="flex items-start space-x-4">
        <div className="text-3xl">{icon}</div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
            {title}
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            {description}
          </p>
        </div>
        <div className="text-gray-400 group-hover:text-primary-600 transition-colors">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    </div>
  );
}