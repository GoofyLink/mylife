<?php
declare(strict_types=1);

namespace app\service;

use think\facade\Db;
use think\facade\Request;
use think\facade\Session;

/**
 * RBAC 认证、权限校验、菜单树构建与操作审计服务
 * RBAC auth, permission check, sidebar menu builder, and audit logging service
 */
class AuthService
{
    public const SESSION_KEY = 'heitask_admin_id';

    private const SENSITIVE_KEYS = [
        'password',
        'old_password',
        'new_password',
        'confirm_password',
        'pwd',
        'secret',
        'token',
    ];

    /**
     * 获取当前登录管理员（实时校验数据库状态）
     */
    public static function getAdmin(): ?array
    {
        $adminId = (int) Session::get(self::SESSION_KEY, 0);
        if ($adminId <= 0) {
            return null;
        }

        $admin = Db::name('admin')->where('id', $adminId)->find();
        if (!$admin || (int) $admin['status'] !== 1) {
            self::logout();
            return null;
        }

        unset($admin['password']);
        $admin['is_super'] = self::isSuperAdmin($adminId);
        $admin['groups']   = self::getAdminGroups($adminId);
        $admin['group_names'] = array_column($admin['groups'], 'name');

        return $admin;
    }

    /**
     * 写入登录会话
     */
    public static function login(int $adminId): void
    {
        Session::regenerate(true);
        Session::set(self::SESSION_KEY, $adminId);
    }

    /**
     * 清除登录会话
     */
    public static function logout(): void
    {
        Session::delete(self::SESSION_KEY);
    }

    /**
     * 获取管理员所属的启用角色组
     */
    public static function getAdminGroups(int $adminId): array
    {
        $groupIds = Db::name('auth_group_access')
            ->where('uid', $adminId)
            ->column('group_id');

        if (empty($groupIds)) {
            return [];
        }

        return Db::name('auth_group')
            ->whereIn('id', $groupIds)
            ->where('status', 1)
            ->order('id', 'asc')
            ->select()
            ->toArray();
    }

    /**
     * 判断是否为超级管理员
     */
    public static function isSuperAdmin(int $adminId): bool
    {
        if ($adminId === 1) {
            return true;
        }

        $groups = self::getAdminGroups($adminId);
        foreach ($groups as $group) {
            if (trim((string) $group['rules']) === '*') {
                return true;
            }
        }

        return false;
    }

    /**
     * 获取允许的规则 ID 集合，超管返回 '*'
     * @return string|int[]
     */
    public static function getAllowedRuleIds(int $adminId): string|array
    {
        if (self::isSuperAdmin($adminId)) {
            return '*';
        }

        $groups = self::getAdminGroups($adminId);
        $ids = [];
        foreach ($groups as $group) {
            $raw = trim((string) $group['rules']);
            if ($raw === '*') {
                return '*';
            }
            if ($raw !== '') {
                foreach (explode(',', $raw) as $part) {
                    $id = (int) trim($part);
                    if ($id > 0) {
                        $ids[$id] = $id;
                    }
                }
            }
        }

        return array_values($ids);
    }

    /**
     * 获取允许的规则标识列表，超管返回 '*'
     * @return string|string[]
     */
    public static function getAllowedRuleNames(int $adminId): string|array
    {
        $allowedIds = self::getAllowedRuleIds($adminId);
        if ($allowedIds === '*') {
            return '*';
        }
        if (empty($allowedIds)) {
            return [];
        }

        $names = Db::name('auth_rule')
            ->whereIn('id', $allowedIds)
            ->where('status', 1)
            ->column('name');

        return array_map(static fn($n) => strtolower(trim((string) $n)), $names);
    }

    /**
     * 校验管理员是否拥有指定权限节点
     */
    public static function check(int $adminId, string $ruleName): bool
    {
        if ($ruleName === '') {
            return true;
        }
        if (self::isSuperAdmin($adminId)) {
            return true;
        }

        $allowed = self::getAllowedRuleNames($adminId);
        if ($allowed === '*') {
            return true;
        }

        return in_array(strtolower(trim($ruleName)), $allowed, true);
    }

    /**
     * 构建左侧导航菜单树
     */
    public static function getMenuTree(int $adminId): array
    {
        $allowedIds = self::getAllowedRuleIds($adminId);
        $query = Db::name('auth_rule')
            ->where('status', 1)
            ->where('ismenu', 1)
            ->order('weigh', 'desc')
            ->order('id', 'asc');

        $rules = $query->select()->toArray();

        if ($allowedIds !== '*') {
            $allowedMap = array_flip($allowedIds);
            // 保留已授权节点及其祖先目录
            $byId = [];
            foreach ($rules as $r) {
                $byId[(int) $r['id']] = $r;
            }
            $keepIds = [];
            foreach ($rules as $r) {
                $id = (int) $r['id'];
                if (isset($allowedMap[$id])) {
                    $keepIds[$id] = true;
                    $pid = (int) $r['pid'];
                    while ($pid > 0 && isset($byId[$pid])) {
                        $keepIds[$pid] = true;
                        $pid = (int) $byId[$pid]['pid'];
                    }
                }
            }
            $rules = array_values(array_filter(
                $rules,
                static fn($r) => isset($keepIds[(int) $r['id']])
            ));
        }

        return self::buildTree($rules, 0);
    }

    /**
     * 获取完整权限规则树（用于角色授权与规则管理）
     */
    public static function getRuleTree(bool $onlyActive = false): array
    {
        $query = Db::name('auth_rule')
            ->order('weigh', 'desc')
            ->order('id', 'asc');
        if ($onlyActive) {
            $query->where('status', 1);
        }
        $rows = $query->select()->toArray();
        return self::buildTree($rows, 0);
    }

    /**
     * 将平铺数组转换为树结构
     */
    public static function buildTree(array $items, int $pid = 0): array
    {
        $tree = [];
        foreach ($items as $item) {
            if ((int) $item['pid'] === $pid) {
                $item['children'] = self::buildTree($items, (int) $item['id']);
                $tree[] = $item;
            }
        }
        return $tree;
    }

    /**
     * 将树结构拍平并附加层级深度（用于树形表格与下拉父级）
     */
    public static function flattenTree(array $tree, int $depth = 0): array
    {
        $list = [];
        foreach ($tree as $node) {
            $children = $node['children'] ?? [];
            unset($node['children']);
            $node['depth']        = $depth;
            $node['has_children'] = !empty($children);
            $list[] = $node;
            if (!empty($children)) {
                $list = array_merge($list, self::flattenTree($children, $depth + 1));
            }
        }
        return $list;
    }

    /**
     * 判断 targetPid 是否为 ruleId 的自身或子孙节点（防止循环父级）
     */
    public static function isSelfOrDescendant(int $ruleId, int $targetPid): bool
    {
        if ($targetPid <= 0) {
            return false;
        }
        if ($ruleId === $targetPid) {
            return true;
        }

        $all = Db::name('auth_rule')->column('pid', 'id');
        $cursor = $targetPid;
        $visited = [];
        while ($cursor > 0 && isset($all[$cursor])) {
            if ($cursor === $ruleId) {
                return true;
            }
            if (isset($visited[$cursor])) {
                break;
            }
            $visited[$cursor] = true;
            $cursor = (int) $all[$cursor];
        }

        return false;
    }

    /**
     * 记录管理员操作日志（自动对敏感字段脱敏）
     */
    public static function recordLog(string $title, ?array $payload = null, ?array $adminOverride = null): void
    {
        try {
            $admin = $adminOverride ?? self::getAdmin();
            $data  = $payload ?? Request::param();
            $sanitized = self::sanitizePayload($data);
            $json = json_encode($sanitized, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            if ($json === false) {
                $json = '{}';
            }
            if (mb_strlen($json) > 4000) {
                $json = mb_substr($json, 0, 4000) . '...(truncated)';
            }

            Db::name('admin_log')->insert([
                'admin_id'    => (int) ($admin['id'] ?? 0),
                'username'    => (string) ($admin['username'] ?? 'guest'),
                'url'         => mb_substr(Request::url(true), 0, 500),
                'method'      => strtoupper(Request::method()),
                'title'       => mb_substr($title, 0, 120),
                'content'     => $json,
                'ip'          => Request::ip(),
                'useragent'   => mb_substr((string) Request::header('user-agent', ''), 0, 255),
                'create_time' => date('Y-m-d H:i:s'),
            ]);
        } catch (\Throwable $e) {
            // 审计日志异常不阻断主业务流程
        }
    }

    /**
     * 递归脱敏敏感参数
     */
    private static function sanitizePayload(array $data): array
    {
        $clean = [];
        foreach ($data as $k => $v) {
            $lowerKey = strtolower((string) $k);
            if (in_array($lowerKey, self::SENSITIVE_KEYS, true)) {
                $clean[$k] = '******';
            } elseif (is_array($v)) {
                $clean[$k] = self::sanitizePayload($v);
            } else {
                $clean[$k] = $v;
            }
        }
        return $clean;
    }
}
