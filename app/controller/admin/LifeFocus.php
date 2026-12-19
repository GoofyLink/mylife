<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 复古怀表番茄专注钟 & 每日时光手账控制器
 * Vintage Chronometer Pomodoro Focus & Chronicle Daily Diary
 */
class LifeFocus extends BaseAdmin
{
    protected array $ruleMap = [
        'index'         => 'life/focus',
        'data'          => 'life/focus',
        'completefocus' => 'life/focus',
        'savediary'     => 'life/focus',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        $quests  = Db::name('life_quest')
            ->where('admin_id', $adminId)
            ->whereIn('quest_type', ['daily', 'main', 'side'])
            ->where('status', 1)
            ->order('weigh', 'desc')
            ->select()
            ->toArray();

        return View::fetch('/life/focus', [
            'profile'  => LifeService::ensureProfile($adminId),
            'quests'   => $quests,
            'attrMeta' => LifeService::ATTR_META,
            'today'    => date('Y-m-d'),
        ]);
    }

    public function data(): Response
    {
        $adminId = (int) $this->admin['id'];
        $today   = date('Y-m-d');

        $todayDiary = Db::name('life_diary')
            ->where('admin_id', $adminId)
            ->where('diary_date', $today)
            ->find();

        $diaries = Db::name('life_diary')
            ->where('admin_id', $adminId)
            ->order('diary_date', 'desc')
            ->limit(14)
            ->select()
            ->toArray();

        $focusLogs = Db::name('life_focus')
            ->where('admin_id', $adminId)
            ->order('id', 'desc')
            ->limit(12)
            ->select()
            ->toArray();
        foreach ($focusLogs as &$f) {
            $k = (string) $f['attr_key'];
            $f['attr_name'] = LifeService::ATTR_META[$k]['name'] ?? $k;
        }
        unset($f);

        $todayFocusMin = (int) Db::name('life_focus')->where('admin_id', $adminId)->where('focus_date', $today)->sum('duration_min');
        $totalFocusMin = (int) Db::name('life_focus')->where('admin_id', $adminId)->sum('duration_min');

        return $this->success('ok', [
            'profile'         => LifeService::ensureProfile($adminId),
            'today_diary'     => $todayDiary,
            'diaries'         => $diaries,
            'focus_logs'      => $focusLogs,
            'today_focus_min' => $todayFocusMin,
            'total_focus_min' => $totalFocusMin,
            'heatmap'         => LifeService::getHeatmap($adminId, 84),
        ]);
    }

    public function completeFocus(): Response
    {
        $adminId     = (int) $this->admin['id'];
        $durationMin = (int) $this->request->post('duration_min', 25);
        $taskTitle   = trim((string) $this->request->post('task_title', '深度专注训练'));
        $attrKey     = (string) $this->request->post('attr_key', 'will');
        $questId     = max(0, (int) $this->request->post('quest_id', 0));

        try {
            $res = LifeService::completeFocus($adminId, $durationMin, $taskTitle, $attrKey, $questId);
            AuthService::recordLog('完成怀表专注', ['duration' => $durationMin, 'title' => $taskTitle, 'exp' => $res['exp_delta']]);
            return $this->success(
                "专注完成 ({$durationMin} 分钟)！+{$res['exp_delta']} EXP · +{$res['gold_delta']} 金币 · {$res['attr_name']} +{$res['attr_delta']}",
                $res
            );
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }

    public function saveDiary(): Response
    {
        $adminId    = (int) $this->admin['id'];
        $diaryDate  = trim((string) $this->request->post('diary_date', date('Y-m-d')));
        $mood       = max(1, min(5, (int) $this->request->post('mood', 4)));
        $energy     = max(1, min(5, (int) $this->request->post('energy', 4)));
        $wins       = trim((string) $this->request->post('wins', ''));
        $reflection = trim((string) $this->request->post('reflection', ''));

        if ($wins === '' && $reflection === '') {
            return $this->error('请至少写下一件成就小事或复盘感悟');
        }
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $diaryDate)) {
            $diaryDate = date('Y-m-d');
        }

        $exists = Db::name('life_diary')
            ->where('admin_id', $adminId)
            ->where('diary_date', $diaryDate)
            ->find();

        $now = date('Y-m-d H:i:s');
        $rewardResult = null;
        if ($exists) {
            Db::name('life_diary')->where('id', $exists['id'])->update([
                'mood'        => $mood,
                'energy'      => $energy,
                'wins'        => $wins,
                'reflection'  => $reflection,
                'update_time' => $now,
            ]);
            $msg = '时光手账已更新归档';
        } else {
            Db::name('life_diary')->insert([
                'admin_id'    => $adminId,
                'diary_date'  => $diaryDate,
                'mood'        => $mood,
                'energy'      => $energy,
                'wins'        => $wins,
                'reflection'  => $reflection,
                'create_time' => $now,
                'update_time' => $now,
            ]);
            $rewardResult = LifeService::applyDelta($adminId, [
                'exp'        => 25,
                'gold'       => 15,
                'ap'         => 15,
                'attr_key'   => 'will',
                'attr_delta' => 1,
            ], '每日手账复盘', "归档 {$diaryDate} 时光手账");
            $msg = '时光手账归档成功！奖励 +25 EXP · +15 金币 · 意志 +1';
        }

        AuthService::recordLog('保存时光手账', ['date' => $diaryDate, 'mood' => $mood, 'energy' => $energy]);
        return $this->success($msg, [
            'leveled_up' => $rewardResult['leveled_up'] ?? false,
            'new_level'  => $rewardResult['new_level'] ?? null,
            'profile'    => LifeService::ensureProfile($adminId),
        ]);
    }
}
