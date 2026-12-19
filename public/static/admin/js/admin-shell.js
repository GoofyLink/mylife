/* ==========================================================================
   HeiTask Admin — Main Shell Controller (Sidebar, Multi-Tabs & Notifications)
   ========================================================================== */
(function () {
    'use strict';

    const state = {
        tabs: [],
        activeRoute: '',
        notifications: []
    };

    const wrapper      = document.getElementById('fa-wrapper');
    const menuRoot     = document.getElementById('fa-sidebar-menu');
    const searchInput  = document.getElementById('fa-menu-search');
    const tabsBar      = document.getElementById('fa-tabs-bar');
    const viewport     = document.getElementById('fa-viewport');
    const noticeBox    = document.getElementById('fa-float-notice');
    const noticeTitle  = document.getElementById('fa-float-title');
    const noticeSub    = document.getElementById('fa-float-sub');
    const bellDot      = document.getElementById('fa-bell-dot');

    function renderMenu(nodes, isSub) {
        const ul = document.createElement('ul');
        ul.className = isSub ? 'fa-submenu' : 'fa-menu';

        nodes.forEach(function (node) {
            const hasChildren = Array.isArray(node.children) && node.children.length > 0;
            const li = document.createElement('li');
            li.className = 'fa-menu-item' + (hasChildren ? ' has-children' : '');
            li.setAttribute('data-title', (node.title || '').toLowerCase());
            if (node.route) {
                li.setAttribute('data-route', node.route);
            }

            const a = document.createElement('a');
            a.href = 'javascript:void(0)';
            a.title = node.title || '';

            let inner = HeiUI.icon(node.icon || 'circle') + '<span class="fa-menu-label">' + HeiUI.escapeHtml(node.title) + '</span>';
            if (node.badge) {
                const bType = node.badge_type || 'info';
                inner += '<span class="fa-menu-badge badge-' + HeiUI.escapeHtml(bType) + '">' + HeiUI.escapeHtml(node.badge) + '</span>';
            }
            if (hasChildren) {
                inner += HeiUI.icon('chevronLeft', 'fa-menu-caret');
            }
            a.innerHTML = inner;

            a.addEventListener('click', function () {
                if (hasChildren) {
                    li.classList.toggle('is-open');
                } else if (node.route) {
                    openTab({
                        route: node.route,
                        title: node.title,
                        icon: node.icon || 'circle',
                        closable: node.route !== '/admin/dashboard'
                    });
                }
            });

            li.appendChild(a);
            if (hasChildren) {
                li.appendChild(renderMenu(node.children, true));
                // 默认展开人生系统与权限管理菜单以便直观查看
                if (node.name === 'life' || node.name === 'auth') {
                    li.classList.add('is-open');
                }
            }
            ul.appendChild(li);
        });

        return ul;
    }

    function syncSidebarActive(route) {
        menuRoot.querySelectorAll('.fa-menu-item.is-active').forEach(function (el) {
            el.classList.remove('is-active');
        });
        const target = menuRoot.querySelector('.fa-menu-item[data-route="' + CSS.escape(route) + '"]');
        if (target) {
            target.classList.add('is-active');
            let parent = target.parentElement;
            while (parent && parent !== menuRoot) {
                if (parent.classList && parent.classList.contains('fa-menu-item')) {
                    parent.classList.add('is-open');
                }
                parent = parent.parentElement;
            }
        }
    }

    function openTab(tab) {
        const route = tab.route;
        if (!route) return;

        const existing = state.tabs.find(function (t) { return t.route === route; });
        if (!existing) {
            const newTab = {
                route: route,
                title: tab.title || '页面',
                icon: tab.icon || 'circle',
                closable: tab.closable !== false
            };
            state.tabs.push(newTab);

            const pane = document.createElement('div');
            pane.className = 'fa-tab-pane';
            pane.setAttribute('data-route', route);
            const iframe = document.createElement('iframe');
            iframe.src = route;
            pane.appendChild(iframe);
            viewport.appendChild(pane);
        }

        activateTab(route);
    }

    function activateTab(route) {
        state.activeRoute = route;
        renderTabsBar();

        viewport.querySelectorAll('.fa-tab-pane').forEach(function (pane) {
            pane.classList.toggle('is-active', pane.getAttribute('data-route') === route);
        });

        syncSidebarActive(route);
    }

    function closeTab(route) {
        const idx = state.tabs.findIndex(function (t) { return t.route === route; });
        if (idx === -1 || !state.tabs[idx].closable) return;

        state.tabs.splice(idx, 1);
        const pane = viewport.querySelector('.fa-tab-pane[data-route="' + CSS.escape(route) + '"]');
        if (pane) pane.remove();

        if (state.activeRoute === route) {
            const next = state.tabs[idx - 1] || state.tabs[0];
            if (next) activateTab(next.route);
        } else {
            renderTabsBar();
        }
    }

    function refreshActiveTab() {
        const pane = viewport.querySelector('.fa-tab-pane.is-active iframe');
        if (pane) {
            pane.contentWindow.location.reload();
        }
    }

    function closeOtherTabs() {
        const keep = state.activeRoute;
        state.tabs.slice().forEach(function (t) {
            if (t.closable && t.route !== keep) {
                closeTab(t.route);
            }
        });
    }

    function closeAllTabs() {
        state.tabs.slice().forEach(function (t) {
            if (t.closable) closeTab(t.route);
        });
    }

    function renderTabsBar() {
        tabsBar.innerHTML = '';
        state.tabs.forEach(function (tab) {
            const el = document.createElement('div');
            el.className = 'fa-tab-item' + (tab.route === state.activeRoute ? ' is-active' : '');
            el.innerHTML = HeiUI.icon(tab.icon) + '<span>' + HeiUI.escapeHtml(tab.title) + '</span>' +
                (tab.closable ? '<span class="fa-tab-close" title="关闭">&times;</span>' : '');

            el.addEventListener('click', function (e) {
                if (e.target.classList.contains('fa-tab-close')) {
                    e.stopPropagation();
                    closeTab(tab.route);
                } else {
                    activateTab(tab.route);
                }
            });

            el.addEventListener('dblclick', function () {
                if (tab.route === state.activeRoute) {
                    refreshActiveTab();
                }
            });

            tabsBar.appendChild(el);
        });
    }

    function filterSidebar(keyword) {
        const kw = keyword.trim().toLowerCase();
        const items = menuRoot.querySelectorAll('.fa-menu-item');
        if (!kw) {
            items.forEach(function (li) { li.style.display = ''; });
            return;
        }
        items.forEach(function (li) { li.style.display = 'none'; });
        items.forEach(function (li) {
            const title = li.getAttribute('data-title') || '';
            if (title.indexOf(kw) !== -1) {
                li.style.display = '';
                // 展示子孙和祖先
                li.querySelectorAll('.fa-menu-item').forEach(function (child) { child.style.display = ''; });
                let parent = li.parentElement;
                while (parent && parent !== menuRoot) {
                    if (parent.classList && parent.classList.contains('fa-menu-item')) {
                        parent.style.display = '';
                        parent.classList.add('is-open');
                    }
                    parent = parent.parentElement;
                }
            }
        });
    }

    async function loadNotifications(autoShow) {
        try {
            const res = await HeiUI.request('/admin/notifications');
            const data = res.data || { count: 0, items: [] };
            state.notifications = data.items || [];
            if (bellDot) {
                bellDot.style.display = data.count > 0 ? 'block' : 'none';
            }
            if (data.count > 0) {
                const first = state.notifications[0];
                noticeTitle.textContent = '您有 ' + data.count + ' 项系统提醒待查看';
                noticeSub.textContent = first.title + ' — ' + first.desc;
                if (autoShow && !sessionStorage.getItem('heitask_notice_dismissed')) {
                    noticeBox.classList.add('is-visible');
                }
            } else {
                noticeTitle.textContent = '暂无待处理提醒';
                noticeSub.textContent = '系统运行平稳，各项权限与服务均正常。';
            }
        } catch (e) {}
    }

    function initDropdowns() {
        document.querySelectorAll('.fa-dropdown').forEach(function (dd) {
            const trigger = dd.querySelector('[data-dropdown-toggle]');
            if (!trigger) return;
            trigger.addEventListener('click', function (e) {
                e.stopPropagation();
                document.querySelectorAll('.fa-dropdown.is-open').forEach(function (other) {
                    if (other !== dd) other.classList.remove('is-open');
                });
                dd.classList.toggle('is-open');
            });
        });

        document.addEventListener('click', function () {
            document.querySelectorAll('.fa-dropdown.is-open').forEach(function (dd) {
                dd.classList.remove('is-open');
            });
        });
    }

    function init() {
        const menuData = globalMenuTree || [];
        menuRoot.innerHTML = '';
        menuRoot.appendChild(renderMenu(menuData, false));

        if (localStorage.getItem('heitask_sidebar_collapsed') === '1') {
            wrapper.classList.add('is-collapsed');
        }

        document.getElementById('fa-toggle-sidebar').addEventListener('click', function () {
            wrapper.classList.toggle('is-collapsed');
            localStorage.setItem('heitask_sidebar_collapsed', wrapper.classList.contains('is-collapsed') ? '1' : '0');
        });

        searchInput.addEventListener('input', function () {
            filterSidebar(searchInput.value);
        });

        document.getElementById('fa-clear-cache').addEventListener('click', async function () {
            try {
                const res = await HeiUI.request('/admin/clear-cache', { method: 'POST' });
                HeiUI.toast(res.msg || '缓存已清除', 'success');
            } catch (e) {}
        });

        document.getElementById('fa-fullscreen-btn').addEventListener('click', function () {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
            } else {
                document.exitFullscreen && document.exitFullscreen();
            }
        });

        document.getElementById('fa-bell-btn').addEventListener('click', function () {
            noticeBox.classList.toggle('is-visible');
        });

        document.getElementById('fa-float-close').addEventListener('click', function () {
            noticeBox.classList.remove('is-visible');
            sessionStorage.setItem('heitask_notice_dismissed', '1');
        });

        document.getElementById('fa-float-later').addEventListener('click', function () {
            noticeBox.classList.remove('is-visible');
            sessionStorage.setItem('heitask_notice_dismissed', '1');
        });

        document.getElementById('fa-float-view').addEventListener('click', function () {
            noticeBox.classList.remove('is-visible');
            const first = state.notifications[0];
            if (first && first.route) {
                openTab({ route: first.route, title: first.tab || '查看详情', icon: first.icon || 'history', closable: true });
            }
        });

        document.getElementById('fa-open-profile').addEventListener('click', function () {
            openTab({ route: '/admin/profile', title: '个人资料', icon: 'user', closable: true });
        });

        document.getElementById('fa-tab-refresh').addEventListener('click', refreshActiveTab);
        document.getElementById('fa-tab-close-others').addEventListener('click', closeOtherTabs);
        document.getElementById('fa-tab-close-all').addEventListener('click', closeAllTabs);

        // 实时复古时钟
        const clockEl = document.getElementById('gm-live-clock');
        if (clockEl) {
            function updateClock() {
                const d = new Date();
                const pad = function (n) { return n < 10 ? '0' + n : String(n); };
                clockEl.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
            }
            updateClock();
            setInterval(updateClock, 1000);
        }

        // 音效与视觉特效开关
        const sfxBtn = document.getElementById('fa-sfx-toggle');
        const sfxLabel = document.getElementById('fa-sfx-label');
        if (sfxBtn && window.HeiGameFX) {
            function syncSfxUi() {
                const on = HeiGameFX.isSfxEnabled();
                sfxBtn.classList.toggle('is-muted', !on);
                if (sfxLabel) sfxLabel.textContent = on ? '音效' : '静音';
            }
            syncSfxUi();
            sfxBtn.addEventListener('click', function () {
                const next = !HeiGameFX.isSfxEnabled();
                HeiGameFX.setSfxEnabled(next);
                syncSfxUi();
                if (next) HeiGameFX.sfx.chime();
                HeiUI.toast(next ? '已开启复古黄铜 UI 音效' : '已切换为静音模式', 'info');
            });
        }

        const fxBtn = document.getElementById('fa-fx-toggle');
        const fxLabel = document.getElementById('fa-fx-label');
        if (fxBtn && window.HeiGameFX) {
            function syncFxUi() {
                const on = HeiGameFX.isFxEnabled();
                fxBtn.classList.toggle('is-muted', !on);
                if (fxLabel) fxLabel.textContent = on ? '特效' : '静默';
            }
            syncFxUi();
            fxBtn.addEventListener('click', function () {
                const next = !HeiGameFX.isFxEnabled();
                HeiGameFX.setFxEnabled(next);
                syncFxUi();
                HeiUI.toast(next ? '已开启星尘粒子与 3D 视差特效' : '已关闭动态粒子与视差特效', 'info');
            });
        }

        initDropdowns();

        // 默认打开控制台标签页
        openTab({
            route: '/admin/dashboard',
            title: '控制台',
            icon: 'dashboard',
            closable: false
        });

        loadNotifications(true);
    }

    // 暴露给子 iframe 调用的桥接对象
    window.HeiAdmin = {
        openTab: openTab,
        toast: function (msg, type) { HeiUI.toast(msg, type); },
        refreshActiveTab: refreshActiveTab
    };

    const globalMenuTree = window.HEITASK_MENU_TREE || [];
    init();
})();
