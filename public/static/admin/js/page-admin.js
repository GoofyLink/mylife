/* 管理员管理页面逻辑 (Admin Users CRUD) */
(function () {
    'use strict';

    const cfg = window.PAGE_CONFIG || {};
    const state = {
        status: 'all',
        keyword: '',
        page: 1,
        limit: 10,
        rows: [],
        selected: new Set()
    };

    const tbody = document.getElementById('table-body');
    const pageInfo = document.getElementById('page-info');
    const pageBtns = document.getElementById('page-btns');
    const checkAll = document.getElementById('check-all');
    const batchDelBtn = document.getElementById('btn-batch-del');
    const searchInput = document.getElementById('search-keyword');

    function updateBatchBtn() {
        if (batchDelBtn) {
            batchDelBtn.disabled = state.selected.size === 0;
        }
    }

    async function loadList() {
        tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">正在加载数据...</td></tr>';
        try {
            const qs = new URLSearchParams({
                status: state.status,
                keyword: state.keyword,
                page: String(state.page),
                limit: String(state.limit)
            });
            const res = await HeiUI.request('/admin/auth/admin/list?' + qs.toString());
            const data = res.data;
            state.rows = data.rows || [];
            state.selected.clear();
            if (checkAll) checkAll.checked = false;
            updateBatchBtn();

            if (data.counts) {
                document.getElementById('cnt-all').textContent = data.counts.all;
                document.getElementById('cnt-normal').textContent = data.counts.normal;
                document.getElementById('cnt-disabled').textContent = data.counts.disabled;
            }

            renderRows();
            HeiUI.renderPagination(pageBtns, pageInfo, data.total || 0, data.page || 1, data.limit || 10, function (p) {
                state.page = p;
                loadList();
            });
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">加载失败，请点击刷新重试</td></tr>';
        }
    }

    function renderRows() {
        if (!state.rows.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">暂无符合条件的管理员记录</td></tr>';
            return;
        }

        tbody.innerHTML = state.rows.map(function (row) {
            const protectedRow = row.id === 1 || row.is_self;
            const groupsHtml = (row.group_names && row.group_names.length)
                ? row.group_names.map(function (n) { return '<span class="fa-pill fa-pill-blue">' + HeiUI.escapeHtml(n) + '</span>'; }).join(' ')
                : '<span class="fa-pill fa-pill-muted">未分配</span>';

            const statusHtml = row.status === 1
                ? '<span class="fa-pill fa-pill-success">' + HeiUI.icon('check') + ' 正常</span>'
                : '<span class="fa-pill fa-pill-danger">' + HeiUI.icon('times') + ' 已禁用</span>';

            let actions = '';
            if (cfg.canEdit) {
                actions += '<button class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + row.id + '">' + HeiUI.icon('edit') + ' 编辑</button>';
                if (!protectedRow) {
                    if (row.status === 1) {
                        actions += '<button class="fa-btn fa-btn-warning fa-btn-xs" data-act="toggle" data-status="0" data-id="' + row.id + '">禁用</button>';
                    } else {
                        actions += '<button class="fa-btn fa-btn-success fa-btn-xs" data-act="toggle" data-status="1" data-id="' + row.id + '">启用</button>';
                    }
                }
            }
            if (cfg.canDel && !protectedRow) {
                actions += '<button class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + row.id + '">' + HeiUI.icon('trash') + ' 删除</button>';
            }

            return '<tr>' +
                '<td><input type="checkbox" class="row-check" value="' + row.id + '"' + (protectedRow ? ' disabled' : '') + '></td>' +
                '<td>' + row.id + '</td>' +
                '<td><span class="fa-copy-link" data-copy="' + HeiUI.escapeHtml(row.username) + '">' + HeiUI.escapeHtml(row.username) + ' ' + HeiUI.icon('copy') + '</span></td>' +
                '<td>' + HeiUI.escapeHtml(row.nickname) + '</td>' +
                '<td>' + groupsHtml + '</td>' +
                '<td>' + HeiUI.escapeHtml(row.mobile || '—') + '</td>' +
                '<td>' + statusHtml + '</td>' +
                '<td>' + HeiUI.escapeHtml(row.login_time || '—') + '</td>' +
                '<td><div class="fa-actions">' + (actions || '<span style="color:var(--gm-muted);">受保护</span>') + '</div></td>' +
                '</tr>';
        }).join('');
    }

    function openForm(row) {
        const isEdit = !!row;
        document.getElementById('modal-title').textContent = isEdit ? ('编辑管理员 #' + row.id) : '添加管理员';
        document.getElementById('f-id').value = isEdit ? row.id : '';
        const userEl = document.getElementById('f-username');
        userEl.value = isEdit ? row.username : '';
        userEl.disabled = isEdit;
        document.getElementById('f-nickname').value = isEdit ? (row.nickname || '') : '';
        document.getElementById('f-password').value = '';
        document.getElementById('f-password-help').textContent = isEdit ? '留空表示不修改原密码（如需修改至少 6 位）' : '请设置初始登录密码（至少 6 位）';
        document.getElementById('f-email').value = isEdit ? (row.email || '') : '';
        document.getElementById('f-mobile').value = isEdit ? (row.mobile || '') : '';
        document.getElementById('f-status').value = isEdit ? String(row.status) : '1';
        document.getElementById('f-status').disabled = isEdit && (row.id === 1 || row.is_self);

        const selectedIds = isEdit ? (row.group_ids || []) : [2];
        document.querySelectorAll('#f-groups input[type="checkbox"]').forEach(function (cb) {
            cb.checked = selectedIds.indexOf(parseInt(cb.value, 10)) !== -1;
        });

        HeiUI.openModal('admin-modal');
    }

    async function submitForm(e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const groupIds = [];
        document.querySelectorAll('#f-groups input[type="checkbox"]:checked').forEach(function (cb) {
            groupIds.push(parseInt(cb.value, 10));
        });

        const payload = {
            id: id ? parseInt(id, 10) : 0,
            username: document.getElementById('f-username').value.trim(),
            nickname: document.getElementById('f-nickname').value.trim(),
            password: document.getElementById('f-password').value,
            email: document.getElementById('f-email').value.trim(),
            mobile: document.getElementById('f-mobile').value.trim(),
            status: parseInt(document.getElementById('f-status').value, 10),
            group_ids: groupIds
        };

        const url = id ? '/admin/auth/admin/edit' : '/admin/auth/admin/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('admin-modal');
            loadList();
        } catch (err) {}
    }

    // Event bindings
    document.querySelectorAll('.fa-nav-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.fa-nav-tab').forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            state.status = tab.getAttribute('data-status');
            state.page = 1;
            loadList();
        });
    });

    document.getElementById('btn-refresh').addEventListener('click', loadList);
    document.getElementById('btn-search').addEventListener('click', function () {
        state.keyword = searchInput.value.trim();
        state.page = 1;
        loadList();
    });
    searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
            state.keyword = searchInput.value.trim();
            state.page = 1;
            loadList();
        }
    });

    const addBtn = document.getElementById('btn-add');
    if (addBtn) addBtn.addEventListener('click', function () { openForm(null); });

    if (checkAll) {
        checkAll.addEventListener('change', function () {
            state.selected.clear();
            tbody.querySelectorAll('.row-check:not(:disabled)').forEach(function (cb) {
                cb.checked = checkAll.checked;
                if (cb.checked) state.selected.add(parseInt(cb.value, 10));
            });
            updateBatchBtn();
        });
    }

    if (batchDelBtn) {
        batchDelBtn.addEventListener('click', async function () {
            if (!state.selected.size) return;
            const ok = await HeiUI.confirm('批量删除管理员', '确定要删除选中的 ' + state.selected.size + ' 个管理员吗？此操作不可撤销。');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/auth/admin/del', { method: 'POST', data: { ids: Array.from(state.selected) } });
                HeiUI.toast(res.msg || '删除成功', 'success');
                loadList();
            } catch (err) {}
        });
    }

    tbody.addEventListener('click', async function (e) {
        const copyEl = e.target.closest('[data-copy]');
        if (copyEl) {
            HeiUI.copyText(copyEl.getAttribute('data-copy'));
            return;
        }
        const cb = e.target.closest('.row-check');
        if (cb) {
            const id = parseInt(cb.value, 10);
            if (cb.checked) state.selected.add(id); else state.selected.delete(id);
            updateBatchBtn();
            return;
        }
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rows.find(function (r) { return r.id === id; });
        if (!row) return;

        if (act === 'edit') {
            openForm(row);
        } else if (act === 'toggle') {
            const targetStatus = parseInt(btn.getAttribute('data-status'), 10);
            try {
                const res = await HeiUI.request('/admin/auth/admin/toggle', { method: 'POST', data: { id: id, status: targetStatus } });
                HeiUI.toast(res.msg || '状态已更新', 'success');
                loadList();
            } catch (err) {}
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除管理员', '确定要删除管理员 "' + row.username + '" 吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/auth/admin/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '删除成功', 'success');
                loadList();
            } catch (err) {}
        }
    });

    document.getElementById('admin-form').addEventListener('submit', submitForm);
    document.querySelectorAll('[data-close-modal="admin-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('admin-modal'); });
    });

    loadList();
})();
