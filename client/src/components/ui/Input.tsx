'use client';

import React from 'react';
import { cn } from '@/lib/utils';

// =======================================================
// Input 组件接口
// =======================================================

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

// =======================================================
// Input 组件
// =======================================================

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = 'text',
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled,
      ...props
    },
    ref
  ) => {
    const hasError = !!error;

    return (
      <div className={cn('space-y-2', fullWidth && 'w-full')}>
        {/* 标签 */}
        {label && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {label}
          </label>
        )}

        {/* 输入框容器 */}
        <div className="relative">
          {/* 左侧图标 */}
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <div className="h-5 w-5 text-gray-400">
                {leftIcon}
              </div>
            </div>
          )}

          {/* 输入框 */}
          <input
            type={type}
            ref={ref}
            disabled={disabled}
            className={cn(
              // 基础样式
              'block w-full rounded-lg border-gray-300 shadow-sm transition-all duration-200',
              'placeholder-gray-400 text-gray-900 text-sm',
              'focus:border-primary-500 focus:ring-1 focus:ring-primary-500',
              'dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-500',
              'dark:focus:border-primary-400 dark:focus:ring-primary-400',
              
              // 左侧图标间距
              leftIcon && 'pl-10',
              
              // 右侧图标间距
              rightIcon && 'pr-10',
              
              // 错误状态
              hasError && 'border-error-300 focus:border-error-500 focus:ring-error-500',
              hasError && 'dark:border-error-500 dark:focus:border-error-400 dark:focus:ring-error-400',
              
              // 禁用状态
              disabled && 'bg-gray-50 text-gray-500 cursor-not-allowed dark:bg-gray-900',
              
              // 自定义样式
              className
            )}
            {...props}
          />

          {/* 右侧图标 */}
          {rightIcon && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              <div className="h-5 w-5 text-gray-400">
                {rightIcon}
              </div>
            </div>
          )}
        </div>

        {/* 错误信息或帮助文本 */}
        {(error || helperText) && (
          <p className={cn(
            'text-sm',
            hasError ? 'text-error-600 dark:text-error-400' : 'text-gray-500 dark:text-gray-400'
          )}>
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';

// =======================================================
// Textarea 组件
// =======================================================

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
  fullWidth?: boolean;
  resize?: 'none' | 'vertical' | 'horizontal' | 'both';
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      fullWidth = false,
      resize = 'vertical',
      disabled,
      ...props
    },
    ref
  ) => {
    const hasError = !!error;

    return (
      <div className={cn('space-y-2', fullWidth && 'w-full')}>
        {/* 标签 */}
        {label && (
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
            {label}
          </label>
        )}

        {/* 文本区域 */}
        <textarea
          ref={ref}
          disabled={disabled}
          className={cn(
            // 基础样式
            'block w-full rounded-lg border-gray-300 shadow-sm transition-all duration-200',
            'placeholder-gray-400 text-gray-900 text-sm',
            'focus:border-primary-500 focus:ring-1 focus:ring-primary-500',
            'dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-500',
            'dark:focus:border-primary-400 dark:focus:ring-primary-400',
            
            // 调整大小
            {
              'resize-none': resize === 'none',
              'resize-y': resize === 'vertical',
              'resize-x': resize === 'horizontal',
              resize: resize === 'both',
            },
            
            // 错误状态
            hasError && 'border-error-300 focus:border-error-500 focus:ring-error-500',
            hasError && 'dark:border-error-500 dark:focus:border-error-400 dark:focus:ring-error-400',
            
            // 禁用状态
            disabled && 'bg-gray-50 text-gray-500 cursor-not-allowed dark:bg-gray-900',
            
            // 自定义样式
            className
          )}
          {...props}
        />

        {/* 错误信息或帮助文本 */}
        {(error || helperText) && (
          <p className={cn(
            'text-sm',
            hasError ? 'text-error-600 dark:text-error-400' : 'text-gray-500 dark:text-gray-400'
          )}>
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

// =======================================================
// 搜索输入框组件
// =======================================================

interface SearchInputProps extends Omit<InputProps, 'leftIcon' | 'rightIcon'> {
  onSearch?: (query: string) => void;
  onClear?: () => void;
  showClearButton?: boolean;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      placeholder = '搜索...',
      onSearch,
      onClear,
      showClearButton = true,
      value,
      onChange,
      ...props
    },
    ref
  ) => {
    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && onSearch) {
        onSearch(e.currentTarget.value);
      }
    };

    const handleClear = () => {
      if (onClear) onClear();
    };

    return (
      <Input
        ref={ref}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onKeyDown={handleKeyDown}
        leftIcon={
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        }
        rightIcon={
          showClearButton && value ? (
            <button
              type="button"
              onClick={handleClear}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          ) : null
        }
        {...props}
      />
    );
  }
);

SearchInput.displayName = 'SearchInput';

// =======================================================
// 密码输入框组件
// =======================================================

interface PasswordInputProps extends Omit<InputProps, 'type' | 'rightIcon'> {
  showToggle?: boolean;
}

export const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ showToggle = true, ...props }, ref) => {
    const [showPassword, setShowPassword] = React.useState(false);

    const togglePasswordVisibility = () => {
      setShowPassword(!showPassword);
    };

    return (
      <Input
        ref={ref}
        type={showPassword ? 'text' : 'password'}
        rightIcon={
          showToggle ? (
            <button
              type="button"
              onClick={togglePasswordVisibility}
              className="text-gray-400 hover:text-gray-600 transition-colors focus:outline-none"
            >
              {showPassword ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.878 9.878L8.464 8.464m1.414 1.414L12 12m-3.536-3.536l1.414 1.414"
                  />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                  />
                </svg>
              )}
            </button>
          ) : null
        }
        {...props}
      />
    );
  }
);

PasswordInput.displayName = 'PasswordInput';

// =======================================================
// 导出
// =======================================================

export default Input;
export { type InputProps, type TextareaProps };