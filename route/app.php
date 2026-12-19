<?php
// +----------------------------------------------------------------------
// | ThinkPHP [ WE CAN DO IT JUST THINK ]
// +----------------------------------------------------------------------
// | Copyright (c) 2006~2018 http://thinkphp.cn All rights reserved.
// +----------------------------------------------------------------------
// | Licensed ( http://www.apache.org/licenses/LICENSE-2.0 )
// +----------------------------------------------------------------------
// | Author: liu21st <liu21st@gmail.com>
// +----------------------------------------------------------------------
use think\facade\Route;

// 示例与健康检查路由
Route::get('think', function () {
    return 'hello,ThinkPHP8!';
});
Route::get('hello/:name', 'index/hello');
Route::get('api/ping', 'index/ping');

// HeiTask 后台管理路由组 (/admin)
Route::group('admin', function () {
    // 登录与退出
    Route::get('login', 'admin.Login/index');
    Route::post('login', 'admin.Login/submit');
    Route::rule('logout', 'admin.Login/logout', 'GET|POST');

    // 主框架、控制台、个人资料、缓存与通知
    Route::get('dashboard', 'admin.Index/dashboard');
    Route::get('profile', 'admin.Index/profile');
    Route::post('profile', 'admin.Index/updateProfile');
    Route::post('clear-cache', 'admin.Index/clearCache');
    Route::get('notifications', 'admin.Index/notifications');

    // 人生管理系统 (Life RPG)
    Route::group('life', function () {
        // 委托大厅
        Route::get('quest/list', 'admin.LifeQuest/list');
        Route::post('quest/add', 'admin.LifeQuest/add');
        Route::post('quest/edit', 'admin.LifeQuest/edit');
        Route::post('quest/del', 'admin.LifeQuest/del');
        Route::post('quest/complete', 'admin.LifeQuest/complete');
        Route::post('quest/undo', 'admin.LifeQuest/undo');
        Route::post('quest/chest', 'admin.LifeQuest/chest');
        Route::get('quest', 'admin.LifeQuest/index');

        // 角色属性档案
        Route::get('character/data', 'admin.LifeCharacter/data');
        Route::post('character/motto', 'admin.LifeCharacter/updateMotto');
        Route::get('character', 'admin.LifeCharacter/index');

        // 奖励商城与背包
        Route::get('shop/list', 'admin.LifeShop/list');
        Route::post('shop/add', 'admin.LifeShop/add');
        Route::post('shop/edit', 'admin.LifeShop/edit');
        Route::post('shop/del', 'admin.LifeShop/del');
        Route::post('shop/redeem', 'admin.LifeShop/redeem');
        Route::post('shop/use-bag', 'admin.LifeShop/useBag');
        Route::get('shop', 'admin.LifeShop/index');

        // 主线战役
        Route::get('goal/list', 'admin.LifeGoal/list');
        Route::post('goal/add', 'admin.LifeGoal/add');
        Route::post('goal/edit', 'admin.LifeGoal/edit');
        Route::post('goal/del', 'admin.LifeGoal/del');
        Route::post('goal/complete', 'admin.LifeGoal/complete');
        Route::get('goal', 'admin.LifeGoal/index');

        // 专注怀表与时光手账
        Route::get('focus/data', 'admin.LifeFocus/data');
        Route::post('focus/complete', 'admin.LifeFocus/completeFocus');
        Route::post('focus/diary', 'admin.LifeFocus/saveDiary');
        Route::get('focus', 'admin.LifeFocus/index');

        // 人生计时（存活时长与人生周历）
        Route::post('timer/save', 'admin.LifeTimer/save');
        Route::get('timer', 'admin.LifeTimer/index');

        // 个人已有资产与自定义分类仓库
        Route::get('asset/list', 'admin.LifeAsset/list');
        Route::post('asset/add', 'admin.LifeAsset/add');
        Route::post('asset/edit', 'admin.LifeAsset/edit');
        Route::post('asset/del', 'admin.LifeAsset/del');
        Route::post('asset/cat-save', 'admin.LifeAsset/saveCategory');
        Route::post('asset/cat-del', 'admin.LifeAsset/delCategory');
        Route::get('asset', 'admin.LifeAsset/index');

        // 羁绊星环（朋友与伴侣档案、头像上传、互动回忆与人情礼金账本）
        Route::get('bond/list', 'admin.LifeBond/list');
        Route::get('bond/detail', 'admin.LifeBond/detail');
        Route::get('bond/ledger', 'admin.LifeBond/ledger');
        Route::post('bond/upload', 'admin.LifeBond/uploadAvatar');
        Route::post('bond/add', 'admin.LifeBond/add');
        Route::post('bond/edit', 'admin.LifeBond/edit');
        Route::post('bond/del', 'admin.LifeBond/del');
        Route::post('bond/interact', 'admin.LifeBond/interact');
        Route::post('bond/del-log', 'admin.LifeBond/delLog');
        Route::get('bond', 'admin.LifeBond/index');
    });

    // 权限管理 (RBAC)
    Route::group('auth', function () {
        // 管理员管理
        Route::get('admin/list', 'admin.Admin/list');
        Route::post('admin/add', 'admin.Admin/add');
        Route::post('admin/edit', 'admin.Admin/edit');
        Route::post('admin/toggle', 'admin.Admin/toggle');
        Route::post('admin/del', 'admin.Admin/del');
        Route::get('admin', 'admin.Admin/index');

        // 角色组管理
        Route::get('group/list', 'admin.AuthGroup/list');
        Route::get('group/rules', 'admin.AuthGroup/rules');
        Route::post('group/add', 'admin.AuthGroup/add');
        Route::post('group/edit', 'admin.AuthGroup/edit');
        Route::post('group/del', 'admin.AuthGroup/del');
        Route::get('group', 'admin.AuthGroup/index');

        // 菜单与权限规则
        Route::get('rule/list', 'admin.AuthRule/list');
        Route::post('rule/add', 'admin.AuthRule/add');
        Route::post('rule/edit', 'admin.AuthRule/edit');
        Route::post('rule/toggle', 'admin.AuthRule/toggle');
        Route::post('rule/del', 'admin.AuthRule/del');
        Route::get('rule', 'admin.AuthRule/index');

        // 管理员操作日志
        Route::get('log/list', 'admin.AdminLog/list');
        Route::get('log/detail', 'admin.AdminLog/detail');
        Route::post('log/del', 'admin.AdminLog/del');
        Route::get('log', 'admin.AdminLog/index');
    });

    Route::get('/', 'admin.Index/index');
})->completeMatch(true);
