<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 管理员管理控制器
 * Admin users CRUD controller
 */
class Admin extends BaseAdmin
{
    protected array $ruleMap = [
        'index'  => 'auth/admin',
        'list'   => 'auth/admin/list',
        'add'    => 'auth/admin/add',
        'edit'   => 'auth/admin/edit',
        'del'    => 'auth/admin/del',
        'toggle' => 'auth/admin/edit',
    ];

    public function index(): string
    {
        $groups = Db::name('auth_group')
            ->where('status', 1)
            ->order('id', 'asc')
            ->select()
            ->toArray();

        return View::fetch('/auth/admin', [
            'groups'    => $groups,
            'groupsJson' => json_encode($groups, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'canAdd'    => $this->can('auth/admin/add'),
            'canEdit'   => $this->can('auth/admin/edit'),
            'canDel'    => $this->can('auth/admin/del'),
        ]);
    }

    public function list(): Response
    {
        $status  = (string) $this->request->get('status', 'all');
        $keyword = trim((string) $this->request->get('keyword', ''));
        $page    = max(1, (int) $this->request->get('page', 1));
        $limit   = min(100, max(1, (int) $this->request->get('limit', 10)));

        $query = Db::name('admin');
        if ($status === '1' || $status === '0') {
            $query->where('status', (int) $status);
        }
        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->whereLike('username', "%{$keyword}%")
                  ->whereOr('nickname', 'like', "%{$keyword}%")
                  ->whereOr('mobile', 'like', "%{$keyword}%")
                  ->whereOr('email', 'like', "%{$keyword}%");
            });
        }

        $total = (int) (clone $query)->count();
        $rows  = $query->field('id,username,nickname,email,mobile,login_failure,login_time,login_ip,status,create_time,update_time')
            ->order('id', 'desc')
            ->page($page, $limit)
            ->select()
            ->toArray();

        $adminIds = array_column($rows, 'id');
        $groupMap = [];
        if (!empty($adminIds)) {
            $accessRows = Db::name('auth_group_access')
                ->alias('a')
                ->join('auth_group g', 'a.group_id = g.id')
                ->whereIn('a.uid', $adminIds)
                ->field('a.uid, g.id as group_id, g.name as group_name')
                ->select()
                ->toArray();
            foreach ($accessRows as $ar) {
                $uid = (int) $ar['uid'];
                $groupMap[$uid][] = [
                    'id'   => (int) $ar['group_id'],
                    'name' => (string) $ar['group_name'],
                ];
            }
        }

        foreach ($rows as &$row) {
            $uid = (int) $row['id'];
            $row['groups']      = $groupMap[$uid] ?? [];
            $row['group_ids']   = array_column($row['groups'], 'id');
            $row['group_names'] = array_column($row['groups'], 'name');
            $row['is_self']     = $uid === (int) $this->admin['id'];
        }
        unset($row);

        $counts = [
            'all'      => (int) Db::name('admin')->count(),
            'normal'   => (int) Db::name('admin')->where('status', 1)->count(),
            'disabled' => (int) Db::name('admin')->where('status', 0)->count(),
        ];

        return $this->success('ok', [
            'rows'   => $rows,
            'total'  => $total,
            'page'   => $page,
            'limit'  => $limit,
            'counts' => $counts,
        ]);
    }

    public function add(): Response
    {
        $username = trim((string) $this->request->post('username', ''));
        $nickname = trim((string) $this->request->post('nickname', ''));
        $password = (string) $this->request->post('password', '');
        $email    = trim((string) $this->request->post('email', ''));
        $mobile   = trim((string) $this->request->post('mobile', ''));
        $status   = (int) $this->request->post('status', 1) === 1 ? 1 : 0;
        $groupIds = $this->parseIntIds($this->request->post('group_ids'));

        if ($username === '' || !preg_match('/^[A-Za-z0-9_.-]{3,30}$/', $username)) {
            return $this->error('登录账号需为 3~30 位字母、数字或下划线');
        }
        if ($nickname === '') {
            $nickname = $username;
        }
        if (strlen($password) < 6) {
            return $this->error('初始密码长度不能少于 6 位');
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->error('电子邮箱格式不正确');
        }
        if (empty($groupIds)) {
            return $this->error('请至少选择一个所属角色组');
        }
        if (Db::name('admin')->where('username', $username)->find()) {
            return $this->error('该登录账号已存在');
        }

        $now = date('Y-m-d H:i:s');
        Db::startTrans();
        try {
            $newId = (int) Db::name('admin')->insertGetId([
                'username'    => $username,
                'nickname'    => $nickname,
                'password'    => password_hash($password, PASSWORD_BCRYPT),
                'email'       => $email,
                'mobile'      => $mobile,
                'status'      => $status,
                'create_time' => $now,
                'update_time' => $now,
            ]);

            $accessData = [];
            foreach ($groupIds as $gid) {
                $accessData[] = ['uid' => $newId, 'group_id' => $gid];
            }
            Db::name('auth_group_access')->insertAll($accessData);

            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('添加管理员失败：' . $e->getMessage());
        }

        AuthService::recordLog('添加管理员', ['id' => $newId, 'username' => $username, 'group_ids' => $groupIds]);
        return $this->success('管理员添加成功', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $id       = (int) $this->request->post('id', 0);
        $nickname = trim((string) $this->request->post('nickname', ''));
        $password = (string) $this->request->post('password', '');
        $email    = trim((string) $this->request->post('email', ''));
        $mobile   = trim((string) $this->request->post('mobile', ''));
        $status   = (int) $this->request->post('status', 1) === 1 ? 1 : 0;
        $groupIds = $this->parseIntIds($this->request->post('group_ids'));

        $row = Db::name('admin')->where('id', $id)->find();
        if (!$row) {
            return $this->error('管理员不存在');
        }
        if ($nickname === '') {
            return $this->error('昵称不能为空');
        }
        if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $this->error('电子邮箱格式不正确');
        }
        if ($password !== '' && strlen($password) < 6) {
            return $this->error('新密码长度不能少于 6 位');
        }
        if (empty($groupIds)) {
            return $this->error('请至少选择一个所属角色组');
        }
        if ($id === 1 && $status !== 1) {
            return $this->error('默认超级管理员不能被禁用');
        }
        if ($id === (int) $this->admin['id'] && $status !== 1) {
            return $this->error('不能禁用当前正在登录的账号');
        }
        if ($id === 1 && !in_array(1, $groupIds, true)) {
            $groupIds[] = 1;
        }

        $update = [
            'nickname'    => $nickname,
            'email'       => $email,
            'mobile'      => $mobile,
            'status'      => $status,
            'update_time' => date('Y-m-d H:i:s'),
        ];
        if ($password !== '') {
            $update['password'] = password_hash($password, PASSWORD_BCRYPT);
        }

        Db::startTrans();
        try {
            Db::name('admin')->where('id', $id)->update($update);
            Db::name('auth_group_access')->where('uid', $id)->delete();
            $accessData = [];
            foreach ($groupIds as $gid) {
                $accessData[] = ['uid' => $id, 'group_id' => $gid];
            }
            Db::name('auth_group_access')->insertAll($accessData);
            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('更新管理员失败：' . $e->getMessage());
        }

        AuthService::recordLog('编辑管理员', ['id' => $id, 'username' => $row['username'], 'status' => $status, 'group_ids' => $groupIds]);
        return $this->success('管理员信息已更新');
    }

    public function toggle(): Response
    {
        $id     = (int) $this->request->post('id', 0);
        $status = (int) $this->request->post('status', 1) === 1 ? 1 : 0;

        $row = Db::name('admin')->where('id', $id)->find();
        if (!$row) {
            return $this->error('管理员不存在');
        }
        if ($id === 1 && $status !== 1) {
            return $this->error('默认超级管理员不能被禁用');
        }
        if ($id === (int) $this->admin['id'] && $status !== 1) {
            return $this->error('不能禁用当前正在登录的账号');
        }

        Db::name('admin')->where('id', $id)->update([
            'status'      => $status,
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog($status === 1 ? '启用管理员' : '禁用管理员', ['id' => $id, 'username' => $row['username'], 'status' => $status]);
        return $this->success($status === 1 ? '管理员已启用' : '管理员已禁用');
    }

    public function del(): Response
    {
        $ids = $this->parseIntIds($this->request->post('ids') ?? $this->request->post('id'));
        if (empty($ids)) {
            return $this->error('请选择要删除的管理员');
        }
        if (in_array(1, $ids, true)) {
            return $this->error('默认超级管理员不允许删除');
        }
        if (in_array((int) $this->admin['id'], $ids, true)) {
            return $this->error('不能删除当前正在登录的账号');
        }

        Db::startTrans();
        try {
            Db::name('admin')->whereIn('id', $ids)->delete();
            Db::name('auth_group_access')->whereIn('uid', $ids)->delete();
            Db::commit();
        } catch (\Throwable $e) {
            Db::rollback();
            return $this->error('删除失败：' . $e->getMessage());
        }

        AuthService::recordLog('删除管理员', ['ids' => $ids]);
        return $this->success('删除成功');
    }

    /**
     * @return int[]
     */
    private function parseIntIds(mixed $raw): array
    {
        if (is_array($raw)) {
            $parts = $raw;
        } elseif (is_string($raw) || is_int($raw)) {
            $parts = explode(',', (string) $raw);
        } else {
            return [];
        }

        $ids = [];
        foreach ($parts as $p) {
            $n = (int) trim((string) $p);
            if ($n > 0) {
                $ids[$n] = $n;
            }
        }
        return array_values($ids);
    }
}
