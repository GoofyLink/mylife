<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 羁绊星环 / 人际与伴侣档案控制器
 * Bonds & Social Links controller: partner showcase, relationship circles,
 * custom avatar uploads, warmth decay & birthday/anniversary radar,
 * shared memories timeline, gift/favor money ledger, and Life RPG CHA rewards.
 */
class LifeBond extends BaseAdmin
{
    protected array $ruleMap = [
        'index'        => 'life/bond',
        'list'         => 'life/bond',
        'detail'       => 'life/bond',
        'add'          => 'life/bond',
        'edit'         => 'life/bond',
        'del'          => 'life/bond',
        'uploadavatar' => 'life/bond',
        'interact'     => 'life/bond',
        'dellog'       => 'life/bond',
        'ledger'       => 'life/bond',
    ];

    public const CIRCLE_META = [
        'partner' => ['key' => 'partner', 'name' => '挚爱伴侣', 'en' => 'PARTNER', 'tone' => 'ochre'],
        'friend'  => ['key' => 'friend',  'name' => '核心挚友', 'en' => 'CLOSE FRIEND', 'tone' => 'brass'],
        'family'  => ['key' => 'family',  'name' => '家人亲友', 'en' => 'FAMILY', 'tone' => 'sage'],
        'mentor'  => ['key' => 'mentor',  'name' => '导师贵人', 'en' => 'MENTOR', 'tone' => 'navy'],
        'peer'    => ['key' => 'peer',    'name' => '同好伙伴', 'en' => 'COMPANION', 'tone' => 'slate'],
    ];

    public const INTERACT_META = [
        'call'  => ['key' => 'call',  'label' => '通话问候', 'icon' => '📞', 'bond_exp' => 15, 'exp' => 12, 'gold' => 8,  'ap' => 5,  'cha' => 1],
        'meal'  => ['key' => 'meal',  'label' => '约饭小聚', 'icon' => '🍽', 'bond_exp' => 25, 'exp' => 18, 'gold' => 12, 'ap' => 8,  'cha' => 2],
        'gift'  => ['key' => 'gift',  'label' => '赠送心意', 'icon' => '🎁', 'bond_exp' => 35, 'exp' => 25, 'gold' => 15, 'ap' => 10, 'cha' => 2],
        'talk'  => ['key' => 'talk',  'label' => '深度长谈', 'icon' => '💬', 'bond_exp' => 30, 'exp' => 22, 'gold' => 14, 'ap' => 10, 'cha' => 2],
        'trip'  => ['key' => 'trip',  'label' => '一起出游', 'icon' => '✈', 'bond_exp' => 50, 'exp' => 35, 'gold' => 25, 'ap' => 15, 'cha' => 3],
        'favor' => ['key' => 'favor', 'label' => '人情相助', 'icon' => '🧧', 'bond_exp' => 25, 'exp' => 18, 'gold' => 12, 'ap' => 8,  'cha' => 2],
        'other' => ['key' => 'other', 'label' => '日常纪念', 'icon' => '✦',  'bond_exp' => 15, 'exp' => 10, 'gold' => 6,  'ap' => 5,  'cha' => 1],
    ];

    private const MAX_BOND_LEVEL = 10;

    private const ALLOWED_MIME_EXT = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
        'image/gif'  => 'gif',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];

        return View::fetch('/life/bond', [
            'profile' => LifeService::ensureProfile($adminId),
        ]);
    }

    public function list(): Response
    {
        $adminId = (int) $this->admin['id'];
        $circle  = trim((string) $this->request->get('circle', 'all'));
        $warmth  = trim((string) $this->request->get('warmth', 'all'));
        $keyword = trim((string) $this->request->get('keyword', ''));
        $status  = trim((string) $this->request->get('status', '1'));

        $allBonds = Db::name('life_bond')
            ->where('admin_id', $adminId)
            ->order('is_partner', 'desc')
            ->order('bond_level', 'desc')
            ->order('bond_exp', 'desc')
            ->order('id', 'asc')
            ->select()
            ->toArray();

        // 汇总每个人的互动次数与人情礼金往来统计
        $logAggRows = Db::name('life_bond_log')
            ->fieldRaw(
                "bond_id, COUNT(*) AS log_count, "
                . "SUM(CASE WHEN gift_direction = 'out' THEN gift_amount ELSE 0 END) AS gift_out_total, "
                . "SUM(CASE WHEN gift_direction = 'in' THEN gift_amount ELSE 0 END) AS gift_in_total, "
                . "SUM(CASE WHEN gift_direction = 'out' AND gift_amount > 0 THEN 1 ELSE 0 END) AS gift_out_count, "
                . "SUM(CASE WHEN gift_direction = 'in' AND gift_amount > 0 THEN 1 ELSE 0 END) AS gift_in_count"
            )
            ->where('admin_id', $adminId)
            ->group('bond_id')
            ->select()
            ->toArray();

        $aggMap = [];
        foreach ($logAggRows as $agg) {
            $aggMap[(int) $agg['bond_id']] = $agg;
        }

        $circleCounts = [
            'all'     => 0,
            'partner' => 0,
            'friend'  => 0,
            'family'  => 0,
            'mentor'  => 0,
            'peer'    => 0,
        ];

        $partner        = null;
        $alerts         = [];
        $activeCount    = 0;
        $coolingCount   = 0;
        $upcomingEvents = 0;
        $totalGiftOut   = 0.0;
        $totalGiftIn    = 0.0;
        $totalOutCount  = 0;
        $totalInCount   = 0;
        $totalLogs      = 0;

        $decorated = [];
        foreach ($allBonds as $raw) {
            $bid = (int) $raw['id'];
            $agg = $aggMap[$bid] ?? null;
            $row = $this->decorateBond($raw, $agg);

            $totalGiftOut  += $row['gift_out_total'];
            $totalGiftIn   += $row['gift_in_total'];
            $totalOutCount += $row['gift_out_count'];
            $totalInCount  += $row['gift_in_count'];
            $totalLogs     += $row['log_count'];

            if ((int) $row['status'] === 1) {
                $activeCount++;
                $circleCounts['all']++;
                if (isset($circleCounts[$row['circle']])) {
                    $circleCounts[$row['circle']]++;
                }

                if ($row['is_partner'] === 1 && $partner === null) {
                    $partner = $row;
                }

                if ($row['warmth_status'] === 'cooling') {
                    $coolingCount++;
                    $alerts[] = [
                        'type'    => 'cooling',
                        'bond_id' => $bid,
                        'name'    => $row['name'],
                        'avatar'  => $row['avatar'],
                        'days'    => $row['days_since_contact'],
                        'cycle'   => $row['contact_cycle_days'],
                        'message' => $row['days_since_contact'] !== null
                            ? "已 {$row['days_since_contact']} 天未联系（周期 {$row['contact_cycle_days']} 天）"
                            : '尚未记录首次互动，发条消息破冰吧',
                        'priority' => 2,
                    ];
                }

                if ($row['next_birthday_days'] !== null && $row['next_birthday_days'] <= 14) {
                    $upcomingEvents++;
                    $alerts[] = [
                        'type'    => 'birthday',
                        'bond_id' => $bid,
                        'name'    => $row['name'],
                        'avatar'  => $row['avatar'],
                        'days'    => $row['next_birthday_days'],
                        'message' => $row['next_birthday_days'] === 0
                            ? '今天是 TA 的生日！快送上祝福与心意'
                            : "距离生日还有 {$row['next_birthday_days']} 天（{$row['birthday_md']}）",
                        'priority' => $row['next_birthday_days'] <= 3 ? 0 : 1,
                    ];
                }

                if ($row['next_anniversary_days'] !== null && $row['next_anniversary_days'] <= 14) {
                    $upcomingEvents++;
                    $annTitle = $row['anniversary_title'] !== '' ? $row['anniversary_title'] : '纪念日';
                    $alerts[] = [
                        'type'    => 'anniversary',
                        'bond_id' => $bid,
                        'name'    => $row['name'],
                        'avatar'  => $row['avatar'],
                        'days'    => $row['next_anniversary_days'],
                        'message' => $row['next_anniversary_days'] === 0
                            ? "今天是「{$annTitle}」！"
                            : "距离「{$annTitle}」还有 {$row['next_anniversary_days']} 天",
                        'priority' => $row['next_anniversary_days'] <= 3 ? 0 : 1,
                    ];
                }
            }

            $decorated[] = $row;
        }

        usort($alerts, static function (array $a, array $b): int {
            if ($a['priority'] !== $b['priority']) {
                return $a['priority'] <=> $b['priority'];
            }
            return ($a['days'] ?? 999) <=> ($b['days'] ?? 999);
        });

        $rows = array_values(array_filter($decorated, static function (array $row) use ($circle, $warmth, $keyword, $status): bool {
            if ($status !== 'all' && (int) $row['status'] !== (int) $status) {
                return false;
            }
            if ($circle !== 'all' && $row['circle'] !== $circle) {
                return false;
            }
            if ($warmth !== 'all' && $row['warmth_status'] !== $warmth) {
                return false;
            }
            if ($keyword !== '') {
                $hay = mb_strtolower(
                    $row['name'] . ' ' . $row['nickname'] . ' ' . $row['relation_label'] . ' '
                    . $row['city'] . ' ' . $row['likes'] . ' ' . $row['gift_ideas'] . ' ' . $row['remark']
                );
                if (!str_contains($hay, mb_strtolower($keyword))) {
                    return false;
                }
            }
            return true;
        }));

        return $this->success('ok', [
            'profile'       => LifeService::ensureProfile($adminId),
            'partner'       => $partner,
            'rows'          => $rows,
            'all_bonds'     => array_map(static fn(array $r): array => [
                'id'     => $r['id'],
                'name'   => $r['name'],
                'circle' => $r['circle'],
                'avatar' => $r['avatar'],
            ], $decorated),
            'circle_counts' => $circleCounts,
            'circles'       => array_values(self::CIRCLE_META),
            'interacts'     => array_values(self::INTERACT_META),
            'alerts'        => array_slice($alerts, 0, 8),
            'summary'       => [
                'active_count'    => $activeCount,
                'total_count'     => count($decorated),
                'has_partner'     => $partner !== null,
                'cooling_count'   => $coolingCount,
                'upcoming_events' => $upcomingEvents,
                'alert_total'     => $coolingCount + $upcomingEvents,
                'gift_out_total'  => round($totalGiftOut, 2),
                'gift_in_total'   => round($totalGiftIn, 2),
                'gift_net'        => round($totalGiftIn - $totalGiftOut, 2),
                'gift_out_count'  => $totalOutCount,
                'gift_in_count'   => $totalInCount,
                'total_logs'      => $totalLogs,
            ],
        ]);
    }

    public function detail(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->get('id', 0);
        if ($id <= 0) {
            return $this->error('缺少人物档案 ID');
        }

        $raw = Db::name('life_bond')
            ->where('id', $id)
            ->where('admin_id', $adminId)
            ->find();
        if (!$raw) {
            return $this->error('未找到该羁绊档案');
        }

        $logs = Db::name('life_bond_log')
            ->where('admin_id', $adminId)
            ->where('bond_id', $id)
            ->order('interact_date', 'desc')
            ->order('id', 'desc')
            ->limit(100)
            ->select()
            ->toArray();

        $outTotal = 0.0;
        $inTotal  = 0.0;
        $outCount = 0;
        $inCount  = 0;

        foreach ($logs as &$log) {
            $type = (string) ($log['interact_type'] ?? 'other');
            $meta = self::INTERACT_META[$type] ?? self::INTERACT_META['other'];
            $log['interact_label'] = $meta['label'];
            $log['interact_icon']  = $meta['icon'];
            $log['gift_amount']    = round((float) $log['gift_amount'], 2);

            if ($log['gift_direction'] === 'out' && $log['gift_amount'] > 0) {
                $outTotal += $log['gift_amount'];
                $outCount++;
            } elseif ($log['gift_direction'] === 'in' && $log['gift_amount'] > 0) {
                $inTotal += $log['gift_amount'];
                $inCount++;
            }
        }
        unset($log);

        $bond = $this->decorateBond($raw, [
            'log_count'      => count($logs),
            'gift_out_total' => $outTotal,
            'gift_in_total'  => $inTotal,
            'gift_out_count' => $outCount,
            'gift_in_count'  => $inCount,
        ]);

        return $this->success('ok', [
            'bond' => $bond,
            'logs' => $logs,
        ]);
    }

    public function ledger(): Response
    {
        $adminId   = (int) $this->admin['id'];
        $direction = trim((string) $this->request->get('direction', 'all'));
        $bondId    = (int) $this->request->get('bond_id', 0);
        $keyword   = trim((string) $this->request->get('keyword', ''));

        $query = Db::name('life_bond_log')
            ->alias('l')
            ->join('life_bond b', 'b.id = l.bond_id')
            ->field('l.*, b.name AS bond_name, b.nickname AS bond_nickname, b.avatar AS bond_avatar, b.circle AS bond_circle, b.relation_label')
            ->where('l.admin_id', $adminId)
            ->whereIn('l.gift_direction', ['out', 'in'])
            ->where('l.gift_amount', '>', 0);

        if (in_array($direction, ['out', 'in'], true)) {
            $query->where('l.gift_direction', $direction);
        }
        if ($bondId > 0) {
            $query->where('l.bond_id', $bondId);
        }
        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->whereLike('l.title', '%' . $keyword . '%')
                    ->whereOr('l.content', 'like', '%' . $keyword . '%')
                    ->whereOr('b.name', 'like', '%' . $keyword . '%');
            });
        }

        $rows = $query
            ->order('l.interact_date', 'desc')
            ->order('l.id', 'desc')
            ->limit(200)
            ->select()
            ->toArray();

        $outTotal = 0.0;
        $inTotal  = 0.0;
        foreach ($rows as &$r) {
            $r['gift_amount'] = round((float) $r['gift_amount'], 2);
            $meta = self::INTERACT_META[(string) $r['interact_type']] ?? self::INTERACT_META['other'];
            $r['interact_label'] = $meta['label'];
            $r['interact_icon']  = $meta['icon'];
            $cMeta = self::CIRCLE_META[(string) $r['bond_circle']] ?? self::CIRCLE_META['friend'];
            $r['circle_name']    = $cMeta['name'];
            $r['circle_tone']    = $cMeta['tone'];

            if ($r['gift_direction'] === 'out') {
                $outTotal += $r['gift_amount'];
            } else {
                $inTotal += $r['gift_amount'];
            }
        }
        unset($r);

        return $this->success('ok', [
            'rows'    => $rows,
            'summary' => [
                'count'     => count($rows),
                'out_total' => round($outTotal, 2),
                'in_total'  => round($inTotal, 2),
                'net'       => round($inTotal - $outTotal, 2),
            ],
        ]);
    }

    public function uploadAvatar(): Response
    {
        $file = $this->request->file('avatar') ?: $this->request->file('file');
        if (!$file) {
            return $this->error('请选择要上传的头像图片');
        }

        if (!$file->isValid()) {
            return $this->error('文件上传失败，请重试');
        }

        if ($file->getSize() > 3 * 1024 * 1024) {
            return $this->error('图片大小不能超过 3MB');
        }

        $tmpPath = $file->getPathname();
        $imgInfo = @getimagesize($tmpPath);
        if ($imgInfo === false || empty($imgInfo['mime'])) {
            return $this->error('仅支持有效的图片文件 (JPG / PNG / WebP / GIF)');
        }

        $mime = strtolower((string) $imgInfo['mime']);
        if (!isset(self::ALLOWED_MIME_EXT[$mime])) {
            return $this->error('不支持的图片格式，请上传 JPG、PNG、WebP 或 GIF');
        }

        $ext    = self::ALLOWED_MIME_EXT[$mime];
        $subDir = date('Ym');
        $relDir = 'uploads/bonds/' . $subDir;
        $absDir = public_path() . str_replace('/', DIRECTORY_SEPARATOR, $relDir);

        if (!is_dir($absDir) && !@mkdir($absDir, 0755, true) && !is_dir($absDir)) {
            return $this->error('无法创建头像上传目录，请检查目录权限');
        }

        $filename = bin2hex(random_bytes(12)) . '.' . $ext;
        try {
            $file->move($absDir, $filename);
        } catch (\Throwable $e) {
            return $this->error('保存头像失败：' . $e->getMessage());
        }

        $url = '/' . $relDir . '/' . $filename;
        AuthService::recordLog('上传羁绊头像', ['url' => $url]);

        return $this->success('头像上传成功', [
            'url'    => $url,
            'width'  => (int) $imgInfo[0],
            'height' => (int) $imgInfo[1],
        ]);
    }

    public function add(): Response
    {
        $adminId = (int) $this->admin['id'];
        $data    = $this->collectBondPayload();
        if (is_string($data)) {
            return $this->error($data);
        }

        $now = date('Y-m-d H:i:s');
        $data['admin_id']    = $adminId;
        $data['bond_level']  = max(1, min(self::MAX_BOND_LEVEL, (int) $this->request->post('bond_level', 1)));
        $data['bond_exp']    = 0;
        $data['create_time'] = $now;
        $data['update_time'] = $now;

        Db::startTrans();
        try {
            if ($data['is_partner'] === 1) {
                Db::name('life_bond')
                    ->where('admin_id', $adminId)
                    ->where('is_partner', 1)
                    ->update(['is_partner' => 0, 'update_time' => $now]);
            }
            $id = (int) Db::name('life_bond')->insertGetId($data);
            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('保存失败：' . $e->getMessage());
        }

        AuthService::recordLog('新增羁绊档案', [
            'id'     => $id,
            'name'   => $data['name'],
            'circle' => $data['circle'],
        ]);

        return $this->success('已写入羁绊星环 ✦', ['id' => $id]);
    }

    public function edit(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $exist   = Db::name('life_bond')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$exist) {
            return $this->error('羁绊档案不存在');
        }

        $data = $this->collectBondPayload();
        if (is_string($data)) {
            return $this->error($data);
        }

        $now = date('Y-m-d H:i:s');
        $data['update_time'] = $now;

        Db::startTrans();
        try {
            if ($data['is_partner'] === 1) {
                Db::name('life_bond')
                    ->where('admin_id', $adminId)
                    ->where('id', '<>', $id)
                    ->where('is_partner', 1)
                    ->update(['is_partner' => 0, 'update_time' => $now]);
            }
            Db::name('life_bond')->where('id', $id)->update($data);
            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('更新失败：' . $e->getMessage());
        }

        AuthService::recordLog('更新羁绊档案', [
            'id'   => $id,
            'name' => $data['name'],
        ]);

        return $this->success('羁绊档案已更新');
    }

    public function del(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $exist   = Db::name('life_bond')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$exist) {
            return $this->error('羁绊档案不存在');
        }

        Db::startTrans();
        try {
            Db::name('life_bond_log')->where('admin_id', $adminId)->where('bond_id', $id)->delete();
            Db::name('life_bond')->where('id', $id)->delete();
            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('删除失败：' . $e->getMessage());
        }

        // 若该头像已不被其他档案引用，清理本地上传图片
        $avatar = (string) ($exist['avatar'] ?? '');
        if ($avatar !== '' && $this->isValidAvatarPath($avatar)) {
            $stillUsed = Db::name('life_bond')->where('avatar', $avatar)->count();
            if ($stillUsed === 0) {
                $fullPath = public_path() . str_replace('/', DIRECTORY_SEPARATOR, ltrim($avatar, '/'));
                if (is_file($fullPath)) {
                    @unlink($fullPath);
                }
            }
        }

        AuthService::recordLog('删除羁绊档案', [
            'id'   => $id,
            'name' => $exist['name'],
        ]);

        return $this->success('已移除该羁绊档案及其记录');
    }

    public function interact(): Response
    {
        $adminId = (int) $this->admin['id'];
        $bondId  = (int) $this->request->post('bond_id', 0);
        $bond    = Db::name('life_bond')->where('id', $bondId)->where('admin_id', $adminId)->find();
        if (!$bond) {
            return $this->error('未找到该羁绊档案');
        }

        $type = trim((string) $this->request->post('interact_type', 'talk'));
        if (!isset(self::INTERACT_META[$type])) {
            $type = 'other';
        }
        $meta = self::INTERACT_META[$type];

        $title = trim((string) $this->request->post('title', ''));
        if ($title === '') {
            $title = '与 ' . (string) $bond['name'] . ' ' . $meta['label'];
        }
        $content = trim((string) $this->request->post('content', ''));

        $interactDate = trim((string) $this->request->post('interact_date', ''));
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $interactDate)) {
            $interactDate = date('Y-m-d');
        }

        $giftDir = trim((string) $this->request->post('gift_direction', 'none'));
        if (!in_array($giftDir, ['none', 'out', 'in'], true)) {
            $giftDir = 'none';
        }
        $giftAmount = round(max(0.0, (float) $this->request->post('gift_amount', 0)), 2);
        if ($giftDir === 'none' || $giftAmount <= 0) {
            $giftDir    = 'none';
            $giftAmount = 0.0;
        }

        $bondExpGain = (int) $meta['bond_exp'];
        if ($giftAmount > 0) {
            $bondExpGain += 10;
        }

        $oldBondLv = max(1, (int) $bond['bond_level']);
        $newBondLv = $oldBondLv;
        $newExp    = max(0, (int) $bond['bond_exp']) + $bondExpGain;
        while ($newBondLv < self::MAX_BOND_LEVEL && $newExp >= self::nextBondExp($newBondLv)) {
            $newExp -= self::nextBondExp($newBondLv);
            $newBondLv++;
        }
        if ($newBondLv >= self::MAX_BOND_LEVEL) {
            $newBondLv = self::MAX_BOND_LEVEL;
            $newExp    = min($newExp, self::nextBondExp(self::MAX_BOND_LEVEL));
        }

        $lastContact = (string) ($bond['last_contact_date'] ?? '');
        if ($lastContact === '' || $interactDate >= $lastContact) {
            $lastContact = $interactDate;
        }

        $now = date('Y-m-d H:i:s');
        Db::startTrans();
        try {
            $logId = (int) Db::name('life_bond_log')->insertGetId([
                'admin_id'       => $adminId,
                'bond_id'        => $bondId,
                'interact_type'  => $type,
                'title'          => mb_substr($title, 0, 140),
                'content'        => mb_substr($content, 0, 2000),
                'bond_exp_delta' => $bondExpGain,
                'gift_direction' => $giftDir,
                'gift_amount'    => $giftAmount,
                'interact_date'  => $interactDate,
                'create_time'    => $now,
            ]);

            Db::name('life_bond')->where('id', $bondId)->update([
                'bond_level'        => $newBondLv,
                'bond_exp'          => $newExp,
                'last_contact_date' => $lastContact,
                'update_time'       => $now,
            ]);

            $rpgRes = LifeService::applyDelta($adminId, [
                'exp'        => (int) $meta['exp'],
                'gold'       => (int) $meta['gold'],
                'ap'         => (int) $meta['ap'],
                'attr_key'   => 'cha',
                'attr_delta' => (int) $meta['cha'],
            ], '羁绊互动', (string) $bond['name'] . ' · ' . $meta['label']);

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('记录互动失败：' . $e->getMessage());
        }

        AuthService::recordLog('记录羁绊互动', [
            'bond_id'        => $bondId,
            'log_id'         => $logId,
            'interact_type'  => $type,
            'gift_direction' => $giftDir,
            'gift_amount'    => $giftAmount,
        ]);

        $bondLeveledUp = $newBondLv > $oldBondLv;
        $msg = $bondLeveledUp
            ? "✦ 羁绊突破至 Lv.{$newBondLv}！魅力 +{$meta['cha']} · EXP +{$meta['exp']} · 金币 +{$meta['gold']}"
            : "已记录互动！羁绊 +{$bondExpGain} · 魅力 +{$meta['cha']} · 金币 +{$meta['gold']}";

        return $this->success($msg, [
            'log_id'          => $logId,
            'bond_leveled_up' => $bondLeveledUp,
            'bond_level'      => $newBondLv,
            'bond_exp'        => $newExp,
            'bond_exp_delta'  => $bondExpGain,
            'cha_delta'       => (int) $meta['cha'],
            'exp_delta'       => (int) $meta['exp'],
            'gold_delta'      => (int) $meta['gold'],
            'ap_delta'        => (int) $meta['ap'],
            'player_leveled'  => (bool) $rpgRes['leveled_up'],
            'profile'         => $rpgRes['profile'],
        ]);
    }

    public function delLog(): Response
    {
        $adminId = (int) $this->admin['id'];
        $id      = (int) $this->request->post('id', 0);
        $log     = Db::name('life_bond_log')->where('id', $id)->where('admin_id', $adminId)->find();
        if (!$log) {
            return $this->error('互动记录不存在');
        }

        Db::name('life_bond_log')->where('id', $id)->delete();
        AuthService::recordLog('删除羁绊互动记录', ['id' => $id]);

        return $this->success('互动记录已删除');
    }

    private function collectBondPayload(): array|string
    {
        $name = trim((string) $this->request->post('name', ''));
        if ($name === '') {
            return '请填写对方姓名或称呼';
        }

        $circle = trim((string) $this->request->post('circle', 'friend'));
        if (!isset(self::CIRCLE_META[$circle])) {
            $circle = 'friend';
        }

        $isPartner = (int) $this->request->post('is_partner', 0) === 1 ? 1 : 0;
        if ($isPartner === 1) {
            $circle = 'partner';
        }

        $avatar = trim((string) $this->request->post('avatar', ''));
        if ($avatar !== '' && !$this->isValidAvatarPath($avatar)) {
            return '头像地址无效，请通过上传按钮选择图片';
        }

        $birthday        = $this->cleanDate((string) $this->request->post('birthday', ''));
        $anniversaryDate = $this->cleanDate((string) $this->request->post('anniversary_date', ''));
        $lastContactDate = $this->cleanDate((string) $this->request->post('last_contact_date', ''));
        $cycleDays       = max(0, min(365, (int) $this->request->post('contact_cycle_days', 14)));
        $status          = (int) $this->request->post('status', 1) === 0 ? 0 : 1;

        return [
            'name'               => mb_substr($name, 0, 60),
            'nickname'           => mb_substr(trim((string) $this->request->post('nickname', '')), 0, 60),
            'avatar'             => $avatar,
            'circle'             => $circle,
            'relation_label'     => mb_substr(trim((string) $this->request->post('relation_label', '')), 0, 60),
            'is_partner'         => $isPartner,
            'birthday'           => $birthday,
            'anniversary_date'   => $anniversaryDate,
            'anniversary_title'  => mb_substr(trim((string) $this->request->post('anniversary_title', '')), 0, 60),
            'contact_cycle_days' => $cycleDays,
            'last_contact_date'  => $lastContactDate,
            'city'               => mb_substr(trim((string) $this->request->post('city', '')), 0, 60),
            'contact'            => mb_substr(trim((string) $this->request->post('contact', '')), 0, 120),
            'origin'             => mb_substr(trim((string) $this->request->post('origin', '')), 0, 255),
            'likes'              => mb_substr(trim((string) $this->request->post('likes', '')), 0, 1000),
            'dislikes'           => mb_substr(trim((string) $this->request->post('dislikes', '')), 0, 300),
            'gift_ideas'         => mb_substr(trim((string) $this->request->post('gift_ideas', '')), 0, 1000),
            'remark'             => mb_substr(trim((string) $this->request->post('remark', '')), 0, 500),
            'status'             => $status,
        ];
    }

    private function decorateBond(array $row, ?array $agg): array
    {
        $circle = (string) ($row['circle'] ?? 'friend');
        $cMeta  = self::CIRCLE_META[$circle] ?? self::CIRCLE_META['friend'];

        $level   = max(1, min(self::MAX_BOND_LEVEL, (int) $row['bond_level']));
        $exp     = max(0, (int) $row['bond_exp']);
        $nextExp = self::nextBondExp($level);
        $expPct  = $level >= self::MAX_BOND_LEVEL
            ? 100
            : (int) min(100, round(($exp / max(1, $nextExp)) * 100));

        $todayTs = strtotime(date('Y-m-d'));

        $daysSinceContact = null;
        if (!empty($row['last_contact_date'])) {
            $lcTs = strtotime((string) $row['last_contact_date']);
            if ($lcTs !== false) {
                $daysSinceContact = max(0, (int) floor(($todayTs - $lcTs) / 86400));
            }
        }

        $cycle = max(0, (int) $row['contact_cycle_days']);
        if ($cycle === 0) {
            $warmthStatus = 'steady';
            $warmthLabel  = '常驻静默';
        } elseif ($daysSinceContact === null) {
            $warmthStatus = 'cooling';
            $warmthLabel  = '待破冰';
        } elseif ($daysSinceContact <= (int) floor($cycle * 0.6)) {
            $warmthStatus = 'warm';
            $warmthLabel  = '炽热';
        } elseif ($daysSinceContact <= $cycle) {
            $warmthStatus = 'steady';
            $warmthLabel  = '稳定';
        } else {
            $warmthStatus = 'cooling';
            $warmthLabel  = '待升温';
        }

        $nextBirthdayDays    = self::daysUntilAnnualDate($row['birthday'] ?? null);
        $nextAnniversaryDays = self::daysUntilAnnualDate($row['anniversary_date'] ?? null);

        $togetherDays = null;
        if (!empty($row['anniversary_date'])) {
            $annTs = strtotime((string) $row['anniversary_date']);
            if ($annTs !== false && $annTs <= $todayTs) {
                $togetherDays = (int) floor(($todayTs - $annTs) / 86400) + 1;
            }
        }

        $birthdayMd = !empty($row['birthday']) ? substr((string) $row['birthday'], 5, 5) : '';
        $ageNext    = null;
        if (!empty($row['birthday']) && strlen((string) $row['birthday']) >= 4 && $nextBirthdayDays !== null) {
            $bYear = (int) substr((string) $row['birthday'], 0, 4);
            if ($bYear > 1900 && $bYear <= (int) date('Y')) {
                $targetYear = (int) date('Y', $todayTs + $nextBirthdayDays * 86400);
                $ageNext    = max(1, $targetYear - $bYear);
            }
        }

        $giftOut = round((float) ($agg['gift_out_total'] ?? 0), 2);
        $giftIn  = round((float) ($agg['gift_in_total'] ?? 0), 2);

        $row['id']                    = (int) $row['id'];
        $row['is_partner']            = (int) $row['is_partner'];
        $row['status']                = (int) $row['status'];
        $row['bond_level']            = $level;
        $row['bond_exp']              = $exp;
        $row['bond_next_exp']         = $nextExp;
        $row['bond_exp_pct']          = $expPct;
        $row['bond_rank_title']       = self::bondRankTitle($level);
        $row['circle_name']           = $cMeta['name'];
        $row['circle_en']             = $cMeta['en'];
        $row['circle_tone']           = $cMeta['tone'];
        $row['contact_cycle_days']    = $cycle;
        $row['days_since_contact']    = $daysSinceContact;
        $row['warmth_status']         = $warmthStatus;
        $row['warmth_label']          = $warmthLabel;
        $row['birthday_md']           = $birthdayMd;
        $row['next_birthday_days']    = $nextBirthdayDays;
        $row['age_next']              = $ageNext;
        $row['next_anniversary_days'] = $nextAnniversaryDays;
        $row['together_days']         = $togetherDays;
        $row['log_count']             = (int) ($agg['log_count'] ?? 0);
        $row['gift_out_total']        = $giftOut;
        $row['gift_in_total']         = $giftIn;
        $row['gift_net']              = round($giftIn - $giftOut, 2);
        $row['gift_out_count']        = (int) ($agg['gift_out_count'] ?? 0);
        $row['gift_in_count']         = (int) ($agg['gift_in_count'] ?? 0);

        return $row;
    }

    public static function nextBondExp(int $level): int
    {
        return (int) round(60 * pow(max(1, $level), 1.25));
    }

    public static function bondRankTitle(int $level): string
    {
        if ($level >= 10) return '永恒契约';
        if ($level >= 9)  return '星辰守望';
        if ($level >= 7)  return '灵魂共鸣';
        if ($level >= 5)  return '深厚信赖';
        if ($level >= 3)  return '契合同行';
        return '初识微光';
    }

    private static function daysUntilAnnualDate(?string $dateStr): ?int
    {
        if (!$dateStr || !preg_match('/^\d{4}-(\d{2})-(\d{2})$/', $dateStr, $m)) {
            return null;
        }
        $month   = (int) $m[1];
        $day     = (int) $m[2];
        $year    = (int) date('Y');
        $todayTs = strtotime(date('Y-m-d'));

        $buildDate = static function (int $y, int $mo, int $d): int {
            $maxDay = (int) date('t', strtotime(sprintf('%04d-%02d-01', $y, $mo)));
            $safeD  = min($d, $maxDay);
            return (int) strtotime(sprintf('%04d-%02d-%02d', $y, $mo, $safeD));
        };

        $targetTs = $buildDate($year, $month, $day);
        if ($targetTs < $todayTs) {
            $targetTs = $buildDate($year + 1, $month, $day);
        }

        return max(0, (int) round(($targetTs - $todayTs) / 86400));
    }

    private function cleanDate(string $val): ?string
    {
        $val = trim($val);
        return preg_match('/^\d{4}-\d{2}-\d{2}$/', $val) ? $val : null;
    }

    private function isValidAvatarPath(string $path): bool
    {
        return (bool) preg_match('#^/uploads/bonds/\d{6}/[a-f0-9]{24}\.(jpg|png|webp|gif)$#', $path);
    }
}
