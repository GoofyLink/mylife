<?php
declare(strict_types=1);

namespace app\controller\admin;

use app\BaseController;
use app\service\AuthService;
use think\exception\HttpResponseException;
use think\facade\View;
use think\Response;

/**
 * 后台公共基础控制器：统一处理登录鉴权、RBAC 权限校验与 JSON 响应
 * Base controller for all authenticated admin endpoints
 */
abstract class BaseAdmin extends BaseController
{
    /** @var array<string, mixed>|null */
    protected ?array $admin = null;

    /** @var string[] 无需权限节点校验的方法名 */
    protected array $noNeedRight = [];

    /** @var array<string, string> 方法名 => 权限规则标识映射 */
    protected array $ruleMap = [];

    protected function initialize(): void
    {
        parent::initialize();

        $this->admin = AuthService::getAdmin();
        if (!$this->admin) {
            $this->abortUnauthorized();
        }

        $action = strtolower($this->request->action());
        $noRight = array_map('strtolower', $this->noNeedRight);
        if (!in_array($action, $noRight, true) && isset($this->ruleMap[$action])) {
            $ruleName = $this->ruleMap[$action];
            if (!AuthService::check((int) $this->admin['id'], $ruleName)) {
                $this->abortForbidden($ruleName);
            }
        }

        View::assign([
            'currentAdmin' => $this->admin,
            'siteName'     => 'HeiTask',
        ]);
    }

    protected function can(string $ruleName): bool
    {
        return $this->admin !== null && AuthService::check((int) $this->admin['id'], $ruleName);
    }

    protected function isJsonRequest(): bool
    {
        $accept = strtolower((string) $this->request->header('accept', ''));
        return $this->request->isAjax()
            || str_contains($accept, 'application/json')
            || $this->request->isPost();
    }

    protected function success(string $msg = '操作成功', mixed $data = null, int $code = 0): Response
    {
        return json([
            'code' => $code,
            'msg'  => $msg,
            'data' => $data,
        ]);
    }

    protected function error(string $msg = '操作失败', int $code = 1, int $httpStatus = 200): Response
    {
        return json([
            'code' => $code,
            'msg'  => $msg,
            'data' => null,
        ], $httpStatus);
    }

    protected function abortUnauthorized(): never
    {
        if ($this->isJsonRequest()) {
            throw new HttpResponseException(
                json(['code' => 401, 'msg' => '登录状态已失效，请重新登录', 'data' => ['redirect' => '/admin/login']], 401)
            );
        }

        throw new HttpResponseException(redirect('/admin/login'));
    }

    protected function abortForbidden(string $ruleName): never
    {
        $msg = '您没有权限执行此操作 (' . $ruleName . ')';
        if ($this->isJsonRequest()) {
            throw new HttpResponseException(
                json(['code' => 403, 'msg' => $msg, 'data' => null], 403)
            );
        }

        $html = '<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>403 无权限</title>'
            . '<style>body{font-family:"Songti SC",Georgia,-apple-system,sans-serif;background:#1E1612;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;color:#E7D8B5;}'
            . '.box{background:#2D211B;padding:36px 44px;border-radius:6px;border:1px solid #A8844D;box-shadow:0 12px 32px rgba(0,0,0,.5);text-align:center;max-width:440px;}'
            . 'h2{margin:0 0 10px;color:#D26A33;letter-spacing:1px;}p{color:#C7B796;margin:0;font-size:14px;}</style></head>'
            . '<body><div class="box"><h2>✦ 403 无访问权限</h2><p>' . htmlspecialchars($msg, ENT_QUOTES, 'UTF-8') . '</p></div></body></html>';

        throw new HttpResponseException(Response::create($html, 'html', 403));
    }
}
