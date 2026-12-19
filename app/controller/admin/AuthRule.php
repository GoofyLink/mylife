<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 菜单与权限规则管理控制器
 * Menu & permission rules hierarchical CRUD controller
 */
class AuthRule extends BaseAdmin
{
    protected array $ruleMap = [
        'index'  => 'auth/rule',
        'list'   => 'auth/rule/list',
        'add'    => 'auth/rule/add',
        'edit'   => 'auth/rule/edit',
        'del'    => 'auth/rule/del',
        'toggle' => 'auth/rule/edit',
    ];

    public function index(): string
    {
        return View::fetch('/auth/rule', [
            'canAdd'  => $this->can('auth/rule/add'),
            'canEdit' => $this->can('auth/rule/edit'),
            'canDel'  => $this->can('auth/rule/del'),
        ]);
    }

    public function list(): Response
    {
        $status  = (string) $this->request->get('status', 'all');
        $type    = (string) $this->request->get('type', 'all');
        $keyword = trim((string) $this->request->get('keyword', ''));

        $allTree = AuthService::getRuleTree(false);
        $flatAll = AuthService::flattenTree($allTree);

        $rows = array_values(array_filter($flatAll, static function (array $item) use ($status, $type, $keyword): bool {
            if (($status === '1' || $status === '0') && (int) $item['status'] !== (int) $status) {
                return false;
            }
            if (($type === 'menu' || $type === 'action') && (string) $item['type'] !== $type) {
                return false;
            }
            if ($keyword !== '') {
                $haystack = strtolower($item['title'] . ' ' . $item['name'] . ' ' . $item['route']);
                if (!str_contains($haystack, strtolower($keyword))) {
                    return false;
                }
            }
            return true;
        }));

        $counts = [
            'all'    => count($flatAll),
            'normal' => count(array_filter($flatAll, static fn($i) => (int) $i['status'] === 1)),
            'hidden' => count(array_filter($flatAll, static fn($i) => (int) $i['status'] === 0)),
            'menu'   => count(array_filter($flatAll, static fn($i) => $i['type'] === 'menu')),
            'action' => count(array_filter($flatAll, static fn($i) => $i['type'] === 'action')),
        ];

        return $this->success('ok', [
            'rows'    => $rows,
            'parents' => $flatAll,
            'total'   => count($rows),
            'counts'  => $counts,
        ]);
    }

    public function add(): Response
    {
        $pid       = max(0, (int) $this->request->post('pid', 0));
        $type      = (string) $this->request->post('type', 'menu') === 'action' ? 'action' : 'menu';
        $name      = trim((string) $this->request->post('name', ''));
        $title     = trim((string) $this->request->post('title', ''));
        $icon      = trim((string) $this->request->post('icon', 'circle'));
        $route     = trim((string) $this->request->post('route', ''));
        $badge     = trim((string) $this->request->post('badge', ''));
        $badgeType = trim((string) $this->request->post('badge_type', ''));
        $weigh     = (int) $this->request->post('weigh', 0);
        $ismenu    = (int) $this->request->post('ismenu', $type === 'menu' ? 1 : 0) === 1 ? 1 : 0;
        $status    = (int) $this->request->post('status', 1) === 1 ? 1 : 0;
        $remark    = trim((string) $this->request->post('remark', ''));

        if ($title === '' || $name === '') {
            return $this->error('规则标题与规则标识不能为空');
        }
        if (Db::name('auth_rule')->where('name', $name)->find()) {
            return $this->error('该规则标识已存在，请更换唯一标识');
        }

        $now = date('Y-m-d H:i:s');
        $newId = (int) Db::name('auth_rule')->insertGetId([
            'pid'         => $pid,
            'type'        => $type,
            'name'        => $name,
            'title'       => $title,
            'icon'        => $icon !== '' ? $icon : 'circle',
            'route'       => $route,
            'badge'       => $badge,
            'badge_type'  => $badgeType,
            'weigh'       => $weigh,
            'ismenu'      => $ismenu,
            'status'      => $status,
            'remark'      => $remark,
            'create_time' => $now,
            'update_time' => $now,
        ]);

        AuthService::recordLog('添加菜单规则', ['id' => $newId, 'name' => $name, 'title' => $title]);
        return $this->success('菜单规则已添加', ['id' => $newId]);
    }

    public function edit(): Response
    {
        $id        = (int) $this->request->post('id', 0);
        $pid       = max(0, (int) $this->request->post('pid', 0));
        $type      = (string) $this->request->post('type', 'menu') === 'action' ? 'action' : 'menu';
        $name      = trim((string) $this->request->post('name', ''));
        $title     = trim((string) $this->request->post('title', ''));
        $icon      = trim((string) $this->request->post('icon', 'circle'));
        $route     = trim((string) $this->request->post('route', ''));
        $badge     = trim((string) $this->request->post('badge', ''));
        $badgeType = trim((string) $this->request->post('badge_type', ''));
        $weigh     = (int) $this->request->post('weigh', 0);
        $ismenu    = (int) $this->request->post('ismenu', 1) === 1 ? 1 : 0;
        $status    = (int) $this->request->post('status', 1) === 1 ? 1 : 0;
        $remark    = trim((string) $this->request->post('remark', ''));

        $row = Db::name('auth_rule')->where('id', $id)->find();
        if (!$row) {
            return $this->error('规则节点不存在');
        }
        if ($title === '' || $name === '') {
            return $this->error('规则标题与规则标识不能为空');
        }
        if (AuthService::isSelfOrDescendant($id, $pid)) {
            return $this->error('父级节点不能选择自身或其子级节点');
        }
        $exists = Db::name('auth_rule')->where('name', $name)->where('id', '<>', $id)->find();
        if ($exists) {
            return $this->error('该规则标识已被其他节点使用');
        }

        Db::name('auth_rule')->where('id', $id)->update([
            'pid'         => $pid,
            'type'        => $type,
            'name'        => $name,
            'title'       => $title,
            'icon'        => $icon !== '' ? $icon : 'circle',
            'route'       => $route,
            'badge'       => $badge,
            'badge_type'  => $badgeType,
            'weigh'       => $weigh,
            'ismenu'      => $ismenu,
            'status'      => $status,
            'remark'      => $remark,
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('编辑菜单规则', ['id' => $id, 'name' => $name, 'title' => $title]);
        return $this->success('菜单规则已更新');
    }

    public function toggle(): Response
    {
        $id    = (int) $this->request->post('id', 0);
        $field = (string) $this->request->post('field', 'status');
        $value = (int) $this->request->post('value', 0) === 1 ? 1 : 0;

        if (!in_array($field, ['status', 'ismenu'], true)) {
            return $this->error('不支持的切换字段');
        }

        $row = Db::name('auth_rule')->where('id', $id)->find();
        if (!$row) {
            return $this->error('规则节点不存在');
        }

        Db::name('auth_rule')->where('id', $id)->update([
            $field        => $value,
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('切换规则属性', ['id' => $id, 'title' => $row['title'], 'field' => $field, 'value' => $value]);
        return $this->success('状态已更新');
    }

    public function del(): Response
    {
        $raw = $this->request->post('ids') ?? $this->request->post('id');
        $parts = is_array($raw) ? $raw : explode(',', (string) $raw);
        $ids = array_values(array_unique(array_filter(array_map('intval', $parts))));

        if (empty($ids)) {
            return $this->error('请选择要删除的规则节点');
        }

        $childCount = (int) Db::name('auth_rule')
            ->whereIn('pid', $ids)
            ->whereNotIn('id', $ids)
            ->count();
        if ($childCount > 0) {
            return $this->error('选中节点包含子规则，请先删除或移出子规则后再操作');
        }

        Db::name('auth_rule')->whereIn('id', $ids)->delete();
        AuthService::recordLog('删除菜单规则', ['ids' => $ids]);
        return $this->success('规则节点已删除');
    }
}
