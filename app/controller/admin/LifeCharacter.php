<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 角色属性档案控制器：五维雷达图、属性成长条、成就徽章墙与经验金币流水
 * Character Attributes, SVG Radar Chart, Achievements & Ledger
 */
class LifeCharacter extends BaseAdmin
{
    protected array $ruleMap = [
        'index'       => 'life/character',
        'data'        => 'life/character',
        'updatemotto' => 'life/character',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        $profile = LifeService::ensureProfile($adminId);

        return View::fetch('/life/character', [
            'profile'      => $profile,
            'profileJson'  => json_encode($profile, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'achievements' => LifeService::getAchievements($adminId, $profile),
        ]);
    }

    public function data(): Response
    {
        $adminId      = (int) $this->admin['id'];
        $profile      = LifeService::ensureProfile($adminId);
        $achievements = LifeService::getAchievements($adminId, $profile);
        $ledger       = Db::name('life_ledger')
            ->where('admin_id', $adminId)
            ->order('id', 'desc')
            ->limit(20)
            ->select()
            ->toArray();

        $focusMin  = (int) Db::name('life_focus')->where('admin_id', $adminId)->sum('duration_min');
        $questDone = (int) Db::name('life_quest_log')->where('admin_id', $adminId)->where('action', 'complete')->count();
        $goalDone  = (int) Db::name('life_goal')->where('admin_id', $adminId)->where('status', 2)->count();

        return $this->success('ok', [
            'profile'      => $profile,
            'achievements' => $achievements,
            'ledger'       => $ledger,
            'summary'      => [
                'focus_min'  => $focusMin,
                'quest_done' => $questDone,
                'goal_done'  => $goalDone,
            ],
        ]);
    }

    public function updateMotto(): Response
    {
        $adminId = (int) $this->admin['id'];
        $title   = trim((string) $this->request->post('title', ''));
        $motto   = trim((string) $this->request->post('motto', ''));

        if ($title === '') {
            return $this->error('称号不能为空');
        }

        LifeService::ensureProfile($adminId);
        Db::name('life_profile')->where('admin_id', $adminId)->update([
            'title'       => mb_substr($title, 0, 60),
            'motto'       => mb_substr($motto, 0, 200),
            'update_time' => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('修改角色称号与座右铭', ['title' => $title]);
        return $this->success('角色称号与座右铭已更新', ['profile' => LifeService::ensureProfile($adminId)]);
    }
}
