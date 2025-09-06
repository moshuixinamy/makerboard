# MakerBoard

> 中国独立创业者和科技发烧友的新品发布与发现平台

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-13%2B-blue.svg)](https://www.postgresql.org/)

MakerBoard 是一个对标 Product Hunt 的中文新品发布与发现平台，为独立创业者提供高效的产品曝光渠道，为科技发烧友提供发现优质新品的阵地。

## ✨ 核心特性

- 🚀 **极简发布流程** - 3步完成新产品发布
- 📊 **实时榜单系统** - 日榜/周榜/月榜动态排序
- 💬 **真实互动体验** - 点赞/评论/分享功能
- 🛡️ **严格内容风控** - 防刷机制和敏感词过滤
- 📱 **移动优先设计** - 响应式设计，移动端体验优先
- ⚡ **高性能架构** - 首页LCP < 2.5s，API响应 < 200ms

## 🏗️ 技术架构

### 后端技术栈
- **Runtime**: Node.js 18+
- **框架**: Express.js
- **数据库**: PostgreSQL 13+ (兼容 Supabase)
- **认证**: JWT + bcrypt
- **图片存储**: 阿里云 OSS
- **缓存**: Redis
- **部署**: Docker + 阿里云

### 前端技术栈  
- **框架**: Next.js 14 (React 18)
- **样式**: Tailwind CSS
- **状态管理**: Zustand
- **HTTP客户端**: Axios
- **表单验证**: React Hook Form + Zod
- **UI组件**: Headless UI + 自定义组件

## 🚀 快速开始

### 环境准备

确保已安装以下软件：
- Node.js 18+
- PostgreSQL 13+ (或 Supabase 账号)
- Redis (可选，用于缓存)
- Git

### 1. 克隆项目

```bash
git clone https://github.com/your-org/makerboard.git
cd makerboard
```

### 2. 安装依赖

```bash
# 安装根目录依赖
npm install

# 安装后端依赖  
cd server && npm install

# 安装前端依赖
cd ../client && npm install
cd ..
```

### 3. 配置环境变量

```bash
# 复制环境变量模板
cp .env.example .env

# 编辑配置文件，填入实际值
vim .env
```

关键配置项：
- `DATABASE_URL`: PostgreSQL 连接字符串
- `JWT_SECRET`: JWT 签名密钥
- `ALIYUN_OSS_*`: 阿里云 OSS 配置
- `ALIYUN_SMS_*`: 短信服务配置

### 4. 初始化数据库

```bash
# 方式1: 直接执行SQL脚本
psql -d makerboard -f database_schema.sql

# 方式2: 使用npm脚本
npm run db:setup
```

### 5. 启动开发环境

```bash
# 同时启动前后端
npm run dev

# 或者分别启动
npm run server:dev  # 后端 API (端口 3000)
npm run client:dev  # 前端应用 (端口 3001)
```

访问 http://localhost:3001 查看应用。

## 📁 项目结构

```
makerboard/
├── client/                 # Next.js 前端应用
│   ├── src/
│   │   ├── app/           # App Router 路由
│   │   ├── components/    # React 组件
│   │   ├── lib/          # 工具函数和配置
│   │   ├── stores/       # Zustand 状态管理
│   │   └── types/        # TypeScript 类型定义
│   ├── public/           # 静态资源
│   └── package.json
├── server/                # Express.js 后端API
│   ├── src/
│   │   ├── controllers/  # 路由控制器
│   │   ├── middleware/   # 中间件
│   │   ├── models/       # 数据模型
│   │   ├── routes/       # API 路由
│   │   ├── services/     # 业务逻辑服务
│   │   └── utils/        # 工具函数
│   └── package.json
├── database_schema.sql   # 数据库初始化脚本
├── CLAUDE.md            # 开发规范文档
└── README.md
```

## 🔧 开发指南

### API 接口规范

所有 API 遵循统一响应格式：

```typescript
// 成功响应
{
  "code": 0,
  "data": any,
  "message": "success"
}

// 错误响应  
{
  "code": 1001,
  "data": null,
  "message": "具体错误信息"
}
```

### 主要 API 端点

- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `GET /api/products/ranking` - 获取榜单
- `POST /api/products` - 发布产品
- `POST /api/products/:id/upvote` - 产品点赞
- `GET /api/admin/dashboard` - 管理后台

### 数据库操作

```bash
# 重置数据库
npm run db:reset

# 查看数据库状态
npm run db:status

# 数据备份
npm run db:backup
```

## 🧪 测试

```bash
# 运行全部测试
npm test

# 运行后端测试
npm run server:test

# 运行前端测试  
npm run client:test
```

## 🚢 部署

### 生产构建

```bash
npm run build
```

### Docker 部署

```bash
# 构建镜像
docker build -t makerboard .

# 运行容器
docker run -p 3000:3000 --env-file .env makerboard
```

### 环境要求

- **开发环境**: Node.js 18+, PostgreSQL 13+
- **生产环境**: 2核4G内存，PostgreSQL，Redis
- **CDN**: 阿里云OSS + CDN加速

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交代码 (`git commit -m 'Add some AmazingFeature'`)
4. 推送分支 (`git push origin feature/AmazingFeature`)  
5. 创建 Pull Request

详细开发规范请参考 [CLAUDE.md](./CLAUDE.md)。

## 📄 许可证

本项目采用 MIT 许可证。查看 [LICENSE](./LICENSE) 文件了解详情。

## 🙋‍♂️ 支持

如果您遇到问题或有建议：

- 📧 Email: support@makerboard.com
- 🐛 Bug Report: [GitHub Issues](https://github.com/your-org/makerboard/issues)
- 💬 讨论: [GitHub Discussions](https://github.com/your-org/makerboard/discussions)

---

⭐ 如果这个项目对您有帮助，请给我们一个 Star！