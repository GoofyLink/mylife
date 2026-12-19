/* 主线战役 (长期目标/OKR) 交互逻辑 */
(function () {
    'use strict';

    const state = { status: 'all', rows: [] };
    const listEl = document.getElementById('goal-list');

    async function loadList() {
        listEl.innerHTML = '<div style="text-align:center;padding:34px;color:var(--gm-muted);">正在加载主线战役...</div>';
        try {
            const res = await HeiUI.request('/admin/life/goal/list?status=' + state.status);
            state.rows = (res.data && res.data.rows) || [];
            renderRows();
        } catch (e) {
            listEl.innerHTML = '<div style="text-align:center;padding:34px;color:var(--gm-muted);">加载失败</div>';
        }
    }

    function renderRows() {
        if (!state.rows.length) {
            listEl.innerHTML = '<div style="text-align:center;padding:42px;color:var(--gm-muted);">暂无主线战役，点击「开启新战役」设定你的季度/年度大目标 ✦</div>';
            return;
        }
        listEl.innerHTML = state.rows.map(function (g) {
            const done = g.status === 2;
            const daysTag = done
                ? '<span class="fa-pill fa-pill-success">✦ 已凯旋</span>'
                : (g.days_left !== null
                    ? '<span class="fa-pill ' + (g.days_left <= 7 ? 'fa-pill-danger' : 'fa-pill-slate') + '">剩余 ' + g.days_left + ' 天</span>'
                    : '<span class="fa-pill fa-pill-muted">长期目标</span>');

            return '<div class="gm-reward-card" style="gap:14px;">' +
                '<div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
                '<div style="display:flex;gap:6px;align-items:center;">' +
                '<span class="fa-pill fa-pill-blue">' + HeiUI.escapeHtml(g.attr_name) + '主线</span>' +
                daysTag +
                '</div>' +
                '<span class="fa-pill fa-pill-warning">+' + g.reward_exp + ' EXP · +' + g.reward_gold + '金 · +' + g.reward_gems + '星钻</span>' +
                '</div>' +
                '<div style="font-family:var(--gm-font-serif);font-size:18px;font-weight:700;color:var(--gm-cream-hi);margin-bottom:5px;">✦ ' + HeiUI.escapeHtml(g.title) + '</div>' +
                '<div style="font-size:12.5px;color:var(--gm-cream-dim);line-height:1.5;">' + HeiUI.escapeHtml(g.description || '按阶段拆分委托任务，稳步达成里程碑') + '</div>' +
                '</div>' +
                '<div>' +
                '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--gm-brass-hi);margin-bottom:6px;">' +
                '<span>关联子任务：' + g.quest_done + ' / ' + g.quest_total + '</span>' +
                '<strong style="font-family:var(--gm-font-mono);">' + g.progress + '%</strong>' +
                '</div>' +
                '<div class="gm-gauge-track" style="height:9px;"><div class="gm-gauge-fill ' + (g.progress >= 80 ? 'is-full' : '') + '" style="width:' + g.progress + '%;"></div></div>' +
                '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">' +
                (!done ? '<button type="button" class="fa-btn fa-btn-success fa-btn-xs" data-act="complete" data-id="' + g.id + '">✦ 达成结项领星钻</button>' : '') +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + g.id + '">编辑进度</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + g.id + '">删除</button>' +
                '</div></div></div>';
        }).join('');
    }

    function openForm(row) {
        const isEdit = !!row;
        document.getElementById('modal-title').textContent = isEdit ? '编辑主线战役' : '开启新主线战役';
        document.getElementById('f-id').value = isEdit ? row.id : '';
        document.getElementById('f-title').value = isEdit ? row.title : '';
        document.getElementById('f-desc').value = isEdit ? (row.description || '') : '';
        document.getElementById('f-attr').value = isEdit ? row.attr_key : 'int';
        document.getElementById('f-deadline').value = isEdit ? (row.deadline || '') : '';
        document.getElementById('f-progress').value = isEdit ? String(row.progress) : '0';
        document.getElementById('f-exp').value = isEdit ? String(row.reward_exp) : '300';
        document.getElementById('f-gold').value = isEdit ? String(row.reward_gold) : '200';
        document.getElementById('f-gems').value = isEdit ? String(row.reward_gems) : '5';
        HeiUI.openModal('goal-modal');
    }

    document.querySelectorAll('.fa-nav-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.fa-nav-tab').forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            state.status = tab.getAttribute('data-status');
            loadList();
        });
    });

    document.getElementById('btn-refresh').addEventListener('click', loadList);
    document.getElementById('btn-add').addEventListener('click', function () { openForm(null); });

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
            const ok = await HeiUI.confirm('达成主线战役', '确认「' + row.title + '」已达成并一次性领取 +' + row.reward_gems + ' 星钻与高额经验吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/goal/complete', { method: 'POST', data: { id: id } });
                if (window.HeiGameFX) {
                    HeiGameFX.sfx.chime();
                    HeiGameFX.spawnBurst(e.clientX, e.clientY, '战役凯旋 ✦');
                }
                HeiUI.toast(res.msg || '恭喜达成！', 'success');
                loadList();
            } catch (err) {}
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除主线战役', '确定删除「' + row.title + '」吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/goal/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '已删除', 'success');
                loadList();
            } catch (err) {}
        }
    });

    document.getElementById('goal-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const payload = {
            id: id ? parseInt(id, 10) : 0,
            title: document.getElementById('f-title').value.trim(),
            description: document.getElementById('f-desc').value.trim(),
            attr_key: document.getElementById('f-attr').value,
            deadline: document.getElementById('f-deadline').value,
            progress: parseInt(document.getElementById('f-progress').value, 10) || 0,
            reward_exp: parseInt(document.getElementById('f-exp').value, 10) || 300,
            reward_gold: parseInt(document.getElementById('f-gold').value, 10) || 200,
            reward_gems: parseInt(document.getElementById('f-gems').value, 10) || 5
        };
        const url = id ? '/admin/life/goal/edit' : '/admin/life/goal/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('goal-modal');
            loadList();
        } catch (err) {}
    });

    document.querySelectorAll('[data-close-modal="goal-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('goal-modal'); });
    });

    loadList();
})();
