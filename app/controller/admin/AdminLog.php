<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 管理员操作日志控制器
 * Admin operation audit log viewer & management controller
 */
class AdminLog extends BaseAdmin
{
    protected array $ruleMap = [
        'index'  => 'auth/log',
        'list'   => 'auth/log/list',
        'detail' => 'auth/log/detail',
        'del'    => 'auth/log/del',
    ];

    public function index(): string
    {
        return View::fetch('/auth/log', [
            'canDetail' => $this->can('auth/log/detail'),
            'canDel'    => $this->can('auth/log/del'),
        ]);
    }

    public function list(): Response
    {
        $method  = strtoupper(trim((string) $this->request->get('method', 'ALL')));
        $keyword = trim((string) $this->request->get('keyword', ''));
        $page    = max(1, (int) $this->request->get('page', 1));
        $limit   = min(100, max(1, (int) $this->request->get('limit', 15)));

        $query = Db::name('admin_log');
        if ($method === 'POST' || $method === 'GET') {
            $query->where('method', $method);
        }
        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->whereLike('username', "%{$keyword}%")
                  ->whereOr('title', 'like', "%{$keyword}%")
                  ->whereOr('url', 'like', "%{$keyword}%")
                  ->whereOr('ip', 'like', "%{$keyword}%");
            });
        }

        $total = (int) (clone $query)->count();
        $rows  = $query->order('id', 'desc')
            ->page($page, $limit)
            ->select()
            ->toArray();

        $counts = [
            'all'  => (int) Db::name('admin_log')->count(),
            'post' => (int) Db::name('admin_log')->where('method', 'POST')->count(),
            'get'  => (int) Db::name('admin_log')->where('method', 'GET')->count(),
        ];

        return $this->success('ok', [
            'rows'   => $rows,
            'total'  => $total,
            'page'   => $page,
            'limit'  => $limit,
            'counts' => $counts,
        ]);
    }

    public function detail(): Response
    {
        $id  = (int) $this->request->get('id', 0);
        $row = Db::name('admin_log')->where('id', $id)->find();
        if (!$row) {
            return $this->error('日志记录不存在');
        }

        $decoded = json_decode((string) ($row['content'] ?? ''), true);
        $row['pretty_content'] = is_array($decoded)
            ? json_encode($decoded, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
            : (string) ($row['content'] ?? '');

        return $this->success('ok', $row);
    }

    public function del(): Response
    {
        $raw = $this->request->post('ids') ?? $this->request->post('id');
        $parts = is_array($raw) ? $raw : explode(',', (string) $raw);
        $ids = array_values(array_unique(array_filter(array_map('intval', $parts))));

        if (empty($ids)) {
            return $this->error('请选择要删除的日志记录');
        }

        Db::name('admin_log')->whereIn('id', $ids)->delete();
        AuthService::recordLog('清理管理员日志', ['deleted_count' => count($ids), 'ids' => $ids]);
        return $this->success('日志记录已删除');
    }
}
