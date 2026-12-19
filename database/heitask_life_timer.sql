-- HeiTask Life Timer (人生计时) — Schema Extension & RBAC Menu
SET NAMES utf8mb4;

-- 为 ht_life_profile 增加出生日期时刻与预期寿命字段
ALTER TABLE `ht_life_profile`
  ADD COLUMN `birth_datetime` datetime DEFAULT NULL COMMENT '出生日期时间' AFTER `motto`,
  ADD COLUMN `expect_age` tinyint(3) unsigned NOT NULL DEFAULT '80' COMMENT '预期寿命(岁)' AFTER `birth_datetime`;

-- 在「人生系统」(pid=30) 下注册「人生计时」菜单
INSERT IGNORE INTO `ht_auth_rule` (`id`, `pid`, `type`, `name`, `title`, `icon`, `route`, `badge`, `badge_type`, `weigh`, `ismenu`, `status`, `remark`) VALUES
(36, 30, 'menu', 'life/timer', '人生计时', 'history', '/admin/life/timer', 'LIVE', 'info', 88, 1, 1, '实时计算已存活时长、纪念日倒计时与人生周历星图');
