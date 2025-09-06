-- =======================================================
-- MakerBoard 数据库初始化脚本
-- 版本: v1.0
-- 创建时间: 2025-09-05
-- 描述: MakerBoard MVP v1.0 完整数据库架构
-- 兼容: PostgreSQL 13+ / Supabase / 阿里云RDS
-- =======================================================

-- 启用必要的扩展
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- =======================================================
-- 1. 用户相关表
-- =======================================================

-- 用户主表
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nickname VARCHAR(40),
    avatar VARCHAR(500),
    status VARCHAR(16) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked', 'deleted')),
    is_system_admin BOOLEAN NOT NULL DEFAULT FALSE,
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 用户验证码表
CREATE TABLE user_verification_codes (
    id BIGSERIAL PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    code VARCHAR(6) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('register', 'login', 'forgot_password')),
    used BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 管理员表
CREATE TABLE admins (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
    permissions JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =======================================================
-- 2. 产品相关表
-- =======================================================

-- 产品分类表
CREATE TABLE product_categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    slug VARCHAR(40) NOT NULL UNIQUE,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 产品主表
CREATE TABLE products (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL,
    url VARCHAR(255) NOT NULL UNIQUE,
    slogan VARCHAR(80) NOT NULL,
    description TEXT,
    cover_image VARCHAR(500) NOT NULL,
    images JSONB,
    category_id BIGINT REFERENCES product_categories(id) ON DELETE SET NULL,
    author_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(16) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'pending', 'down', 'deleted')),
    upvote_count INTEGER NOT NULL DEFAULT 0,
    comment_count INTEGER NOT NULL DEFAULT 0,
    outlink_clicks INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 产品外链点击记录表（防刷机制）
CREATE TABLE product_clicks (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    ip_address INET NOT NULL,
    user_agent TEXT,
    clicked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =======================================================
-- 3. 互动相关表
-- =======================================================

-- 点赞记录表
CREATE TABLE upvotes (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(product_id, user_id)
);

-- 评论表
CREATE TABLE comments (
    id BIGSERIAL PRIMARY KEY,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'deleted', 'hidden')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 评论@提及表
CREATE TABLE comment_mentions (
    id BIGSERIAL PRIMARY KEY,
    comment_id BIGINT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
    mentioned_user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =======================================================
-- 4. 管理相关表
-- =======================================================

-- 举报表
CREATE TABLE reports (
    id BIGSERIAL PRIMARY KEY,
    reporter_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('product', 'comment')),
    target_id BIGINT NOT NULL,
    reason VARCHAR(100) NOT NULL,
    description TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'resolved', 'rejected')),
    handler_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    handled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 管理操作日志表
CREATE TABLE moderation_logs (
    id BIGSERIAL PRIMARY KEY,
    admin_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action VARCHAR(50) NOT NULL,
    target_type VARCHAR(20) NOT NULL,
    target_id BIGINT NOT NULL,
    reason TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- IP黑名单表（反作弊）
CREATE TABLE blocked_ips (
    id BIGSERIAL PRIMARY KEY,
    ip_address INET NOT NULL UNIQUE,
    reason VARCHAR(200) NOT NULL,
    blocked_by BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =======================================================
-- 5. 系统配置表
-- =======================================================

-- 站点配置表
CREATE TABLE site_settings (
    id BIGSERIAL PRIMARY KEY,
    key VARCHAR(100) NOT NULL UNIQUE,
    value TEXT NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('string', 'number', 'boolean', 'json')),
    description TEXT,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- 敏感词库表
CREATE TABLE sensitive_words (
    id BIGSERIAL PRIMARY KEY,
    word VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(50) NOT NULL,
    action VARCHAR(20) NOT NULL DEFAULT 'filter' CHECK (action IN ('filter', 'block', 'review')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- =======================================================
-- 6. 创建索引优化查询性能
-- =======================================================

-- 用户相关索引
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_verification_codes_phone_type ON user_verification_codes(phone, type);
CREATE INDEX idx_verification_codes_expires ON user_verification_codes(expires_at);

-- 产品相关索引
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_author ON products(author_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_created ON products(created_at);
CREATE INDEX idx_products_upvotes ON products(upvote_count DESC);
CREATE INDEX idx_products_ranking ON products(status, created_at, upvote_count DESC);
CREATE INDEX idx_products_url ON products(url);

-- 全文搜索索引
CREATE INDEX idx_products_search ON products USING GIN (to_tsvector('chinese', name || ' ' || slogan));

-- 互动相关索引
CREATE INDEX idx_upvotes_product ON upvotes(product_id);
CREATE INDEX idx_upvotes_user ON upvotes(user_id);
CREATE INDEX idx_upvotes_created ON upvotes(created_at);
CREATE INDEX idx_comments_product ON comments(product_id, status);
CREATE INDEX idx_comments_user ON comments(user_id);
CREATE INDEX idx_comments_parent ON comments(parent_id);

-- 点击记录索引（防刷检测）
CREATE INDEX idx_product_clicks_product ON product_clicks(product_id);
CREATE INDEX idx_product_clicks_ip ON product_clicks(ip_address, clicked_at);

-- 管理相关索引
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_reports_target ON reports(target_type, target_id);
CREATE INDEX idx_moderation_logs_admin ON moderation_logs(admin_id);
CREATE INDEX idx_blocked_ips_address ON blocked_ips(ip_address);

-- 系统配置索引
CREATE INDEX idx_site_settings_key ON site_settings(key);
CREATE INDEX idx_sensitive_words_word ON sensitive_words(word);

-- =======================================================
-- 7. 创建触发器函数
-- =======================================================

-- 自动更新 updated_at 字段的函数
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language plpgsql;

-- 更新产品点赞数的函数
CREATE OR REPLACE FUNCTION update_product_upvote_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE products SET upvote_count = upvote_count + 1 WHERE id = NEW.product_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE products SET upvote_count = upvote_count - 1 WHERE id = OLD.product_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ language plpgsql;

-- 更新产品评论数的函数
CREATE OR REPLACE FUNCTION update_product_comment_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE products SET comment_count = comment_count + 1 WHERE id = NEW.product_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE products SET comment_count = comment_count - 1 WHERE id = OLD.product_id;
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        -- 评论状态变化时更新计数
        IF OLD.status = 'published' AND NEW.status != 'published' THEN
            UPDATE products SET comment_count = comment_count - 1 WHERE id = NEW.product_id;
        ELSIF OLD.status != 'published' AND NEW.status = 'published' THEN
            UPDATE products SET comment_count = comment_count + 1 WHERE id = NEW.product_id;
        END IF;
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ language plpgsql;

-- 更新产品外链点击数的函数
CREATE OR REPLACE FUNCTION update_product_click_count()
RETURNS TRIGGER AS $$
BEGIN
    UPDATE products SET outlink_clicks = outlink_clicks + 1 WHERE id = NEW.product_id;
    RETURN NEW;
END;
$$ language plpgsql;

-- 敏感词检测函数
CREATE OR REPLACE FUNCTION check_sensitive_words(input_text TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    sensitive_word RECORD;
BEGIN
    FOR sensitive_word IN SELECT word FROM sensitive_words WHERE action = 'block' LOOP
        IF input_text ILIKE '%' || sensitive_word.word || '%' THEN
            RETURN TRUE;
        END IF;
    END LOOP;
    RETURN FALSE;
END;
$$ language plpgsql;

-- 获取日榜排序的函数
CREATE OR REPLACE FUNCTION get_daily_ranking(limit_count INTEGER DEFAULT 10)
RETURNS TABLE (
    product_id BIGINT,
    name VARCHAR(40),
    slogan VARCHAR(80),
    cover_image VARCHAR(500),
    upvote_count INTEGER,
    comment_count INTEGER,
    author_name VARCHAR(40),
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.name,
        p.slogan,
        p.cover_image,
        p.upvote_count,
        p.comment_count,
        u.nickname,
        p.created_at
    FROM products p
    JOIN users u ON p.author_id = u.id
    WHERE p.status = 'published' 
        AND p.created_at >= NOW() - INTERVAL '24 hours'
    ORDER BY p.upvote_count DESC, p.created_at ASC
    LIMIT limit_count;
END;
$$ language plpgsql;

-- 获取周榜排序的函数
CREATE OR REPLACE FUNCTION get_weekly_ranking(limit_count INTEGER DEFAULT 10)
RETURNS TABLE (
    product_id BIGINT,
    name VARCHAR(40),
    slogan VARCHAR(80),
    cover_image VARCHAR(500),
    upvote_count INTEGER,
    comment_count INTEGER,
    author_name VARCHAR(40),
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.name,
        p.slogan,
        p.cover_image,
        p.upvote_count,
        p.comment_count,
        u.nickname,
        p.created_at
    FROM products p
    JOIN users u ON p.author_id = u.id
    WHERE p.status = 'published' 
        AND p.created_at >= NOW() - INTERVAL '7 days'
    ORDER BY p.upvote_count DESC, p.created_at ASC
    LIMIT limit_count;
END;
$$ language plpgsql;

-- 获取月榜排序的函数
CREATE OR REPLACE FUNCTION get_monthly_ranking(limit_count INTEGER DEFAULT 10)
RETURNS TABLE (
    product_id BIGINT,
    name VARCHAR(40),
    slogan VARCHAR(80),
    cover_image VARCHAR(500),
    upvote_count INTEGER,
    comment_count INTEGER,
    author_name VARCHAR(40),
    created_at TIMESTAMP WITH TIME ZONE
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id,
        p.name,
        p.slogan,
        p.cover_image,
        p.upvote_count,
        p.comment_count,
        u.nickname,
        p.created_at
    FROM products p
    JOIN users u ON p.author_id = u.id
    WHERE p.status = 'published' 
        AND p.created_at >= NOW() - INTERVAL '30 days'
    ORDER BY p.upvote_count DESC, p.created_at ASC
    LIMIT limit_count;
END;
$$ language plpgsql;

-- 清理过期验证码的函数
CREATE OR REPLACE FUNCTION clean_expired_verification_codes()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM user_verification_codes WHERE expires_at < NOW();
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ language plpgsql;

-- =======================================================
-- 8. 创建触发器
-- =======================================================

-- 自动更新 updated_at 触发器
CREATE TRIGGER trigger_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_comments_updated_at BEFORE UPDATE ON comments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER trigger_site_settings_updated_at BEFORE UPDATE ON site_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 产品计数自动更新触发器
CREATE TRIGGER trigger_upvotes_count AFTER INSERT OR DELETE ON upvotes FOR EACH ROW EXECUTE FUNCTION update_product_upvote_count();
CREATE TRIGGER trigger_comments_count AFTER INSERT OR DELETE OR UPDATE ON comments FOR EACH ROW EXECUTE FUNCTION update_product_comment_count();
CREATE TRIGGER trigger_clicks_count AFTER INSERT ON product_clicks FOR EACH ROW EXECUTE FUNCTION update_product_click_count();

-- =======================================================
-- 9. 启用行级安全（RLS）
-- =======================================================

-- 启用 RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE upvotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

-- 用户表 RLS 策略
CREATE POLICY "Users can view their own data" ON users FOR SELECT USING (auth.uid()::text = id::text OR is_system_admin = true);
CREATE POLICY "Users can update their own data" ON users FOR UPDATE USING (auth.uid()::text = id::text);
CREATE POLICY "Anyone can create user" ON users FOR INSERT WITH CHECK (true);

-- 产品表 RLS 策略
CREATE POLICY "Anyone can view published products" ON products FOR SELECT USING (status = 'published' OR author_id::text = auth.uid()::text);
CREATE POLICY "Users can create products" ON products FOR INSERT WITH CHECK (auth.uid()::text = author_id::text);
CREATE POLICY "Users can update their own products" ON products FOR UPDATE USING (auth.uid()::text = author_id::text);
CREATE POLICY "Admin can manage all products" ON products FOR ALL USING (EXISTS (SELECT 1 FROM users WHERE id::text = auth.uid()::text AND is_system_admin = true));

-- 点赞表 RLS 策略
CREATE POLICY "Users can view all upvotes" ON upvotes FOR SELECT USING (true);
CREATE POLICY "Users can manage their own upvotes" ON upvotes FOR INSERT WITH CHECK (auth.uid()::text = user_id::text);
CREATE POLICY "Users can delete their own upvotes" ON upvotes FOR DELETE USING (auth.uid()::text = user_id::text);

-- 评论表 RLS 策略
CREATE POLICY "Anyone can view published comments" ON comments FOR SELECT USING (status = 'published' OR user_id::text = auth.uid()::text);
CREATE POLICY "Users can create comments" ON comments FOR INSERT WITH CHECK (auth.uid()::text = user_id::text);
CREATE POLICY "Users can update their own comments" ON comments FOR UPDATE USING (auth.uid()::text = user_id::text);

-- 举报表 RLS 策略
CREATE POLICY "Users can create reports" ON reports FOR INSERT WITH CHECK (auth.uid()::text = reporter_id::text);
CREATE POLICY "Users can view their own reports" ON reports FOR SELECT USING (auth.uid()::text = reporter_id::text);
CREATE POLICY "Admin can view all reports" ON reports FOR SELECT USING (EXISTS (SELECT 1 FROM users WHERE id::text = auth.uid()::text AND is_system_admin = true));

-- =======================================================
-- 10. 初始化数据
-- =======================================================

-- 创建系统管理员账号
-- 密码: admin (bcrypt hash)
INSERT INTO users (phone, password_hash, nickname, is_system_admin, created_at, updated_at) VALUES
('13800000000', '$2b$10$N9qo8uLOickgx2ZMRZoMye.IvZZKJT4mJC3mvPOBHG5EgCNjVzZyG', 'Administrator', true, NOW(), NOW());

-- 添加管理员权限
INSERT INTO admins (user_id, role, permissions, created_at) VALUES
((SELECT id FROM users WHERE phone = '13800000000'), 'super_admin', '{"all": true}'::jsonb, NOW());

-- 初始化产品分类
INSERT INTO product_categories (name, slug, description, sort_order, created_at) VALUES
('开发工具', 'dev-tools', '程序员开发必备工具', 1, NOW()),
('设计工具', 'design-tools', '设计师专用工具', 2, NOW()),
('效率工具', 'productivity', '提高工作效率的工具', 3, NOW()),
('AI工具', 'ai-tools', '人工智能相关工具', 4, NOW()),
('营销工具', 'marketing', '营销推广相关工具', 5, NOW()),
('其他', 'others', '其他有趣的产品', 99, NOW());

-- 初始化站点配置
INSERT INTO site_settings (key, value, type, description, updated_at) VALUES
('site_name', 'MakerBoard', 'string', '站点名称', NOW()),
('site_description', '中国独立创业者和科技发烧友的新品发布与发现平台', 'string', '站点描述', NOW()),
('max_upload_size', '5242880', 'number', '最大上传文件大小(字节)', NOW()),
('daily_ranking_limit', '50', 'number', '日榜显示数量限制', NOW()),
('weekly_ranking_limit', '100', 'number', '周榜显示数量限制', NOW()),
('monthly_ranking_limit', '200', 'number', '月榜显示数量限制', NOW()),
('verification_code_ttl', '300', 'number', '验证码有效期(秒)', NOW()),
('max_products_per_day', '3', 'number', '每用户每天最大发布产品数', NOW());

-- 初始化敏感词库
INSERT INTO sensitive_words (word, category, action, created_at) VALUES
-- 政治相关敏感词
('政治敏感词1', 'political', 'block', NOW()),
('政治敏感词2', 'political', 'block', NOW()),
-- 色情相关敏感词
('色情词汇1', 'adult', 'block', NOW()),
('色情词汇2', 'adult', 'block', NOW()),
-- 垃圾信息相关敏感词
('广告', 'spam', 'review', NOW()),
('推广', 'spam', 'review', NOW()),
('加微信', 'spam', 'block', NOW()),
('加QQ', 'spam', 'block', NOW());

-- =======================================================
-- 11. 创建视图简化查询
-- =======================================================

-- 产品详情视图
CREATE VIEW v_product_details AS
SELECT 
    p.id,
    p.name,
    p.url,
    p.slogan,
    p.description,
    p.cover_image,
    p.images,
    p.status,
    p.upvote_count,
    p.comment_count,
    p.outlink_clicks,
    p.created_at,
    p.updated_at,
    c.name as category_name,
    c.slug as category_slug,
    u.nickname as author_name,
    u.avatar as author_avatar
FROM products p
LEFT JOIN product_categories c ON p.category_id = c.id
LEFT JOIN users u ON p.author_id = u.id;

-- 评论详情视图
CREATE VIEW v_comment_details AS
SELECT 
    c.id,
    c.product_id,
    c.parent_id,
    c.content,
    c.status,
    c.created_at,
    c.updated_at,
    u.nickname as author_name,
    u.avatar as author_avatar,
    p.name as product_name
FROM comments c
LEFT JOIN users u ON c.user_id = u.id
LEFT JOIN products p ON c.product_id = p.id;

-- =======================================================
-- 12. 性能优化建议
-- =======================================================

-- 定期清理过期数据的建议SQL（需要定时执行）
-- SELECT clean_expired_verification_codes();
-- DELETE FROM product_clicks WHERE clicked_at < NOW() - INTERVAL '30 days';

-- 分析表以优化查询计划
ANALYZE users;
ANALYZE products;
ANALYZE upvotes;
ANALYZE comments;
ANALYZE product_clicks;

-- =======================================================
-- 脚本执行完成
-- =======================================================

-- 打印执行结果
DO $$
BEGIN
    RAISE NOTICE '=======================================================';
    RAISE NOTICE 'MakerBoard 数据库初始化完成！';
    RAISE NOTICE '- 14个核心数据表已创建';
    RAISE NOTICE '- 性能优化索引已建立';
    RAISE NOTICE '- 触发器和函数已配置';
    RAISE NOTICE '- RLS安全策略已启用';
    RAISE NOTICE '- 初始数据已插入';
    RAISE NOTICE '- 系统管理员账号: admin / admin';
    RAISE NOTICE '=======================================================';
    RAISE NOTICE '请在生产环境中立即修改admin账号密码！';
    RAISE NOTICE '=======================================================';
END $$;