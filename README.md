# HeiTask / MyLife — 复古二次元风格人生 RPG 管理系统

基于 **ThinkPHP 8** 构建的复古未来主义（低饱和黄铜 & 羊皮纸）RBAC 后台与游戏化人生管理系统（Life RPG）。

## 核心模块

- **RBAC 权限后台**：管理员管理、角色组授权、树形菜单规则、操作审计日志与多标签页框架。
- **委托大厅 (`/admin/life/quest`)**：日常习惯、主线/支线委托、负向坏习惯警示、连胜统计与每日活跃度宝箱（30 / 60 / 100 AP）。
- **角色属性档案 (`/admin/life/character`)**：指挥官等级、五维属性（智慧 `INT` / 体魄 `VIT` / 财富 `WEALTH` / 魅力 `CHA` / 意志 `WILL`）、雷达图、年度行动热力图与成就徽章。
- **奖励商城与背包 (`/admin/life/shop`)**：用自律赚取的金币与星钻兑换现实犒劳，含背包核销与收支流水账。
- **主线战役 (`/admin/life/goal`)**：中长期阶段目标追踪、关联委托进度与里程碑结项奖励。
- **专注怀表与时光手账 (`/admin/life/focus`)**：番茄专注钟结算发奖与每日复古手账复盘。
- **人生计时 (`/admin/life/timer`)**：实时存活时长翻页钟、4,160 周人生周历星图与生命里程碑倒计时。
- **我的资产 (`/admin/life/asset`)**：独立于虚拟商城的现实个人资产与装备仓库，支持自定义分类、装备品级、估值汇总与日均使用成本计算。
- **羁绊星环 (`/admin/life/bond`)**：朋友与伴侣关系档案、置顶伴侣卡、自定义头像/照片上传、联系热度与生日/纪念日雷达、共同回忆时间轴、人情礼金往来统计与魅力 (`CHA`) 成长联动。
- **HeiUI Kit**：自研统一复古黄铜主题表单组件库（日期选择器、时间选择器、下拉框、数字步进器）与动态视差 / Web Audio 音效引擎。

## 运行环境

- PHP >= 8.0（推荐 PHP 8.2+）
- MySQL >= 5.7（`utf8mb4`）
- Nginx / Apache（站点根目录指向 `public/`）
- Composer

## 快速部署

1. **安装依赖**
   ```bash
   composer install
   ```

2. **配置环境变量**  
   复制 `.example.env` 为 `.env` 并填写本地数据库信息：
   ```ini
   DB_NAME = heitask
   DB_USER = root
   DB_PASS = your_password
   DB_CHARSET = utf8mb4
   DB_PREFIX = ht_
   ```

3. **按顺序导入数据库脚本**（位于 `database/` 目录）
   1. `database/heitask_init.sql`（核心 RBAC 与默认账号）
   2. `database/heitask_life_rpg.sql`（人生 RPG 核心表与菜单）
   3. `database/heitask_life_timer.sql`（人生计时字段与菜单）
   4. `database/heitask_life_asset.sql`（个人已有资产表与菜单）
   5. `database/heitask_life_bond.sql`（羁绊星环与人情礼金表及菜单）

4. **配置 Web 服务器**  
   将站点根目录指向 `public/`（Nginx 伪静态参考 `public/nginx.htaccess`），访问 `/admin/login` 登录后台。
   - 默认超级管理员账号：`admin` / `123456`（部署到公网前请务必修改密码）
