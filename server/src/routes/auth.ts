import express from 'express';
import { body, validationResult } from 'express-validator';
import authController from '@/controllers/authController';
import { authenticate, rateLimiter } from '@/middleware/auth';
import { ValidationError } from '@/middleware/errorHandler';

const router = express.Router();

// 验证中间件
const validate = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ValidationError(errors.array()[0].msg);
  }
  next();
};

// 验证码发送限流（每分钟最多3次）
const smsRateLimit = rateLimiter(3, 60 * 1000, (req) => `sms:${req.ip}:${req.body.phone}`);

// 登录限流（每小时最多20次）
const loginRateLimit = rateLimiter(20, 60 * 60 * 1000, (req) => `login:${req.ip}`);

// 注册限流（每小时最多5次）
const registerRateLimit = rateLimiter(5, 60 * 60 * 1000, (req) => `register:${req.ip}`);

// =======================================================
// 公开接口（无需认证）
// =======================================================

// 发送验证码
router.post('/send-code',
  smsRateLimit,
  [
    body('phone')
      .matches(/^1[3-9]\d{9}$/)
      .withMessage('手机号格式不正确'),
    body('type')
      .isIn(['register', 'login', 'forgot_password'])
      .withMessage('验证码类型无效'),
  ],
  validate,
  authController.sendVerificationCode
);

// 用户注册
router.post('/register',
  registerRateLimit,
  [
    body('phone')
      .matches(/^1[3-9]\d{9}$/)
      .withMessage('手机号格式不正确'),
    body('code')
      .isLength({ min: 6, max: 6 })
      .isNumeric()
      .withMessage('验证码必须是6位数字'),
    body('password')
      .isLength({ min: 6, max: 8 })
      .withMessage('密码长度必须在6-8位之间')
      .matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,8}$/)
      .withMessage('密码必须包含数字和字母'),
    body('confirmPassword')
      .custom((value, { req }) => {
        if (value !== req.body.password) {
          throw new Error('两次输入的密码不一致');
        }
        return true;
      }),
    body('nickname')
      .optional()
      .isLength({ min: 1, max: 40 })
      .withMessage('昵称长度必须在1-40个字符之间'),
  ],
  validate,
  authController.register
);

// 密码登录
router.post('/login',
  loginRateLimit,
  [
    body('phone')
      .matches(/^1[3-9]\d{9}$/)
      .withMessage('手机号格式不正确'),
    body('password')
      .notEmpty()
      .withMessage('密码不能为空'),
  ],
  validate,
  authController.loginWithPassword
);

// 验证码登录
router.post('/login-code',
  loginRateLimit,
  [
    body('phone')
      .matches(/^1[3-9]\d{9}$/)
      .withMessage('手机号格式不正确'),
    body('code')
      .isLength({ min: 6, max: 6 })
      .isNumeric()
      .withMessage('验证码必须是6位数字'),
  ],
  validate,
  authController.loginWithCode
);

// 重置密码
router.post('/reset-password',
  [
    body('phone')
      .matches(/^1[3-9]\d{9}$/)
      .withMessage('手机号格式不正确'),
    body('code')
      .isLength({ min: 6, max: 6 })
      .isNumeric()
      .withMessage('验证码必须是6位数字'),
    body('newPassword')
      .isLength({ min: 6, max: 8 })
      .withMessage('密码长度必须在6-8位之间')
      .matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,8}$/)
      .withMessage('密码必须包含数字和字母'),
    body('confirmPassword')
      .custom((value, { req }) => {
        if (value !== req.body.newPassword) {
          throw new Error('两次输入的密码不一致');
        }
        return true;
      }),
  ],
  validate,
  authController.resetPassword
);

// 刷新访问令牌
router.post('/refresh',
  [
    body('refreshToken')
      .notEmpty()
      .withMessage('刷新令牌不能为空'),
  ],
  validate,
  authController.refreshAccessToken
);

// =======================================================
// 需要认证的接口
// =======================================================

// 退出登录
router.post('/logout',
  authenticate,
  authController.logout
);

// 获取当前用户信息
router.get('/me',
  authenticate,
  authController.getCurrentUser
);

// 更新用户资料
router.put('/profile',
  authenticate,
  [
    body('nickname')
      .optional()
      .isLength({ min: 1, max: 40 })
      .withMessage('昵称长度必须在1-40个字符之间')
      .trim()
      .escape(),
    body('avatar')
      .optional()
      .isURL()
      .withMessage('头像必须是有效的URL')
      .isLength({ max: 500 })
      .withMessage('头像URL长度不能超过500个字符'),
  ],
  validate,
  authController.updateProfile
);

// 修改密码
router.put('/password',
  authenticate,
  [
    body('currentPassword')
      .notEmpty()
      .withMessage('当前密码不能为空'),
    body('newPassword')
      .isLength({ min: 6, max: 8 })
      .withMessage('密码长度必须在6-8位之间')
      .matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{6,8}$/)
      .withMessage('密码必须包含数字和字母'),
    body('confirmPassword')
      .custom((value, { req }) => {
        if (value !== req.body.newPassword) {
          throw new Error('两次输入的新密码不一致');
        }
        return true;
      }),
  ],
  validate,
  authController.changePassword
);

export default router;