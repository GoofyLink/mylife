/* 管理员操作日志页面逻辑 (Admin Audit Logs) */
(function () {
    'use strict';

    const cfg = window.PAGE_CONFIG || {};
    const state = {
        method: 'ALL',
        keyword: '',
        page: 1,
        limit: 15,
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
        if (batchDelBtn) batchDelBtn.disabled = state.selected.size === 0;
    }

    async function loadList() {
        tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">正在加载操作日志...</td></tr>';
        try {
            const qs = new URLSearchParams({
                method: state.method,
                keyword: state.keyword,
                page: String(state.page),
                limit: String(state.limit)
            });
            const res = await HeiUI.request('/admin/auth/log/list?' + qs.toString());
            const data = res.data;
            state.rows = data.rows || [];
            state.selected.clear();
            if (checkAll) checkAll.checked = false;
            updateBatchBtn();

            if (data.counts) {
                document.getElementById('cnt-all').textContent = data.counts.all;
                document.getElementById('cnt-post').textContent = data.counts.post;
                document.getElementById('cnt-get').textContent = data.counts.get;
            }

            renderRows();
            HeiUI.renderPagination(pageBtns, pageInfo, data.total || 0, data.page || 1, data.limit || 15, function (p) {
                state.page = p;
                loadList();
            });
        } catch (e) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">加载失败</td></tr>';
        }
    }

    function renderRows() {
        if (!state.rows.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">暂无操作日志记录</td></tr>';
            return;
        }

        tbody.innerHTML = state.rows.map(function (row) {
            const methodPill = row.method === 'POST'
                ? '<span class="fa-pill fa-pill-danger">POST</span>'
                : '<span class="fa-pill fa-pill-blue">' + HeiUI.escapeHtml(row.method) + '</span>';

            let actions = '';
            if (cfg.canDetail) {
                actions += '<button class="fa-btn fa-btn-primary fa-btn-xs" data-act="detail" data-id="' + row.id + '">' + HeiUI.icon('eye') + ' 详情</button>';
            }
            if (cfg.canDel) {
                actions += '<button class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + row.id + '">' + HeiUI.icon('trash') + ' 删除</button>';
            }

            return '<tr>' +
                '<td><input type="checkbox" class="row-check" value="' + row.id + '"></td>' +
                '<td>' + row.id + '</td>' +
                '<td><span class="fa-pill fa-pill-blue">' + HeiUI.escapeHtml(row.username) + '</span></td>' +
                '<td style="font-weight:500;">' + HeiUI.escapeHtml(row.title) + '</td>' +
                '<td>' + methodPill + '</td>' +
                '<td class="text-left" style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + HeiUI.escapeHtml(row.url) + '">' +
                '<span class="fa-copy-link" data-copy="' + HeiUI.escapeHtml(row.url) + '">' + HeiUI.escapeHtml(row.url) + '</span></td>' +
                '<td><span class="fa-pill fa-pill-slate">' + HeiUI.escapeHtml(row.ip) + '</span></td>' +
                '<td>' + HeiUI.escapeHtml(row.create_time) + '</td>' +
                '<td><div class="fa-actions">' + actions + '</div></td>' +
                '</tr>';
        }).join('');
    }

    async function openDetail(id) {
        try {
            const res = await HeiUI.request('/admin/auth/log/detail?id=' + id);
            const d = res.data;
            document.getElementById('d-id').textContent = '#' + d.id;
            document.getElementById('d-user').textContent = d.username + ' (ID: ' + d.admin_id + ')';
            document.getElementById('d-title').textContent = d.title;
            document.getElementById('d-method').textContent = d.method;
            document.getElementById('d-url').textContent = d.url;
            document.getElementById('d-ip').textContent = d.ip;
            document.getElementById('d-time').textContent = d.create_time;
            document.getElementById('d-ua').textContent = d.useragent || '—';
            document.getElementById('d-content').textContent = d.pretty_content || '{}';
            HeiUI.openModal('log-detail-modal');
        } catch (err) {}
    }

    document.querySelectorAll('.fa-nav-tab').forEach(function (tab) {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.fa-nav-tab').forEach(function (t) { t.classList.remove('is-active'); });
            tab.classList.add('is-active');
            state.method = tab.getAttribute('data-method');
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

    if (checkAll) {
        checkAll.addEventListener('change', function () {
            state.selected.clear();
            tbody.querySelectorAll('.row-check').forEach(function (cb) {
                cb.checked = checkAll.checked;
                if (cb.checked) state.selected.add(parseInt(cb.value, 10));
            });
            updateBatchBtn();
        });
    }

    if (batchDelBtn) {
        batchDelBtn.addEventListener('click', async function () {
            if (!state.selected.size) return;
            const ok = await HeiUI.confirm('删除操作日志', '确定要删除选中的 ' + state.selected.size + ' 条日志记录吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/auth/log/del', { method: 'POST', data: { ids: Array.from(state.selected) } });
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

        if (act === 'detail') {
            openDetail(id);
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除日志', '确定要删除日志 #' + id + ' 吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/auth/log/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '删除成功', 'success');
                loadList();
            } catch (err) {}
        }
    });

    document.querySelectorAll('[data-close-modal="log-detail-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('log-detail-modal'); });
    });

    loadList();
})();
