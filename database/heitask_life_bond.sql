-- HeiTask 羁绊星环 / 人际与伴侣档案 (Bonds & Social Links) — Schema, Menu & Seed
SET NAMES utf8mb4;

-- 1. 羁绊人物档案表 (ht_life_bond)
CREATE TABLE IF NOT EXISTS `ht_life_bond` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `name` varchar(60) NOT NULL COMMENT '姓名/称呼',
  `nickname` varchar(60) NOT NULL DEFAULT '' COMMENT '专属昵称/小名',
  `avatar` varchar(255) NOT NULL DEFAULT '' COMMENT '自定义头像URL(/uploads/bonds/...)',
  `circle` enum('partner','friend','family','mentor','peer') NOT NULL DEFAULT 'friend' COMMENT '关系圈层',
  `relation_label` varchar(60) NOT NULL DEFAULT '' COMMENT '细化关系标签(如大学死党/技术导师/父母)',
  `is_partner` tinyint(1) unsigned NOT NULL DEFAULT '0' COMMENT '是否置顶伴侣卡(每账号最多1位)',
  `bond_level` tinyint(3) unsigned NOT NULL DEFAULT '1' COMMENT '羁绊等级(1-10)',
  `bond_exp` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '当前等级羁绊经验',
  `birthday` date DEFAULT NULL COMMENT '生日',
  `anniversary_date` date DEFAULT NULL COMMENT '纪念日(相恋/结婚/相识)',
  `anniversary_title` varchar(60) NOT NULL DEFAULT '' COMMENT '纪念日名称',
  `contact_cycle_days` int(10) unsigned NOT NULL DEFAULT '14' COMMENT '建议联系周期(天，0=不提醒)',
  `last_contact_date` date DEFAULT NULL COMMENT '最近一次互动日期',
  `city` varchar(60) NOT NULL DEFAULT '' COMMENT '所在城市',
  `contact` varchar(120) NOT NULL DEFAULT '' COMMENT '联系方式(微信/手机)',
  `origin` varchar(255) NOT NULL DEFAULT '' COMMENT '相识故事/契机',
  `likes` text COMMENT '喜好偏好(饮食/兴趣/品牌)',
  `dislikes` varchar(300) NOT NULL DEFAULT '' COMMENT '忌口/过敏/雷区',
  `gift_ideas` text COMMENT '送礼心愿池/灵感备忘',
  `remark` varchar(500) NOT NULL DEFAULT '' COMMENT '补充备注',
  `status` tinyint(1) unsigned NOT NULL DEFAULT '1' COMMENT '1=活跃,0=归档',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_circle` (`admin_id`, `circle`, `status`),
  KEY `idx_admin_partner` (`admin_id`, `is_partner`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='羁绊星环-朋友与伴侣档案表';

-- 2. 羁绊互动时间轴与人情礼金账本表 (ht_life_bond_log)
CREATE TABLE IF NOT EXISTS `ht_life_bond_log` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` int(10) unsigned NOT NULL,
  `bond_id` int(10) unsigned NOT NULL COMMENT '关联人物ID',
  `interact_type` enum('call','meal','gift','talk','trip','favor','other') NOT NULL DEFAULT 'talk' COMMENT '互动类型',
  `title` varchar(140) NOT NULL COMMENT '互动事件标题',
  `content` text COMMENT '共同回忆详情',
  `bond_exp_delta` int(11) NOT NULL DEFAULT '15' COMMENT '本次增加的羁绊经验',
  `gift_direction` enum('none','out','in') NOT NULL DEFAULT 'none' COMMENT '人情礼金方向:none无/out我送出/in我收到',
  `gift_amount` decimal(10,2) NOT NULL DEFAULT '0.00' COMMENT '礼金或礼物金额(元)',
  `interact_date` date NOT NULL COMMENT '互动发生日期',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_bond_date` (`bond_id`, `interact_date`, `id`),
  KEY `idx_admin_gift` (`admin_id`, `gift_direction`, `interact_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='羁绊星环-互动回忆与人情礼金表';

-- 3. 在「人生系统」(pid=30) 下注册「羁绊星环」独立菜单
INSERT IGNORE INTO `ht_auth_rule` (`id`, `pid`, `type`, `name`, `title`, `icon`, `route`, `badge`, `badge_type`, `weigh`, `ismenu`, `status`, `remark`) VALUES
(38, 30, 'menu', 'life/bond', '羁绊星环', 'users', '/admin/life/bond', 'BOND', 'danger', 91, 1, 1, '朋友与伴侣人际档案、自定义头像、热度提醒、共同回忆与人情礼金统计');

-- 4. 预置开箱示例数据（绑定 admin ID=1，用户可直接编辑或删除）
INSERT IGNORE INTO `ht_life_bond`
(`id`, `admin_id`, `name`, `nickname`, `avatar`, `circle`, `relation_label`, `is_partner`, `bond_level`, `bond_exp`, `birthday`, `anniversary_date`, `anniversary_title`, `contact_cycle_days`, `last_contact_date`, `city`, `contact`, `origin`, `likes`, `dislikes`, `gift_ideas`, `remark`, `status`) VALUES
(1, 1, '挚爱伴侣（示例）', '我的星辰', '', 'partner', '灵魂伴侣', 1, 6, 180,
 DATE_SUB(DATE_ADD(CURDATE(), INTERVAL 5 DAY), INTERVAL 27 YEAR),
 DATE_SUB(CURDATE(), INTERVAL 520 DAY),
 '相恋纪念日', 3, DATE_SUB(CURDATE(), INTERVAL 1 DAY),
 '同城相伴', '置顶微信', '在某个微风拂面的午后相遇，从此有了并肩看世界的人。',
 '热拿铁（燕麦奶半糖）、复古胶片摄影、安静的书店与海边日落',
 '香菜、过于辛辣的食物',
 '拍立得复古相纸礼盒、双人周末温泉旅行、定制纪念银戒',
 '可点击「编辑档案」替换为真实伴侣照片与纪念日，或删除示例。', 1),

(2, 1, '林澈（挚友示例）', '阿澈', '', 'friend', '多年死党', 0, 5, 95,
 DATE_SUB(DATE_ADD(CURDATE(), INTERVAL 38 DAY), INTERVAL 28 YEAR),
 DATE_SUB(CURDATE(), INTERVAL 2100 DAY),
 '相识纪念日', 14, DATE_SUB(CURDATE(), INTERVAL 21 DAY),
 '上海', '微信常用', '大学宿舍上下铺，一起通宵写代码和聊人生理想的战友。',
 '精酿啤酒、机械键盘、硬核科幻电影、露营',
 '海鲜过敏',
 '限量版键帽套装、精酿啤酒礼盒',
 '超过联系周期会自动进入「待升温」雷达，提醒你约顿饭叙旧。', 1),

(3, 1, '家里的港湾（家人示例）', '爸妈', '', 'family', '至亲家人', 0, 8, 220,
 DATE_SUB(DATE_ADD(CURDATE(), INTERVAL 82 DAY), INTERVAL 54 YEAR),
 NULL, '', 7, DATE_SUB(CURDATE(), INTERVAL 3 DAY),
 '家乡', '视频通话', '永远在身后默默托举的温暖后盾。',
 '清茶、散步、实用舒适的家居好物、周末视频聊天',
 '太甜太油腻的糕点',
 '体检套餐、肩颈按摩仪、应季茶叶礼盒',
 '每周固定通一次视频电话，报个平安。', 1),

(4, 1, '陈老师（导师示例）', '陈工', '', 'mentor', '行业引路人', 0, 4, 60,
 DATE_SUB(DATE_ADD(CURDATE(), INTERVAL 115 DAY), INTERVAL 39 YEAR),
 DATE_SUB(CURDATE(), INTERVAL 760 DAY),
 '结识纪念日', 30, DATE_SUB(CURDATE(), INTERVAL 18 DAY),
 '深圳', '微信 / 邮件', '在关键项目转型期给予极大指点的技术前辈。',
 '手冲单品咖啡、管理与架构书籍、羽毛球',
 '无明显忌口',
 '手冲咖啡豆礼盒、精品行业年鉴',
 '逢年过节问候，遇到重要决策时请教复盘。', 1);

-- 5. 预置几条互动时间轴与人情礼金示例记录
INSERT IGNORE INTO `ht_life_bond_log`
(`id`, `admin_id`, `bond_id`, `interact_type`, `title`, `content`, `bond_exp_delta`, `gift_direction`, `gift_amount`, `interact_date`) VALUES
(1, 1, 1, 'trip', '周末城郊日落漫步与晚餐', '一起去湖边拍了胶片照片，晚风很舒服，约好下个月再去看海。', 50, 'out', 520.00, DATE_SUB(CURDATE(), INTERVAL 1 DAY)),
(2, 1, 2, 'favor', '挚友乔迁之喜随礼聚餐', '帮阿澈搬新家并一起吃了火锅，聊了各自今年的新计划。', 30, 'out', 600.00, DATE_SUB(CURDATE(), INTERVAL 21 DAY)),
(3, 1, 3, 'call', '周末视频报平安与家常闲聊', '聊了最近工作节奏和身体健康，爸妈寄来了家乡特产和心意红包。', 20, 'in', 800.00, DATE_SUB(CURDATE(), INTERVAL 3 DAY)),
(4, 1, 4, 'talk', '约咖啡复盘职业发展路径', '向陈老师请教了今年技术栈与产品方向，收获很多务实建议。', 30, 'out', 120.00, DATE_SUB(CURDATE(), INTERVAL 18 DAY));
