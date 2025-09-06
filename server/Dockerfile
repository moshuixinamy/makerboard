# =======================================================
# MakerBoard 后端 API Dockerfile
# =======================================================

# 使用 Node.js 18 Alpine 基础镜像
FROM node:18-alpine AS base

# 设置工作目录
WORKDIR /app

# 安装必要的系统依赖
RUN apk add --no-cache \
    curl \
    bash \
    && rm -rf /var/cache/apk/*

# =======================================================
# 依赖安装阶段
# =======================================================
FROM base AS deps

# 复制包文件
COPY package*.json ./

# 安装依赖（包括开发依赖，用于构建）
RUN npm ci

# =======================================================
# 构建阶段
# =======================================================
FROM base AS builder

# 复制依赖
COPY --from=deps /app/node_modules ./node_modules

# 复制源代码
COPY . .

# 构建应用
RUN npm run build

# 安装生产依赖
RUN npm ci --only=production && npm cache clean --force

# =======================================================
# 生产运行阶段
# =======================================================
FROM base AS runner

# 设置环境变量
ENV NODE_ENV=production
ENV PORT=3000

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nodejs

# 创建必要的目录
RUN mkdir -p /app/logs && \
    chown -R nodejs:nodejs /app

# 复制构建产物和依赖
COPY --from=builder --chown=nodejs:nodejs /app/dist ./dist
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./

# 切换到非 root 用户
USER nodejs

# 暴露端口
EXPOSE 3000

# 健康检查
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# 启动应用
CMD ["node", "dist/index.js"]