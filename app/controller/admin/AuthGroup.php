<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 角色组管理控制器
 * Role groups & RBAC permission tree assignment controller
 */
class AuthGroup extends BaseAdmin
{
    protected array $ruleMap = [
        'index' => 'auth/group',
        'list'  => 'auth/group/list',
        'rules' => 'auth/group/list',
        'add'   => 'auth/group/add',
        'edit'  => 'auth/group/edit',
        'del'   => 'auth/group/del',
    ];

    public function index(): string
    {
        return View::fetch('/auth/group', [
            'canAdd'  => $this->can('auth/group/add'),
            'canEdit' => $this->can('auth/group/edit'),
            'canDel'  => $this->can('auth/group/del'),
        ]);
    }

    public function list(): Response
    {
        $status  = (string) $this->request->get('status', 'all');
        $keyword = trim((string) $this->request->get('keyword', ''));
        $page    = max(1, (int) $this->request->get('page', 1));
        $limit   = min(100, max(1, (int) $this->request->get('limit', 10)));

        $query = Db::name('auth_group');
        if ($status === '1' || $status === '0') {
            $query->where('status', (int) $status);
        }
        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->whereLike('name', "%{$keyword}%")
                  ->whereOr('remark', 'like', "%{$keyword}%");
            });
        }

        $total = (int) (clone $query)->count();
        $rows  = $query->order('id', 'asc')
            ->page($page, $limit)
            ->select()
            ->toArray();

        $totalRules = (int) Db::name('auth_rule')->count();
        $allNames   = Db::name('auth_group')->column('name', 'id');

        foreach ($rows as &$row) {
            $gid = (int) $row['id'];
            $raw = trim((string) $row['rules']);
            $row['parent_name']  = (int) $row['pid'] > 0 ? ($allNames[$row['pid']] ?? '-') : '顶级角色';
            $row['is_super']     = $raw === '*' || $gid === 1;
            $row['member_count'] = (int) Db::name('auth_group_access')->where('group_id', $gid)->count();
            if ($row['is_super']) {
                $row['rule_ids']   = ['*'];
                $row['rule_count'] = $totalRules;
            } else {
                $ids = array_values(array_filter(array_map('intval', explode(',', $raw))));
                $row['rule_ids']   = $ids;
                $row['rule_count'] = count($ids);
            }
        }
        unset($row);

        $counts = [
            'all'      => (int) Db::name('auth_group')->count(),
            'normal'   => (int) Db::name('auth_group')->where('status', 1)->count(),
            'disabled' => (int) Db::name('auth_group')->where('status', 0)->count(),
        ];

        return $this->success('ok', [
            'rows'   => $rows,
            'total'  => $total,
            'page'   => $page,
            'limit'  => $limit,
            'counts' => $counts,
        ]);
    }

    /**
     * 获取完整权限树（供角色授权弹窗勾选）
     */
    public function rules(): Response
    {
        return $this->success('ok', [
            'tree' => AuthService::getRuleTree(false),
        ]);
    }

    public function add(): Response
    {
        $pid    = max(0, (int) $this->request->post('pid', 1));
        $name   = trim((string) $this->request->post('name', ''));
        $remark = trim((string) $this->request->post('remark', ''));
        $status = (int) $this->request->post('status', 1) === 1 ? 1 : 0;
        $rules  = $this->normalizeRules($this->request->post('rules'));

        if ($name === '') {
            return $this->error('角色组名称不能为空');
        }
        if (Db::name('auth_group')->where('name', $name)->find()) {
            return $this->error('该角色组名称已存在');
        }

        $now = date('Y-m-d H:i:s');
        $newId = (int) Db::name('auth_group')->insertGetId([
            'pid'         => $pid,
            'name'        => $name,
            'rules'       => $rules,
            'remark'      => $remark,
            'status'      => $status,
            'create_time' => $now,
            'update_time' => $now,
        ]);

        AuthService::recordLog('添加角色组', ['id' => $newId, 'name' => $name, 'rules' => $rules]);
        return $this->success('角色组添加成功', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $id     = (int) $this->request->post('id', 0);
        $pid    = max(0, (int) $this->request->post('pid', 0));
        $name   = trim((string) $this->request->post('name', ''));
        $remark = trim((string) $this->request->post('remark', ''));
        $status = (int) $this->request->post('status', 1) === 1 ? 1 : 0;
        $rules  = $this->normalizeRules($this->request->post('rules'));

        $row = Db::name('auth_group')->where('id', $id)->find();
        if (!$row) {
            return $this->error('角色组不存在');
        }
        if ($name === '') {
            return $this->error('角色组名称不能为空');
        }
        if ($id === $pid) {
            return $this->error('父级角色不能选择自己');
        }

        if ($id === 1) {
            $pid    = 0;
            $rules  = '*';
            $status = 1;
        }

        Db::name('auth_group')->where('id', $id)->update([
            'pid'         => $pid,
            'name'        => $name,
            'rules'       => $rules,
            'remark'      => $remark,
            'status'      => $status,
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('编辑角色组', ['id' => $id, 'name' => $name, 'status' => $status, 'rules' => $rules]);
        return $this->success('角色组配置已更新');
    }

    public function del(): Response
    {
        $raw = $this->request->post('ids') ?? $this->request->post('id');
        $parts = is_array($raw) ? $raw : explode(',', (string) $raw);
        $ids = array_values(array_unique(array_filter(array_map('intval', $parts))));

        if (empty($ids)) {
            return $this->error('请选择要删除的角色组');
        }
        if (in_array(1, $ids, true)) {
            return $this->error('超级管理员角色组不允许删除');
        }

        $boundCount = (int) Db::name('auth_group_access')->whereIn('group_id', $ids)->count();
        if ($boundCount > 0) {
            return $this->error('选中的角色组下仍有已绑定的管理员，请先调整对应管理员的角色后再删除');
        }

        Db::name('auth_group')->whereIn('id', $ids)->delete();
        AuthService::recordLog('删除角色组', ['ids' => $ids]);
        return $this->success('角色组已删除');
    }

    private function normalizeRules(mixed $raw): string
    {
        if (is_string($raw) && trim($raw) === '*') {
            return '*';
        }
        $parts = is_array($raw) ? $raw : explode(',', (string) $raw);
        $ids = [];
        foreach ($parts as $p) {
            $n = (int) trim((string) $p);
            if ($n > 0) {
                $ids[$n] = $n;
            }
        }
        return implode(',', array_values($ids));
    }
}
