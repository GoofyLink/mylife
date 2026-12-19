/* 菜单与权限规则树形管理逻辑 (Menu & Permission Rules CRUD) */
(function () {
    'use strict';

    const cfg = window.PAGE_CONFIG || {};
    const state = {
        status: 'all',
        type: 'all',
        keyword: '',
        rows: [],
        parents: []
    };

    const tbody = document.getElementById('table-body');
    const summaryEl = document.getElementById('table-summary');
    const searchInput = document.getElementById('search-keyword');

    async function loadList() {
        tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">正在加载菜单规则...</td></tr>';
        try {
            const qs = new URLSearchParams({
                status: state.status,
                type: state.type,
                keyword: state.keyword
            });
            const res = await HeiUI.request('/admin/auth/rule/list?' + qs.toString());
            const data = res.data;
            state.rows = data.rows || [];
            state.parents = data.parents || [];

            if (data.counts) {
                document.getElementById('cnt-all').textContent = data.counts.all;
                document.getElementById('cnt-menu').textContent = data.counts.menu;
                document.getElementById('cnt-action').textContent = data.counts.action;
                document.getElementById('cnt-hidden').textContent = data.counts.hidden;
            }

            renderRows();
            summaryEl.textContent = '共显示 ' + state.rows.length + ' 条规则节点（修改菜单后刷新浏览器主框架即可同步左侧导航）';
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">加载失败</td></tr>';
        }
    }

    function renderRows() {
        if (!state.rows.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">暂无匹配的规则节点</td></tr>';
            return;
        }

        tbody.innerHTML = state.rows.map(function (row) {
            const indent = (row.depth || 0) * 20;
            const prefix = row.depth > 0 ? '<span style="color:var(--gm-brass);margin-right:6px;">├─</span>' : '';
            const typeBadge = row.type === 'menu'
                ? '<span class="fa-pill fa-pill-blue">菜单</span>'
                : '<span class="fa-pill fa-pill-warning">操作节点</span>';

            const menuSwitch = '<label class="fa-switch"><input type="checkbox" class="rule-toggle" data-field="ismenu" data-id="' + row.id + '"' +
                (row.ismenu === 1 ? ' checked' : '') + (cfg.canEdit ? '' : ' disabled') + '><span class="fa-switch-slider"></span></label>';

            const statusSwitch = '<label class="fa-switch"><input type="checkbox" class="rule-toggle" data-field="status" data-id="' + row.id + '"' +
                (row.status === 1 ? ' checked' : '') + (cfg.canEdit ? '' : ' disabled') + '><span class="fa-switch-slider"></span></label>';

            let actions = '';
            if (cfg.canAdd) {
                actions += '<button class="fa-btn fa-btn-success fa-btn-xs" data-act="add-child" data-id="' + row.id + '">' + HeiUI.icon('plus') + ' 子项</button>';
            }
            if (cfg.canEdit) {
                actions += '<button class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + row.id + '">' + HeiUI.icon('edit') + ' 编辑</button>';
            }
            if (cfg.canDel) {
                actions += '<button class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + row.id + '">' + HeiUI.icon('trash') + ' 删除</button>';
            }

            return '<tr>' +
                '<td>' + row.id + '</td>' +
                '<td class="text-left" style="padding-left:' + (14 + indent) + 'px;font-weight:' + (row.depth === 0 ? '600' : '400') + ';">' +
                prefix + HeiUI.icon(row.icon || 'circle') + ' <span style="margin-left:4px;">' + HeiUI.escapeHtml(row.title) + '</span></td>' +
                '<td>' + typeBadge + '</td>' +
                '<td class="text-left"><span class="fa-copy-link" data-copy="' + HeiUI.escapeHtml(row.name) + '">' + HeiUI.escapeHtml(row.name) + '</span></td>' +
                '<td class="text-left" style="font-family:var(--gm-font-mono);font-size:12px;color:var(--gm-cream-dim);">' + HeiUI.escapeHtml(row.route || '—') + '</td>' +
                '<td>' + row.weigh + '</td>' +
                '<td>' + menuSwitch + '</td>' +
                '<td>' + statusSwitch + '</td>' +
                '<td><div class="fa-actions">' + actions + '</div></td>' +
                '</tr>';
        }).join('');
    }

    function fillParentSelect(excludeId) {
        const sel = document.getElementById('f-pid');
        sel.innerHTML = '<option value="0">顶级目录</option>' + state.parents.filter(function (p) {
            return p.id !== excludeId;
        }).map(function (p) {
            const pad = '　'.repeat(p.depth || 0) + (p.depth > 0 ? '├─ ' : '');
            return '<option value="' + p.id + '">' + pad + HeiUI.escapeHtml(p.title) + ' (' + HeiUI.escapeHtml(p.name) + ')</option>';
        }).join('');
    }

    function openForm(row, presetPid) {
        const isEdit = !!row;
        fillParentSelect(isEdit ? row.id : 0);

        document.getElementById('modal-title').textContent = isEdit ? ('编辑规则 #' + row.id) : '添加菜单/权限规则';
        document.getElementById('f-id').value = isEdit ? row.id : '';
        document.getElementById('f-pid').value = isEdit ? String(row.pid) : String(presetPid || 0);
        document.getElementById('f-type').value = isEdit ? row.type : (presetPid ? 'action' : 'menu');
        document.getElementById('f-title').value = isEdit ? row.title : '';
        document.getElementById('f-name').value = isEdit ? row.name : '';
        document.getElementById('f-route').value = isEdit ? (row.route || '') : '';
        document.getElementById('f-icon').value = isEdit ? (row.icon || 'circle') : 'circle';
        document.getElementById('f-weigh').value = isEdit ? String(row.weigh) : '0';
        document.getElementById('f-badge').value = isEdit ? (row.badge || '') : '';
        document.getElementById('f-badge-type').value = isEdit ? (row.badge_type || '') : '';
        document.getElementById('f-ismenu').value = isEdit ? String(row.ismenu) : (presetPid ? '0' : '1');
        document.getElementById('f-status').value = isEdit ? String(row.status) : '1';
        document.getElementById('f-remark').value = isEdit ? (row.remark || '') : '';

        HeiUI.openModal('rule-modal');
    }

    async function submitForm(e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const payload = {
            id: id ? parseInt(id, 10) : 0,
            pid: parseInt(document.getElementById('f-pid').value, 10) || 0,
            type: document.getElementById('f-type').value,
            title: document.getElementById('f-title').value.trim(),
            name: document.getElementById('f-name').value.trim(),
            route: document.getElementById('f-route').value.trim(),
            icon: document.getElementById('f-icon').value.trim() || 'circle',
            weigh: parseInt(document.getElementById('f-weigh').value, 10) || 0,
            badge: document.getElementById('f-badge').value.trim(),
            badge_type: document.getElementById('f-badge-type').value,
            ismenu: parseInt(document.getElementById('f-ismenu').value, 10),
            status: parseInt(document.getElementById('f-status').value, 10),
            remark: document.getElementById('f-remark').value.trim()
        };

        const url = id ? '/admin/auth/rule/edit' : '/admin/auth/rule/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('rule-modal');
            loadList();
        } catch (err) {}
    }

    document.querySelectorAll('.fa-nav-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.fa-nav-tab').forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            const filter = tab.getAttribute('data-filter');
            state.status = 'all';
            state.type = 'all';
            if (filter === 'menu') state.type = 'menu';
            if (filter === 'action') state.type = 'action';
            if (filter === 'hidden') state.status = '0';
            loadList();
        });
    });

    document.getElementById('btn-refresh').addEventListener('click', loadList);
    document.getElementById('btn-search').addEventListener('click', function () {
        state.keyword = searchInput.value.trim();
        loadList();
    });
    searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            state.keyword = searchInput.value.trim();
            loadList();
        }
    });

    const addBtn = document.getElementById('btn-add');
    if (addBtn) addBtn.addEventListener('click', function () { openForm(null, 0); });

    tbody.addEventListener('change', async function (e) {
        const toggle = e.target.closest('.rule-toggle');
        if (!toggle) return;
        const id = parseInt(toggle.getAttribute('data-id'), 10);
        const field = toggle.getAttribute('data-field');
        const value = toggle.checked ? 1 : 0;
        try {
            const res = await HeiUI.request('/admin/auth/rule/toggle', { method: 'POST', data: { id: id, field: field, value: value } });
            HeiUI.toast(res.msg || '已更新', 'success');
        } catch (err) {
            toggle.checked = !toggle.checked;
        }
    });

    tbody.addEventListener('click', async function (e) {
        const copyEl = e.target.closest('[data-copy]');
        if (copyEl) {
            HeiUI.copyText(copyEl.getAttribute('data-copy'));
            return;
        }
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rows.find(function (r) { return r.id === id; });
        if (!row) return;

        if (act === 'add-child') {
            openForm(null, row.id);
        } else if (act === 'edit') {
            openForm(row, 0);
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除规则节点', '确定要删除 "' + row.title + '" (' + row.name + ') 吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/auth/rule/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '删除成功', 'success');
                loadList();
            } catch (err) {}
        }
    });

    document.getElementById('rule-form').addEventListener('submit', submitForm);
    document.querySelectorAll('[data-close-modal="rule-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('rule-modal'); });
    });

    loadList();
})();
