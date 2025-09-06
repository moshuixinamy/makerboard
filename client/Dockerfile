# =======================================================
# MakerBoard 前端 Web Dockerfile
# =======================================================

# 使用 Node.js 18 Alpine 基础镜像
FROM node:18-alpine AS base

# 设置工作目录
WORKDIR /app

# 安装必要的系统依赖
RUN apk add --no-cache libc6-compat && \
    rm -rf /var/cache/apk/*

# =======================================================
# 依赖安装阶段
# =======================================================
FROM base AS deps

# 复制包文件
COPY package*.json ./

# 安装依赖
RUN npm ci

# =======================================================
# 构建阶段
# =======================================================
FROM base AS builder

# 接收构建参数
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL

# 设置环境变量
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# 复制依赖
COPY --from=deps /app/node_modules ./node_modules

# 复制源代码
COPY . .

# 构建应用
RUN npm run build

# =======================================================
# 生产运行阶段
# =======================================================
FROM base AS runner

# 设置环境变量
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 --ingroup nodejs nextjs

# 复制构建产物
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# 切换到非 root 用户
USER nextjs

# 暴露端口
EXPOSE 3000

# 设置主机名
ENV HOSTNAME="0.0.0.0"

# 启动应用
CMD ["node", "server.js"]