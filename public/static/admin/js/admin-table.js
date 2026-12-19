/* ==========================================================================
   HeiTask Admin — Shared UI, Icons, Fetch, Modals & Pagination Helper
   ========================================================================== */
(function (global) {
    'use strict';

    const ICONS = {
        dashboard: '<path d="M3 13a9 9 0 1 1 18 0"/><path d="M12 13l4-4"/><circle cx="12" cy="13" r="1.5"/>',
        cog: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.09a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.09a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
        shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
        users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
        user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        group: '<circle cx="9" cy="7" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20v-1a5 5 0 0 1 10 0v1"/><path d="M14 20v-1a3.5 3.5 0 0 1 7 0v1"/>',
        bars: '<line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>',
        history: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/>',
        refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
        plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
        edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
        trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>',
        eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        times: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
        search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
        home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
        expand: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
        copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
        chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
        logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
        circle: '<circle cx="12" cy="12" r="4"/>'
    };

    function icon(name, extraClass) {
        const body = ICONS[name] || ICONS.circle;
        const cls = extraClass ? ('icon-svg ' + extraClass) : 'icon-svg';
        return '<svg class="' + cls + '" viewBox="0 0 24 24">' + body + '</svg>';
    }

    function escapeHtml(str) {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function ensureToastContainer() {
        let el = document.getElementById('fa-toast-container');
        if (!el) {
            el = document.createElement('div');
            el.id = 'fa-toast-container';
            el.className = 'fa-toast-container';
            document.body.appendChild(el);
        }
        return el;
    }

    function toast(msg, type) {
        if (global.parent && global.parent !== global && global.parent.HeiAdmin && global.parent.HeiAdmin.toast) {
            global.parent.HeiAdmin.toast(msg, type);
            return;
        }
        const container = ensureToastContainer();
        const item = document.createElement('div');
        item.className = 'fa-toast fa-toast-' + (type || 'success');
        item.textContent = msg;
        container.appendChild(item);
        setTimeout(function () {
            item.style.opacity = '0';
            item.style.transition = 'opacity 0.25s ease';
            setTimeout(function () { item.remove(); }, 260);
        }, 2400);
    }

    async function request(url, options) {
        const opts = Object.assign({ method: 'GET' }, options || {});
        const headers = Object.assign({
            'X-Requested-With': 'XMLHttpRequest',
            'Accept': 'application/json'
        }, opts.headers || {});

        if (opts.data && opts.method.toUpperCase() !== 'GET') {
            headers['Content-Type'] = 'application/json';
            opts.body = JSON.stringify(opts.data);
        }

        const resp = await fetch(url, {
            method: opts.method,
            headers: headers,
            body: opts.body,
            credentials: 'same-origin'
        });

        let payload = null;
        try {
            payload = await resp.json();
        } catch (e) {
            throw new Error('服务器返回了非 JSON 响应 (HTTP ' + resp.status + ')');
        }

        if (resp.status === 401 || (payload && payload.code === 401)) {
            toast('登录已过期，正在跳转登录页...', 'error');
            const target = (payload && payload.data && payload.data.redirect) || '/admin/login';
            setTimeout(function () {
                if (global.top) {
                    global.top.location.href = target;
                } else {
                    global.location.href = target;
                }
            }, 600);
            throw new Error('Unauthorized');
        }

        if (!payload || payload.code !== 0) {
            const errMsg = (payload && payload.msg) || '请求失败';
            toast(errMsg, 'error');
            throw new Error(errMsg);
        }

        return payload;
    }

    function openModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.add('is-open');
    }

    function closeModal(id) {
        const el = document.getElementById(id);
        if (el) el.classList.remove('is-open');
    }

    function confirmDialog(title, message) {
        return new Promise(function (resolve) {
            let modal = document.getElementById('hei-confirm-modal');
            if (!modal) {
                modal = document.createElement('div');
                modal.id = 'hei-confirm-modal';
                modal.className = 'fa-modal-backdrop';
                modal.innerHTML =
                    '<div class="fa-modal" style="max-width:420px;">' +
                    '<div class="fa-modal-header"><h3 class="fa-modal-title" id="hei-confirm-title">确认操作</h3>' +
                    '<button type="button" class="fa-modal-close" id="hei-confirm-x">&times;</button></div>' +
                    '<div class="fa-modal-body" id="hei-confirm-msg" style="font-size:14px;line-height:1.6;"></div>' +
                    '<div class="fa-modal-footer">' +
                    '<button type="button" class="fa-btn fa-btn-default" id="hei-confirm-cancel">取消</button>' +
                    '<button type="button" class="fa-btn fa-btn-danger" id="hei-confirm-ok">确认</button>' +
                    '</div></div>';
                document.body.appendChild(modal);
            }
            document.getElementById('hei-confirm-title').textContent = title || '确认操作';
            document.getElementById('hei-confirm-msg').textContent = message || '确定要继续执行此操作吗？';
            modal.classList.add('is-open');

            function done(val) {
                modal.classList.remove('is-open');
                okBtn.onclick = null;
                cancelBtn.onclick = null;
                closeBtn.onclick = null;
                resolve(val);
            }

            const okBtn = document.getElementById('hei-confirm-ok');
            const cancelBtn = document.getElementById('hei-confirm-cancel');
            const closeBtn = document.getElementById('hei-confirm-x');
            okBtn.onclick = function () { done(true); };
            cancelBtn.onclick = function () { done(false); };
            closeBtn.onclick = function () { done(false); };
        });
    }

    function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(function () {
                toast('已复制：' + text, 'info');
            }).catch(function () {
                fallbackCopy(text);
            });
        } else {
            fallbackCopy(text);
        }
    }

    function fallbackCopy(text) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); toast('已复制：' + text, 'info'); } catch (e) {}
        ta.remove();
    }

    function renderPagination(containerEl, infoEl, total, page, limit, onPageChange) {
        if (total === 0) {
            infoEl.textContent = '暂无记录，总共 0 条记录';
            containerEl.innerHTML = '';
            return;
        }
        const start = (page - 1) * limit + 1;
        const end = Math.min(page * limit, total);
        infoEl.textContent = '显示第 ' + start + ' 到第 ' + end + ' 条记录，总共 ' + total + ' 条记录';

        const totalPages = Math.max(1, Math.ceil(total / limit));
        if (totalPages <= 1) {
            containerEl.innerHTML = '';
            return;
        }

        let html = '<button class="fa-page-btn" data-page="' + (page - 1) + '"' + (page <= 1 ? ' disabled' : '') + '>上一页</button>';
        for (let p = 1; p <= totalPages; p++) {
            if (totalPages > 7 && Math.abs(p - page) > 2 && p !== 1 && p !== totalPages) {
                continue;
            }
            html += '<button class="fa-page-btn' + (p === page ? ' is-active' : '') + '" data-page="' + p + '">' + p + '</button>';
        }
        html += '<button class="fa-page-btn" data-page="' + (page + 1) + '"' + (page >= totalPages ? ' disabled' : '') + '>下一页</button>';

        containerEl.innerHTML = html;
        containerEl.querySelectorAll('button[data-page]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const target = parseInt(btn.getAttribute('data-page'), 10);
                if (target >= 1 && target <= totalPages && target !== page) {
                    onPageChange(target);
                }
            });
        });
    }

    function openParentTab(route, title, iconName) {
        if (global.parent && global.parent !== global && global.parent.HeiAdmin && global.parent.HeiAdmin.openTab) {
            global.parent.HeiAdmin.openTab({ route: route, title: title, icon: iconName || 'circle' });
        } else {
            global.location.href = route;
        }
    }

    global.HeiUI = {
        icon: icon,
        escapeHtml: escapeHtml,
        toast: toast,
        request: request,
        openModal: openModal,
        closeModal: closeModal,
        confirm: confirmDialog,
        copyText: copyText,
        renderPagination: renderPagination,
        openParentTab: openParentTab
    };
})(window);
