import { Request, Response, NextFunction } from 'express';
import UserModel from '@/models/User';
import smsService, { VerificationCodeType } from '@/services/smsService';
import JwtUtils from '@/utils/jwt';
import PasswordUtils from '@/utils/password';
import { asyncHandler, sendSuccess, ValidationError, ConflictError, UnauthorizedError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';
import { tokenBlacklist } from '@/middleware/auth';

// 发送验证码
export const sendVerificationCode = asyncHandler(async (req: Request, res: Response) => {
  const { phone, type }: { phone: string; type: VerificationCodeType } = req.body;

  // 验证请求参数
  if (!phone || !type) {
    throw new ValidationError('手机号和验证码类型不能为空');
  }

  if (!['register', 'login', 'forgot_password'].includes(type)) {
    throw new ValidationError('无效的验证码类型');
  }

  // 验证手机号格式
  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phoneRegex.test(phone)) {
    throw new ValidationError('手机号格式不正确');
  }

  // 根据类型验证用户状态
  const existingUser = await UserModel.findByPhone(phone);
  
  if (type === 'register' && existingUser) {
    throw new ConflictError('手机号已被注册');
  }
  
  if ((type === 'login' || type === 'forgot_password') && !existingUser) {
    throw new ValidationError('手机号未注册');
  }

  if (existingUser && existingUser.status === 'blocked') {
    throw new ValidationError('账号已被封禁');
  }

  // 发送验证码
  const result = await smsService.sendVerificationCode(phone, type);
  
  if (!result.success) {
    throw new ValidationError(result.message);
  }

  // 记录发送日志
  logger.info(`Verification code sent: ${phone}, type: ${type}`);

  const responseData: any = {
    message: result.message,
    phone,
    type,
  };

  // 开发环境返回验证码
  if (process.env.NODE_ENV === 'development' && result.code) {
    responseData.code = result.code;
  }

  sendSuccess(res, responseData, '验证码发送成功');
});

// 用户注册
export const register = asyncHandler(async (req: Request, res: Response) => {
  const { phone, code, password, confirmPassword, nickname } = req.body;

  // 验证必填参数
  if (!phone || !code || !password || !confirmPassword) {
    throw new ValidationError('手机号、验证码和密码不能为空');
  }

  // 验证密码一致性
  if (password !== confirmPassword) {
    throw new ValidationError('两次输入的密码不一致');
  }

  // 验证手机号格式
  const phoneRegex = /^1[3-9]\d{9}$/;
  if (!phoneRegex.test(phone)) {
    throw new ValidationError('手机号格式不正确');
  }

  // 验证密码强度
  const passwordValidation = PasswordUtils.validatePassword(password);
  if (!passwordValidation.isValid) {
    throw new ValidationError(passwordValidation.message!);
  }

  // 验证验证码
  const codeVerification = await smsService.verifyCode(phone, code, 'register');
  if (!codeVerification.valid) {
    throw new ValidationError(codeVerification.message);
  }

  // 检查手机号是否已注册
  const existingUser = await UserModel.findByPhone(phone);
  if (existingUser) {
    throw new ConflictError('手机号已被注册');
  }

  // 创建用户
  const newUser = await UserModel.create({
    phone,
    password,
    nickname,
  });

  // 生成 JWT token
  const accessToken = JwtUtils.generateAccessToken({
    userId: newUser.id,
    phone: newUser.phone,
    isSystemAdmin: newUser.is_system_admin,
  });

  const refreshToken = JwtUtils.generateRefreshToken({
    userId: newUser.id,
    phone: newUser.phone,
    isSystemAdmin: newUser.is_system_admin,
  });

  // 更新最后登录时间
  await UserModel.updateLastLogin(newUser.id);

  // 记录注册日志
  logger.info(`User registered successfully: ${newUser.id}, phone: ${phone}`);

  // 返回用户信息和 token
  const userProfile = await UserModel.getProfile(newUser.id);
  sendSuccess(res, {
    user: userProfile,
    tokens: {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60, // 7天（秒）
    },
  }, '注册成功');
});

// 用户登录（密码登录）
export const loginWithPassword = asyncHandler(async (req: Request, res: Response) => {
  const { phone, password } = req.body;

  // 验证必填参数
  if (!phone || !password) {
    throw new ValidationError('手机号和密码不能为空');
  }

  // 查找用户
  const user = await UserModel.findByPhone(phone);
  if (!user) {
    throw new UnauthorizedError('手机号或密码错误');
  }

  // 检查用户状态
  if (user.status === 'blocked') {
    throw new UnauthorizedError('账号已被封禁');
  }

  if (user.status === 'deleted') {
    throw new UnauthorizedError('账号不存在');
  }

  // 验证密码
  const isValidPassword = await PasswordUtils.comparePassword(password, user.password_hash);
  if (!isValidPassword) {
    throw new UnauthorizedError('手机号或密码错误');
  }

  // 生成 JWT token
  const accessToken = JwtUtils.generateAccessToken({
    userId: user.id,
    phone: user.phone,
    isSystemAdmin: user.is_system_admin,
  });

  const refreshToken = JwtUtils.generateRefreshToken({
    userId: user.id,
    phone: user.phone,
    isSystemAdmin: user.is_system_admin,
  });

  // 更新最后登录时间
  await UserModel.updateLastLogin(user.id);

  // 记录登录日志
  logger.info(`User logged in successfully: ${user.id}, phone: ${phone}`);

  // 返回用户信息和 token
  const userProfile = await UserModel.getProfile(user.id);
  sendSuccess(res, {
    user: userProfile,
    tokens: {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60, // 7天（秒）
    },
  }, '登录成功');
});

// 用户登录（验证码登录）
export const loginWithCode = asyncHandler(async (req: Request, res: Response) => {
  const { phone, code } = req.body;

  // 验证必填参数
  if (!phone || !code) {
    throw new ValidationError('手机号和验证码不能为空');
  }

  // 验证验证码
  const codeVerification = await smsService.verifyCode(phone, code, 'login');
  if (!codeVerification.valid) {
    throw new ValidationError(codeVerification.message);
  }

  // 查找用户
  const user = await UserModel.findByPhone(phone);
  if (!user) {
    throw new UnauthorizedError('手机号未注册');
  }

  // 检查用户状态
  if (user.status === 'blocked') {
    throw new UnauthorizedError('账号已被封禁');
  }

  if (user.status === 'deleted') {
    throw new UnauthorizedError('账号不存在');
  }

  // 生成 JWT token
  const accessToken = JwtUtils.generateAccessToken({
    userId: user.id,
    phone: user.phone,
    isSystemAdmin: user.is_system_admin,
  });

  const refreshToken = JwtUtils.generateRefreshToken({
    userId: user.id,
    phone: user.phone,
    isSystemAdmin: user.is_system_admin,
  });

  // 更新最后登录时间
  await UserModel.updateLastLogin(user.id);

  // 记录登录日志
  logger.info(`User logged in with code: ${user.id}, phone: ${phone}`);

  // 返回用户信息和 token
  const userProfile = await UserModel.getProfile(user.id);
  sendSuccess(res, {
    user: userProfile,
    tokens: {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60, // 7天（秒）
    },
  }, '登录成功');
});

// 重置密码
export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { phone, code, newPassword, confirmPassword } = req.body;

  // 验证必填参数
  if (!phone || !code || !newPassword || !confirmPassword) {
    throw new ValidationError('所有字段都不能为空');
  }

  // 验证密码一致性
  if (newPassword !== confirmPassword) {
    throw new ValidationError('两次输入的密码不一致');
  }

  // 验证密码强度
  const passwordValidation = PasswordUtils.validatePassword(newPassword);
  if (!passwordValidation.isValid) {
    throw new ValidationError(passwordValidation.message!);
  }

  // 验证验证码
  const codeVerification = await smsService.verifyCode(phone, code, 'forgot_password');
  if (!codeVerification.valid) {
    throw new ValidationError(codeVerification.message);
  }

  // 查找用户
  const user = await UserModel.findByPhone(phone);
  if (!user) {
    throw new ValidationError('手机号未注册');
  }

  // 检查用户状态
  if (user.status === 'blocked') {
    throw new ValidationError('账号已被封禁');
  }

  // 更新密码
  const success = await UserModel.updatePassword(user.id, newPassword);
  if (!success) {
    throw new Error('密码更新失败');
  }

  // 记录重置密码日志
  logger.info(`Password reset successfully: ${user.id}, phone: ${phone}`);

  sendSuccess(res, null, '密码重置成功，请使用新密码登录');
});

// 退出登录
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    
    // 将 token 加入黑名单
    await tokenBlacklist.addToBlacklist(token);
    
    // 记录退出登录日志
    if (req.user) {
      logger.info(`User logged out: ${req.user.userId}`);
    }
  }

  sendSuccess(res, null, '退出登录成功');
});

// 刷新 token
export const refreshAccessToken = asyncHandler(async (req: Request, res: Response) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new ValidationError('刷新令牌不能为空');
  }

  // 验证刷新令牌
  const decoded = JwtUtils.verifyToken(refreshToken);
  
  // 验证用户状态
  const user = await UserModel.findById(decoded.userId);
  if (!user || user.status !== 'active') {
    throw new UnauthorizedError('用户状态异常');
  }

  // 生成新的访问令牌
  const newAccessToken = JwtUtils.generateAccessToken({
    userId: user.id,
    phone: user.phone,
    isSystemAdmin: user.is_system_admin,
  });

  // 记录令牌刷新日志
  logger.info(`Access token refreshed: ${user.id}`);

  sendSuccess(res, {
    accessToken: newAccessToken,
    expiresIn: 7 * 24 * 60 * 60, // 7天（秒）
  }, '令牌刷新成功');
});

// 获取当前用户信息
export const getCurrentUser = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('用户未登录');
  }

  const userProfile = await UserModel.getProfile(req.user.userId);
  if (!userProfile) {
    throw new UnauthorizedError('用户不存在');
  }

  // 获取用户统计信息
  const stats = await UserModel.getStats(req.user.userId);

  sendSuccess(res, {
    ...userProfile,
    stats,
  }, '获取用户信息成功');
});

// 更新用户资料
export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('用户未登录');
  }

  const { nickname, avatar } = req.body;
  
  // 验证昵称长度
  if (nickname && (nickname.length < 1 || nickname.length > 40)) {
    throw new ValidationError('昵称长度必须在1-40个字符之间');
  }

  // 验证头像URL
  if (avatar && avatar.length > 500) {
    throw new ValidationError('头像URL过长');
  }

  // 更新用户资料
  const updatedUser = await UserModel.update(req.user.userId, {
    nickname,
    avatar,
  });

  if (!updatedUser) {
    throw new Error('用户资料更新失败');
  }

  // 记录更新日志
  logger.info(`User profile updated: ${req.user.userId}`);

  const userProfile = await UserModel.getProfile(req.user.userId);
  sendSuccess(res, userProfile, '用户资料更新成功');
});

// 修改密码
export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new UnauthorizedError('用户未登录');
  }

  const { currentPassword, newPassword, confirmPassword } = req.body;

  // 验证必填参数
  if (!currentPassword || !newPassword || !confirmPassword) {
    throw new ValidationError('所有密码字段都不能为空');
  }

  // 验证新密码一致性
  if (newPassword !== confirmPassword) {
    throw new ValidationError('两次输入的新密码不一致');
  }

  // 验证新密码强度
  const passwordValidation = PasswordUtils.validatePassword(newPassword);
  if (!passwordValidation.isValid) {
    throw new ValidationError(passwordValidation.message!);
  }

  // 验证当前密码
  const isCurrentPasswordValid = await UserModel.verifyPassword(req.user.userId, currentPassword);
  if (!isCurrentPasswordValid) {
    throw new ValidationError('当前密码不正确');
  }

  // 更新密码
  const success = await UserModel.updatePassword(req.user.userId, newPassword);
  if (!success) {
    throw new Error('密码更新失败');
  }

  // 记录修改密码日志
  logger.info(`Password changed successfully: ${req.user.userId}`);

  sendSuccess(res, null, '密码修改成功');
});

export default {
  sendVerificationCode,
  register,
  loginWithPassword,
  loginWithCode,
  resetPassword,
  logout,
  refreshAccessToken,
  getCurrentUser,
  updateProfile,
  changePassword,
};