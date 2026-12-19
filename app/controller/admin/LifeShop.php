<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 自我奖励商城 & 道具背包控制器
 * Self-Reward Shop, Inventory Bag & Coin/Gem Ledger
 */
class LifeShop extends BaseAdmin
{
    protected array $ruleMap = [
        'index'  => 'life/shop',
        'list'   => 'life/shop',
        'add'    => 'life/shop',
        'edit'   => 'life/shop',
        'del'    => 'life/shop',
        'redeem' => 'life/shop',
        'usebag' => 'life/shop',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        return View::fetch('/life/shop', [
            'profile' => LifeService::ensureProfile($adminId),
        ]);
    }

    public function list(): Response
    {
        $adminId = (int) $this->admin['id'];
        $rewards = Db::name('life_reward')
            ->where('admin_id', $adminId)
            ->where('status', 1)
            ->order('weigh', 'desc')
            ->order('id', 'asc')
            ->select()
            ->toArray();

        $bag = Db::name('life_bag')
            ->where('admin_id', $adminId)
            ->order('status', 'asc')
            ->order('id', 'desc')
            ->limit(50)
            ->select()
            ->toArray();

        $ledger = Db::name('life_ledger')
            ->where('admin_id', $adminId)
            ->whereIn('currency', ['gold', 'gems'])
            ->order('id', 'desc')
            ->limit(30)
            ->select()
            ->toArray();

        return $this->success('ok', [
            'rewards' => $rewards,
            'bag'     => $bag,
            'ledger'  => $ledger,
            'profile' => LifeService::ensureProfile($adminId),
        ]);
    }

    public function add(): Response
    {
        $adminId     = (int) $this->admin['id'];
        $title       = trim((string) $this->request->post('title', ''));
        $description = trim((string) $this->request->post('description', ''));
        $category    = trim((string) $this->request->post('category', '日常犒劳'));
        $costType    = (string) $this->request->post('cost_type', 'gold') === 'gems' ? 'gems' : 'gold';
        $costAmount  = max(1, (int) $this->request->post('cost_amount', 60));
        $limitType   = (string) $this->request->post('limit_type', 'unlimited');
        if (!in_array($limitType, ['unlimited', 'daily', 'weekly', 'once'], true)) {
            $limitType = 'unlimited';
        }

        if ($title === '') {
            return $this->error('奖励名称不能为空');
        }

        $now = date('Y-m-d H:i:s');
        $newId = (int) Db::name('life_reward')->insertGetId([
            'admin_id'    => $adminId,
            'title'       => $title,
            'description' => $description,
            'category'    => $category !== '' ? $category : '日常犒劳',
            'cost_type'   => $costType,
            'cost_amount' => $costAmount,
            'limit_type'  => $limitType,
            'status'      => 1,
            'weigh'       => 50,
            'create_time' => $now,
            'update_time' => $now,
        ]);

        AuthService::recordLog('上架商城奖励', ['id' => $newId, 'title' => $title, 'cost' => "{$costAmount} {$costType}"]);
        return $this->success('新奖励已上架商城', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $adminId     = (int) $this->admin['id'];
        $id          = (int) $this->request->post('id', 0);
        $title       = trim((string) $this->request->post('title', ''));
        $description = trim((string) $this->request->post('description', ''));
        $category    = trim((string) $this->request->post('category', '日常犒劳'));
        $costType    = (string) $this->request->post('cost_type', 'gold') === 'gems' ? 'gems' : 'gold';
        $costAmount  = max(1, (int) $this->request->post('cost_amount', 60));
        $limitType   = (string) $this->request->post('limit_type', 'unlimited');

        $row = Db::name('life_reward')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('奖励商品不存在');
        }
        if ($title === '') {
            return $this->error('奖励名称不能为空');
        }

        Db::name('life_reward')->where('id', $id)->update([
            'title'       => $title,
            'description' => $description,
            'category'    => $category !== '' ? $category : '日常犒劳',
            'cost_type'   => $costType,
            'cost_amount' => $costAmount,
            'limit_type'  => in_array($limitType, ['unlimited', 'daily', 'weekly', 'once'], true) ? $limitType : 'unlimited',
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('编辑商城奖励', ['id' => $id, 'title' => $title]);
        return $this->success('奖励商品已更新');
    }

    public function del(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $row     = Db::name('life_reward')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('奖励商品不存在');
        }
        Db::name('life_reward')->where('id', $id)->delete();
        AuthService::recordLog('下架删除奖励', ['id' => $id, 'title' => $row['title']]);
        return $this->success('商品已删除');
    }

    public function redeem(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        try {
            $res = LifeService::redeemReward($adminId, $id);
            $unit = $res['cost_type'] === 'gems' ? '星钻' : '金币';
            AuthService::recordLog('兑换商城奖励', ['reward_id' => $id, 'title' => $res['reward_title'], 'cost' => "{$res['cost_amount']} {$unit}"]);
            return $this->success("兑换成功！「{$res['reward_title']}」已放入我的背包", $res);
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }

    public function useBag(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        try {
            $res = LifeService::useBagItem($adminId, $id);
            AuthService::recordLog('核销背包奖励', ['bag_id' => $id, 'title' => $res['reward_title']]);
            return $this->success("已核销「{$res['reward_title']}」，尽情享受你的胜利果实吧！", $res);
        } catch (\Throwable $e) {
            return $this->error($e->getMessage());
        }
    }
}
