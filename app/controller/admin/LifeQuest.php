<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 委托大厅控制器：每日日常、主线/支线任务、坏习惯警示与每日活跃宝箱
 * Quest Hall controller: daily habits, main/side quests, penalties, and daily AP chests
 */
class LifeQuest extends BaseAdmin
{
    protected array $ruleMap = [
        'index'    => 'life/quest',
        'list'     => 'life/quest',
        'add'      => 'life/quest',
        'edit'     => 'life/quest',
        'del'      => 'life/quest',
        'complete' => 'life/quest',
        'undo'     => 'life/quest',
        'chest'    => 'life/quest',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        $profile = LifeService::ensureProfile($adminId);
        $goals   = Db::name('life_goal')
            ->where('admin_id', $adminId)
            ->where('status', 1)
            ->order('id', 'asc')
            ->select()
            ->toArray();

        return View::fetch('/life/quest', [
            'profile'  => $profile,
            'goals'    => $goals,
            'attrMeta' => LifeService::ATTR_META,
        ]);
    }

    public function list(): Response
    {
        $adminId = (int) $this->admin['id'];
        $type    = (string) $this->request->get('type', 'daily');
        $keyword = trim((string) $this->request->get('keyword', ''));
        $today   = date('Y-m-d');

        $query = Db::name('life_quest')
            ->where('admin_id', $adminId)
            ->where('status', '>', 0);

        if (in_array($type, ['daily', 'main', 'side', 'debuff'], true)) {
            $query->where('quest_type', $type);
        }
        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->whereLike('title', "%{$keyword}%")
                  ->whereOr('remark', 'like', "%{$keyword}%");
            });
        }

        $rows = $query->order('status', 'asc')
            ->order('weigh', 'desc')
            ->order('id', 'desc')
            ->select()
            ->toArray();

        $goalNames = Db::name('life_goal')->where('admin_id', $adminId)->column('title', 'id');

        foreach ($rows as &$r) {
            $attrKey = (string) $r['attr_key'];
            $r['attr_name']  = LifeService::ATTR_META[$attrKey]['name'] ?? $attrKey;
            $r['attr_en']    = LifeService::ATTR_META[$attrKey]['en'] ?? strtoupper($attrKey);
            $r['goal_title'] = (int) $r['goal_id'] > 0 ? ($goalNames[$r['goal_id']] ?? '') : '';
            $r['done_today'] = ($r['quest_type'] === 'daily' && (string) ($r['last_done_date'] ?? '') === $today)
                || (($r['quest_type'] === 'main' || $r['quest_type'] === 'side') && (int) $r['status'] === 2);
        }
        unset($r);

        $allActive = Db::name('life_quest')->where('admin_id', $adminId)->where('status', '>', 0)->select()->toArray();
        $counts = ['all' => count($allActive), 'daily' => 0, 'main' => 0, 'side' => 0, 'debuff' => 0];
        foreach ($allActive as $q) {
            $k = (string) $q['quest_type'];
            if (isset($counts[$k])) {
                $counts[$k]++;
            }
        }

        return $this->success('ok', [
            'rows'    => $rows,
            'counts'  => $counts,
            'profile' => LifeService::ensureProfile($adminId),
        ]);
    }

    public function add(): Response
    {
        $adminId    = (int) $this->admin['id'];
        $questType  = (string) $this->request->post('quest_type', 'daily');
        $title      = trim((string) $this->request->post('title', ''));
        $remark     = trim((string) $this->request->post('remark', ''));
        $attrKey    = (string) $this->request->post('attr_key', 'will');
        $goalId     = max(0, (int) $this->request->post('goal_id', 0));
        $difficulty = max(1, min(5, (int) $this->request->post('difficulty', 2)));
        $rewardExp  = (int) $this->request->post('reward_exp', 30);
        $rewardGold = (int) $this->request->post('reward_gold', 20);
        $rewardAp   = max(0, min(100, (int) $this->request->post('reward_ap', 20)));
        $attrDelta  = (int) $this->request->post('attr_delta', 2);
        $dueDate    = trim((string) $this->request->post('due_date', ''));
        $weigh      = (int) $this->request->post('weigh', 50);

        if ($title === '') {
            return $this->error('委托标题不能为空');
        }
        if (!in_array($questType, ['daily', 'main', 'side', 'debuff'], true)) {
            $questType = 'daily';
        }
        if (!isset(LifeService::ATTR_META[$attrKey])) {
            $attrKey = 'will';
        }
        if ($questType === 'debuff') {
            $rewardExp  = 0;
            $rewardGold = -abs($rewardGold ?: 30);
            $rewardAp   = 0;
            $attrDelta  = -abs($attrDelta ?: 2);
        }

        $now = date('Y-m-d H:i:s');
        $newId = (int) Db::name('life_quest')->insertGetId([
            'admin_id'    => $adminId,
            'goal_id'     => $goalId,
            'quest_type'  => $questType,
            'title'       => $title,
            'remark'      => $remark,
            'attr_key'    => $attrKey,
            'difficulty'  => $difficulty,
            'reward_exp'  => $rewardExp,
            'reward_gold' => $rewardGold,
            'reward_ap'   => $rewardAp,
            'attr_delta'  => $attrDelta,
            'due_date'    => $dueDate !== '' ? $dueDate : null,
            'status'      => 1,
            'weigh'       => $weigh,
            'create_time' => $now,
            'update_time' => $now,
        ]);

        if ($goalId > 0) {
            LifeService::recalcGoalProgress($goalId);
        }

        AuthService::recordLog('创建人生委托', ['id' => $newId, 'title' => $title, 'type' => $questType]);
        return $this->success('新委托已发布至大厅', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $adminId    = (int) $this->admin['id'];
        $id         = (int) $this->request->post('id', 0);
        $questType  = (string) $this->request->post('quest_type', 'daily');
        $title      = trim((string) $this->request->post('title', ''));
        $remark     = trim((string) $this->request->post('remark', ''));
        $attrKey    = (string) $this->request->post('attr_key', 'will');
        $goalId     = max(0, (int) $this->request->post('goal_id', 0));
        $difficulty = max(1, min(5, (int) $this->request->post('difficulty', 2)));
        $rewardExp  = (int) $this->request->post('reward_exp', 30);
        $rewardGold = (int) $this->request->post('reward_gold', 20);
        $rewardAp   = max(0, min(100, (int) $this->request->post('reward_ap', 20)));
        $attrDelta  = (int) $this->request->post('attr_delta', 2);
        $dueDate    = trim((string) $this->request->post('due_date', ''));
        $weigh      = (int) $this->request->post('weigh', 50);

        $row = Db::name('life_quest')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('委托不存在');
        }
        if ($title === '') {
            return $this->error('委托标题不能为空');
        }
        if (!in_array($questType, ['daily', 'main', 'side', 'debuff'], true)) {
            $questType = (string) $row['quest_type'];
        }
        if (!isset(LifeService::ATTR_META[$attrKey])) {
            $attrKey = (string) $row['attr_key'];
        }
        if ($questType === 'debuff') {
            $rewardExp  = 0;
            $rewardGold = -abs($rewardGold ?: 30);
            $rewardAp   = 0;
            $attrDelta  = -abs($attrDelta ?: 2);
        }

        Db::name('life_quest')->where('id', $id)->update([
            'goal_id'     => $goalId,
            'quest_type'  => $questType,
            'title'       => $title,
            'remark'      => $remark,
            'attr_key'    => $attrKey,
            'difficulty'  => $difficulty,
            'reward_exp'  => $rewardExp,
            'reward_gold' => $rewardGold,
            'reward_ap'   => $rewardAp,
            'attr_delta'  => $attrDelta,
            'due_date'    => $dueDate !== '' ? $dueDate : null,
            'weigh'       => $weigh,
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('编辑人生委托', ['id' => $id, 'title' => $title]);
        return $this->success('委托内容已更新');
    }

    public function del(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $row     = Db::name('life_quest')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('委托不存在');
        }

        Db::name('life_quest')->where('id', $id)->delete();
        if ((int) $row['goal_id'] > 0) {
            LifeService::recalcGoalProgress((int) $row['goal_id']);
        }
        AuthService::recordLog('删除人生委托', ['id' => $id, 'title' => $row['title']]);
        return $this->success('委托已移除');
    }

    public function complete(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        try {
            $res = LifeService::completeQuest($adminId, $id);
            AuthService::recordLog($res['quest_type'] === 'debuff' ? '记录坏习惯警示' : '完成委托领奖', ['quest_id' => $id, 'exp' => $res['exp_delta'], 'gold' => $res['gold_delta']]);
            return $this->success(
                $res['quest_type'] === 'debuff'
                    ? "已记录警示：金币 {$res['gold_delta']}，{$res['attr_name']} {$res['attr_delta']}"
                    : "委托达成！+{$res['exp_delta']} EXP · +{$res['gold_delta']} 金币 · {$res['attr_name']} +{$res['attr_delta']}",
                $res
            );
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }

    public function undo(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        try {
            $res = LifeService::undoQuest($adminId, $id);
            AuthService::recordLog('撤回委托打卡', ['quest_id' => $id]);
            return $this->success('已撤回该条打卡并回退奖励', $res);
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }

    public function chest(): Response
    {
        $adminId = (int) $this->admin['id'];
        $tier    = (int) $this->request->post('tier', 0);
        try {
            $res = LifeService::claimDailyChest($adminId, $tier);
            $c   = $res['chest'];
            AuthService::recordLog('开启每日活跃宝箱', ['tier' => $tier, 'gold' => $c['gold'], 'gems' => $c['gems']]);
            $gemText = $c['gems'] > 0 ? " · +{$c['gems']} 星钻" : '';
            return $this->success("已开启{$c['name']}！+{$c['gold']} 金币 · +{$c['exp']} EXP{$gemText}", $res);
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }
}
