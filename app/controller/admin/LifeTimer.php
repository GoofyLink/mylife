<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\service\AuthService;
use app\service\LifeService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 人生计时（存活时长星盘、纪念日倒计时与人生周历星图）控制器
 * Life Chronometer controller: lived duration, milestones, and Life-in-Weeks grid
 */
class LifeTimer extends BaseAdmin
{
    protected array $ruleMap = [
        'index' => 'life/timer',
        'save'  => 'life/timer',
    ];

    public function index(): string
    {
        $adminId = (int) $this->admin['id'];
        $profile = LifeService::ensureProfile($adminId);

        $rawBirth  = (string) ($profile['birth_datetime'] ?? '');
        $hasBirth  = $rawBirth !== '';
        $birthDate = $hasBirth ? substr($rawBirth, 0, 10) : '1998-01-01';
        $birthTime = $hasBirth && strlen($rawBirth) >= 16 ? substr($rawBirth, 11, 5) : '00:00';
        $expectAge = max(30, min(150, (int) ($profile['expect_age'] ?? 80)));

        $config = [
            'has_birth'      => $hasBirth,
            'birth_date'     => $birthDate,
            'birth_time'     => $birthTime,
            'birth_datetime' => $birthDate . ' ' . $birthTime . ':00',
            'expect_age'     => $expectAge,
            'nickname'       => (string) ($this->admin['nickname'] ?: $this->admin['username']),
            'title'          => (string) ($profile['title'] ?? '见习档案官'),
        ];

        return View::fetch('/life/timer', [
            'profile'    => $profile,
            'config'     => $config,
            'configJson' => json_encode($config, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);
    }

    public function save(): Response
    {
        $adminId   = (int) $this->admin['id'];
        $birthDate = trim((string) $this->request->post('birth_date', ''));
        $birthTime = trim((string) $this->request->post('birth_time', '00:00'));
        $expectAge = max(30, min(150, (int) $this->request->post('expect_age', 80)));

        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $birthDate)) {
            return $this->error('请选择有效的出生日期 (YYYY-MM-DD)');
        }
        if (!preg_match('/^\d{2}:\d{2}(:\d{2})?$/', $birthTime)) {
            $birthTime = '00:00';
        }
        $normalizedTime = strlen($birthTime) === 5 ? ($birthTime . ':00') : $birthTime;
        $fullDatetime   = $birthDate . ' ' . $normalizedTime;

        $ts = strtotime($fullDatetime);
        if ($ts === false || $ts < strtotime('1900-01-01 00:00:00')) {
            return $this->error('出生日期超出有效范围');
        }
        if ($ts >= time()) {
            return $this->error('出生时间必须早于当前时间');
        }

        LifeService::ensureProfile($adminId);
        Db::name('life_profile')->where('admin_id', $adminId)->update([
            'birth_datetime' => $fullDatetime,
            'expect_age'     => $expectAge,
            'update_time'    => date('Y-m-d H:i:s'),
        ]);

        AuthService::recordLog('校准人生计时生辰', ['birth_datetime' => $fullDatetime, 'expect_age' => $expectAge]);

        return $this->success('人生星盘生辰校准完成！', [
            'has_birth'      => true,
            'birth_date'     => $birthDate,
            'birth_time'     => substr($normalizedTime, 0, 5),
            'birth_datetime' => $fullDatetime,
            'expect_age'     => $expectAge,
        ]);
    }
}
