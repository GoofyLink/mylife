-- HeiTask ThinkPHP 8 RBAC Admin Initialization SQL
-- Compatible with MySQL 5.7+ / utf8mb4

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------
-- 1. 管理员表 (ht_admin)
-- ----------------------------
CREATE TABLE IF NOT EXISTS `ht_admin` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT 'ID',
  `username` varchar(50) NOT NULL COMMENT '登录账号',
  `nickname` varchar(50) NOT NULL DEFAULT '' COMMENT '昵称',
  `password` varchar(255) NOT NULL COMMENT '密码哈希(bcrypt)',
  `avatar` varchar(255) NOT NULL DEFAULT '' COMMENT '头像',
  `email` varchar(100) NOT NULL DEFAULT '' COMMENT '电子邮箱',
  `mobile` varchar(20) NOT NULL DEFAULT '' COMMENT '手机号',
  `login_failure` tinyint(3) unsigned NOT NULL DEFAULT '0' COMMENT '登录失败次数',
  `login_time` datetime DEFAULT NULL COMMENT '最后登录时间',
  `login_ip` varchar(50) NOT NULL DEFAULT '' COMMENT '最后登录IP',
  `status` tinyint(1) NOT NULL DEFAULT '1' COMMENT '状态:1=正常,0=禁用',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_username` (`username`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员表';

-- ----------------------------
-- 2. 角色组表 (ht_auth_group)
-- ----------------------------
CREATE TABLE IF NOT EXISTS `ht_auth_group` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT 'ID',
  `pid` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '父级角色ID',
  `name` varchar(100) NOT NULL COMMENT '角色名称',
  `rules` text NOT NULL COMMENT '权限规则ID列表(*为全部权限)',
  `remark` varchar(255) NOT NULL DEFAULT '' COMMENT '备注说明',
  `status` tinyint(1) NOT NULL DEFAULT '1' COMMENT '状态:1=正常,0=禁用',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_pid` (`pid`),
  KEY `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='角色组表';

-- ----------------------------
-- 3. 管理员-角色组关联表 (ht_auth_group_access)
-- ----------------------------
CREATE TABLE IF NOT EXISTS `ht_auth_group_access` (
  `uid` int(10) unsigned NOT NULL COMMENT '管理员ID',
  `group_id` int(10) unsigned NOT NULL COMMENT '角色组ID',
  PRIMARY KEY (`uid`, `group_id`),
  KEY `idx_group_id` (`group_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员角色关联表';

-- ----------------------------
-- 4. 菜单与权限规则表 (ht_auth_rule)
-- ----------------------------
CREATE TABLE IF NOT EXISTS `ht_auth_rule` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT 'ID',
  `pid` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '父级ID',
  `type` enum('menu','action') NOT NULL DEFAULT 'menu' COMMENT '类型:menu=菜单,action=操作权限',
  `name` varchar(120) NOT NULL COMMENT '规则标识',
  `title` varchar(80) NOT NULL COMMENT '规则标题',
  `icon` varchar(50) NOT NULL DEFAULT 'circle' COMMENT '图标',
  `route` varchar(150) NOT NULL DEFAULT '' COMMENT '路由地址',
  `badge` varchar(20) NOT NULL DEFAULT '' COMMENT '徽标文本',
  `badge_type` varchar(20) NOT NULL DEFAULT '' COMMENT '徽标样式',
  `weigh` int(11) NOT NULL DEFAULT '0' COMMENT '权重排序(越大越靠前)',
  `ismenu` tinyint(1) NOT NULL DEFAULT '1' COMMENT '是否左侧菜单显示:1=是,0=否',
  `status` tinyint(1) NOT NULL DEFAULT '1' COMMENT '状态:1=正常,0=隐藏',
  `remark` varchar(255) NOT NULL DEFAULT '' COMMENT '备注',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `update_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_name` (`name`),
  KEY `idx_pid` (`pid`),
  KEY `idx_weigh` (`weigh`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='菜单与权限规则表';

-- ----------------------------
-- 5. 管理员操作日志表 (ht_admin_log)
-- ----------------------------
CREATE TABLE IF NOT EXISTS `ht_admin_log` (
  `id` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT 'ID',
  `admin_id` int(10) unsigned NOT NULL DEFAULT '0' COMMENT '管理员ID',
  `username` varchar(50) NOT NULL DEFAULT '' COMMENT '管理员账号',
  `url` varchar(500) NOT NULL DEFAULT '' COMMENT '请求地址',
  `method` varchar(10) NOT NULL DEFAULT 'GET' COMMENT '请求方法',
  `title` varchar(120) NOT NULL DEFAULT '' COMMENT '操作标题',
  `content` text COMMENT '请求内容摘要(已脱敏)',
  `ip` varchar(50) NOT NULL DEFAULT '' COMMENT '操作IP',
  `useragent` varchar(255) NOT NULL DEFAULT '' COMMENT '客户端UA',
  `create_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '操作时间',
  PRIMARY KEY (`id`),
  KEY `idx_admin_id` (`admin_id`),
  KEY `idx_create_time` (`create_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='管理员操作日志表';

-- ----------------------------
-- 初始化种子数据 (默认密码均为 123456)
-- ----------------------------
INSERT IGNORE INTO `ht_admin` (`id`, `username`, `nickname`, `password`, `email`, `mobile`, `status`) VALUES
(1, 'admin', 'Admin', '$2y$10$3nAr/wTKuWXdAX0/NEtBJeTW1sb3cVIvH36ISOZG6Y3OunaoirNxq', 'admin@heitask.test', '13800138000', 1),
(2, 'operator', '运营管理员', '$2y$10$3nAr/wTKuWXdAX0/NEtBJeTW1sb3cVIvH36ISOZG6Y3OunaoirNxq', 'operator@heitask.test', '13800138001', 1),
(3, 'auditor', '审计专员', '$2y$10$3nAr/wTKuWXdAX0/NEtBJeTW1sb3cVIvH36ISOZG6Y3OunaoirNxq', 'auditor@heitask.test', '13800138002', 0);

INSERT IGNORE INTO `ht_auth_group` (`id`, `pid`, `name`, `rules`, `remark`, `status`) VALUES
(1, 0, '超级管理员', '*', '拥有系统全部管理与配置权限', 1),
(2, 1, '运营管理员', '1,2,3,4,5,6,7,11,12,21,22,23', '可查看控制台、个人资料、管理员/角色列表与操作日志', 1),
(3, 1, '只读审计员', '1,2,3,5,21,22,23', '仅具备控制台与操作日志只读审计权限', 1);

INSERT IGNORE INTO `ht_auth_group_access` (`uid`, `group_id`) VALUES
(1, 1),
(2, 2),
(3, 3);

INSERT IGNORE INTO `ht_auth_rule` (`id`, `pid`, `type`, `name`, `title`, `icon`, `route`, `badge`, `badge_type`, `weigh`, `ismenu`, `status`, `remark`) VALUES
(1, 0, 'menu', 'dashboard', '控制台', 'dashboard', '/admin/dashboard', 'hot', 'info', 100, 1, 1, '后台首页仪表盘与系统概览'),
(2, 0, 'menu', 'general', '常规管理', 'cog', '', '', '', 90, 1, 1, '个人资料与常用系统维护'),
(3, 2, 'menu', 'general/profile', '个人资料', 'user', '/admin/profile', '', '', 90, 1, 1, '查看和修改当前管理员资料及密码'),
(4, 3, 'action', 'general/profile/update', '修改个人资料', 'edit', '/admin/profile', '', '', 89, 0, 1, '提交保存个人资料与密码修改'),
(5, 0, 'menu', 'auth', '权限管理', 'shield', '', '', '', 80, 1, 1, 'RBAC 角色权限与操作审计'),
(6, 5, 'menu', 'auth/admin', '管理员管理', 'users', '/admin/auth/admin', '', '', 80, 1, 1, '管理系统管理员账号及所属角色组'),
(7, 6, 'action', 'auth/admin/list', '查看管理员列表', 'list', '/admin/auth/admin/list', '', '', 79, 0, 1, ''),
(8, 6, 'action', 'auth/admin/add', '添加管理员', 'plus', '/admin/auth/admin/add', '', '', 78, 0, 1, ''),
(9, 6, 'action', 'auth/admin/edit', '编辑管理员', 'edit', '/admin/auth/admin/edit', '', '', 77, 0, 1, ''),
(10, 6, 'action', 'auth/admin/del', '删除管理员', 'trash', '/admin/auth/admin/del', '', '', 76, 0, 1, ''),
(11, 5, 'menu', 'auth/group', '角色组', 'group', '/admin/auth/group', '', '', 70, 1, 1, '配置角色组及其权限树节点'),
(12, 11, 'action', 'auth/group/list', '查看角色组列表', 'list', '/admin/auth/group/list', '', '', 69, 0, 1, ''),
(13, 11, 'action', 'auth/group/add', '添加角色组', 'plus', '/admin/auth/group/add', '', '', 68, 0, 1, ''),
(14, 11, 'action', 'auth/group/edit', '编辑角色组', 'edit', '/admin/auth/group/edit', '', '', 67, 0, 1, ''),
(15, 11, 'action', 'auth/group/del', '删除角色组', 'trash', '/admin/auth/group/del', '', '', 66, 0, 1, ''),
(16, 5, 'menu', 'auth/rule', '菜单规则', 'bars', '/admin/auth/rule', '', '', 60, 1, 1, '维护左侧导航菜单和按钮级权限节点'),
(17, 16, 'action', 'auth/rule/list', '查看规则列表', 'list', '/admin/auth/rule/list', '', '', 59, 0, 1, ''),
(18, 16, 'action', 'auth/rule/add', '添加规则', 'plus', '/admin/auth/rule/add', '', '', 58, 0, 1, ''),
(19, 16, 'action', 'auth/rule/edit', '编辑规则', 'edit', '/admin/auth/rule/edit', '', '', 57, 0, 1, ''),
(20, 16, 'action', 'auth/rule/del', '删除规则', 'trash', '/admin/auth/rule/del', '', '', 56, 0, 1, ''),
(21, 5, 'menu', 'auth/log', '管理员日志', 'history', '/admin/auth/log', '', '', 50, 1, 1, '查看管理员登录与写操作审计记录'),
(22, 21, 'action', 'auth/log/list', '查看日志列表', 'list', '/admin/auth/log/list', '', '', 49, 0, 1, ''),
(23, 21, 'action', 'auth/log/detail', '查看日志详情', 'eye', '/admin/auth/log/detail', '', '', 48, 0, 1, ''),
(24, 21, 'action', 'auth/log/del', '删除日志', 'trash', '/admin/auth/log/del', '', '', 47, 0, 1, '');

INSERT IGNORE INTO `ht_admin_log` (`id`, `admin_id`, `username`, `url`, `method`, `title`, `content`, `ip`, `useragent`) VALUES
(1, 1, 'admin', '/admin/init', 'POST', '系统初始化', '{"database":"heitask","tables":5,"rbac":"enabled"}', '127.0.0.1', 'HeiTask-Initializer/1.0'),
(2, 1, 'admin', '/admin/auth/group', 'POST', '初始化默认角色组', '{"groups":["超级管理员","运营管理员","只读审计员"]}', '127.0.0.1', 'HeiTask-Initializer/1.0');

SET FOREIGN_KEY_CHECKS = 1;
