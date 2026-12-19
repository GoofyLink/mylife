<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\App;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 后台主框架、控制台、个人资料与工具接口
 * Admin shell layout, dashboard, profile, cache clear, and notifications
 */
class Index extends BaseAdmin
{
    protected array $noNeedRight = ['index', 'clearcache', 'notifications'];

    protected array $ruleMap = [
        'dashboard'     => 'dashboard',
        'profile'       => 'general/profile',
        'updateprofile' => 'general/profile/update',
    ];

    /**
     * 后台主框架（左侧深色菜单 + 顶部多标签页 + iframe 内容区）
     */
    public function index(): string
    {
        $menuTree = AuthService::getMenuTree((int) $this->admin['id']);

        // 计算提示提醒数量（如禁用账号数、最近登录失败数）
        $disabledAdmins = (int) Db::name('admin')->where('status', 0)->count();
        $recentLogs     = (int) Db::name('admin_log')->count();
        $noticeCount    = $disabledAdmins + min($recentLogs, 5);

        return View::fetch('/layout/shell', [
            'menuTree'       => $menuTree,
            'menuJson'       => json_encode($menuTree, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'noticeCount'    => $noticeCount,
            'disabledAdmins' => $disabledAdmins,
        ]);
    }

    /**
     * 控制台仪表盘（默认第一个 Tab）
     */
    public function dashboard(): string
    {
        $stats = [
            'admin_total'    => (int) Db::name('admin')->count(),
            'admin_active'   => (int) Db::name('admin')->where('status', 1)->count(),
            'admin_disabled' => (int) Db::name('admin')->where('status', 0)->count(),
            'group_total'    => (int) Db::name('auth_group')->count(),
            'rule_total'     => (int) Db::name('auth_rule')->count(),
            'menu_total'     => (int) Db::name('auth_rule')->where('ismenu', 1)->where('status', 1)->count(),
            'log_total'      => (int) Db::name('admin_log')->count(),
            'log_today'      => (int) Db::name('admin_log')->where('create_time', '>=', date('Y-m-d 00:00:00'))->count(),
        ];

        $recentLogs = Db::name('admin_log')
            ->order('id', 'desc')
            ->limit(10)
            ->select()
            ->toArray();

        $groups = Db::name('auth_group')
            ->order('id', 'asc')
            ->select()
            ->toArray();
        $ruleTotalSafe = max(1, $stats['rule_total']);
        foreach ($groups as &$g) {
            $g['member_count'] = (int) Db::name('auth_group_access')->where('group_id', $g['id'])->count();
            $g['rule_count']   = trim((string) $g['rules']) === '*'
                ? $stats['rule_total']
                : count(array_filter(explode(',', (string) $g['rules'])));
            $g['coverage_pct'] = (int) min(100, round(($g['rule_count'] / $ruleTotalSafe) * 100));
        }
        unset($g);

        $mysqlVersion = '';
        try {
            $ver = Db::query('SELECT VERSION() AS v');
            $mysqlVersion = (string) ($ver[0]['v'] ?? '');
        } catch (\Throwable $e) {
            $mysqlVersion = 'Unknown';
        }

        $adminId     = (int) $this->admin['id'];
        $today       = date('Y-m-d');
        $lifeProfile = LifeService::ensureProfile($adminId);

        $dailyQuests = Db::name('life_quest')
            ->where('admin_id', $adminId)
            ->where('quest_type', 'daily')
            ->where('status', 1)
            ->order('weigh', 'desc')
            ->select()
            ->toArray();

        $dailyDoneCount = 0;
        foreach ($dailyQuests as &$dq) {
            $dq['done_today'] = ((string) ($dq['last_done_date'] ?? '') === $today);
            if ($dq['done_today']) {
                $dailyDoneCount++;
            }
            $k = (string) $dq['attr_key'];
            $dq['attr_name'] = LifeService::ATTR_META[$k]['name'] ?? $k;
        }
        unset($dq);

        $quickQuests = Db::name('life_quest')
            ->where('admin_id', $adminId)
            ->whereIn('quest_type', ['daily', 'main', 'side'])
            ->where('status', 1)
            ->order('weigh', 'desc')
            ->limit(6)
            ->select()
            ->toArray();
        foreach ($quickQuests as &$qq) {
            $qq['done_today'] = ($qq['quest_type'] === 'daily' && (string) ($qq['last_done_date'] ?? '') === $today)
                || ((int) $qq['status'] === 2);
            $k = (string) $qq['attr_key'];
            $qq['attr_name'] = LifeService::ATTR_META[$k]['name'] ?? $k;
        }
        unset($qq);

        $activeGoals = Db::name('life_goal')
            ->where('admin_id', $adminId)
            ->where('status', 1)
            ->order('id', 'asc')
            ->limit(3)
            ->select()
            ->toArray();
        foreach ($activeGoals as &$ag) {
            $k = (string) $ag['attr_key'];
            $ag['attr_name'] = LifeService::ATTR_META[$k]['name'] ?? $k;
        }
        unset($ag);

        $dailyTotal = count($dailyQuests);
        $dailyLeft  = max(0, $dailyTotal - $dailyDoneCount);

        $hour = (int) date('G');
        $greeting = $hour < 6 ? '夜深了' : ($hour < 12 ? '上午好' : ($hour < 18 ? '下午好' : '晚上好'));
        $uidCode  = sprintf('HT%05d', $adminId);
        $memMb    = round(memory_get_usage(true) / 1048576, 1);

        $voiceLines = [
            $dailyLeft > 0
                ? "{$greeting}，{$this->admin['nickname']}。今天还有 {$dailyLeft} 项每日委托等待完成，完成后可开启活跃度宝箱哦。"
                : "{$greeting}，{$this->admin['nickname']}！今日全部日常委托均已完美达成，快去奖励商城犒劳一下自己吧！",
            "您当前等级为 Lv.{$lifeProfile['level']}「{$lifeProfile['title']}」，持有 {$lifeProfile['gold']} 金币与 {$lifeProfile['gems']} 枚星钻。",
            "今日活跃度 {$lifeProfile['daily_ap']}/100，达到 30 / 60 / 100 点都能在委托大厅开启复古秘藏匣。",
            "提示：可以直接在下方清单点击「完成领取」，或点击右侧通行证开启复古怀表番茄专注钟。",
        ];

        return View::fetch('/dashboard', [
            'stats'          => $stats,
            'lifeProfile'    => $lifeProfile,
            'lifeProfileJson'=> json_encode($lifeProfile, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'quickQuests'    => $quickQuests,
            'activeGoals'    => $activeGoals,
            'dailyDoneCount' => $dailyDoneCount,
            'dailyTotal'     => $dailyTotal,
            'recentLogs'     => $recentLogs,
            'groups'         => $groups,
            'tpVersion'      => App::version(),
            'phpVersion'     => PHP_VERSION,
            'mysqlVersion'   => $mysqlVersion,
            'uidCode'        => $uidCode,
            'memMb'          => $memMb,
            'voiceLinesJson' => json_encode($voiceLines, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'firstVoiceLine' => $voiceLines[0],
            'canAdmin'       => $this->can('auth/admin'),
            'canGroup'       => $this->can('auth/group'),
            'canRule'        => $this->can('auth/rule'),
            'canLog'         => $this->can('auth/log'),
            'canDetailLog'   => $this->can('auth/log/detail'),
        ]);
    }

    /**
     * 个人资料页
     */
    public function profile(): string
    {
        $myLogs = Db::name('admin_log')
            ->where('admin_id', (int) $this->admin['id'])
            ->order('id', 'desc')
            ->limit(10)
            ->select()
            ->toArray();

        return View::fetch('/profile', [
            'myLogs'    => $myLogs,
            'canUpdate' => $this->can('general/profile/update'),
        ]);
    }

    /**
     * 保存个人资料及密码修改
     */
    public function updateProfile(): Response
    {
        $nickname    = trim((string) $this->request->post('nickname', ''));
        $email       = trim((string) $this->request->post('email', ''));
        $mobile      = trim((string) $this->request->post('mobile', ''));
        $oldPassword = (string) $this->request->post('old_password', '');
        $newPassword = (string) $this->request->post('new_password', '');

        if ($nickname === '') {
            return $this->error('昵称不能为空');
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->error('电子邮箱格式不正确');
        }

        $update = [
            'nickname'    => $nickname,
            'email'       => $email,
            'mobile'      => $mobile,
            'update_time' => date('Y-m-d H:i:s'),
        ];

        if ($newPassword !== '') {
            if (strlen($newPassword) < 6) {
                return $this->error('新密码长度不能少于 6 位');
            }
            $row = Db::name('admin')->where('id', (int) $this->admin['id'])->find();
            if (!$row || !password_verify($oldPassword, (string) $row['password'])) {
                return $this->error('原密码验证失败');
            }
            $update['password'] = password_hash($newPassword, PASSWORD_BCRYPT);
        }

        Db::name('admin')->where('id', (int) $this->admin['id'])->update($update);
        AuthService::recordLog('修改个人资料', ['nickname' => $nickname, 'email' => $email, 'mobile' => $mobile, 'password_changed' => $newPassword !== '']);

        return $this->success('个人资料保存成功');
    }

    /**
     * 清除模板和系统缓存
     */
    public function clearCache(): Response
    {
        $dirs = [
            runtime_path() . 'cache',
            runtime_path() . 'temp',
        ];
        $removed = 0;
        foreach ($dirs as $dir) {
            if (is_dir($dir)) {
                $removed += $this->deleteDirectoryContents($dir);
            }
        }

        AuthService::recordLog('清除系统缓存', ['removed_files' => $removed]);
        return $this->success("缓存已清除（共清理 {$removed} 个缓存文件）");
    }

    /**
     * 顶部通知提醒数据
     */
    public function notifications(): Response
    {
        $items = [];

        $disabledCount = (int) Db::name('admin')->where('status', 0)->count();
        if ($disabledCount > 0 && $this->can('auth/admin')) {
            $items[] = [
                'title'  => "当前有 {$disabledCount} 个管理员账号处于禁用状态",
                'desc'   => '点击前往管理员管理页面核查账号状态',
                'route'  => '/admin/auth/admin',
                'tab'    => '管理员管理',
                'icon'   => 'users',
                'badge'  => '账号',
            ];
        }

        $todayLogCount = (int) Db::name('admin_log')
            ->where('create_time', '>=', date('Y-m-d 00:00:00'))
            ->count();
        if ($this->can('auth/log')) {
            $items[] = [
                'title'  => "今日共产生 {$todayLogCount} 条后台操作日志",
                'desc'   => '点击查看管理员日志与审计详情',
                'route'  => '/admin/auth/log',
                'tab'    => '管理员日志',
                'icon'   => 'history',
                'badge'  => '审计',
            ];
        }

        return $this->success('ok', [
            'count' => count($items),
            'items' => $items,
        ]);
    }

    private function deleteDirectoryContents(string $dir): int
    {
        $count = 0;
        $entries = scandir($dir);
        if ($entries === false) {
            return 0;
        }
        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }
            $path = $dir . DIRECTORY_SEPARATOR . $entry;
            if (is_dir($path)) {
                $count += $this->deleteDirectoryContents($path);
                @rmdir($path);
            } elseif (is_file($path)) {
                if (@unlink($path)) {
                    $count++;
                }
            }
        }
        return $count;
    }
}
