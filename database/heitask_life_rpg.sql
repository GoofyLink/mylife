-- HeiTask Life RPG Management System — Schema, RBAC Menus & Starter Seed
-- Compatible with MySQL 5.7+ / utf8mb4

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1. 玩家角色档案表 (ht_life_profile)
CREATE TABLE IF NOT EXISTS `ht_life_profile` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL COMMENT '关联管理员ID',
  `title` varchar(60) NOT NULL DEFAULT '见习档案官' COMMENT '当前称号',
  `motto` varchar(200) NOT NULL DEFAULT '把每一天都过成值得珍藏的史诗章节。' COMMENT '座右铭',
  `level` int(10) unsigned NOT NULL DEFAULT '1' COMMENT '当前等级',
  `exp` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '当前等级内经验值',
  `total_exp` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '累计总经验值',
  `gold` int(11) NOT NULL DEFAULT '120' COMMENT '行动金币',
  `gems` int(11) NOT NULL DEFAULT '5' COMMENT '成就星钻',
  `daily_ap` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '今日活跃度(0-100)',
  `last_active_date` date DEFAULT NULL COMMENT '上次活跃日期',
  `streak_days` int(10) unsigned NOT NULL DEFAULT '1' COMMENT '连续活跃天数',
  `attr_int` int(10) unsigned NOT NULL DEFAULT '10' COMMENT '智慧 INT',
  `attr_vit` int(10) unsigned NOT NULL DEFAULT '10' COMMENT '体魄 VIT',
  `attr_wealth` int(10) unsigned NOT NULL DEFAULT '10' COMMENT '财富 WEALTH',
  `attr_cha` int(10) unsigned NOT NULL DEFAULT '10' COMMENT '魅力 CHA',
  `attr_will` int(10) unsigned NOT NULL DEFAULT '10' COMMENT '意志 WILL',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_admin_id` (`admin_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='人生RPG角色档案表';

-- 2. 主线战役 / 长期目标表 (ht_life_goal)
CREATE TABLE IF NOT EXISTS `ht_life_goal` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `title` varchar(120) NOT NULL COMMENT '目标战役名称',
  `description` varchar(500) NOT NULL DEFAULT '' COMMENT '目标说明',
  `attr_key` enum('int','vit','wealth','cha','will') NOT NULL DEFAULT 'int' COMMENT '核心归属属性',
  `deadline` date DEFAULT NULL COMMENT '目标截止日期',
  `reward_exp` int(10) unsigned NOT NULL DEFAULT '200' COMMENT '达成奖励经验',
  `reward_gold` int(10) unsigned NOT NULL DEFAULT '150' COMMENT '达成奖励金币',
  `reward_gems` int(10) unsigned NOT NULL DEFAULT '5' COMMENT '达成奖励星钻',
  `progress` tinyint(3) unsigned NOT NULL DEFAULT '0' COMMENT '完成进度(0-100)',
  `status` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1=进行中,2=已达成,0=已归档',
  `completed_time` datetime DEFAULT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_status` (`admin_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='主线战役目标表';

-- 3. 委托任务与习惯表 (ht_life_quest)
CREATE TABLE IF NOT EXISTS `ht_life_quest` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `goal_id` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '关联主线目标ID',
  `quest_type` enum('daily','main','side','debuff') NOT NULL DEFAULT 'daily' COMMENT 'daily=每日习惯,main=主线任务,side=支线待办,debuff=坏习惯惩罚',
  `title` varchar(140) NOT NULL COMMENT '委托标题',
  `remark` varchar(300) NOT NULL DEFAULT '' COMMENT '备注说明',
  `attr_key` enum('int','vit','wealth','cha','will') NOT NULL DEFAULT 'will' COMMENT '关联属性',
  `difficulty` tinyint(1) unsigned NOT NULL DEFAULT '2' COMMENT '难度星级(1-5)',
  `reward_exp` int(11) NOT NULL DEFAULT '30' COMMENT '经验奖惩',
  `reward_gold` int(11) NOT NULL DEFAULT '20' COMMENT '金币奖惩(debuff为负)',
  `reward_ap` int(10) unsigned NOT NULL DEFAULT '20' COMMENT '增加今日活跃度',
  `attr_delta` int(11) NOT NULL DEFAULT '2' COMMENT '属性增减值',
  `streak` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '连续完成天数',
  `total_done` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '累计完成次数',
  `last_done_date` date DEFAULT NULL COMMENT '上次完成日期',
  `due_date` date DEFAULT NULL COMMENT '截止日期',
  `status` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1=待完成/活跃,2=已完成(单次),0=已停用',
  `weigh` int(11) NOT NULL DEFAULT '0' COMMENT '排序权重',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_type` (`admin_id`, `quest_type`, `status`),
  KEY `idx_goal_id` (`goal_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='委托任务与每日习惯表';

-- 4. 任务打卡与活跃宝箱记录表 (ht_life_quest_log)
CREATE TABLE IF NOT EXISTS `ht_life_quest_log` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `quest_id` int(10) unsigned NOT NULL DEFAULT '0',
  `action` varchar(30) NOT NULL DEFAULT 'complete' COMMENT 'complete/undo/debuff/chest_30/chest_60/chest_100',
  `title` varchar(140) NOT NULL DEFAULT '',
  `exp_delta` int(11) NOT NULL DEFAULT '0',
  `gold_delta` int(11) NOT NULL DEFAULT '0',
  `gems_delta` int(11) NOT NULL DEFAULT '0',
  `ap_delta` int(11) NOT NULL DEFAULT '0',
  `attr_key` varchar(20) NOT NULL DEFAULT '',
  `attr_delta` int(11) NOT NULL DEFAULT '0',
  `log_date` date NOT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_date` (`admin_id`, `log_date`),
  KEY `idx_quest_action` (`admin_id`, `quest_id`, `action`, `log_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='任务打卡与宝箱领取流水表';

-- 5. 自我奖励商城表 (ht_life_reward)
CREATE TABLE IF NOT EXISTS `ht_life_reward` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `title` varchar(100) NOT NULL COMMENT '奖励名称',
  `description` varchar(255) NOT NULL DEFAULT '' COMMENT '奖励描述',
  `category` varchar(40) NOT NULL DEFAULT '日常犒劳' COMMENT '分类',
  `cost_type` enum('gold','gems') NOT NULL DEFAULT 'gold' COMMENT '消耗币种',
  `cost_amount` int(10) unsigned NOT NULL DEFAULT '60' COMMENT '兑换价格',
  `limit_type` enum('unlimited','daily','weekly','once') NOT NULL DEFAULT 'unlimited' COMMENT '限购周期',
  `redeem_count` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '已兑换次数',
  `status` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1=上架,0=下架',
  `weigh` int(11) NOT NULL DEFAULT '0',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_status` (`admin_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='奖励商城商品表';

-- 6. 奖励背包表 (ht_life_bag)
CREATE TABLE IF NOT EXISTS `ht_life_bag` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `reward_id` int(10) unsigned NOT NULL DEFAULT '0',
  `reward_title` varchar(100) NOT NULL,
  `cost_type` enum('gold','gems') NOT NULL DEFAULT 'gold',
  `cost_amount` int(10) unsigned NOT NULL DEFAULT '0',
  `status` enum('unused','used') NOT NULL DEFAULT 'unused' COMMENT 'unused=待享用,used=已核销',
  `redeem_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `use_time` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_admin_status` (`admin_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='个人奖励背包表';

-- 7. 资源与经验收支流水表 (ht_life_ledger)
CREATE TABLE IF NOT EXISTS `ht_life_ledger` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `currency` enum('gold','gems','exp') NOT NULL DEFAULT 'gold',
  `delta` int(11) NOT NULL DEFAULT '0',
  `balance_after` int(11) NOT NULL DEFAULT '0',
  `source` varchar(60) NOT NULL DEFAULT '',
  `remark` varchar(255) NOT NULL DEFAULT '',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_time` (`admin_id`, `create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='金币星钻经验流水表';

-- 8. 复古怀表专注记录表 (ht_life_focus)
CREATE TABLE IF NOT EXISTS `ht_life_focus` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `quest_id` int(10) unsigned NOT NULL DEFAULT '0',
  `task_title` varchar(140) NOT NULL DEFAULT '深度专注训练',
  `attr_key` enum('int','vit','wealth','cha','will') NOT NULL DEFAULT 'will',
  `duration_min` int(10) unsigned NOT NULL DEFAULT '25',
  `reward_exp` int(10) unsigned NOT NULL DEFAULT '25',
  `reward_gold` int(10) unsigned NOT NULL DEFAULT '15',
  `focus_date` date NOT NULL,
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_date` (`admin_id`, `focus_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='番茄专注记录表';

-- 9. 时光手账与每日复盘表 (ht_life_diary)
CREATE TABLE IF NOT EXISTS `ht_life_diary` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `diary_date` date NOT NULL COMMENT '手账日期',
  `mood` tinyint(1) unsigned NOT NULL DEFAULT '4' COMMENT '心情1-5',
  `energy` tinyint(1) unsigned NOT NULL DEFAULT '4' COMMENT '精力1-5',
  `wins` varchar(500) NOT NULL DEFAULT '' COMMENT '今日成就小事',
  `reflection` text COMMENT '今日复盘感悟',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_admin_date` (`admin_id`, `diary_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='时光手账复盘表';

-- ----------------------------
-- 注册人生管理系统 RBAC 菜单与权限规则
-- ----------------------------
INSERT IGNORE INTO `ht_auth_rule` (`id`, `pid`, `type`, `name`, `title`, `icon`, `route`, `badge`, `badge_type`, `weigh`, `ismenu`, `status`, `remark`) VALUES
(30, 0, 'menu', 'life', '人生系统', 'dashboard', '', 'RPG', 'danger', 98, 1, 1, '游戏化人生管理核心业务模块'),
(31, 30, 'menu', 'life/quest', '委托大厅', 'list', '/admin/life/quest', '每日', 'info', 98, 1, 1, '每日习惯打卡、主线/支线任务与活跃度宝箱'),
(32, 30, 'menu', 'life/character', '角色属性', 'user', '/admin/life/character', '', '', 96, 1, 1, '五维人生属性雷达图、等级经验与成就徽章'),
(33, 30, 'menu', 'life/shop', '奖励商城', 'cog', '/admin/life/shop', '', '', 94, 1, 1, '用金币和星钻兑换现实犒劳与管理背包'),
(34, 30, 'menu', 'life/goal', '主线战役', 'shield', '/admin/life/goal', '', '', 92, 1, 1, '长期目标拆解、截止追踪与阶段里程碑'),
(35, 30, 'menu', 'life/focus', '专注与手账', 'history', '/admin/life/focus', '', '', 90, 1, 1, '复古怀表番茄专注钟与每日时光手账复盘');

-- ----------------------------
-- 预置初始体验数据 (默认绑定 admin ID=1)
-- ----------------------------
INSERT IGNORE INTO `ht_life_profile` (`id`, `admin_id`, `title`, `motto`, `level`, `exp`, `total_exp`, `gold`, `gems`, `daily_ap`, `last_active_date`, `streak_days`, `attr_int`, `attr_vit`, `attr_wealth`, `attr_cha`, `attr_will`) VALUES
(1, 1, '见习档案官', '每一份微小的自律，终将在时间的星盘上汇聚成奇迹。', 1, 25, 25, 160, 6, 0, CURDATE(), 1, 16, 14, 15, 12, 18);

INSERT IGNORE INTO `ht_life_goal` (`id`, `admin_id`, `title`, `description`, `attr_key`, `deadline`, `reward_exp`, `reward_gold`, `reward_gems`, `progress`, `status`) VALUES
(1, 1, '打造个人核心项目上线', '完成 HeiTask 人生管理系统的设计、开发与日常实战打磨', 'wealth', DATE_ADD(CURDATE(), INTERVAL 45 DAY), 350, 260, 8, 25, 1),
(2, 1, '体能重塑与规律作息计划', '保持每周 4 次有氧/力量训练与 23:30 前入睡，提升精力基线', 'vit', DATE_ADD(CURDATE(), INTERVAL 60 DAY), 300, 200, 6, 15, 1),
(3, 1, '深度阅读与认知跃迁', '本季度精读 6 本专业/通识经典并输出复盘笔记', 'int', DATE_ADD(CURDATE(), INTERVAL 90 DAY), 320, 220, 6, 10, 1);

INSERT IGNORE INTO `ht_life_quest` (`id`, `admin_id`, `goal_id`, `quest_type`, `title`, `remark`, `attr_key`, `difficulty`, `reward_exp`, `reward_gold`, `reward_ap`, `attr_delta`, `streak`, `total_done`, `status`, `weigh`) VALUES
(1, 1, 2, 'daily', '体能训练 30 分钟（跑步 / 健身 / 拉伸）', '保持多巴胺与精力充沛，完成后可领取体魄加成', 'vit', 3, 45, 30, 30, 3, 2, 2, 1, 100),
(2, 1, 3, 'daily', '深度阅读或专业学习 45 分钟', '远离碎片信息，专注吸收高价值知识', 'int', 3, 50, 35, 30, 3, 3, 3, 1, 95),
(3, 1, 2, 'daily', '23:30 前放下手机规律入睡', '高质量睡眠是第二天高效输出的基石', 'will', 2, 35, 25, 20, 2, 1, 1, 1, 90),
(4, 1, 0, 'daily', '主动关心一位家人或朋友 / 优质表达沟通', '维护温暖的人际关系与社交魅力', 'cha', 2, 30, 20, 20, 2, 0, 0, 1, 85),
(5, 1, 1, 'main', '完成本周项目核心功能模块交付', '推进个人核心事业与资产沉淀', 'wealth', 4, 120, 85, 35, 5, 0, 0, 1, 80),
(6, 1, 3, 'main', '写完一章精读复盘并提炼行动清单', '输入转化为可复用认知资产', 'int', 3, 90, 60, 25, 4, 0, 0, 1, 75),
(7, 1, 0, 'side', '整理桌面与电脑文件，清空待办收件箱', '保持环境与思绪清爽', 'will', 1, 25, 15, 15, 1, 0, 0, 1, 70),
(8, 1, 0, 'debuff', '熬夜无意识刷短视频超过 1 小时', '记录一次自律破戒，扣除金币与意志值以示警醒', 'will', 2, 0, -40, 0, -2, 0, 0, 1, 60);

INSERT IGNORE INTO `ht_life_reward` (`id`, `admin_id`, `title`, `description`, `category`, `cost_type`, `cost_amount`, `limit_type`, `status`, `weigh`) VALUES
(1, 1, '一杯精品手冲咖啡 / 奶茶', '完成当日委托后的甜蜜补给，心安理得享用', '日常犒劳', 'gold', 60, 'daily', 1, 100),
(2, 1, '畅玩游戏 / 追剧 2 小时通行证', '不带任何负罪感的纯粹放松时光', '休闲娱乐', 'gold', 120, 'daily', 1, 95),
(3, 1, '晚间电影院 / 精选电影之夜', '挑一部高分电影配爆米花沉浸体验', '休闲娱乐', 'gold', 200, 'weekly', 1, 90),
(4, 1, '周末品质大餐犒劳', '约上好友或独自打卡心仪已久的餐厅', '美食体验', 'gold', 420, 'weekly', 1, 85),
(5, 1, '周日睡懒觉免责券', '允许打破早起计划，彻底补觉回血一次', '特权豁免', 'gold', 150, 'weekly', 1, 80),
(6, 1, '心愿清单高阶装备 / 数码好物', '达成多个主线战役后用星钻兑换的大额心愿', '终极心愿', 'gems', 15, 'once', 1, 75);

INSERT IGNORE INTO `ht_life_ledger` (`id`, `admin_id`, `currency`, `delta`, `balance_after`, `source`, `remark`) VALUES
(1, 1, 'gold', 160, 160, '启程补给', '档案室激活赠送初始行动金币'),
(2, 1, 'gems', 6, 6, '启程补给', '档案室激活赠送初始成就星钻');

INSERT IGNORE INTO `ht_life_diary` (`id`, `admin_id`, `diary_date`, `mood`, `energy`, `wins`, `reflection`) VALUES
(1, 1, CURDATE(), 5, 5, '搭建完成 HeiTask 复古游戏风人生管理系统', '把自律做成一款长期经营的 RPG，每天进步一点点就足够精彩。');

SET FOREIGN_KEY_CHECKS = 1;
