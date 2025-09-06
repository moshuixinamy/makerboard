#!/bin/bash

# =======================================================
# MakerBoard 部署脚本
# =======================================================

set -e  # 遇到错误立即退出

# 颜色输出
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# 日志函数
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# 检查依赖
check_dependencies() {
    log_info "检查部署依赖..."
    
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装，请先安装 Docker"
        exit 1
    fi
    
    if ! command -v docker-compose &> /dev/null; then
        log_error "Docker Compose 未安装，请先安装 Docker Compose"
        exit 1
    fi
    
    log_success "依赖检查通过"
}

# 检查环境变量
check_env() {
    log_info "检查环境变量配置..."
    
    if [ ! -f .env ]; then
        log_warning ".env 文件不存在，将从 .env.example 复制"
        cp .env.example .env
        log_warning "请编辑 .env 文件并设置正确的配置值"
        exit 1
    fi
    
    # 检查必需的环境变量
    source .env
    
    required_vars=(
        "JWT_SECRET"
        "POSTGRES_PASSWORD"
        "REDIS_PASSWORD"
    )
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            log_error "环境变量 $var 未设置"
            exit 1
        fi
    done
    
    log_success "环境变量检查通过"
}

# 初始化数据库
init_database() {
    log_info "初始化数据库..."
    
    # 确保数据库服务正在运行
    docker-compose up -d postgres redis
    
    # 等待数据库启动
    log_info "等待数据库启动..."
    sleep 10
    
    # 检查数据库连接
    if docker-compose exec -T postgres pg_isready -U makerboard -d makerboard; then
        log_success "数据库连接成功"
    else
        log_error "数据库连接失败"
        exit 1
    fi
}

# 构建镜像
build_images() {
    log_info "构建应用镜像..."
    
    # 构建后端镜像
    log_info "构建后端 API 镜像..."
    docker-compose build api
    
    # 构建前端镜像
    log_info "构建前端 Web 镜像..."
    docker-compose build web
    
    log_success "镜像构建完成"
}

# 启动服务
start_services() {
    log_info "启动所有服务..."
    
    # 启动所有服务
    docker-compose up -d
    
    # 等待服务启动
    log_info "等待服务启动..."
    sleep 30
    
    # 检查服务状态
    check_services
}

# 检查服务状态
check_services() {
    log_info "检查服务状态..."
    
    # 检查后端 API
    if curl -f -s http://localhost:3000/health > /dev/null; then
        log_success "后端 API 服务运行正常"
    else
        log_error "后端 API 服务异常"
        show_logs
        exit 1
    fi
    
    # 检查前端 Web
    if curl -f -s http://localhost:3001 > /dev/null; then
        log_success "前端 Web 服务运行正常"
    else
        log_error "前端 Web 服务异常"
        show_logs
        exit 1
    fi
    
    log_success "所有服务运行正常"
}

# 显示日志
show_logs() {
    log_info "显示服务日志..."
    docker-compose logs --tail=50
}

# 停止服务
stop_services() {
    log_info "停止所有服务..."
    docker-compose down
    log_success "服务已停止"
}

# 清理资源
cleanup() {
    log_info "清理 Docker 资源..."
    
    # 停止服务
    docker-compose down
    
    # 删除未使用的镜像
    docker image prune -f
    
    # 删除未使用的容器
    docker container prune -f
    
    # 删除未使用的网络
    docker network prune -f
    
    log_success "清理完成"
}

# 备份数据
backup_data() {
    log_info "备份数据库..."
    
    # 创建备份目录
    mkdir -p backups
    
    # 备份数据库
    BACKUP_FILE="backups/makerboard_$(date +%Y%m%d_%H%M%S).sql"
    
    docker-compose exec -T postgres pg_dump -U makerboard makerboard > "$BACKUP_FILE"
    
    log_success "数据库备份完成: $BACKUP_FILE"
}

# 恢复数据
restore_data() {
    if [ -z "$1" ]; then
        log_error "请指定备份文件路径"
        exit 1
    fi
    
    BACKUP_FILE="$1"
    
    if [ ! -f "$BACKUP_FILE" ]; then
        log_error "备份文件不存在: $BACKUP_FILE"
        exit 1
    fi
    
    log_info "恢复数据库: $BACKUP_FILE"
    
    # 停止应用服务
    docker-compose stop api web
    
    # 恢复数据库
    docker-compose exec -T postgres psql -U makerboard -d makerboard < "$BACKUP_FILE"
    
    # 重启应用服务
    docker-compose start api web
    
    log_success "数据库恢复完成"
}

# 更新应用
update_app() {
    log_info "更新应用..."
    
    # 备份数据
    backup_data
    
    # 拉取最新代码
    git pull origin main
    
    # 重新构建镜像
    build_images
    
    # 重启服务
    docker-compose up -d
    
    # 检查服务状态
    check_services
    
    log_success "应用更新完成"
}

# 显示帮助
show_help() {
    echo "MakerBoard 部署脚本"
    echo ""
    echo "用法: $0 [命令]"
    echo ""
    echo "命令:"
    echo "  init      - 初始化部署环境"
    echo "  start     - 启动所有服务"
    echo "  stop      - 停止所有服务"
    echo "  restart   - 重启所有服务"
    echo "  status    - 检查服务状态"
    echo "  logs      - 显示服务日志"
    echo "  build     - 构建应用镜像"
    echo "  update    - 更新应用"
    echo "  backup    - 备份数据库"
    echo "  restore   - 恢复数据库 (需要指定备份文件)"
    echo "  cleanup   - 清理 Docker 资源"
    echo "  help      - 显示此帮助信息"
    echo ""
}

# 主函数
main() {
    case "$1" in
        init)
            log_info "开始初始化部署..."
            check_dependencies
            check_env
            init_database
            build_images
            start_services
            log_success "部署初始化完成！"
            log_info "访问 http://localhost:3001 查看应用"
            log_info "API 文档: http://localhost:3000/health"
            ;;
        start)
            start_services
            ;;
        stop)
            stop_services
            ;;
        restart)
            log_info "重启所有服务..."
            docker-compose restart
            check_services
            ;;
        status)
            check_services
            ;;
        logs)
            show_logs
            ;;
        build)
            build_images
            ;;
        update)
            update_app
            ;;
        backup)
            backup_data
            ;;
        restore)
            restore_data "$2"
            ;;
        cleanup)
            cleanup
            ;;
        help|--help|-h)
            show_help
            ;;
        *)
            log_error "未知命令: $1"
            show_help
            exit 1
            ;;
    esac
}

# 运行主函数
main "$@"