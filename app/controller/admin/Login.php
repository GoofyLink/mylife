<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\BaseController;
use app\service\AuthService;
use think\facade\Db;
use think\facade\View;
use think\Response;

/**
 * 后台登录与退出控制器
 * Admin login and logout controller
 */
class Login extends BaseController
{
    public function index(): Response|string
    {
        if (AuthService::getAdmin()) {
            return redirect('/admin');
        }

        return View::fetch('/login', [
            'siteName' => 'HeiTask',
            'isDebug'  => (bool) env('APP_DEBUG', false),
        ]);
    }

    public function submit(): Response
    {
        $username = trim((string) $this->request->post('username', ''));
        $password = (string) $this->request->post('password', '');

        if ($username === '' || $password === '') {
            return json(['code' => 1, 'msg' => '请输入管理员账号和密码']);
        }

        $admin = Db::name('admin')->where('username', $username)->find();
        if (!$admin) {
            return json(['code' => 1, 'msg' => '账号或密码错误']);
        }

        if ((int) $admin['status'] !== 1) {
            return json(['code' => 1, 'msg' => '该管理员账号已被禁用，请联系超级管理员']);
        }

        if (!password_verify($password, (string) $admin['password'])) {
            Db::name('admin')->where('id', $admin['id'])->inc('login_failure')->update();
            AuthService::recordLog('管理员登录失败', ['username' => $username, 'reason' => '密码错误'], [
                'id'       => (int) $admin['id'],
                'username' => (string) $admin['username'],
            ]);
            return json(['code' => 1, 'msg' => '账号或密码错误']);
        }

        Db::name('admin')->where('id', $admin['id'])->update([
            'login_failure' => 0,
            'login_time'    => date('Y-m-d H:i:s'),
            'login_ip'      => $this->request->ip(),
            'update_time'   => date('Y-m-d H:i:s'),
        ]);

        AuthService::login((int) $admin['id']);
        AuthService::recordLog('登录后台系统', ['username' => $username], [
            'id'       => (int) $admin['id'],
            'username' => (string) $admin['username'],
        ]);

        return json([
            'code' => 0,
            'msg'  => '登录成功，正在进入控制台...',
            'data' => ['redirect' => '/admin'],
        ]);
    }

    public function logout(): Response
    {
        $admin = AuthService::getAdmin();
        if ($admin) {
            AuthService::recordLog('退出后台系统', [], $admin);
        }
        AuthService::logout();

        if ($this->request->isAjax()) {
            return json(['code' => 0, 'msg' => '已安全退出', 'data' => ['redirect' => '/admin/login']]);
        }

        return redirect('/admin/login');
    }
}
