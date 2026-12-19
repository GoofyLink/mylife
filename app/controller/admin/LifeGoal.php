<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 主线战役（长期目标 / OKR）控制器
 * Long-term Main Campaigns / Goals controller
 */
class LifeGoal extends BaseAdmin
{
    protected array $ruleMap = [
        'index'    => 'life/goal',
        'list'     => 'life/goal',
        'add'      => 'life/goal',
        'edit'     => 'life/goal',
        'del'      => 'life/goal',
        'complete' => 'life/goal',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        return View::fetch('/life/goal', [
            'profile'  => LifeService::ensureProfile($adminId),
            'attrMeta' => LifeService::ATTR_META,
        ]);
    }

    public function list(): Response
    {
        $adminId = (int) $this->admin['id'];
        $status  = (string) $this->request->get('status', 'all');

        $query = Db::name('life_goal')->where('admin_id', $adminId);
        if ($status === '1' || $status === '2') {
            $query->where('status', (int) $status);
        }

        $rows = $query->order('status', 'asc')->order('id', 'desc')->select()->toArray();
        foreach ($rows as &$r) {
            $attrKey = (string) $r['attr_key'];
            $r['attr_name']   = LifeService::ATTR_META[$attrKey]['name'] ?? $attrKey;
            $r['quest_total'] = (int) Db::name('life_quest')->where('admin_id', $adminId)->where('goal_id', $r['id'])->where('status', '>', 0)->count();
            $r['quest_done']  = (int) Db::name('life_quest')->where('admin_id', $adminId)->where('goal_id', $r['id'])->where('status', 2)->count();
            $r['days_left']   = !empty($r['deadline']) ? (int) ceil((strtotime((string) $r['deadline'] . ' 23:59:59') - time()) / 86400) : null;
        }
        unset($r);

        return $this->success('ok', [
            'rows'    => $rows,
            'profile' => LifeService::ensureProfile($adminId),
        ]);
    }

    public function add(): Response
    {
        $adminId     = (int) $this->admin['id'];
        $title       = trim((string) $this->request->post('title', ''));
        $description = trim((string) $this->request->post('description', ''));
        $attrKey     = (string) $this->request->post('attr_key', 'int');
        $deadline    = trim((string) $this->request->post('deadline', ''));
        $rewardExp   = max(10, (int) $this->request->post('reward_exp', 300));
        $rewardGold  = max(10, (int) $this->request->post('reward_gold', 200));
        $rewardGems  = max(1, (int) $this->request->post('reward_gems', 5));
        $progress    = max(0, min(99, (int) $this->request->post('progress', 0)));

        if ($title === '') {
            return $this->error('主线战役名称不能为空');
        }
        if (!isset(LifeService::ATTR_META[$attrKey])) {
            $attrKey = 'int';
        }

        $now = date('Y-m-d H:i:s');
        $newId = (int) Db::name('life_goal')->insertGetId([
            'admin_id'    => $adminId,
            'title'       => $title,
            'description' => $description,
            'attr_key'    => $attrKey,
            'deadline'    => $deadline !== '' ? $deadline : null,
            'reward_exp'  => $rewardExp,
            'reward_gold' => $rewardGold,
            'reward_gems' => $rewardGems,
            'progress'    => $progress,
            'status'      => 1,
            'create_time' => $now,
            'update_time' => $now,
        ]);

        AuthService::recordLog('创建主线战役', ['id' => $newId, 'title' => $title]);
        return $this->success('主线战役已开启', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $adminId     = (int) $this->admin['id'];
        $id          = (int) $this->request->post('id', 0);
        $title       = trim((string) $this->request->post('title', ''));
        $description = trim((string) $this->request->post('description', ''));
        $attrKey     = (string) $this->request->post('attr_key', 'int');
        $deadline    = trim((string) $this->request->post('deadline', ''));
        $rewardExp   = max(10, (int) $this->request->post('reward_exp', 300));
        $rewardGold  = max(10, (int) $this->request->post('reward_gold', 200));
        $rewardGems  = max(1, (int) $this->request->post('reward_gems', 5));
        $progress    = max(0, min(100, (int) $this->request->post('progress', 0)));

        $row = Db::name('life_goal')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('主线战役不存在');
        }
        if ($title === '') {
            return $this->error('主线战役名称不能为空');
        }

        Db::name('life_goal')->where('id', $id)->update([
            'title'       => $title,
            'description' => $description,
            'attr_key'    => isset(LifeService::ATTR_META[$attrKey]) ? $attrKey : $row['attr_key'],
            'deadline'    => $deadline !== '' ? $deadline : null,
            'reward_exp'  => $rewardExp,
            'reward_gold' => $rewardGold,
            'reward_gems' => $rewardGems,
            'progress'    => (int) $row['status'] === 2 ? 100 : min(99, $progress),
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('更新主线战役', ['id' => $id, 'title' => $title, 'progress' => $progress]);
        return $this->success('主线战役已更新');
    }

    public function del(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $row     = Db::name('life_goal')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('主线战役不存在');
        }

        Db::name('life_goal')->where('id', $id)->delete();
        Db::name('life_quest')->where('admin_id', $adminId)->where('goal_id', $id)->update(['goal_id' => 0]);
        AuthService::recordLog('删除主线战役', ['id' => $id, 'title' => $row['title']]);
        return $this->success('主线战役已删除');
    }

    public function complete(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        try {
            $res = LifeService::completeGoal($adminId, $id);
            $g   = $res['goal'];
            AuthService::recordLog('达成主线战役', ['goal_id' => $id, 'title' => $g['title']]);
            return $this->success("战役凯旋！获得 +{$g['reward_exp']} EXP · +{$g['reward_gold']} 金币 · +{$g['reward_gems']} 星钻！", $res);
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }
}
