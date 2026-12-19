/* 我的资产与装备仓库交互逻辑 (Personal Assets & Custom Categories) */
(function () {
    'use strict';

    const state = {
        categoryId: 'all',
        status: 'all',
        keyword: '',
        viewMode: 'grid', // 'grid' | 'table'
        categories: [],
        rows: []
    };

    const rarityMeta = {
        legendary: { label: '传说 ★★★★★', pill: 'fa-pill-danger' },
        epic:      { label: '史诗 ★★★★',  pill: 'fa-pill-blue' },
        rare:      { label: '精良 ★★★',   pill: 'fa-pill-warning' },
        common:    { label: '普通 ★★',    pill: 'fa-pill-slate' }
    };

    const statusMeta = {
        using:   { label: '服役中',   pill: 'fa-pill-success' },
        idle:    { label: '闲置封存', pill: 'fa-pill-warning' },
        sold:    { label: '已转手',   pill: 'fa-pill-slate' },
        retired: { label: '已退役',   pill: 'fa-pill-muted' }
    };

    const tonePill = {
        brass: 'fa-pill-warning',
        navy:  'fa-pill-blue',
        ochre: 'fa-pill-danger',
        sage:  'fa-pill-success',
        slate: 'fa-pill-slate'
    };

    function fmtMoney(n) {
        const num = Number(n || 0);
        return '¥' + num.toLocaleString('en-US', { minimumFractionDigits: num >= 1000 ? 0 : 2, maximumFractionDigits: 2 });
    }

    async function loadList() {
        try {
            const qs = new URLSearchParams({
                category_id: String(state.categoryId),
                status: state.status,
                keyword: state.keyword
            });
            const res = await HeiUI.request('/admin/life/asset/list?' + qs.toString());
            const d = res.data;
            state.categories = d.categories || [];
            state.rows       = d.rows || [];

            // 更新顶部 4 项总览
            const s = d.summary || {};
            document.getElementById('sum-val').textContent     = fmtMoney(s.total_value || 0);
            document.getElementById('sum-buy').textContent     = fmtMoney(s.total_purchase || 0);
            document.getElementById('sum-units').textContent   = (s.total_units || 0) + ' 件';
            document.getElementById('sum-units-sub').textContent = '服役 ' + (s.active_count || 0) + ' 项 · ' + (s.category_count || 0) + ' 个分类';
            document.getElementById('sum-daily').textContent   = fmtMoney(s.daily_cost_sum || 0) + '/天';

            renderCategoryTabs(d.total_all || 0);
            renderCategoryBreakdown();
            syncAssetCategorySelect();
            renderCategoryManagerList();
            renderContent();
        } catch (e) {}
    }

    function renderCategoryTabs(totalAll) {
        const tabsEl = document.getElementById('cat-tabs');
        let html = '<button type="button" class="fa-nav-tab' + (state.categoryId === 'all' ? ' is-active' : '') + '" data-cat="all">' +
            '<span>全部资产</span><span class="fa-tab-count">' + totalAll + '</span></button>';

        state.categories.forEach(function (c) {
            const act = String(state.categoryId) === String(c.id) ? ' is-active' : '';
            html += '<button type="button" class="fa-nav-tab' + act + '" data-cat="' + c.id + '">' +
                '<span>' + HeiUI.escapeHtml(c.name) + '</span><span class="fa-tab-count">' + c.item_count + '</span></button>';
        });
        tabsEl.innerHTML = html;
    }

    function renderCategoryBreakdown() {
        const wrap = document.getElementById('cat-breakdown');
        wrap.innerHTML = state.categories.map(function (c) {
            const act = String(state.categoryId) === String(c.id) ? ' is-active' : '';
            return '<div class="gm-cat-mini' + act + '" data-cat="' + c.id + '">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;margin-bottom:5px;">' +
                '<strong style="font-family:var(--gm-font-serif);color:var(--gm-cream-hi);">✦ ' + HeiUI.escapeHtml(c.name) + '</strong>' +
                '<span style="font-family:var(--gm-font-mono);font-size:11px;color:var(--gm-brass-hi);">' + c.pct + '%</span>' +
                '</div>' +
                '<div class="gm-gauge-track" style="height:5px;"><div class="gm-gauge-fill ' + (c.pct >= 50 ? 'is-full' : '') + '" style="width:' + Math.max(c.held_count > 0 ? 4 : 0, c.pct) + '%;"></div></div>' +
                '<div style="margin-top:5px;display:flex;justify-content:space-between;font-size:11px;color:var(--gm-muted);">' +
                '<span>' + c.item_count + ' 项</span><span style="font-family:var(--gm-font-mono);color:var(--gm-cream-dim);">' + fmtMoney(c.total_value) + '</span>' +
                '</div></div>';
        }).join('');
    }

    function syncAssetCategorySelect() {
        const sel = document.getElementById('f-cat');
        if (!sel) return;
        const curVal = sel.value;
        sel.innerHTML = state.categories.map(function (c) {
            return '<option value="' + c.id + '">' + HeiUI.escapeHtml(c.name) + (c.en_label ? ' (' + HeiUI.escapeHtml(c.en_label) + ')' : '') + '</option>';
        }).join('') + '<option value="0">未分类</option>';
        if (curVal && Array.from(sel.options).some(function (o) { return o.value === curVal; })) {
            sel.value = curVal;
        } else if (sel.options.length > 0) {
            sel.value = sel.options[0].value;
        }
    }

    function renderContent() {
        const gridEl  = document.getElementById('asset-grid');
        const tableWrap = document.getElementById('asset-table-wrap');
        gridEl.style.display    = state.viewMode === 'grid'  ? 'grid'  : 'none';
        tableWrap.style.display = state.viewMode === 'table' ? 'block' : 'none';

        if (state.viewMode === 'grid') renderGrid();
        else renderTable();
    }

    function renderGrid() {
        const grid = document.getElementById('asset-grid');
        if (!state.rows.length) {
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:44px;color:var(--gm-muted);">该分类下暂无登记资产，点击「登记新资产」或右上「管理分类」开始整理你的个人装备库 ✦</div>';
            return;
        }

        grid.innerHTML = state.rows.map(function (r) {
            const rm = rarityMeta[r.rarity] || rarityMeta.rare;
            const sm = statusMeta[r.status] || statusMeta.using;
            const tp = tonePill[r.category_tone] || 'fa-pill-slate';
            const retiredCls = (r.status === 'sold' || r.status === 'retired') ? 'is-retired' : '';
            const dayText = r.days_owned > 0 ? ('陪伴 ' + r.days_owned + ' 天 · 日均 ' + fmtMoney(r.daily_cost)) : '未填写购入日期';

            return '<div class="gm-asset-card rarity-' + r.rarity + ' ' + retiredCls + '">' +
                '<div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
                '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
                '<span class="fa-pill ' + tp + '" style="font-size:11px;padding:1px 7px;">' + HeiUI.escapeHtml(r.category_name) + '</span>' +
                '<span class="fa-pill ' + rm.pill + '" style="font-size:11px;padding:1px 7px;">' + rm.label + '</span>' +
                '</div>' +
                '<span class="fa-pill ' + sm.pill + '" style="font-size:11px;padding:1px 7px;">' + sm.label + '</span>' +
                '</div>' +
                '<div style="font-family:var(--gm-font-serif);font-size:17px;font-weight:700;color:var(--gm-cream-hi);margin-bottom:5px;">' +
                HeiUI.escapeHtml(r.name) + (r.quantity > 1 ? ' <small style="color:var(--gm-brass-hi);">×' + r.quantity + '</small>' : '') +
                '</div>' +
                '<div style="font-size:12px;color:var(--gm-muted);margin-bottom:10px;">' +
                (r.location ? '📍 ' + HeiUI.escapeHtml(r.location) + ' &nbsp;·&nbsp; ' : '') +
                HeiUI.escapeHtml(r.remark || '个人珍藏装备档案') +
                '</div>' +
                '<div class="gm-asset-metrics">' +
                '<div><div class="gm-metric-k">当前估值</div><div class="gm-metric-v">' + fmtMoney(r.total_value) + '</div></div>' +
                '<div><div class="gm-metric-k">购入投入</div><div class="gm-metric-v" style="color:var(--gm-cream-dim);">' + fmtMoney(r.total_purchase) + '</div></div>' +
                '</div>' +
                '</div>' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding-top:8px;border-top:1px dashed rgba(168,132,77,0.28);">' +
                '<span style="font-size:11.5px;color:var(--gm-brass-hi);font-family:var(--gm-font-mono);">' + dayText + '</span>' +
                '<div class="fa-actions">' +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + r.id + '">编辑</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + r.id + '">删除</button>' +
                '</div></div></div>';
        }).join('');

        if (window.HeiGameFX) HeiGameFX.initTiltCards('#asset-grid .gm-asset-card');
    }

    function renderTable() {
        const tbody = document.getElementById('asset-table-body');
        if (!state.rows.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="fa-table-empty">暂无匹配的资产记录</td></tr>';
            return;
        }
        tbody.innerHTML = state.rows.map(function (r) {
            const rm = rarityMeta[r.rarity] || rarityMeta.rare;
            const sm = statusMeta[r.status] || statusMeta.using;
            return '<tr>' +
                '<td class="text-left" style="font-weight:600;">' + HeiUI.escapeHtml(r.name) + (r.quantity > 1 ? ' ×' + r.quantity : '') + '</td>' +
                '<td><span class="fa-pill ' + (tonePill[r.category_tone] || 'fa-pill-slate') + '" style="font-size:11px;">' + HeiUI.escapeHtml(r.category_name) + '</span></td>' +
                '<td><span class="fa-pill ' + rm.pill + '" style="font-size:11px;">' + rm.label + '</span></td>' +
                '<td>' + fmtMoney(r.total_purchase) + '</td>' +
                '<td style="font-weight:700;color:var(--gm-cream-hi);">' + fmtMoney(r.total_value) + '</td>' +
                '<td>' + (r.days_owned > 0 ? (r.days_owned + '天 / ' + fmtMoney(r.daily_cost)) : '—') + '</td>' +
                '<td>' + HeiUI.escapeHtml(r.location || '—') + '</td>' +
                '<td><span class="fa-pill ' + sm.pill + '" style="font-size:11px;">' + sm.label + '</span></td>' +
                '<td><div class="fa-actions">' +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-act="edit" data-id="' + r.id + '">编辑</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + r.id + '">删除</button>' +
                '</div></td></tr>';
        }).join('');
    }

    function openAssetForm(row) {
        const isEdit = !!row;
        syncAssetCategorySelect();
        document.getElementById('asset-modal-title').textContent = isEdit ? ('编辑资产：' + row.name) : '登记新个人资产';
        document.getElementById('f-id').value       = isEdit ? row.id : '';
        document.getElementById('f-name').value     = isEdit ? row.name : '';
        document.getElementById('f-cat').value      = isEdit ? String(row.category_id) : (state.categoryId !== 'all' ? String(state.categoryId) : (state.categories[0] ? String(state.categories[0].id) : '0'));
        document.getElementById('f-rarity').value   = isEdit ? row.rarity : 'rare';
        document.getElementById('f-status').value   = isEdit ? row.status : 'using';
        document.getElementById('f-buy').value      = isEdit ? String(row.purchase_price) : '';
        document.getElementById('f-val').value      = isEdit ? String(row.current_value) : '';
        document.getElementById('f-qty').value      = isEdit ? String(row.quantity) : '1';
        document.getElementById('f-date').value     = isEdit ? (row.purchase_date || '') : new Date().toISOString().slice(0, 10);
        document.getElementById('f-loc').value      = isEdit ? (row.location || '') : '';
        document.getElementById('f-remark').value   = isEdit ? (row.remark || '') : '';
        HeiUI.openModal('asset-modal');
    }

    function renderCategoryManagerList() {
        const el = document.getElementById('cat-manager-list');
        if (!el) return;
        if (!state.categories.length) {
            el.innerHTML = '<div style="text-align:center;padding:18px;color:var(--gm-muted);">暂无分类</div>';
            return;
        }
        el.innerHTML = state.categories.map(function (c) {
            return '<div class="gm-strip-row" style="padding:8px 12px;">' +
                '<div class="gm-strip-main">' +
                '<span class="fa-pill ' + (tonePill[c.tone] || 'fa-pill-slate') + '">' + HeiUI.escapeHtml(c.name) + '</span>' +
                '<span style="font-family:var(--gm-font-mono);font-size:11.5px;color:var(--gm-muted);">' + HeiUI.escapeHtml(c.en_label) + ' · 权重 ' + c.weigh + ' · ' + c.item_count + ' 项</span>' +
                '</div>' +
                '<div class="fa-actions">' +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-cat-edit="' + c.id + '">编辑</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-cat-del="' + c.id + '">删除</button>' +
                '</div></div>';
        }).join('');
    }

    function resetCatForm() {
        document.getElementById('cf-id').value = '';
        document.getElementById('cf-name').value = '';
        document.getElementById('cf-en').value = '';
        document.getElementById('cf-tone').value = 'brass';
        document.getElementById('cf-weigh').value = '50';
        document.getElementById('cf-submit').textContent = '✦ 添加分类';
    }

    // Event bindings
    function handleCatClick(e) {
        const target = e.target.closest('[data-cat]');
        if (!target) return;
        state.categoryId = target.getAttribute('data-cat');
        loadList();
    }
    document.getElementById('cat-tabs').addEventListener('click', handleCatClick);
    document.getElementById('cat-breakdown').addEventListener('click', handleCatClick);

    document.getElementById('filter-status').addEventListener('change', function (e) {
        state.status = e.target.value;
        loadList();
    });

    const searchInput = document.getElementById('search-keyword');
    document.getElementById('btn-search').addEventListener('click', function () {
        state.keyword = searchInput.value.trim();
        loadList();
    });
    searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { state.keyword = searchInput.value.trim(); loadList(); }
    });

    document.getElementById('btn-refresh').addEventListener('click', loadList);
    document.getElementById('btn-add').addEventListener('click', function () { openAssetForm(null); });
    document.getElementById('btn-manage-cats').addEventListener('click', function () {
        resetCatForm();
        renderCategoryManagerList();
        HeiUI.openModal('cat-modal');
    });

    document.getElementById('btn-view-grid').addEventListener('click', function () {
        state.viewMode = 'grid';
        document.getElementById('btn-view-grid').className = 'fa-btn fa-btn-dark fa-btn-xs';
        document.getElementById('btn-view-table').className = 'fa-btn fa-btn-default fa-btn-xs';
        renderContent();
    });
    document.getElementById('btn-view-table').addEventListener('click', function () {
        state.viewMode = 'table';
        document.getElementById('btn-view-table').className = 'fa-btn fa-btn-dark fa-btn-xs';
        document.getElementById('btn-view-grid').className = 'fa-btn fa-btn-default fa-btn-xs';
        renderContent();
    });

    async function handleAssetActions(e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id  = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rows.find(function (r) { return r.id === id; });
        if (!row) return;
        if (act === 'edit') {
            openAssetForm(row);
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('移除资产档案', '确定将「' + row.name + '」移出我的资产库吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/asset/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '已删除', 'success');
                loadList();
            } catch (err) {}
        }
    }
    document.getElementById('asset-grid').addEventListener('click', handleAssetActions);
    document.getElementById('asset-table-body').addEventListener('click', handleAssetActions);

    document.getElementById('asset-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const id = document.getElementById('f-id').value;
        const payload = {
            id: id ? parseInt(id, 10) : 0,
            name: document.getElementById('f-name').value.trim(),
            category_id: parseInt(document.getElementById('f-cat').value, 10) || 0,
            rarity: document.getElementById('f-rarity').value,
            status: document.getElementById('f-status').value,
            purchase_price: parseFloat(document.getElementById('f-buy').value) || 0,
            current_value: document.getElementById('f-val').value === '' ? '' : parseFloat(document.getElementById('f-val').value),
            quantity: parseInt(document.getElementById('f-qty').value, 10) || 1,
            purchase_date: document.getElementById('f-date').value,
            location: document.getElementById('f-loc').value.trim(),
            remark: document.getElementById('f-remark').value.trim()
        };
        const url = id ? '/admin/life/asset/edit' : '/admin/life/asset/add';
        try {
            const res = await HeiUI.request(url, { method: 'POST', data: payload });
            if (window.HeiGameFX) HeiGameFX.sfx.chime();
            HeiUI.toast(res.msg || '保存成功', 'success');
            HeiUI.closeModal('asset-modal');
            loadList();
        } catch (err) {}
    });

    // Custom category CRUD
    document.getElementById('cat-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const payload = {
            id: parseInt(document.getElementById('cf-id').value || '0', 10),
            name: document.getElementById('cf-name').value.trim(),
            en_label: document.getElementById('cf-en').value.trim(),
            tone: document.getElementById('cf-tone').value,
            weigh: parseInt(document.getElementById('cf-weigh').value, 10) || 50
        };
        try {
            const res = await HeiUI.request('/admin/life/asset/cat-save', { method: 'POST', data: payload });
            if (window.HeiGameFX) HeiGameFX.sfx.chime();
            HeiUI.toast(res.msg || '分类已保存', 'success');
            resetCatForm();
            loadList();
        } catch (err) {}
    });

    document.getElementById('cat-manager-list').addEventListener('click', async function (e) {
        const editBtn = e.target.closest('[data-cat-edit]');
        if (editBtn) {
            const cid = parseInt(editBtn.getAttribute('data-cat-edit'), 10);
            const c = state.categories.find(function (x) { return x.id === cid; });
            if (!c) return;
            document.getElementById('cf-id').value = c.id;
            document.getElementById('cf-name').value = c.name;
            document.getElementById('cf-en').value = c.en_label || '';
            document.getElementById('cf-tone').value = c.tone || 'brass';
            document.getElementById('cf-weigh').value = String(c.weigh || 50);
            document.getElementById('cf-submit').textContent = '保存修改';
            return;
        }
        const delBtn = e.target.closest('[data-cat-del]');
        if (delBtn) {
            const cid = parseInt(delBtn.getAttribute('data-cat-del'), 10);
            const c = state.categories.find(function (x) { return x.id === cid; });
            if (!c) return;
            const ok = await HeiUI.confirm('删除资产分类', '确定要删除自定义分类「' + c.name + '」吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/asset/cat-del', { method: 'POST', data: { id: cid } });
                HeiUI.toast(res.msg || '分类已删除', 'success');
                if (String(state.categoryId) === String(cid)) state.categoryId = 'all';
                loadList();
            } catch (err) {}
        }
    });

    document.querySelectorAll('[data-close-modal]').forEach(function (el) {
        el.addEventListener('click', function () {
            HeiUI.closeModal(el.getAttribute('data-close-modal'));
        });
    });

    loadList();
})();
