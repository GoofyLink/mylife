/* 奖励商城 & 道具背包交互逻辑 (Self-Reward Shop & Inventory Bag) */
(function () {
    'use strict';

    const state = {
        tab: 'shop',
        rewards: [],
        bag: [],
        ledger: [],
        profile: null
    };

    const limitMap = { unlimited: '不限次', daily: '每日限1次', weekly: '每周限1次', once: '限兑1次' };

    async function loadAll() {
        try {
            const res = await HeiUI.request('/admin/life/shop/list');
            const d = res.data;
            state.rewards = d.rewards || [];
            state.bag     = d.bag || [];
            state.ledger  = d.ledger || [];
            state.profile = d.profile;

            document.getElementById('shop-gold').textContent = d.profile.gold;
            document.getElementById('shop-gems').textContent = d.profile.gems;
            document.getElementById('shop-bag-cnt').textContent = d.profile.bag_unused;
            document.getElementById('cnt-shop').textContent = state.rewards.length;
            document.getElementById('cnt-bag').textContent = state.bag.length;
            document.getElementById('cnt-ledger').textContent = state.ledger.length;

            renderCurrentTab();
        } catch (e) {}
    }

    function renderCurrentTab() {
        document.getElementById('pane-shop').style.display = state.tab === 'shop' ? 'block' : 'none';
        document.getElementById('pane-bag').style.display = state.tab === 'bag' ? 'block' : 'none';
        document.getElementById('pane-ledger').style.display = state.tab === 'ledger' ? 'block' : 'none';

        if (state.tab === 'shop') renderShop();
        if (state.tab === 'bag') renderBag();
        if (state.tab === 'ledger') renderLedger();
    }

    function renderShop() {
        const grid = document.getElementById('shop-grid');
        if (!state.rewards.length) {
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:42px;color:var(--gm-muted);">商城暂无上架奖励，点击「上架新奖励」为自己定制犒劳吧 ✦</div>';
            return;
        }
        const p = state.profile || { gold: 0, gems: 0 };

        grid.innerHTML = state.rewards.map(function (r) {
            const isGem = r.cost_type === 'gems';
            const unit  = isGem ? '星钻' : '金币';
            const canAfford = (isGem ? p.gems : p.gold) >= r.cost_amount;
            return '<div class="gm-reward-card ' + (isGem ? 'is-gem-item' : '') + '">' +
                '<div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
                '<span class="fa-pill ' + (isGem ? 'fa-pill-blue' : 'fa-pill-slate') + '" style="font-size:11px;">' + HeiUI.escapeHtml(r.category) + '</span>' +
                '<span class="fa-pill fa-pill-muted" style="font-size:11px;">' + (limitMap[r.limit_type] || '不限次') + ' · 已兑 ' + r.redeem_count + '</span>' +
                '</div>' +
                '<div style="font-family:var(--gm-font-serif);font-size:17px;font-weight:700;color:var(--gm-cream-hi);margin-bottom:6px;">✦ ' + HeiUI.escapeHtml(r.title) + '</div>' +
                '<div style="font-size:12.5px;color:var(--gm-cream-dim);line-height:1.5;">' + HeiUI.escapeHtml(r.description || '努力达成目标后的正当犒劳') + '</div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;justify-content:space-between;padding-top:12px;border-top:1px dashed rgba(168,132,77,0.32);">' +
                '<div class="gm-reward-price">' + r.cost_amount + ' <small style="font-size:12px;color:var(--gm-brass-hi);">' + unit + '</small></div>' +
                '<div class="fa-actions">' +
                '<button type="button" class="fa-btn ' + (canAfford ? 'fa-btn-success' : 'fa-btn-default') + ' fa-btn-xs" data-act="redeem" data-id="' + r.id + '"' + (canAfford ? '' : ' title="余额不足"') + '>立即兑换</button>' +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + r.id + '">编辑</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + r.id + '">删</button>' +
                '</div></div></div>';
        }).join('');

        if (window.HeiGameFX) HeiGameFX.initTiltCards('#shop-grid .gm-reward-card');
    }

    function renderBag() {
        const list = document.getElementById('bag-list');
        if (!state.bag.length) {
            list.innerHTML = '<div style="text-align:center;padding:40px;color:var(--gm-muted);">背包空空如也，快去完成委托赚金币兑换犒劳吧！</div>';
            return;
        }
        list.innerHTML = state.bag.map(function (item) {
            const unused = item.status === 'unused';
            const unit = item.cost_type === 'gems' ? '星钻' : '金币';
            return '<div class="gm-strip-row ' + (unused ? '' : 'is-done-strip') + '">' +
                '<div class="gm-strip-main">' +
                '<span class="gm-strip-pip ' + (unused ? '' : 'is-get') + '"></span>' +
                '<div class="gm-strip-info">' +
                '<div class="gm-strip-title">' +
                '<span>' + HeiUI.escapeHtml(item.reward_title) + '</span>' +
                '<span class="fa-pill ' + (unused ? 'fa-pill-warning' : 'fa-pill-success') + '" style="font-size:11px;">' + (unused ? '待享用' : '已核销') + '</span>' +
                '</div>' +
                '<div class="gm-strip-meta"><span>消耗 ' + item.cost_amount + ' ' + unit + '</span><span>兑换于 ' + item.redeem_time + '</span>' +
                (item.use_time ? '<span>核销于 ' + item.use_time + '</span>' : '') + '</div>' +
                '</div></div>' +
                (unused ? '<button type="button" class="gm-strip-btn" data-use-bag="' + item.id + '">核销使用</button>' : '<span class="fa-pill fa-pill-muted">已享用 ✦</span>') +
                '</div>';
        }).join('');
    }

    function renderLedger() {
        const tbody = document.getElementById('shop-ledger-body');
        if (!state.ledger.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="fa-table-empty">暂无金币/星钻流水</td></tr>';
            return;
        }
        tbody.innerHTML = state.ledger.map(function (r) {
            const sign = r.delta >= 0 ? ('+' + r.delta) : String(r.delta);
            return '<tr>' +
                '<td><span class="fa-pill ' + (r.currency === 'gems' ? 'fa-pill-blue' : 'fa-pill-warning') + '">' + (r.currency === 'gems' ? '星钻' : '金币') + '</span></td>' +
                '<td><span class="fa-pill ' + (r.delta >= 0 ? 'fa-pill-success' : 'fa-pill-danger') + '">' + sign + '</span></td>' +
                '<td>' + r.balance_after + '</td>' +
                '<td>' + HeiUI.escapeHtml(r.source) + '</td>' +
                '<td class="text-left">' + HeiUI.escapeHtml(r.remark || '—') + '</td>' +
                '<td>' + HeiUI.escapeHtml(r.create_time) + '</td>' +
                '</tr>';
        }).join('');
    }

    function openForm(row) {
        const isEdit = !!row;
        document.getElementById('modal-title').textContent = isEdit ? '编辑奖励商品' : '上架新奖励';
        document.getElementById('f-id').value = isEdit ? row.id : '';
        document.getElementById('f-title').value = isEdit ? row.title : '';
        document.getElementById('f-desc').value = isEdit ? (row.description || '') : '';
        document.getElementById('f-category').value = isEdit ? row.category : '日常犒劳';
        document.getElementById('f-cost-type').value = isEdit ? row.cost_type : 'gold';
        document.getElementById('f-cost-amount').value = isEdit ? String(row.cost_amount) : '80';
        document.getElementById('f-limit').value = isEdit ? row.limit_type : 'daily';
        HeiUI.openModal('reward-modal');
    }

    document.querySelectorAll('.fa-nav-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.fa-nav-tab').forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            state.tab = tab.getAttribute('data-tab');
            renderCurrentTab();
        });
    });

    document.getElementById('btn-refresh').addEventListener('click', loadAll);
    document.getElementById('btn-add').addEventListener('click', function () { openForm(null); });

    document.getElementById('shop-grid').addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rewards.find(function (r) { return r.id === id; });
        if (!row) return;

        if (act === 'edit') {
            openForm(row);
        } else if (act === 'redeem') {
            const unit = row.cost_type === 'gems' ? '星钻' : '金币';
            const ok = await HeiUI.confirm('兑换现实奖励', '确认花费 ' + row.cost_amount + ' ' + unit + ' 兑换「' + row.title + '」并放入背包吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/shop/redeem', { method: 'POST', data: { id: id } });
                if (window.HeiGameFX) {
                    HeiGameFX.sfx.chime();
                    HeiGameFX.spawnBurst(e.clientX, e.clientY, '-' + row.cost_amount + ' ' + unit);
                }
                HeiUI.toast(res.msg || '兑换成功', 'success');
                loadAll();
            } catch (err) {}
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除商品', '确定要下架删除「' + row.title + '」吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/shop/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '已删除', 'success');
                loadAll();
            } catch (err) {}
        }
    });

    document.getElementById('bag-list').addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-use-bag]');
        if (!btn) return;
        const id = parseInt(btn.getAttribute('data-use-bag'), 10);
        try {
            const res = await HeiUI.request('/admin/life/shop/use-bag', { method: 'POST', data: { id: id } });
            if (window.HeiGameFX) {
                HeiGameFX.sfx.stamp();
                HeiGameFX.spawnBurst(e.clientX, e.clientY, '已核销 ✦');
            }
            HeiUI.toast(res.msg || '已核销享用', 'success');
            loadAll();
        } catch (err) {}
    });

    document.getElementById('reward-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const payload = {
            id: id ? parseInt(id, 10) : 0,
            title: document.getElementById('f-title').value.trim(),
            description: document.getElementById('f-desc').value.trim(),
            category: document.getElementById('f-category').value.trim(),
            cost_type: document.getElementById('f-cost-type').value,
            cost_amount: parseInt(document.getElementById('f-cost-amount').value, 10) || 60,
            limit_type: document.getElementById('f-limit').value
        };
        const url = id ? '/admin/life/shop/edit' : '/admin/life/shop/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('reward-modal');
            loadAll();
        } catch (err) {}
    });

    document.querySelectorAll('[data-close-modal="reward-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('reward-modal'); });
    });

    loadAll();
})();
