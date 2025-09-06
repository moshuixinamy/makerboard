'use client';

import React from 'react';
import { ButtonProps } from '@/types';
import { cn } from '@/lib/utils';

// =======================================================
// Button 组件变体样式
// =======================================================

const buttonVariants = {
  primary: 'bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 border-transparent',
  secondary: 'bg-gray-100 text-gray-900 hover:bg-gray-200 active:bg-gray-300 border-transparent dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700',
  outline: 'bg-transparent text-primary-600 hover:bg-primary-50 active:bg-primary-100 border-primary-300 hover:border-primary-400 dark:text-primary-400 dark:border-primary-500 dark:hover:bg-primary-950',
  ghost: 'bg-transparent text-gray-700 hover:bg-gray-100 active:bg-gray-200 border-transparent dark:text-gray-300 dark:hover:bg-gray-800',
  danger: 'bg-error-600 text-white hover:bg-error-700 active:bg-error-800 border-transparent',
  success: 'bg-green-600 text-white hover:bg-green-700 active:bg-green-800 border-transparent',
};

const buttonSizes = {
  sm: 'h-8 px-3 text-sm',
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-base',
};

// =======================================================
// Button 组件
// =======================================================

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled = false,
      type = 'button',
      children,
      onClick,
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        onClick={onClick}
        className={cn(
          // 基础样式
          'inline-flex items-center justify-center rounded-lg font-medium border transition-all duration-200 ease-in-out',
          'focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          
          // 变体样式
          buttonVariants[variant],
          
          // 尺寸样式
          buttonSizes[size],
          
          // 加载状态
          loading && 'cursor-wait',
          
          // 自定义样式
          className
        )}
        {...props}
      >
        {loading && (
          <svg
            className="animate-spin -ml-1 mr-2 h-4 w-4"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

// =======================================================
// 图标按钮组件
// =======================================================

interface IconButtonProps extends Omit<ButtonProps, 'children'> {
  icon: React.ReactNode;
  'aria-label': string;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, className, size = 'md', ...props }, ref) => {
    const iconSizes = {
      sm: 'h-6 w-6 p-1',
      md: 'h-8 w-8 p-1.5',
      lg: 'h-10 w-10 p-2',
    };

    return (
      <Button
        ref={ref}
        size={size}
        className={cn('aspect-square', iconSizes[size], className)}
        {...props}
      >
        {icon}
      </Button>
    );
  }
);

IconButton.displayName = 'IconButton';

// =======================================================
// 按钮组组件
// =======================================================

interface ButtonGroupProps {
  children: React.ReactNode;
  className?: string;
  orientation?: 'horizontal' | 'vertical';
}

export const ButtonGroup: React.FC<ButtonGroupProps> = ({
  children,
  className,
  orientation = 'horizontal',
}) => {
  return (
    <div
      className={cn(
        'inline-flex',
        orientation === 'horizontal' ? 'flex-row' : 'flex-col',
        '[&>button]:rounded-none [&>button:first-child]:rounded-l-lg [&>button:last-child]:rounded-r-lg',
        orientation === 'vertical' && '[&>button:first-child]:rounded-t-lg [&>button:first-child]:rounded-l-none [&>button:last-child]:rounded-b-lg [&>button:last-child]:rounded-r-none',
        '[&>button:not(:first-child)]:border-l-0',
        orientation === 'vertical' && '[&>button:not(:first-child)]:border-l [&>button:not(:first-child)]:border-t-0',
        className
      )}
    >
      {children}
    </div>
  );
};

// =======================================================
// 导出
// =======================================================

export default Button;
export { type ButtonProps };