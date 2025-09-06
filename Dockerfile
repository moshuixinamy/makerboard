# MakerBoard Docker 配置
FROM node:18-alpine AS base

# 安装依赖
RUN apk add --no-cache libc6-compat
WORKDIR /app

# 复制根目录依赖文件
COPY package*.json ./
RUN npm ci --only=production

# 构建阶段
FROM base AS builder
WORKDIR /app

# 安装所有依赖（包括开发依赖）
COPY package*.json ./
RUN npm ci

# 复制源码
COPY . .

# 构建前端
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ .
RUN npm run build

# 构建后端
WORKDIR /app/server  
COPY server/package*.json ./
RUN npm ci
COPY server/ .
RUN npm run build

# 运行阶段
FROM base AS runner
WORKDIR /app

ENV NODE_ENV production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# 复制构建结果
COPY --from=builder --chown=nextjs:nodejs /app/client/.next/standalone ./client/
COPY --from=builder --chown=nextjs:nodejs /app/client/.next/static ./client/.next/static
COPY --from=builder --chown=nextjs:nodejs /app/client/public ./client/public
COPY --from=builder --chown=nextjs:nodejs /app/server/dist ./server/
COPY --from=builder /app/server/package*.json ./server/

# 安装生产依赖
WORKDIR /app/server
RUN npm ci --only=production && npm cache clean --force

WORKDIR /app

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

# 启动应用
CMD ["node", "server/index.js"]