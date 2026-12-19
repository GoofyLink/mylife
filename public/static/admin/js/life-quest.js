/* 委托大厅交互逻辑 (Quests, Daily Habits, Penalties & Daily AP Chests) */
(function () {
    'use strict';

    const state = {
        type: 'daily',
        keyword: '',
        rows: [],
        profile: null
    };

    const listEl = document.getElementById('quest-list');
    const searchInput = document.getElementById('search-keyword');

    function stars(n) {
        const count = Math.max(1, Math.min(5, parseInt(n, 10) || 1));
        return '<span style="color:#D8B77C;letter-spacing:1px;">' + '★'.repeat(count) + '</span>' +
            '<span style="color:rgba(168,132,77,0.28);">' + '★'.repeat(5 - count) + '</span>';
    }

    function renderProfileBar(p) {
        if (!p) return;
        state.profile = p;
        document.getElementById('ap-num').textContent = p.daily_ap;
        document.getElementById('ap-fill').style.width = Math.min(100, p.daily_ap) + '%';
        document.getElementById('bar-lv').textContent = 'Lv.' + p.level + ' ' + p.title;
        document.getElementById('bar-gold').textContent = p.gold + ' 金币';
        document.getElementById('bar-gems').textContent = p.gems + ' 星钻';

        const chestRow = document.getElementById('chest-row');
        chestRow.innerHTML = (p.chests || []).map(function (c) {
            const cls = c.claimed ? 'is-claimed' : (c.claimable ? 'is-claimable' : '');
            const statusText = c.claimed ? '已开启 ✓' : (c.claimable ? '立即开启 ✦' : (c.tier + ' AP 解锁'));
            const gemTag = c.gems > 0 ? (' · +' + c.gems + '星钻') : '';
            return '<button type="button" class="gm-chest-btn ' + cls + '" data-chest="' + c.tier + '"' +
                (c.claimable ? '' : ' disabled') + '>' +
                '<div><div style="font-family:var(--gm-font-serif);font-weight:700;font-size:13px;">✦ ' + HeiUI.escapeHtml(c.name) + '</div>' +
                '<div style="font-size:11px;opacity:.82;margin-top:2px;">+' + c.gold + '金 · +' + c.exp + 'EXP' + gemTag + '</div></div>' +
                '<span class="fa-pill ' + (c.claimable ? 'fa-pill-danger' : 'fa-pill-slate') + '" style="font-size:11px;">' + statusText + '</span>' +
                '</button>';
        }).join('');
    }

    async function loadList() {
        listEl.innerHTML = '<div style="text-align:center;padding:34px;color:var(--gm-muted);">正在加载委托档案...</div>';
        try {
            const qs = new URLSearchParams({ type: state.type, keyword: state.keyword });
            const res = await HeiUI.request('/admin/life/quest/list?' + qs.toString());
            const d = res.data;
            state.rows = d.rows || [];
            renderProfileBar(d.profile);

            if (d.counts) {
                document.getElementById('cnt-daily').textContent = d.counts.daily;
                document.getElementById('cnt-main').textContent = d.counts.main;
                document.getElementById('cnt-side').textContent = d.counts.side;
                document.getElementById('cnt-debuff').textContent = d.counts.debuff;
                document.getElementById('cnt-all').textContent = d.counts.all;
            }
            renderRows();
        } catch (e) {
            listEl.innerHTML = '<div style="text-align:center;padding:34px;color:var(--gm-muted);">加载失败，请点击刷新</div>';
        }
    }

    function renderRows() {
        if (!state.rows.length) {
            listEl.innerHTML = '<div style="text-align:center;padding:42px;color:var(--gm-muted);">该分类下暂无委托，点击右上「发布新委托」开启自律之旅吧 ✦</div>';
            return;
        }

        const typeLabels = { daily: '每日', main: '主线', side: '支线', debuff: '警示' };
        listEl.innerHTML = state.rows.map(function (r) {
            const isDebuff = r.quest_type === 'debuff';
            const rowCls = isDebuff ? 'is-debuff-strip' : (r.done_today ? 'is-done-strip' : '');

            let rewardPills = '';
            if (isDebuff) {
                rewardPills = '<span class="fa-pill fa-pill-danger">金币 ' + r.reward_gold + '</span>' +
                    '<span class="fa-pill fa-pill-warning">' + HeiUI.escapeHtml(r.attr_name) + ' ' + r.attr_delta + '</span>';
            } else {
                rewardPills = '<span class="fa-pill fa-pill-warning">+' + r.reward_exp + ' EXP</span>' +
                    '<span class="fa-pill fa-pill-slate">+' + r.reward_gold + ' 金币</span>' +
                    '<span class="fa-pill fa-pill-blue">' + HeiUI.escapeHtml(r.attr_name) + ' +' + r.attr_delta + '</span>' +
                    (r.reward_ap > 0 ? '<span class="fa-pill fa-pill-success">+' + r.reward_ap + ' 活跃</span>' : '');
            }

            let actionBtn = '';
            if (isDebuff) {
                actionBtn = '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="complete" data-id="' + r.id + '">记录破戒</button>';
            } else if (r.done_today) {
                actionBtn = '<span class="fa-pill fa-pill-success">✦ 已达成</span>' +
                    '<button type="button" class="fa-btn fa-btn-default fa-btn-xs" data-act="undo" data-id="' + r.id + '">撤回</button>';
            } else {
                actionBtn = '<button type="button" class="gm-strip-btn" data-act="complete" data-id="' + r.id + '">完成领取</button>';
            }

            return '<div class="gm-strip-row ' + rowCls + '">' +
                '<div class="gm-strip-main">' +
                '<span class="gm-strip-pip ' + (r.quest_type === 'main' ? 'is-get' : '') + '"></span>' +
                '<div class="gm-strip-info">' +
                '<div class="gm-strip-title">' +
                '<span class="fa-pill ' + (isDebuff ? 'fa-pill-danger' : 'fa-pill-slate') + '" style="padding:1px 6px;font-size:11px;">' + (typeLabels[r.quest_type] || r.quest_type) + '</span>' +
                '<span>' + HeiUI.escapeHtml(r.title) + '</span>' +
                stars(r.difficulty) +
                (r.streak > 0 ? '<span class="fa-pill fa-pill-danger" style="padding:1px 6px;font-size:11px;">🔥 连签 ' + r.streak + '天</span>' : '') +
                (r.goal_title ? '<span class="fa-pill fa-pill-blue" style="padding:1px 6px;font-size:11px;">战役：' + HeiUI.escapeHtml(r.goal_title) + '</span>' : '') +
                '</div>' +
                '<div class="gm-strip-meta" style="margin-top:6px;align-items:center;gap:6px;">' +
                rewardPills +
                (r.remark ? '<span style="margin-left:6px;color:var(--gm-muted);font-family:var(--gm-font-sans);">' + HeiUI.escapeHtml(r.remark) + '</span>' : '') +
                '</div></div></div>' +
                '<div class="fa-actions">' +
                actionBtn +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + r.id + '">编辑</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + r.id + '">删除</button>' +
                '</div></div>';
        }).join('');
    }

    function openForm(row) {
        const isEdit = !!row;
        document.getElementById('modal-title').textContent = isEdit ? '编辑委托' : '发布新委托';
        document.getElementById('f-id').value = isEdit ? row.id : '';
        document.getElementById('f-type').value = isEdit ? row.quest_type : (state.type === 'all' ? 'daily' : state.type);
        document.getElementById('f-title').value = isEdit ? row.title : '';
        document.getElementById('f-remark').value = isEdit ? (row.remark || '') : '';
        document.getElementById('f-attr').value = isEdit ? row.attr_key : 'will';
        document.getElementById('f-goal').value = isEdit ? String(row.goal_id || 0) : '0';
        document.getElementById('f-difficulty').value = isEdit ? String(row.difficulty) : '3';
        document.getElementById('f-exp').value = isEdit ? String(row.reward_exp) : '40';
        document.getElementById('f-gold').value = isEdit ? String(row.reward_gold) : '25';
        document.getElementById('f-ap').value = isEdit ? String(row.reward_ap) : '20';
        document.getElementById('f-attr-delta').value = isEdit ? String(row.attr_delta) : '2';
        document.getElementById('f-weigh').value = isEdit ? String(row.weigh) : '50';
        HeiUI.openModal('quest-modal');
    }

    document.querySelectorAll('.fa-nav-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.fa-nav-tab').forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            state.type = tab.getAttribute('data-type');
            loadList();
        });
    });

    document.getElementById('btn-refresh').addEventListener('click', loadList);
    document.getElementById('btn-add').addEventListener('click', function () { openForm(null); });
    document.getElementById('btn-search').addEventListener('click', function () {
        state.keyword = searchInput.value.trim();
        loadList();
    });
    searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { state.keyword = searchInput.value.trim(); loadList(); }
    });

    document.getElementById('chest-row').addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-chest]');
        if (!btn || btn.disabled) return;
        const tier = parseInt(btn.getAttribute('data-chest'), 10);
        try {
            const res = await HeiUI.request('/admin/life/quest/chest', { method: 'POST', data: { tier: tier } });
            if (window.HeiGameFX) {
                HeiGameFX.sfx.chime();
                HeiGameFX.spawnBurst(e.clientX, e.clientY, '宝箱开启 ✦');
            }
            HeiUI.toast(res.msg || '宝箱已开启', 'success');
            if (res.data && res.data.leveled_up) {
                HeiUI.toast('✦ 恭喜升级至 Lv.' + res.data.new_level + '！', 'success');
            }
            loadList();
        } catch (err) {}
    });

    listEl.addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rows.find(function (r) { return r.id === id; });
        if (!row) return;

        if (act === 'edit') {
            openForm(row);
        } else if (act === 'complete') {
            try {
                const res = await HeiUI.request('/admin/life/quest/complete', { method: 'POST', data: { id: id } });
                const d = res.data || {};
                if (window.HeiGameFX) {
                    if (d.quest_type === 'debuff') HeiGameFX.sfx.stamp();
                    else HeiGameFX.sfx.chime();
                    HeiGameFX.spawnBurst(e.clientX, e.clientY, d.quest_type === 'debuff' ? (d.gold_delta + ' 金币') : ('+' + d.exp_delta + ' EXP · +' + d.gold_delta + '金'));
                }
                HeiUI.toast(res.msg || '完成！', d.quest_type === 'debuff' ? 'error' : 'success');
                if (d.leveled_up) {
                    HeiUI.toast('✦ 恭喜升级！指挥官已晋升至 Lv.' + d.new_level + '！', 'success');
                }
                loadList();
            } catch (err) {}
        } else if (act === 'undo') {
            try {
                const res = await HeiUI.request('/admin/life/quest/undo', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '已撤回', 'info');
                loadList();
            } catch (err) {}
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除委托', '确定要删除委托「' + row.title + '」吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/quest/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '已删除', 'success');
                loadList();
            } catch (err) {}
        }
    });

    document.getElementById('quest-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const payload = {
            id: id ? parseInt(id, 10) : 0,
            quest_type: document.getElementById('f-type').value,
            title: document.getElementById('f-title').value.trim(),
            remark: document.getElementById('f-remark').value.trim(),
            attr_key: document.getElementById('f-attr').value,
            goal_id: parseInt(document.getElementById('f-goal').value, 10) || 0,
            difficulty: parseInt(document.getElementById('f-difficulty').value, 10) || 2,
            reward_exp: parseInt(document.getElementById('f-exp').value, 10) || 0,
            reward_gold: parseInt(document.getElementById('f-gold').value, 10) || 0,
            reward_ap: parseInt(document.getElementById('f-ap').value, 10) || 0,
            attr_delta: parseInt(document.getElementById('f-attr-delta').value, 10) || 1,
            weigh: parseInt(document.getElementById('f-weigh').value, 10) || 50
        };
        const url = id ? '/admin/life/quest/edit' : '/admin/life/quest/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('quest-modal');
            loadList();
        } catch (err) {}
    });

    document.querySelectorAll('[data-close-modal="quest-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('quest-modal'); });
    });

    loadList();
})();
