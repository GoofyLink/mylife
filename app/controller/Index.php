<?php

namespace app\controller;

use app\BaseController;
use think\facade\App;
use think\facade\Db;

class Index extends BaseController
{
    public function index()
    {
        $tpVersion  = App::version();
        $phpVersion = PHP_VERSION;
        $dbStatus   = '未连接';
        $dbOk       = false;

        try {
            $row = Db::query('SELECT DATABASE() AS db, VERSION() AS ver');
            $dbName = $row[0]['db'] ?? '';
            $dbVer  = $row[0]['ver'] ?? '';
            $dbStatus = "{$dbName} (MySQL {$dbVer})";
            $dbOk = true;
        } catch (\Throwable $e) {
            $dbStatus = '连接失败: ' . $e->getMessage();
        }

        $safeTp  = htmlspecialchars($tpVersion, ENT_QUOTES, 'UTF-8');
        $safePhp = htmlspecialchars($phpVersion, ENT_QUOTES, 'UTF-8');
        $safeDb  = htmlspecialchars($dbStatus, ENT_QUOTES, 'UTF-8');
        $badgeColor = $dbOk ? '#3D5B47' : '#B95825';
        $badgeText  = $dbOk ? '正常 (Connected)' : '异常 (Error)';

        return <<<HTML
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>HeiTask - 游戏运营指挥中枢</title>
    <link rel="stylesheet" href="/static/admin/css/admin.css?v=5">
</head>
<body class="fa-login-body">
    <div class="gm-split-card">
        <span class="gm-corner gm-corner-tl"></span>
        <span class="gm-corner gm-corner-tr"></span>
        <span class="gm-corner gm-corner-bl"></span>
        <span class="gm-corner gm-corner-br"></span>

        <div class="gm-split-art">
            <div class="gm-split-art-top">
                <span class="gm-art-badge">✦ SERVER ONLINE · TP v{$safeTp}</span>
            </div>
            <div class="gm-split-art-bottom">
                <div class="gm-art-caption">
                    <div class="gm-art-char-name">✦ HeiTask 游戏后台中枢</div>
                    <div class="gm-art-char-quote">「本地服务与 heitask 数据库已全部连通，随时可进入大厅调度角色权限与审计记录。」</div>
                </div>
            </div>
        </div>

        <div class="gm-split-form">
            <div style="display:flex;align-items:center;gap:14px;padding-bottom:18px;border-bottom:1px solid rgba(168,132,77,.32);margin-bottom:18px;">
                <div class="fa-avatar" style="width:52px;height:52px;">
                    <img src="/static/admin/img/commander-avatar.jpg" alt="HeiTask">
                </div>
                <div>
                    <h1 class="gm-gold-title" style="margin:0;font-size:26px;letter-spacing:2px;">HEITASK</h1>
                    <div class="gm-micro-en" style="margin-top:4px;">GAME COMMAND ARCHIVE</div>
                </div>
            </div>

            <div class="gm-kv-row"><span class="gm-kv-label">✦ 核心框架</span><span class="gm-kv-val">ThinkPHP v{$safeTp}</span></div>
            <div class="gm-kv-row"><span class="gm-kv-label">✦ 脚本引擎</span><span class="gm-kv-val">PHP {$safePhp}</span></div>
            <div class="gm-kv-row"><span class="gm-kv-label">✦ 数据库档案</span><span class="gm-kv-val"><span style="display:inline-block;padding:1px 8px;border-radius:3px;font-size:11.5px;background:{$badgeColor};color:#FFF7E4;margin-right:6px;">{$badgeText}</span>{$safeDb}</span></div>

            <div style="margin-top:24px;display:flex;flex-direction:column;gap:10px;">
                <a class="fa-btn fa-btn-success" style="height:40px;font-family:var(--gm-font-serif);font-size:15px;letter-spacing:2px;" href="/admin">进入指挥后台 · ENTER</a>
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                    <a class="fa-btn fa-btn-dark" href="/admin/login">管理员登录</a>
                    <a class="fa-btn fa-btn-default" href="/api/ping">/api/ping (JSON)</a>
                </div>
            </div>
        </div>
    </div>
    <script src="/static/admin/js/game-fx.js?v=1"></script>
</body>
</html>
HTML;
    }

    public function hello($name = 'ThinkPHP8')
    {
        return 'hello,' . $name;
    }

    public function ping()
    {
        $dbConnected = false;
        $database    = '';

        try {
            $row = Db::query('SELECT DATABASE() AS db');
            $database    = $row[0]['db'] ?? '';
            $dbConnected = true;
        } catch (\Throwable $e) {
            $dbConnected = false;
        }

        return json([
            'code'         => 0,
            'msg'          => 'ok',
            'app'          => 'heitask',
            'thinkphp'     => App::version(),
            'php'          => PHP_VERSION,
            'db_connected' => $dbConnected,
            'database'     => $database,
            'time'         => date('Y-m-d H:i:s'),
        ]);
    }
}
