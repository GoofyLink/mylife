-- HeiTask Personal Assets & Equipment Vault (我的资产) — Schema, Menu & Seed
SET NAMES utf8mb4;

-- 1. 自定义资产分类表 (ht_life_asset_category)
CREATE TABLE IF NOT EXISTS `ht_life_asset_category` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `name` varchar(60) NOT NULL COMMENT '分类名称',
  `en_label` varchar(40) NOT NULL DEFAULT '' COMMENT '英文装饰标签',
  `tone` enum('brass','navy','ochre','sage','slate') NOT NULL DEFAULT 'brass' COMMENT '主题色系',
  `weigh` int(11) NOT NULL DEFAULT '50' COMMENT '排序权重(越大越靠前)',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_weigh` (`admin_id`, `weigh`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='个人资产自定义分类表';

-- 2. 已有资产物品表 (ht_life_asset)
CREATE TABLE IF NOT EXISTS `ht_life_asset` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `category_id` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '所属分类ID',
  `name` varchar(120) NOT NULL COMMENT '物品名称',
  `rarity` enum('common','rare','epic','legendary') NOT NULL DEFAULT 'rare' COMMENT '装备品级',
  `purchase_price` decimal(12,2) NOT NULL DEFAULT '0.00' COMMENT '购入单价(元)',
  `current_value` decimal(12,2) NOT NULL DEFAULT '0.00' COMMENT '当前估值(元)',
  `quantity` int(10) unsigned NOT NULL DEFAULT '1' COMMENT '数量',
  `purchase_date` date DEFAULT NULL COMMENT '购入日期',
  `location` varchar(100) NOT NULL DEFAULT '' COMMENT '存放位置/归属地',
  `status` enum('using','idle','sold','retired') NOT NULL DEFAULT 'using' COMMENT 'using=服役中,idle=闲置封存,sold=已转手,retired=已退役',
  `remark` varchar(300) NOT NULL DEFAULT '' COMMENT '备注/型号/保修',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_cat` (`admin_id`, `category_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='个人已有资产物品表';

-- 在「人生系统」(pid=30) 下注册「我的资产」独立菜单（位于奖励商城旁边）
INSERT IGNORE INTO `ht_auth_rule` (`id`, `pid`, `type`, `name`, `title`, `icon`, `route`, `badge`, `badge_type`, `weigh`, `ismenu`, `status`, `remark`) VALUES
(37, 30, 'menu', 'life/asset', '我的资产', 'group', '/admin/life/asset', '仓库', 'warning', 93, 1, 1, '个人已有资产物品分类管理、估值汇总与日均使用成本计算');

-- 预置默认分类 (绑定 admin ID=1，用户可随时自由增删改)
INSERT IGNORE INTO `ht_life_asset_category` (`id`, `admin_id`, `name`, `en_label`, `tone`, `weigh`) VALUES
(1, 1, '房产与居住', 'REAL ESTATE', 'ochre', 100),
(2, 1, '电子数码', 'ELECTRONICS', 'navy', 90),
(3, 1, '生活用品', 'DAILY LIVING', 'sage', 80),
(4, 1, '出行交通', 'VEHICLES', 'brass', 70),
(5, 1, '穿搭配饰', 'APPAREL', 'slate', 60),
(6, 1, '藏品与金融', 'TREASURE', 'brass', 50);

-- 预置几件开箱示例资产（用户可直接编辑或删除）
INSERT IGNORE INTO `ht_life_asset` (`id`, `admin_id`, `category_id`, `name`, `rarity`, `purchase_price`, `current_value`, `quantity`, `purchase_date`, `location`, `status`, `remark`) VALUES
(1, 1, 2, '主力开发笔记本电脑', 'epic', 12999.00, 9500.00, 1, DATE_SUB(CURDATE(), INTERVAL 420 DAY), '书房桌面', 'using', '日常编程、创作与游戏管理核心装备'),
(2, 1, 2, '主力智能手机', 'rare', 5999.00, 3800.00, 1, DATE_SUB(CURDATE(), INTERVAL 310 DAY), '随身携带', 'using', '通讯、阅读与移动打卡终端'),
(3, 1, 3, '人体工学办公椅', 'rare', 1680.00, 1200.00, 1, DATE_SUB(CURDATE(), INTERVAL 520 DAY), '书房', 'using', '保护腰椎的长期高频生活装备'),
(4, 1, 3, '复古手冲咖啡壶套装', 'common', 360.00, 260.00, 1, DATE_SUB(CURDATE(), INTERVAL 180 DAY), '客厅吧台', 'using', '每天早晨提神仪式感装备'),
(5, 1, 1, '居住空间 / 房产登记示例', 'legendary', 1200000.00, 1250000.00, 1, DATE_SUB(CURDATE(), INTERVAL 900 DAY), '所在城市', 'using', '可改为你的真实房产估值，或删除此示例');
