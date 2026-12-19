<?php
declare(strict_types=1);

namespace app\service;

use think\facade\Db;

/**
 * HeiTask 人生管理系统 (Life RPG) 核心数值引擎
 * Core Life RPG progression engine: EXP/Levels, 5 Attributes, Quests, Daily Chests,
 * Reward Shop, Focus Chronometer, Chronicle Diary, Achievements & Heatmap.
 */
class LifeService
{
    public const ATTR_META = [
        'int'    => ['key' => 'int',    'name' => '智慧', 'en' => 'INT',    'desc' => '学习 · 阅读 · 编程 · 认知'],
        'vit'    => ['key' => 'vit',    'name' => '体魄', 'en' => 'VIT',    'desc' => '运动 · 睡眠 · 饮食 · 精力'],
        'wealth' => ['key' => 'wealth', 'name' => '财富', 'en' => 'WEALTH', 'desc' => '事业 · 副业 · 资产 · 创作'],
        'cha'    => ['key' => 'cha',    'name' => '魅力', 'en' => 'CHA',    'desc' => '社交 · 表达 · 家庭 · 形象'],
        'will'   => ['key' => 'will',   'name' => '意志', 'en' => 'WILL',   'desc' => '自律 · 专注 · 冥想 · 戒断'],
    ];

    public const CHEST_TIERS = [
        30  => ['tier' => 30,  'name' => '青铜活跃匣', 'exp' => 20, 'gold' => 30,  'gems' => 0],
        60  => ['tier' => 60,  'name' => '白银活跃匣', 'exp' => 45, 'gold' => 60,  'gems' => 1],
        100 => ['tier' => 100, 'name' => '黄铜秘藏匣', 'exp' => 90, 'gold' => 120, 'gems' => 3],
    ];

    private const LEVEL_TITLES = [
        1  => '见习档案官',
        3  => '银徽记录者',
        5  => '黄铜执事',
        8  => '时间行者',
        12 => '星盘掌控者',
        18 => '秩序缔造者',
    ];

    public static function nextLevelExp(int $level): int
    {
        return (int) round(100 * pow(max(1, $level), 1.35));
    }

    public static function titleForLevel(int $level): string
    {
        $title = '见习档案官';
        foreach (self::LEVEL_TITLES as $minLv => $label) {
            if ($level >= $minLv) {
                $title = $label;
            }
        }
        return $title;
    }

    /**
     * 获取或初始化玩家档案，自动处理跨天活跃度重置
     */
    public static function ensureProfile(int $adminId): array
    {
        $today = date('Y-m-d');
        $row = Db::name('life_profile')->where('admin_id', $adminId)->find();

        if (!$row) {
            $now = date('Y-m-d H:i:s');
            $id = (int) Db::name('life_profile')->insertGetId([
                'admin_id'         => $adminId,
                'title'            => '见习档案官',
                'motto'            => '把每一天都过成值得珍藏的史诗章节。',
                'level'            => 1,
                'exp'              => 0,
                'total_exp'        => 0,
                'gold'             => 120,
                'gems'             => 5,
                'daily_ap'         => 0,
                'last_active_date' => $today,
                'streak_days'      => 1,
                'attr_int'         => 10,
                'attr_vit'         => 10,
                'attr_wealth'      => 10,
                'attr_cha'         => 10,
                'attr_will'        => 10,
                'create_time'      => $now,
                'update_time'      => $now,
            ]);
            $row = Db::name('life_profile')->where('id', $id)->find();
        } elseif ((string) ($row['last_active_date'] ?? '') !== $today) {
            $yesterday = date('Y-m-d', strtotime('-1 day'));
            $newStreak = ((string) ($row['last_active_date'] ?? '') === $yesterday)
                ? ((int) $row['streak_days'] + 1)
                : 1;
            Db::name('life_profile')->where('id', $row['id'])->update([
                'daily_ap'         => 0,
                'last_active_date' => $today,
                'streak_days'      => $newStreak,
                'update_time'      => date('Y-m-d H:i:s'),
            ]);
            $row['daily_ap']         = 0;
            $row['last_active_date'] = $today;
            $row['streak_days']      = $newStreak;
        }

        return self::decorateProfile($row, $adminId);
    }

    private static function decorateProfile(array $row, int $adminId): array
    {
        $level   = max(1, (int) $row['level']);
        $exp     = max(0, (int) $row['exp']);
        $nextExp = self::nextLevelExp($level);
        $expPct  = (int) min(100, round(($exp / max(1, $nextExp)) * 100));

        $attrs = [];
        $totalPower = 0;
        $maxAttr = 20;
        foreach (self::ATTR_META as $key => $meta) {
            $val = max(1, (int) ($row['attr_' . $key] ?? 10));
            $totalPower += $val;
            if ($val > $maxAttr) {
                $maxAttr = $val;
            }
            $attrs[] = [
                'key'  => $key,
                'name' => $meta['name'],
                'en'   => $meta['en'],
                'desc' => $meta['desc'],
                'val'  => $val,
            ];
        }
        foreach ($attrs as &$a) {
            $a['pct'] = (int) min(100, round(($a['val'] / max(20, $maxAttr)) * 100));
        }
        unset($a);

        $today = date('Y-m-d');
        $claimedActions = Db::name('life_quest_log')
            ->where('admin_id', $adminId)
            ->where('log_date', $today)
            ->whereIn('action', ['chest_30', 'chest_60', 'chest_100'])
            ->column('action');

        $chests = [];
        $dailyAp = (int) $row['daily_ap'];
        foreach (self::CHEST_TIERS as $tier => $info) {
            $actionKey = 'chest_' . $tier;
            $claimed   = in_array($actionKey, $claimedActions, true);
            $chests[]  = array_merge($info, [
                'claimed'   => $claimed,
                'claimable' => !$claimed && $dailyAp >= $tier,
            ]);
        }

        $row['level']       = $level;
        $row['exp']         = $exp;
        $row['next_exp']    = $nextExp;
        $row['exp_pct']     = $expPct;
        $row['gold']        = (int) $row['gold'];
        $row['gems']        = (int) $row['gems'];
        $row['daily_ap']    = $dailyAp;
        $row['streak_days'] = (int) $row['streak_days'];
        $row['total_power'] = $totalPower;
        $row['attributes']  = $attrs;
        $row['chests']      = $chests;
        $row['bag_unused']  = (int) Db::name('life_bag')->where('admin_id', $adminId)->where('status', 'unused')->count();

        return $row;
    }

    /**
     * 核心原子数值结算（自动升级、记录流水、更新五维属性）
     */
    public static function applyDelta(int $adminId, array $delta, string $source, string $remark = ''): array
    {
        $profile = self::ensureProfile($adminId);

        $expDelta  = (int) ($delta['exp'] ?? 0);
        $goldDelta = (int) ($delta['gold'] ?? 0);
        $gemsDelta = (int) ($delta['gems'] ?? 0);
        $apDelta   = (int) ($delta['ap'] ?? 0);
        $attrKey   = (string) ($delta['attr_key'] ?? '');
        $attrDelta = (int) ($delta['attr_delta'] ?? 0);

        $oldLevel  = (int) $profile['level'];
        $level     = $oldLevel;
        $exp       = max(0, (int) $profile['exp'] + $expDelta);
        $totalExp  = max(0, (int) $profile['total_exp'] + $expDelta);
        $gold      = max(0, (int) $profile['gold'] + $goldDelta);
        $gems      = max(0, (int) $profile['gems'] + $gemsDelta);
        $dailyAp   = max(0, min(100, (int) $profile['daily_ap'] + $apDelta));
        $title     = (string) $profile['title'];

        while ($exp >= self::nextLevelExp($level)) {
            $exp -= self::nextLevelExp($level);
            $level++;
        }

        if ($level > $oldLevel && in_array($title, array_values(self::LEVEL_TITLES), true)) {
            $title = self::titleForLevel($level);
        }

        $update = [
            'level'       => $level,
            'exp'         => $exp,
            'total_exp'   => $totalExp,
            'gold'        => $gold,
            'gems'        => $gems,
            'daily_ap'    => $dailyAp,
            'title'       => $title,
            'update_time' => date('Y-m-d H:i:s'),
        ];

        if ($attrKey !== '' && isset(self::ATTR_META[$attrKey]) && $attrDelta !== 0) {
            $col = 'attr_' . $attrKey;
            $update[$col] = max(1, (int) ($profile[$col] ?? 10) + $attrDelta);
        }

        Db::name('life_profile')->where('admin_id', $adminId)->update($update);

        $now = date('Y-m-d H:i:s');
        if ($goldDelta !== 0) {
            Db::name('life_ledger')->insert([
                'admin_id'      => $adminId,
                'currency'      => 'gold',
                'delta'         => $goldDelta,
                'balance_after' => $gold,
                'source'        => $source,
                'remark'        => $remark,
                'create_time'   => $now,
            ]);
        }
        if ($gemsDelta !== 0) {
            Db::name('life_ledger')->insert([
                'admin_id'      => $adminId,
                'currency'      => 'gems',
                'delta'         => $gemsDelta,
                'balance_after' => $gems,
                'source'        => $source,
                'remark'        => $remark,
                'create_time'   => $now,
            ]);
        }
        if ($expDelta !== 0) {
            Db::name('life_ledger')->insert([
                'admin_id'      => $adminId,
                'currency'      => 'exp',
                'delta'         => $expDelta,
                'balance_after' => $totalExp,
                'source'        => $source,
                'remark'        => $remark,
                'create_time'   => $now,
            ]);
        }

        return [
            'leveled_up' => $level > $oldLevel,
            'old_level'  => $oldLevel,
            'new_level'  => $level,
            'profile'    => self::ensureProfile($adminId),
        ];
    }

    /**
     * 完成委托 / 习惯打卡 / 触发负向扣分
     */
    public static function completeQuest(int $adminId, int $questId): array
    {
        $quest = Db::name('life_quest')
            ->where('id', $questId)
            ->where('admin_id', $adminId)
            ->find();

        if (!$quest || (int) $quest['status'] === 0) {
            throw new \RuntimeException('委托任务不存在或已停用');
        }

        $today     = date('Y-m-d');
        $yesterday = date('Y-m-d', strtotime('-1 day'));
        $type      = (string) $quest['quest_type'];

        if ($type === 'daily' && (string) ($quest['last_done_date'] ?? '') === $today) {
            throw new \RuntimeException('该每日日常今天已经完成过了');
        }
        if (($type === 'main' || $type === 'side') && (int) $quest['status'] === 2) {
            throw new \RuntimeException('该委托已经完成领取');
        }

        $expDelta  = (int) $quest['reward_exp'];
        $goldDelta = (int) $quest['reward_gold'];
        $apDelta   = (int) $quest['reward_ap'];
        $attrDelta = (int) $quest['attr_delta'];
        $attrKey   = (string) $quest['attr_key'];

        if ($type === 'debuff') {
            $expDelta  = 0;
            $goldDelta = -abs($goldDelta ?: 20);
            $apDelta   = 0;
            $attrDelta = -abs($attrDelta ?: 1);
        }

        Db::startTrans();
        try {
            $qUpdate = [
                'total_done'     => (int) $quest['total_done'] + 1,
                'last_done_date' => $today,
                'update_time'    => date('Y-m-d H:i:s'),
            ];
            if ($type === 'daily') {
                $qUpdate['streak'] = ((string) ($quest['last_done_date'] ?? '') === $yesterday)
                    ? ((int) $quest['streak'] + 1)
                    : max(1, (int) $quest['streak'] + 1);
            } elseif ($type === 'main' || $type === 'side') {
                $qUpdate['status'] = 2;
            }
            Db::name('life_quest')->where('id', $questId)->update($qUpdate);

            Db::name('life_quest_log')->insert([
                'admin_id'    => $adminId,
                'quest_id'    => $questId,
                'action'      => $type === 'debuff' ? 'debuff' : 'complete',
                'title'       => (string) $quest['title'],
                'exp_delta'   => $expDelta,
                'gold_delta'  => $goldDelta,
                'gems_delta'  => 0,
                'ap_delta'    => $apDelta,
                'attr_key'    => $attrKey,
                'attr_delta'  => $attrDelta,
                'log_date'    => $today,
                'create_time' => date('Y-m-d H:i:s'),
            ]);

            $result = self::applyDelta($adminId, [
                'exp'        => $expDelta,
                'gold'       => $goldDelta,
                'ap'         => $apDelta,
                'attr_key'   => $attrKey,
                'attr_delta' => $attrDelta,
            ], $type === 'debuff' ? '坏习惯警示' : '完成委托', (string) $quest['title']);

            if ((int) $quest['goal_id'] > 0) {
                self::recalcGoalProgress((int) $quest['goal_id']);
            }

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            throw $e;
        }

        return array_merge($result, [
            'quest_type' => $type,
            'exp_delta'  => $expDelta,
            'gold_delta' => $goldDelta,
            'ap_delta'   => $apDelta,
            'attr_key'   => $attrKey,
            'attr_name'  => self::ATTR_META[$attrKey]['name'] ?? '',
            'attr_delta' => $attrDelta,
        ]);
    }

    /**
     * 撤回今日打卡 / 撤回单次完成（防误点）
     */
    public static function undoQuest(int $adminId, int $questId): array
    {
        $quest = Db::name('life_quest')
            ->where('id', $questId)
            ->where('admin_id', $adminId)
            ->find();

        if (!$quest) {
            throw new \RuntimeException('委托任务不存在');
        }

        $today = date('Y-m-d');
        $type  = (string) $quest['quest_type'];

        if ($type === 'daily' && (string) ($quest['last_done_date'] ?? '') !== $today) {
            throw new \RuntimeException('仅支持撤回今日已完成的日常');
        }
        if (($type === 'main' || $type === 'side') && (int) $quest['status'] !== 2) {
            throw new \RuntimeException('该委托尚未完成');
        }
        if ($type === 'debuff') {
            throw new \RuntimeException('负向警示记录不支持直接撤回');
        }

        Db::startTrans();
        try {
            $qUpdate = [
                'total_done'  => max(0, (int) $quest['total_done'] - 1),
                'update_time' => date('Y-m-d H:i:s'),
            ];
            if ($type === 'daily') {
                $qUpdate['streak']         = max(0, (int) $quest['streak'] - 1);
                $qUpdate['last_done_date'] = null;
            } else {
                $qUpdate['status']         = 1;
                $qUpdate['last_done_date'] = null;
            }
            Db::name('life_quest')->where('id', $questId)->update($qUpdate);

            $expDelta  = -(int) $quest['reward_exp'];
            $goldDelta = -(int) $quest['reward_gold'];
            $apDelta   = -(int) $quest['reward_ap'];
            $attrDelta = -(int) $quest['attr_delta'];

            Db::name('life_quest_log')->insert([
                'admin_id'    => $adminId,
                'quest_id'    => $questId,
                'action'      => 'undo',
                'title'       => '撤回：' . (string) $quest['title'],
                'exp_delta'   => $expDelta,
                'gold_delta'  => $goldDelta,
                'ap_delta'    => $apDelta,
                'attr_key'    => (string) $quest['attr_key'],
                'attr_delta'  => $attrDelta,
                'log_date'    => $today,
                'create_time' => date('Y-m-d H:i:s'),
            ]);

            $result = self::applyDelta($adminId, [
                'exp'        => $expDelta,
                'gold'       => $goldDelta,
                'ap'         => $apDelta,
                'attr_key'   => (string) $quest['attr_key'],
                'attr_delta' => $attrDelta,
            ], '撤回打卡', (string) $quest['title']);

            if ((int) $quest['goal_id'] > 0) {
                self::recalcGoalProgress((int) $quest['goal_id']);
            }

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            throw $e;
        }

        return $result;
    }

    /**
     * 领取今日活跃度宝箱 (30 / 60 / 100 AP)
     */
    public static function claimDailyChest(int $adminId, int $tier): array
    {
        if (!isset(self::CHEST_TIERS[$tier])) {
            throw new \RuntimeException('无效的活跃度宝箱档位');
        }
        $profile = self::ensureProfile($adminId);
        if ((int) $profile['daily_ap'] < $tier) {
            throw new \RuntimeException("今日活跃度需达到 {$tier} 点才能开启此宝箱");
        }

        $today     = date('Y-m-d');
        $actionKey = 'chest_' . $tier;
        $exists = Db::name('life_quest_log')
            ->where('admin_id', $adminId)
            ->where('log_date', $today)
            ->where('action', $actionKey)
            ->find();
        if ($exists) {
            throw new \RuntimeException('今日已经领取过该档位宝箱了');
        }

        $chest = self::CHEST_TIERS[$tier];
        Db::startTrans();
        try {
            Db::name('life_quest_log')->insert([
                'admin_id'    => $adminId,
                'quest_id'    => 0,
                'action'      => $actionKey,
                'title'       => "开启{$chest['name']} ({$tier} AP)",
                'exp_delta'   => $chest['exp'],
                'gold_delta'  => $chest['gold'],
                'gems_delta'  => $chest['gems'],
                'ap_delta'    => 0,
                'log_date'    => $today,
                'create_time' => date('Y-m-d H:i:s'),
            ]);

            $res = self::applyDelta($adminId, [
                'exp'  => $chest['exp'],
                'gold' => $chest['gold'],
                'gems' => $chest['gems'],
            ], '活跃宝箱', $chest['name']);

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            throw $e;
        }

        return array_merge($res, ['chest' => $chest]);
    }

    /**
     * 奖励商城兑换并入背包
     */
    public static function redeemReward(int $adminId, int $rewardId): array
    {
        $reward = Db::name('life_reward')
            ->where('id', $rewardId)
            ->where('admin_id', $adminId)
            ->where('status', 1)
            ->find();
        if (!$reward) {
            throw new \RuntimeException('该奖励商品不存在或已下架');
        }

        $limit = (string) $reward['limit_type'];
        if ($limit === 'once' && (int) $reward['redeem_count'] >= 1) {
            throw new \RuntimeException('该心愿奖励限兑 1 次，您已兑换过啦');
        }
        if ($limit === 'daily') {
            $todayCount = (int) Db::name('life_bag')
                ->where('admin_id', $adminId)
                ->where('reward_id', $rewardId)
                ->where('redeem_time', '>=', date('Y-m-d 00:00:00'))
                ->count();
            if ($todayCount >= 1) {
                throw new \RuntimeException('该奖励每日限兑 1 次，明天再来兑换吧');
            }
        }
        if ($limit === 'weekly') {
            $weekStart = date('Y-m-d 00:00:00', strtotime('monday this week'));
            $weekCount = (int) Db::name('life_bag')
                ->where('admin_id', $adminId)
                ->where('reward_id', $rewardId)
                ->where('redeem_time', '>=', $weekStart)
                ->count();
            if ($weekCount >= 1) {
                throw new \RuntimeException('该奖励每周限兑 1 次');
            }
        }

        $profile    = self::ensureProfile($adminId);
        $costType   = (string) $reward['cost_type'];
        $costAmount = (int) $reward['cost_amount'];
        $balance    = $costType === 'gems' ? (int) $profile['gems'] : (int) $profile['gold'];
        if ($balance < $costAmount) {
            $unit = $costType === 'gems' ? '星钻' : '金币';
            throw new \RuntimeException("{$unit}不足！需要 {$costAmount} {$unit}，当前仅有 {$balance}");
        }

        Db::startTrans();
        try {
            $delta = $costType === 'gems' ? ['gems' => -$costAmount] : ['gold' => -$costAmount];
            $res = self::applyDelta($adminId, $delta, '商城兑换', (string) $reward['title']);

            $bagId = (int) Db::name('life_bag')->insertGetId([
                'admin_id'     => $adminId,
                'reward_id'    => $rewardId,
                'reward_title' => (string) $reward['title'],
                'cost_type'    => $costType,
                'cost_amount'  => $costAmount,
                'status'       => 'unused',
                'redeem_time'  => date('Y-m-d H:i:s'),
            ]);

            Db::name('life_reward')->where('id', $rewardId)->inc('redeem_count')->update([
                'update_time' => date('Y-m-d H:i:s'),
            ]);

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            throw $e;
        }

        return array_merge($res, [
            'bag_id'       => $bagId,
            'reward_title' => (string) $reward['title'],
            'cost_type'    => $costType,
            'cost_amount'  => $costAmount,
        ]);
    }

    /**
     * 核销/使用背包中的奖励
     */
    public static function useBagItem(int $adminId, int $bagId): array
    {
        $item = Db::name('life_bag')
            ->where('id', $bagId)
            ->where('admin_id', $adminId)
            ->find();
        if (!$item) {
            throw new \RuntimeException('背包中未找到该物品');
        }
        if ((string) $item['status'] === 'used') {
            throw new \RuntimeException('该奖励已经核销享用过了');
        }

        Db::name('life_bag')->where('id', $bagId)->update([
            'status'   => 'used',
            'use_time' => date('Y-m-d H:i:s'),
        ]);

        return [
            'bag_id'       => $bagId,
            'reward_title' => (string) $item['reward_title'],
            'profile'      => self::ensureProfile($adminId),
        ];
    }

    /**
     * 结算番茄专注钟并自动发奖
     */
    public static function completeFocus(int $adminId, int $durationMin, string $taskTitle, string $attrKey, int $questId = 0): array
    {
        $duration = max(1, min(180, $durationMin));
        if (!isset(self::ATTR_META[$attrKey])) {
            $attrKey = 'will';
        }
        if ($taskTitle === '') {
            $taskTitle = '深度专注训练';
        }

        $exp       = max(5, (int) round($duration * 1.2));
        $gold      = max(3, (int) round($duration * 0.8));
        $ap        = min(30, max(5, (int) round($duration * 0.6)));
        $attrDelta = max(1, (int) floor($duration / 15));

        Db::startTrans();
        try {
            $focusId = (int) Db::name('life_focus')->insertGetId([
                'admin_id'     => $adminId,
                'quest_id'     => $questId,
                'task_title'   => mb_substr($taskTitle, 0, 140),
                'attr_key'     => $attrKey,
                'duration_min' => $duration,
                'reward_exp'   => $exp,
                'reward_gold'  => $gold,
                'focus_date'   => date('Y-m-d'),
                'create_time'  => date('Y-m-d H:i:s'),
            ]);

            $res = self::applyDelta($adminId, [
                'exp'        => $exp,
                'gold'       => $gold,
                'ap'         => $ap,
                'attr_key'   => $attrKey,
                'attr_delta' => $attrDelta,
            ], '怀表专注结算', "{$taskTitle} ({$duration} 分钟)");

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            throw $e;
        }

        return array_merge($res, [
            'focus_id'   => $focusId,
            'exp_delta'  => $exp,
            'gold_delta' => $gold,
            'ap_delta'   => $ap,
            'attr_name'  => self::ATTR_META[$attrKey]['name'],
            'attr_delta' => $attrDelta,
        ]);
    }

    /**
     * 达成主线战役并一次性发放高额星钻与经验
     */
    public static function completeGoal(int $adminId, int $goalId): array
    {
        $goal = Db::name('life_goal')
            ->where('id', $goalId)
            ->where('admin_id', $adminId)
            ->find();
        if (!$goal) {
            throw new \RuntimeException('主线战役不存在');
        }
        if ((int) $goal['status'] === 2) {
            throw new \RuntimeException('该主线战役已经达成结项');
        }

        Db::startTrans();
        try {
            Db::name('life_goal')->where('id', $goalId)->update([
                'progress'       => 100,
                'status'         => 2,
                'completed_time' => date('Y-m-d H:i:s'),
                'update_time'    => date('Y-m-d H:i:s'),
            ]);

            $res = self::applyDelta($adminId, [
                'exp'        => (int) $goal['reward_exp'],
                'gold'       => (int) $goal['reward_gold'],
                'gems'       => (int) $goal['reward_gems'],
                'ap'         => 30,
                'attr_key'   => (string) $goal['attr_key'],
                'attr_delta' => 8,
            ], '达成主线战役', (string) $goal['title']);

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            throw $e;
        }

        return array_merge($res, ['goal' => $goal]);
    }

    /**
     * 按关联委托自动重算主线战役进度
     */
    public static function recalcGoalProgress(int $goalId): void
    {
        $goal = Db::name('life_goal')->where('id', $goalId)->find();
        if (!$goal || (int) $goal['status'] === 2) {
            return;
        }
        $linked = Db::name('life_quest')
            ->where('goal_id', $goalId)
            ->whereIn('quest_type', ['main', 'side'])
            ->where('status', '>', 0)
            ->select()
            ->toArray();

        if (empty($linked)) {
            return;
        }
        $done = 0;
        foreach ($linked as $q) {
            if ((int) $q['status'] === 2) {
                $done++;
            }
        }
        $pct = (int) min(99, round(($done / count($linked)) * 100));
        Db::name('life_goal')->where('id', $goalId)->update([
            'progress'    => $pct,
            'update_time' => date('Y-m-d H:i:s'),
        ]);
    }

    /**
     * 动态计算 8 枚复古黄铜成就徽章
     */
    public static function getAchievements(int $adminId, array $profile): array
    {
        $questDone  = (int) Db::name('life_quest_log')->where('admin_id', $adminId)->where('action', 'complete')->count();
        $focusMin   = (int) Db::name('life_focus')->where('admin_id', $adminId)->sum('duration_min');
        $diaryCount = (int) Db::name('life_diary')->where('admin_id', $adminId)->count();
        $bagCount   = (int) Db::name('life_bag')->where('admin_id', $adminId)->count();
        $goalDone   = (int) Db::name('life_goal')->where('admin_id', $adminId)->where('status', 2)->count();
        $minAttr    = min(
            (int) $profile['attr_int'],
            (int) $profile['attr_vit'],
            (int) $profile['attr_wealth'],
            (int) $profile['attr_cha'],
            (int) $profile['attr_will']
        );

        return [
            [
                'code'     => 'first_step',
                'name'     => '星盘启程',
                'desc'     => '激活个人档案室并开启人生 RPG 之旅',
                'unlocked' => true,
                'progress' => '1 / 1',
                'tier'     => 'brass',
            ],
            [
                'code'     => 'quest_hunter',
                'name'     => '委托猎手',
                'desc'     => '累计完成 5 次每日习惯或委托任务',
                'unlocked' => $questDone >= 5,
                'progress' => min(5, $questDone) . ' / 5',
                'tier'     => 'ochre',
            ],
            [
                'code'     => 'level_up',
                'name'     => '初露锋芒',
                'desc'     => '指挥官角色等级提升至 Lv.3',
                'unlocked' => (int) $profile['level'] >= 3,
                'progress' => 'Lv.' . $profile['level'] . ' / Lv.3',
                'tier'     => 'navy',
            ],
            [
                'code'     => 'focus_master',
                'name'     => '怀表行者',
                'desc'     => '使用复古专注钟累计深度专注满 60 分钟',
                'unlocked' => $focusMin >= 60,
                'progress' => min(60, $focusMin) . ' / 60 分钟',
                'tier'     => 'brass',
            ],
            [
                'code'     => 'shop_lover',
                'name'     => '懂得犒劳',
                'desc'     => '在奖励商城成功兑换至少 1 份现实犒劳',
                'unlocked' => $bagCount >= 1,
                'progress' => min(1, $bagCount) . ' / 1',
                'tier'     => 'ochre',
            ],
            [
                'code'     => 'chronicler',
                'name'     => '时光记录者',
                'desc'     => '累计撰写 3 篇每日时光手账与复盘',
                'unlocked' => $diaryCount >= 3,
                'progress' => min(3, $diaryCount) . ' / 3 篇',
                'tier'     => 'navy',
            ],
            [
                'code'     => 'campaign_victor',
                'name'     => '战役凯旋',
                'desc'     => '达成至少 1 项长期主线战役目标',
                'unlocked' => $goalDone >= 1,
                'progress' => min(1, $goalDone) . ' / 1',
                'tier'     => 'ochre',
            ],
            [
                'code'     => 'balanced_hero',
                'name'     => '五维均衡',
                'desc'     => '五维人生属性全部成长至 20 点以上',
                'unlocked' => $minAttr >= 20,
                'progress' => $minAttr . ' / 20',
                'tier'     => 'brass',
            ],
        ];
    }

    /**
     * 最近 84 天（12 周）每日活跃热力图数据
     */
    public static function getHeatmap(int $adminId, int $days = 84): array
    {
        $startDate = date('Y-m-d', strtotime('-' . ($days - 1) . ' days'));
        $counts = [];

        $questRows = Db::name('life_quest_log')
            ->where('admin_id', $adminId)
            ->where('action', 'complete')
            ->where('log_date', '>=', $startDate)
            ->field('log_date, COUNT(*) as cnt')
            ->group('log_date')
            ->select()
            ->toArray();
        foreach ($questRows as $r) {
            $d = (string) $r['log_date'];
            $counts[$d] = ($counts[$d] ?? 0) + (int) $r['cnt'];
        }

        $focusRows = Db::name('life_focus')
            ->where('admin_id', $adminId)
            ->where('focus_date', '>=', $startDate)
            ->field('focus_date, COUNT(*) as cnt')
            ->group('focus_date')
            ->select()
            ->toArray();
        foreach ($focusRows as $r) {
            $d = (string) $r['focus_date'];
            $counts[$d] = ($counts[$d] ?? 0) + (int) $r['cnt'];
        }

        $diaryDates = Db::name('life_diary')
            ->where('admin_id', $adminId)
            ->where('diary_date', '>=', $startDate)
            ->column('diary_date');
        foreach ($diaryDates as $d) {
            $counts[(string) $d] = ($counts[(string) $d] ?? 0) + 1;
        }

        $cells = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-{$i} days"));
            $c = (int) ($counts[$d] ?? 0);
            $lvl = $c === 0 ? 0 : ($c === 1 ? 1 : ($c <= 3 ? 2 : ($c <= 5 ? 3 : 4)));
            $cells[] = ['date' => $d, 'count' => $c, 'level' => $lvl];
        }

        return $cells;
    }
}
