/* 角色组管理与权限树分配逻辑 (Role Groups & RBAC Permission Tree) */
(function () {
    'use strict';

    const cfg = window.PAGE_CONFIG || {};
    const state = {
        status: 'all',
        keyword: '',
        page: 1,
        limit: 10,
        rows: [],
        ruleTree: []
    };

    const tbody = document.getElementById('table-body');
    const pageInfo = document.getElementById('page-info');
    const pageBtns = document.getElementById('page-btns');
    const searchInput = document.getElementById('search-keyword');
    const permTreeEl = document.getElementById('perm-tree');

    async function loadRuleTree() {
        try {
            const res = await HeiUI.request('/admin/auth/group/rules');
            state.ruleTree = (res.data && res.data.tree) || [];
        } catch (e) {}
    }

    function renderPermNodes(nodes) {
        return nodes.map(function (node) {
            const hasChildren = Array.isArray(node.children) && node.children.length > 0;
            const typeTag = node.type === 'action'
                ? '<span class="fa-pill fa-pill-warning" style="padding:1px 5px;font-size:11px;">节点</span>'
                : '<span class="fa-pill fa-pill-blue" style="padding:1px 5px;font-size:11px;">菜单</span>';
            return '<div class="fa-perm-node" data-node-id="' + node.id + '">' +
                '<label class="fa-perm-label">' +
                '<input type="checkbox" class="perm-check" value="' + node.id + '">' +
                typeTag + ' <span>' + HeiUI.escapeHtml(node.title) + '</span>' +
                ' <span class="fa-perm-code">(' + HeiUI.escapeHtml(node.name) + ')</span>' +
                '</label>' +
                (hasChildren ? '<div class="fa-perm-children">' + renderPermNodes(node.children) + '</div>' : '') +
                '</div>';
        }).join('');
    }

    function bindPermTreeEvents() {
        permTreeEl.querySelectorAll('.perm-check').forEach(function (cb) {
            cb.addEventListener('change', function () {
                const nodeWrap = cb.closest('.fa-perm-node');
                // 联动所有子节点
                nodeWrap.querySelectorAll('.fa-perm-children .perm-check').forEach(function (childCb) {
                    childCb.checked = cb.checked;
                });
                // 选中子节点时自动勾选祖先目录
                if (cb.checked) {
                    let parentWrap = nodeWrap.parentElement.closest('.fa-perm-node');
                    while (parentWrap) {
                        const parentCb = parentWrap.querySelector(':scope > .fa-perm-label > .perm-check');
                        if (parentCb) parentCb.checked = true;
                        parentWrap = parentWrap.parentElement.closest('.fa-perm-node');
                    }
                }
            });
        });
    }

    async function loadList() {
        tbody.innerHTML = '<tr><td colspan="8" class="fa-table-empty">正在加载角色组...</td></tr>';
        try {
            const qs = new URLSearchParams({
                status: state.status,
                keyword: state.keyword,
                page: String(state.page),
                limit: String(state.limit)
            });
            const res = await HeiUI.request('/admin/auth/group/list?' + qs.toString());
            const data = res.data;
            state.rows = data.rows || [];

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
            tbody.innerHTML = '<tr><td colspan="8" class="fa-table-empty">加载失败</td></tr>';
        }
    }

    function renderRows() {
        if (!state.rows.length) {
            tbody.innerHTML = '<tr><td colspan="8" class="fa-table-empty">暂无角色组数据</td></tr>';
            return;
        }

        tbody.innerHTML = state.rows.map(function (row) {
            const permBadge = row.is_super
                ? '<span class="fa-pill fa-pill-danger">全部权限 (*)</span>'
                : '<span class="fa-pill fa-pill-blue">已授权 ' + row.rule_count + ' 项</span>';

            const statusBadge = row.status === 1
                ? '<span class="fa-pill fa-pill-success">' + HeiUI.icon('check') + ' 正常</span>'
                : '<span class="fa-pill fa-pill-danger">' + HeiUI.icon('times') + ' 禁用</span>';

            let actions = '';
            if (cfg.canEdit) {
                actions += '<button class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + row.id + '">' + HeiUI.icon('edit') + ' 权限/编辑</button>';
            }
            if (cfg.canDel && row.id !== 1) {
                actions += '<button class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + row.id + '">' + HeiUI.icon('trash') + ' 删除</button>';
            }

            return '<tr>' +
                '<td>' + row.id + '</td>' +
                '<td style="font-weight:600;">' + HeiUI.escapeHtml(row.name) + '</td>' +
                '<td>' + HeiUI.escapeHtml(row.parent_name) + '</td>' +
                '<td>' + permBadge + '</td>' +
                '<td><span class="fa-pill fa-pill-slate">' + row.member_count + ' 人</span></td>' +
                '<td class="text-left" style="max-width:240px;">' + HeiUI.escapeHtml(row.remark || '—') + '</td>' +
                '<td>' + statusBadge + '</td>' +
                '<td><div class="fa-actions">' + actions + '</div></td>' +
                '</tr>';
        }).join('');
    }

    async function openForm(row) {
        if (!state.ruleTree.length) {
            await loadRuleTree();
        }
        const isEdit = !!row;
        const isSuper = isEdit && row.id === 1;

        document.getElementById('modal-title').textContent = isEdit ? ('编辑角色组：' + row.name) : '添加角色组';
        document.getElementById('f-id').value = isEdit ? row.id : '';
        document.getElementById('f-name').value = isEdit ? row.name : '';
        document.getElementById('f-remark').value = isEdit ? (row.remark || '') : '';
        document.getElementById('f-status').value = isEdit ? String(row.status) : '1';
        document.getElementById('f-status').disabled = isSuper;

        // 填充父级下拉
        const pidSel = document.getElementById('f-pid');
        pidSel.innerHTML = '<option value="0">顶级角色组</option>' + state.rows.filter(function (g) {
            return !isEdit || g.id !== row.id;
        }).map(function (g) {
            return '<option value="' + g.id + '">' + HeiUI.escapeHtml(g.name) + '</option>';
        }).join('');
        pidSel.value = isEdit ? String(row.pid) : '1';
        pidSel.disabled = isSuper;

        // 渲染权限树
        permTreeEl.innerHTML = renderPermNodes(state.ruleTree);
        bindPermTreeEvents();

        const checkedIds = isEdit ? (row.rule_ids || []) : [1, 2, 3];
        permTreeEl.querySelectorAll('.perm-check').forEach(function (cb) {
            if (isSuper) {
                cb.checked = true;
                cb.disabled = true;
            } else {
                cb.disabled = false;
                cb.checked = checkedIds.indexOf(parseInt(cb.value, 10)) !== -1;
            }
        });

        document.getElementById('perm-toolbar').style.display = isSuper ? 'none' : 'flex';
        document.getElementById('perm-super-tip').style.display = isSuper ? 'block' : 'none';

        HeiUI.openModal('group-modal');
    }

    async function submitForm(e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const isSuper = id === '1';
        const rules = [];
        if (!isSuper) {
            permTreeEl.querySelectorAll('.perm-check:checked').forEach(function (cb) {
                rules.push(parseInt(cb.value, 10));
            });
        }

        const payload = {
            id: id ? parseInt(id, 10) : 0,
            pid: parseInt(document.getElementById('f-pid').value, 10) || 0,
            name: document.getElementById('f-name').value.trim(),
            remark: document.getElementById('f-remark').value.trim(),
            status: parseInt(document.getElementById('f-status').value, 10),
            rules: isSuper ? '*' : rules
        };

        const url = id ? '/admin/auth/group/edit' : '/admin/auth/group/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('group-modal');
            loadList();
        } catch (err) {}
    }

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

    document.getElementById('btn-perm-all').addEventListener('click', function () {
        permTreeEl.querySelectorAll('.perm-check:not(:disabled)').forEach(function (cb) { cb.checked = true; });
    });
    document.getElementById('btn-perm-none').addEventListener('click', function () {
        permTreeEl.querySelectorAll('.perm-check:not(:disabled)').forEach(function (cb) { cb.checked = false; });
    });

    tbody.addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rows.find(function (r) { return r.id === id; });
        if (!row) return;

        if (act === 'edit') {
            openForm(row);
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('删除角色组', '确定要删除角色组 "' + row.name + '" 吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/auth/group/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '删除成功', 'success');
                loadList();
            } catch (err) {}
        }
    });

    document.getElementById('group-form').addEventListener('submit', submitForm);
    document.querySelectorAll('[data-close-modal="group-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('group-modal'); });
    });

    loadRuleTree();
    loadList();
})();
