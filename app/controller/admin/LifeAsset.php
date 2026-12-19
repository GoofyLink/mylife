<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 个人已有资产与装备仓库控制器（含自定义分类管理、估值汇总与日均使用成本）
 * Personal Assets & Equipment Vault controller (custom categories, valuation, daily cost)
 */
class LifeAsset extends BaseAdmin
{
    protected array $ruleMap = [
        'index'        => 'life/asset',
        'list'         => 'life/asset',
        'add'          => 'life/asset',
        'edit'         => 'life/asset',
        'del'          => 'life/asset',
        'savecategory' => 'life/asset',
        'delcategory'  => 'life/asset',
    ];

    private const ALLOWED_TONES    = ['brass', 'navy', 'ochre', 'sage', 'slate'];
    private const ALLOWED_RARITIES = ['common', 'rare', 'epic', 'legendary'];
    private const ALLOWED_STATUSES = ['using', 'idle', 'sold', 'retired'];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        $this->ensureDefaultCategories($adminId);

        return View::fetch('/life/asset', [
            'profile' => LifeService::ensureProfile($adminId),
        ]);
    }

    public function list(): Response
    {
        $adminId    = (int) $this->admin['id'];
        $this->ensureDefaultCategories($adminId);

        $categoryId = (string) $this->request->get('category_id', 'all');
        $status     = (string) $this->request->get('status', 'all');
        $keyword    = trim((string) $this->request->get('keyword', ''));

        $categories = Db::name('life_asset_category')
            ->where('admin_id', $adminId)
            ->order('weigh', 'desc')
            ->order('id', 'asc')
            ->select()
            ->toArray();

        $catMap = [];
        foreach ($categories as $c) {
            $catMap[(int) $c['id']] = $c;
        }

        // 先读取全部资产计算总览与分类占比
        $allAssets = Db::name('life_asset')
            ->where('admin_id', $adminId)
            ->order('id', 'desc')
            ->select()
            ->toArray();

        $todayTs       = strtotime(date('Y-m-d'));
        $totalValue    = 0.0;
        $totalPurchase = 0.0;
        $activeCount   = 0;
        $totalUnits    = 0;
        $dailyCostSum  = 0.0;
        $catStats      = [];

        foreach ($allAssets as &$item) {
            $qty      = max(1, (int) $item['quantity']);
            $buyPrice = (float) $item['purchase_price'];
            $curVal   = (float) $item['current_value'];
            $tBuy     = round($buyPrice * $qty, 2);
            $tVal     = round($curVal * $qty, 2);

            $daysOwned = 0;
            $dailyCost = 0.0;
            if (!empty($item['purchase_date'])) {
                $pTs = strtotime((string) $item['purchase_date']);
                if ($pTs !== false) {
                    $daysOwned = max(1, (int) floor(($todayTs - $pTs) / 86400) + 1);
                    $dailyCost = round($tBuy / $daysOwned, 2);
                }
            }

            $cid = (int) $item['category_id'];
            $cat = $catMap[$cid] ?? null;
            $item['category_name']  = $cat ? (string) $cat['name'] : '未分类';
            $item['category_tone']  = $cat ? (string) $cat['tone'] : 'slate';
            $item['total_purchase'] = $tBuy;
            $item['total_value']    = $tVal;
            $item['days_owned']     = $daysOwned;
            $item['daily_cost']     = $dailyCost;

            $isHeld = in_array((string) $item['status'], ['using', 'idle'], true);
            if ($isHeld) {
                $totalValue    += $tVal;
                $totalPurchase += $tBuy;
                $totalUnits    += $qty;
                if ((string) $item['status'] === 'using') {
                    $activeCount++;
                    $dailyCostSum += $dailyCost;
                }
                if (!isset($catStats[$cid])) {
                    $catStats[$cid] = ['count' => 0, 'value' => 0.0];
                }
                $catStats[$cid]['count']++;
                $catStats[$cid]['value'] += $tVal;
            }
        }
        unset($item);

        // 统计各分类项数与金额占比
        $allCatCounts = [];
        foreach ($allAssets as $a) {
            $cid = (int) $a['category_id'];
            $allCatCounts[$cid] = ($allCatCounts[$cid] ?? 0) + 1;
        }
        foreach ($categories as &$c) {
            $cid = (int) $c['id'];
            $val = round((float) ($catStats[$cid]['value'] ?? 0.0), 2);
            $c['item_count']  = (int) ($allCatCounts[$cid] ?? 0);
            $c['held_count']  = (int) ($catStats[$cid]['count'] ?? 0);
            $c['total_value'] = $val;
            $c['pct']         = $totalValue > 0 ? round(($val / $totalValue) * 100, 1) : 0;
        }
        unset($c);

        // 按筛选条件过滤列表
        $rows = array_values(array_filter($allAssets, static function (array $row) use ($categoryId, $status, $keyword): bool {
            if ($categoryId !== 'all' && (int) $row['category_id'] !== (int) $categoryId) {
                return false;
            }
            if ($status !== 'all' && (string) $row['status'] !== $status) {
                return false;
            }
            if ($keyword !== '') {
                $haystack = strtolower($row['name'] . ' ' . $row['location'] . ' ' . $row['remark'] . ' ' . $row['category_name']);
                if (!str_contains($haystack, strtolower($keyword))) {
                    return false;
                }
            }
            return true;
        }));

        return $this->success('ok', [
            'categories' => $categories,
            'rows'       => $rows,
            'total_all'  => count($allAssets),
            'summary'    => [
                'total_value'    => round($totalValue, 2),
                'total_purchase' => round($totalPurchase, 2),
                'active_count'   => $activeCount,
                'total_units'    => $totalUnits,
                'daily_cost_sum' => round($dailyCostSum, 2),
                'category_count' => count($categories),
            ],
        ]);
    }

    public function add(): Response
    {
        $adminId = (int) $this->admin['id'];
        $data = $this->validateAssetInput($adminId);
        if (is_string($data)) {
            return $this->error($data);
        }

        $now = date('Y-m-d H:i:s');
        $data['admin_id']    = $adminId;
        $data['create_time'] = $now;
        $data['update_time'] = $now;

        $newId = (int) Db::name('life_asset')->insertGetId($data);
        AuthService::recordLog('登记个人资产', ['id' => $newId, 'name' => $data['name'], 'value' => $data['current_value']]);
        return $this->success('资产已入库登记', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $row     = Db::name('life_asset')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('资产记录不存在');
        }

        $data = $this->validateAssetInput($adminId);
        if (is_string($data)) {
            return $this->error($data);
        }

        $data['update_time'] = date('Y-m-d H:i:s');
        Db::name('life_asset')->where('id', $id)->update($data);
        AuthService::recordLog('编辑个人资产', ['id' => $id, 'name' => $data['name'], 'status' => $data['status']]);
        return $this->success('资产档案已更新');
    }

    public function del(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $row     = Db::name('life_asset')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('资产记录不存在');
        }

        Db::name('life_asset')->where('id', $id)->delete();
        AuthService::recordLog('移除个人资产', ['id' => $id, 'name' => $row['name']]);
        return $this->success('资产已移出仓库');
    }

    public function saveCategory(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $name    = trim((string) $this->request->post('name', ''));
        $enLabel = strtoupper(trim((string) $this->request->post('en_label', '')));
        $tone    = (string) $this->request->post('tone', 'brass');
        $weigh   = (int) $this->request->post('weigh', 50);

        if ($name === '') {
            return $this->error('分类名称不能为空');
        }
        if (!in_array($tone, self::ALLOWED_TONES, true)) {
            $tone = 'brass';
        }
        if ($enLabel === '') {
            $enLabel = 'CUSTOM';
        }

        $now = date('Y-m-d H:i:s');
        if ($id > 0) {
            $exists = Db::name('life_asset_category')->where('id', $id)->where('admin_id', $adminId)->find();
            if (!$exists) {
                return $this->error('资产分类不存在');
            }
            Db::name('life_asset_category')->where('id', $id)->update([
                'name'        => mb_substr($name, 0, 60),
                'en_label'    => mb_substr($enLabel, 0, 40),
                'tone'        => $tone,
                'weigh'       => $weigh,
                'update_time' => $now,
            ]);
            AuthService::recordLog('编辑资产分类', ['id' => $id, 'name' => $name]);
            return $this->success('分类已更新', ['id' => $id]);
        }

        $dup = Db::name('life_asset_category')->where('admin_id', $adminId)->where('name', $name)->find();
        if ($dup) {
            return $this->error('已存在同名资产分类');
        }

        $newId = (int) Db::name('life_asset_category')->insertGetId([
            'admin_id'    => $adminId,
            'name'        => mb_substr($name, 0, 60),
            'en_label'    => mb_substr($enLabel, 0, 40),
            'tone'        => $tone,
            'weigh'       => $weigh,
            'create_time' => $now,
            'update_time' => $now,
        ]);

        AuthService::recordLog('新增资产分类', ['id' => $newId, 'name' => $name]);
        return $this->success('新分类已创建', ['id' => $newId]);
    }

    public function delCategory(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $row     = Db::name('life_asset_category')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$row) {
            return $this->error('资产分类不存在');
        }

        $count = (int) Db::name('life_asset')->where('admin_id', $adminId)->where('category_id', $id)->count();
        if ($count > 0) {
            return $this->error("该分类下还有 {$count} 件物品，请先将物品移至其他分类后再删除");
        }

        Db::name('life_asset_category')->where('id', $id)->delete();
        AuthService::recordLog('删除资产分类', ['id' => $id, 'name' => $row['name']]);
        return $this->success('分类已删除');
    }

    private function validateAssetInput(int $adminId): array|string
    {
        $name          = trim((string) $this->request->post('name', ''));
        $categoryId    = max(0, (int) $this->request->post('category_id', 0));
        $rarity        = (string) $this->request->post('rarity', 'rare');
        $purchasePrice = max(0, (float) $this->request->post('purchase_price', 0));
        $rawCurVal     = $this->request->post('current_value', '');
        $currentValue  = ($rawCurVal === '' || $rawCurVal === null) ? $purchasePrice : max(0, (float) $rawCurVal);
        $quantity      = max(1, (int) $this->request->post('quantity', 1));
        $purchaseDate  = trim((string) $this->request->post('purchase_date', ''));
        $location      = trim((string) $this->request->post('location', ''));
        $status        = (string) $this->request->post('status', 'using');
        $remark        = trim((string) $this->request->post('remark', ''));

        if ($name === '') {
            return '物品名称不能为空';
        }
        if ($categoryId > 0) {
            $catOk = Db::name('life_asset_category')->where('id', $categoryId)->where('admin_id', $adminId)->find();
            if (!$catOk) {
                return '所选资产分类不存在';
            }
        }
        if (!in_array($rarity, self::ALLOWED_RARITIES, true)) {
            $rarity = 'rare';
        }
        if (!in_array($status, self::ALLOWED_STATUSES, true)) {
            $status = 'using';
        }
        if ($purchaseDate !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $purchaseDate)) {
            $purchaseDate = '';
        }

        return [
            'category_id'    => $categoryId,
            'name'           => mb_substr($name, 0, 120),
            'rarity'         => $rarity,
            'purchase_price' => round($purchasePrice, 2),
            'current_value'  => round($currentValue, 2),
            'quantity'       => $quantity,
            'purchase_date'  => $purchaseDate !== '' ? $purchaseDate : null,
            'location'       => mb_substr($location, 0, 100),
            'status'         => $status,
            'remark'         => mb_substr($remark, 0, 300),
        ];
    }

    private function ensureDefaultCategories(int $adminId): void
    {
        $exists = (int) Db::name('life_asset_category')->where('admin_id', $adminId)->count();
        if ($exists > 0) {
            return;
        }
        $now = date('Y-m-d H:i:s');
        $defaults = [
            ['name' => '房产与居住', 'en_label' => 'REAL ESTATE', 'tone' => 'ochre', 'weigh' => 100],
            ['name' => '电子数码',   'en_label' => 'ELECTRONICS', 'tone' => 'navy',  'weigh' => 90],
            ['name' => '生活用品',   'en_label' => 'DAILY LIVING','tone' => 'sage',  'weigh' => 80],
            ['name' => '出行交通',   'en_label' => 'VEHICLES',    'tone' => 'brass', 'weigh' => 70],
            ['name' => '穿搭配饰',   'en_label' => 'APPAREL',     'tone' => 'slate', 'weigh' => 60],
            ['name' => '藏品与金融', 'en_label' => 'TREASURE',    'tone' => 'brass', 'weigh' => 50],
        ];
        foreach ($defaults as &$d) {
            $d['admin_id']    = $adminId;
            $d['create_time'] = $now;
            $d['update_time'] = $now;
        }
        unset($d);
        Db::name('life_asset_category')->insertAll($defaults);
    }
}
