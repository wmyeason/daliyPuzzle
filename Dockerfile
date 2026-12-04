# ---------- 构建阶段：Node 编译前端产物 ----------
FROM node:20-alpine AS build
WORKDIR /app

# 先复制依赖清单，利用 Docker 层缓存加速后续构建
COPY package.json package-lock.json ./
RUN npm ci

# 复制源码并打包（vue-tsc 类型检查 + vite build）
COPY . .
RUN npm run build

# ---------- 运行阶段：Node 轻量静态服务（无需 nginx） ----------
FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production \
    PORT=8086 \
    STATIC_DIR=dist

COPY server.mjs ./
COPY --from=build /app/dist ./dist

USER node
EXPOSE 8086

CMD ["node", "server.mjs"]
