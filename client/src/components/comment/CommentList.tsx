'use client';

import React from 'react';
import { Comment } from '@/types';
import { formatRelativeTime } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import Button from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Input';
import apiService from '@/lib/api';

interface CommentListProps {
  comments: Comment[];
  productId: number;
  onCommentAdd?: (comment: Comment) => void;
  onCommentUpdate?: () => void;
}

export default function CommentList({ 
  comments, 
  productId,
  onCommentAdd,
  onCommentUpdate 
}: CommentListProps) {
  const { user, isAuthenticated } = useAuthStore();
  const [newComment, setNewComment] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [replyTo, setReplyTo] = React.useState<number | null>(null);
  const [replyContent, setReplyContent] = React.useState('');

  // 提交新评论
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isAuthenticated || !newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      const response = await apiService.addComment(productId, {
        content: newComment.trim(),
        parent_id: null
      });
      
      if (onCommentAdd) {
        onCommentAdd(response.data);
      }
      
      setNewComment('');
    } catch (error) {
      console.error('发表评论失败:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 提交回复
  const handleSubmitReply = async (parentId: number) => {
    if (!isAuthenticated || !replyContent.trim() || isSubmitting) return;

    setIsSubmitting(true);
    
    try {
      const response = await apiService.addComment(productId, {
        content: replyContent.trim(),
        parent_id: parentId
      });
      
      if (onCommentAdd) {
        onCommentAdd(response.data);
      }
      
      setReplyContent('');
      setReplyTo(null);
    } catch (error) {
      console.error('回复评论失败:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 删除评论
  const handleDeleteComment = async (commentId: number) => {
    if (!confirm('确定要删除这条评论吗？')) return;

    try {
      await apiService.deleteComment(commentId);
      if (onCommentUpdate) {
        onCommentUpdate();
      }
    } catch (error) {
      console.error('删除评论失败:', error);
    }
  };

  // 获取主评论（非回复）
  const mainComments = comments.filter(comment => !comment.parent_id);

  // 获取回复
  const getReplies = (parentId: number) => {
    return comments.filter(comment => comment.parent_id === parentId);
  };

  return (
    <div className="space-y-6">
      {/* 评论统计 */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
          评论 ({comments.length})
        </h3>
      </div>

      {/* 发表评论 */}
      {isAuthenticated ? (
        <form onSubmit={handleSubmitComment} className="space-y-4">
          <div className="flex items-start space-x-3">
            <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0">
              <span className="text-white text-sm font-medium">
                {user?.nickname?.charAt(0) || user?.phone?.slice(-2)}
              </span>
            </div>
            <div className="flex-1">
              <Textarea
                placeholder="写下你的评论..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                rows={3}
                className="resize-none"
              />
              <div className="mt-3 flex justify-end">
                <Button
                  type="submit"
                  disabled={!newComment.trim() || isSubmitting}
                  loading={isSubmitting}
                  size="sm"
                >
                  发表评论
                </Button>
              </div>
            </div>
          </div>
        </form>
      ) : (
        <div className="text-center py-6 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <p className="text-gray-600 dark:text-gray-400">
            请登录后发表评论
          </p>
        </div>
      )}

      {/* 评论列表 */}
      <div className="space-y-6">
        {mainComments.length === 0 ? (
          <div className="text-center py-8">
            <div className="text-gray-400 mb-2">
              <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
            </div>
            <p className="text-gray-500 dark:text-gray-400">
              还没有评论，来发表第一条评论吧！
            </p>
          </div>
        ) : (
          mainComments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              replies={getReplies(comment.id)}
              onReply={setReplyTo}
              onDelete={handleDeleteComment}
              replyTo={replyTo}
              replyContent={replyContent}
              setReplyContent={setReplyContent}
              onSubmitReply={handleSubmitReply}
              isSubmitting={isSubmitting}
            />
          ))
        )}
      </div>
    </div>
  );
}

// 单条评论组件
interface CommentItemProps {
  comment: Comment;
  replies: Comment[];
  onReply: (commentId: number) => void;
  onDelete: (commentId: number) => void;
  replyTo: number | null;
  replyContent: string;
  setReplyContent: (content: string) => void;
  onSubmitReply: (parentId: number) => void;
  isSubmitting: boolean;
}

function CommentItem({
  comment,
  replies,
  onReply,
  onDelete,
  replyTo,
  replyContent,
  setReplyContent,
  onSubmitReply,
  isSubmitting
}: CommentItemProps) {
  const { user, isAuthenticated } = useAuthStore();
  const canDelete = user && (user.is_system_admin || user.id === comment.user_id);

  return (
    <div className="space-y-4">
      {/* 主评论 */}
      <div className="flex space-x-3">
        <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center flex-shrink-0">
          <span className="text-white text-sm font-medium">
            {comment.user_nickname?.charAt(0) || 'U'}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg px-4 py-3">
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
                {comment.user_nickname || '匿名用户'}
              </h4>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {formatRelativeTime(comment.created_at)}
              </span>
            </div>
            <p className="text-sm text-gray-700 dark:text-gray-300">
              {comment.content}
            </p>
          </div>
          
          <div className="flex items-center space-x-4 mt-2">
            {isAuthenticated && (
              <button
                onClick={() => onReply(comment.id)}
                className="text-xs text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              >
                回复
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => onDelete(comment.id)}
                className="text-xs text-error-500 hover:text-error-700"
              >
                删除
              </button>
            )}
          </div>

          {/* 回复输入框 */}
          {replyTo === comment.id && (
            <div className="mt-4 pl-4 border-l-2 border-gray-200 dark:border-gray-700">
              <div className="space-y-3">
                <Textarea
                  placeholder={`回复 ${comment.user_nickname}...`}
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  rows={2}
                  className="resize-none"
                />
                <div className="flex justify-end space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onReply(0)}
                  >
                    取消
                  </Button>
                  <Button
                    size="sm"
                    disabled={!replyContent.trim() || isSubmitting}
                    loading={isSubmitting}
                    onClick={() => onSubmitReply(comment.id)}
                  >
                    回复
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 回复列表 */}
      {replies.length > 0 && (
        <div className="ml-13 space-y-4">
          {replies.map((reply) => (
            <div key={reply.id} className="flex space-x-3">
              <div className="h-8 w-8 rounded-full bg-gray-400 flex items-center justify-center flex-shrink-0">
                <span className="text-white text-xs font-medium">
                  {reply.user_nickname?.charAt(0) || 'U'}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="bg-gray-50 dark:bg-gray-800 rounded-lg px-3 py-2">
                  <div className="flex items-center justify-between mb-1">
                    <h5 className="text-xs font-medium text-gray-900 dark:text-gray-100">
                      {reply.user_nickname || '匿名用户'}
                    </h5>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {formatRelativeTime(reply.created_at)}
                    </span>
                  </div>
                  <p className="text-xs text-gray-700 dark:text-gray-300">
                    {reply.content}
                  </p>
                </div>
                
                {user && (user.is_system_admin || user.id === reply.user_id) && (
                  <button
                    onClick={() => onDelete(reply.id)}
                    className="text-xs text-error-500 hover:text-error-700 mt-1"
                  >
                    删除
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}