'use client';

import React, { useState } from 'react';
import { useAuthStore } from '@/stores/authStore';
import { useUIStore } from '@/stores/uiStore';
import Button from '@/components/ui/Button';
import Input, { PasswordInput } from '@/components/ui/Input';
import { cn } from '@/lib/utils';
import { isValidPhone } from '@/lib/utils';
import apiService from '@/lib/api';

type AuthMode = 'login' | 'register' | 'reset';

export default function AuthModal() {
  const { login, loginWithCode, register, isLoading, error, clearError } = useAuthStore();
  const { loginModalOpen, closeLoginModal } = useUIStore();
  const [mode, setMode] = useState<AuthMode>('login');
  const [usePhoneLogin, setUsePhoneLogin] = useState(false);

  // 表单状态
  const [formData, setFormData] = useState({
    phone: '',
    password: '',
    confirmPassword: '',
    nickname: '',
    code: '',
  });

  // 验证码状态
  const [codeSent, setCodeSent] = useState(false);
  const [codeLoading, setCodeLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);

  // 表单验证
  const [errors, setErrors] = useState<Record<string, string>>({});

  // 倒计时
  React.useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  // 重置表单
  const resetForm = () => {
    setFormData({
      phone: '',
      password: '',
      confirmPassword: '',
      nickname: '',
      code: '',
    });
    setErrors({});
    setCodeSent(false);
    setCountdown(0);
    clearError();
  };

  // 关闭模态框
  const handleClose = () => {
    resetForm();
    closeLoginModal();
  };

  // 切换模式
  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    resetForm();
  };

  // 发送验证码
  const sendVerificationCode = async () => {
    if (!isValidPhone(formData.phone)) {
      setErrors({ phone: '请输入正确的手机号' });
      return;
    }

    setCodeLoading(true);
    try {
      await apiService.sendVerificationCode(
        formData.phone,
        mode === 'register' ? 'register' : 'login'
      );
      setCodeSent(true);
      setCountdown(60);
      setErrors({});
    } catch (error: any) {
      setErrors({ code: error.response?.data?.message || '发送验证码失败' });
    } finally {
      setCodeLoading(false);
    }
  };

  // 验证表单
  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.phone) {
      newErrors.phone = '请输入手机号';
    } else if (!isValidPhone(formData.phone)) {
      newErrors.phone = '请输入正确的手机号';
    }

    if (mode === 'register') {
      if (!formData.code) {
        newErrors.code = '请输入验证码';
      }
      if (!formData.password) {
        newErrors.password = '请输入密码';
      } else if (formData.password.length < 6 || formData.password.length > 8) {
        newErrors.password = '密码长度应为6-8位';
      }
      if (!formData.confirmPassword) {
        newErrors.confirmPassword = '请确认密码';
      } else if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = '两次输入的密码不一致';
      }
    } else {
      if (usePhoneLogin) {
        if (!formData.code) {
          newErrors.code = '请输入验证码';
        }
      } else {
        if (!formData.password) {
          newErrors.password = '请输入密码';
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // 提交表单
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    try {
      if (mode === 'register') {
        await register({
          phone: formData.phone,
          code: formData.code,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          nickname: formData.nickname,
        });
      } else {
        if (usePhoneLogin) {
          await loginWithCode(formData.phone, formData.code);
        } else {
          await login(formData.phone, formData.password);
        }
      }
      handleClose();
    } catch (error) {
      // 错误已在 store 中处理
    }
  };

  if (!loginModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* 背景遮罩 */}
      <div 
        className="fixed inset-0 bg-black bg-opacity-50 transition-opacity"
        onClick={handleClose}
      />

      {/* 模态框内容 */}
      <div className="relative bg-white dark:bg-gray-800 rounded-lg shadow-xl p-6 w-full max-w-md mx-4">
        {/* 关闭按钮 */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* 标题 */}
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-center text-gray-900 dark:text-gray-100">
            {mode === 'register' ? '注册账号' : '登录账号'}
          </h2>
          <p className="text-center text-gray-600 dark:text-gray-400 mt-2">
            {mode === 'register' 
              ? '创建新账号开始分享你的产品' 
              : '登录以发布和管理你的产品'
            }
          </p>
        </div>

        {/* 表单 */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 手机号 */}
          <Input
            label="手机号"
            type="tel"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            error={errors.phone}
            placeholder="请输入手机号"
            fullWidth
          />

          {/* 昵称（仅注册时显示） */}
          {mode === 'register' && (
            <Input
              label="昵称（可选）"
              value={formData.nickname}
              onChange={(e) => setFormData({ ...formData, nickname: e.target.value })}
              placeholder="设置你的昵称"
              fullWidth
            />
          )}

          {/* 密码或验证码 */}
          {mode === 'login' && !usePhoneLogin ? (
            <PasswordInput
              label="密码"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              error={errors.password}
              placeholder="请输入密码"
              fullWidth
            />
          ) : (
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                验证码
              </label>
              <div className="flex space-x-2">
                <Input
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  error={errors.code}
                  placeholder="请输入验证码"
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={sendVerificationCode}
                  disabled={countdown > 0 || codeLoading || !isValidPhone(formData.phone)}
                  loading={codeLoading}
                  className="shrink-0"
                >
                  {countdown > 0 ? `${countdown}s` : '获取验证码'}
                </Button>
              </div>
            </div>
          )}

          {/* 注册时的密码字段 */}
          {mode === 'register' && (
            <>
              <PasswordInput
                label="设置密码"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                error={errors.password}
                placeholder="6-8位字母数字组合"
                fullWidth
              />
              <PasswordInput
                label="确认密码"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                error={errors.confirmPassword}
                placeholder="再次输入密码"
                fullWidth
              />
            </>
          )}

          {/* 错误信息 */}
          {error && (
            <div className="text-sm text-error-600 dark:text-error-400 text-center">
              {error}
            </div>
          )}

          {/* 提交按钮 */}
          <Button
            type="submit"
            fullWidth
            loading={isLoading}
            className="mt-6"
          >
            {mode === 'register' ? '注册' : '登录'}
          </Button>

          {/* 登录方式切换 */}
          {mode === 'login' && (
            <div className="text-center">
              <button
                type="button"
                onClick={() => setUsePhoneLogin(!usePhoneLogin)}
                className="text-sm text-primary-600 hover:text-primary-500"
              >
                {usePhoneLogin ? '使用密码登录' : '使用验证码登录'}
              </button>
            </div>
          )}
        </form>

        {/* 底部切换 */}
        <div className="mt-6 text-center text-sm">
          {mode === 'register' ? (
            <>
              已有账号？
              <button
                onClick={() => switchMode('login')}
                className="text-primary-600 hover:text-primary-500 ml-1"
              >
                立即登录
              </button>
            </>
          ) : (
            <>
              还没有账号？
              <button
                onClick={() => switchMode('register')}
                className="text-primary-600 hover:text-primary-500 ml-1"
              >
                立即注册
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}