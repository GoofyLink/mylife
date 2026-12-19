/* 羁绊星环 · 朋友与伴侣档案交互逻辑 (Bonds, Custom Avatars & Gift Money Ledger) */
(function () {
    'use strict';

    const state = {
        circle: 'all',
        warmth: 'all',
        keyword: '',
        viewMode: 'cards', // 'cards' | 'ledger'
        ledgerDir: 'all',
        ledgerBondId: '0',
        partner: null,
        rows: [],
        allBonds: [],
        circles: [],
        interacts: [],
        alerts: [],
        activeDossierBond: null
    };

    const tonePill = {
        ochre: 'fa-pill-danger',
        brass: 'fa-pill-warning',
        sage:  'fa-pill-success',
        navy:  'fa-pill-blue',
        slate: 'fa-pill-slate'
    };

    const warmthPill = {
        warm:    'fa-pill-success',
        steady:  'fa-pill-warning',
        cooling: 'fa-pill-danger'
    };

    function fmtMoney(n) {
        const num = Number(n || 0);
        const abs = Math.abs(num);
        const formatted = abs.toLocaleString('en-US', {
            minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
            maximumFractionDigits: 2
        });
        return (num < 0 ? '-¥' : '¥') + formatted;
    }

    function fmtSignedMoney(n) {
        const num = Number(n || 0);
        if (num > 0) return '+' + fmtMoney(num);
        return fmtMoney(num);
    }

    function initialChar(name) {
        const s = String(name || '').trim();
        return s ? s.slice(0, 1) : '✦';
    }

    function avatarHtml(bond, sizeClass) {
        const cls = 'gm-bond-avatar' + (sizeClass ? ' ' + sizeClass : '');
        if (bond && bond.avatar) {
            return '<div class="' + cls + '"><img src="' + HeiUI.escapeHtml(bond.avatar) + '" alt="' + HeiUI.escapeHtml(bond.name || '') + '"></div>';
        }
        return '<div class="' + cls + '">' + HeiUI.escapeHtml(initialChar(bond ? bond.name : '')) + '</div>';
    }

    function todayIso() {
        const d = new Date();
        const pad = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    async function loadList() {
        try {
            const qs = new URLSearchParams({
                circle: state.circle,
                warmth: state.warmth,
                keyword: state.keyword
            });
            const res = await HeiUI.request('/admin/life/bond/list?' + qs.toString());
            const d = res.data || {};
            state.partner   = d.partner || null;
            state.rows      = d.rows || [];
            state.allBonds  = d.all_bonds || [];
            state.circles   = d.circles || [];
            state.interacts = d.interacts || [];
            state.alerts    = d.alerts || [];

            updateHeaderAndKpis(d.profile || {}, d.summary || {});
            renderPartnerStage();
            renderRadarStrip();
            renderCircleTabs(d.circle_counts || {});
            syncBondSelects();
            renderInteractPills('di-type-pills', 'di-type', 'di-reward-hint');
            renderInteractPills('qi-type-pills', 'qi-type', 'qi-reward-hint');

            if (state.viewMode === 'cards') {
                renderBondGrid();
            } else {
                await loadLedger();
            }
        } catch (e) {}
    }

    function updateHeaderAndKpis(profile, s) {
        if (profile.attr_cha !== undefined) {
            document.getElementById('banner-cha').textContent  = '当前魅力 CHA: ' + profile.attr_cha;
            document.getElementById('banner-gold').textContent = '可用金币: ' + (profile.gold || 0);
        }
        document.getElementById('banner-logs').textContent = '累计回忆: ' + (s.total_logs || 0) + ' 条';

        document.getElementById('kpi-total').textContent     = (s.active_count || 0) + ' 位';
        document.getElementById('kpi-total-sub').textContent = (s.has_partner ? '已点亮专属伴侣位' : '伴侣位虚位以待') + ' · 共 ' + (s.total_logs || 0) + ' 次互动';

        document.getElementById('kpi-alerts').textContent     = (s.alert_total || 0) + ' 项';
        document.getElementById('kpi-alerts-sub').textContent = '待升温 ' + (s.cooling_count || 0) + ' 位 · 近期纪念 ' + (s.upcoming_events || 0) + ' 项';

        document.getElementById('kpi-out').textContent     = fmtMoney(s.gift_out_total || 0);
        document.getElementById('kpi-out-sub').textContent = (s.gift_out_count || 0) + ' 笔送礼 / 随礼支出';

        document.getElementById('kpi-in').textContent     = fmtMoney(s.gift_in_total || 0);
        document.getElementById('kpi-in-sub').textContent = (s.gift_in_count || 0) + ' 笔收到 · 净往来 ' + fmtSignedMoney(s.gift_net || 0);
    }

    function renderPartnerStage() {
        const wrap = document.getElementById('partner-stage-wrap');
        const p = state.partner;

        if (!p) {
            wrap.innerHTML =
                '<div class="gm-partner-stage is-empty">' +
                '<div class="gm-partner-left">' +
                '<div class="gm-bond-avatar is-lg" style="border-style:dashed;color:var(--gm-brass-hi);">♡</div>' +
                '<div>' +
                '<div style="font-family:var(--gm-font-mono);font-size:10.5px;letter-spacing:1.6px;color:var(--gm-brass-hi);margin-bottom:4px;">PARTNER CONSTELLATION SLOT</div>' +
                '<h2 style="margin:0 0 6px;font-family:var(--gm-font-serif);font-size:19px;color:var(--gm-cream-hi);">专属伴侣星位 · 虚位以待</h2>' +
                '<p style="margin:0;font-size:12.5px;color:var(--gm-muted);max-width:560px;">你可以在这里点亮专属伴侣档案，上传合照或头像、实时记录相伴天数、纪念日倒计时与 TA 的喜好清单。</p>' +
                '</div></div>' +
                '<div><button type="button" class="fa-btn fa-btn-success" id="btn-create-partner">✦ 点亮伴侣档案</button></div>' +
                '</div>';
            const btn = document.getElementById('btn-create-partner');
            if (btn) btn.addEventListener('click', function () { openBondForm(null, true); });
            return;
        }

        const chips = [];
        if (p.next_birthday_days !== null) {
            chips.push('<span class="fa-pill ' + (p.next_birthday_days <= 14 ? 'fa-pill-danger' : 'fa-pill-warning') + '">🎂 ' +
                (p.next_birthday_days === 0 ? '今天生日！' : '距生日 ' + p.next_birthday_days + ' 天') + '</span>');
        }
        if (p.next_anniversary_days !== null) {
            const annName = p.anniversary_title || '纪念日';
            chips.push('<span class="fa-pill fa-pill-blue">💍 距' + HeiUI.escapeHtml(annName) + ' ' +
                (p.next_anniversary_days === 0 ? '就是今天！' : p.next_anniversary_days + ' 天') + '</span>');
        }
        chips.push('<span class="fa-pill ' + (warmthPill[p.warmth_status] || 'fa-pill-warning') + '">热度：' + HeiUI.escapeHtml(p.warmth_label) + '</span>');

        const daysBox = p.together_days !== null
            ? '<div class="gm-partner-days-box">' +
              '<div class="gm-partner-days-num">' + p.together_days.toLocaleString('en-US') + '</div>' +
              '<div class="gm-partner-days-label">✦ ' + HeiUI.escapeHtml(p.anniversary_title || '已携手相伴') + ' (天)</div>' +
              '<div style="margin-top:4px;font-family:var(--gm-font-mono);font-size:10.5px;color:var(--gm-muted);">起自 ' + HeiUI.escapeHtml(p.anniversary_date || '') + '</div>' +
              '</div>'
            : '<div class="gm-partner-days-box">' +
              '<div class="gm-partner-days-num">Lv.' + p.bond_level + '</div>' +
              '<div class="gm-partner-days-label">✦ ' + HeiUI.escapeHtml(p.bond_rank_title) + '</div>' +
              '<div style="margin-top:4px;font-size:11px;color:var(--gm-muted);">填写纪念日即可开启天数计时</div>' +
              '</div>';

        wrap.innerHTML =
            '<div class="gm-partner-stage">' +
            '<div class="gm-partner-left">' +
            avatarHtml(p, 'is-lg') +
            '<div style="min-width:0;flex:1;">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">' +
            '<span class="fa-pill fa-pill-danger" style="font-size:11px;">♥ 挚爱伴侣 · Lv.' + p.bond_level + '</span>' +
            '<span style="font-family:var(--gm-font-mono);font-size:11px;color:var(--gm-brass-hi);">' + HeiUI.escapeHtml(p.bond_rank_title) + '</span>' +
            '</div>' +
            '<div style="font-family:var(--gm-font-serif);font-size:21px;font-weight:700;color:var(--gm-cream-hi);line-height:1.25;">' +
            HeiUI.escapeHtml(p.name) +
            (p.nickname ? ' <small style="font-size:13px;font-weight:400;color:var(--gm-brass-hi);">「' + HeiUI.escapeHtml(p.nickname) + '」</small>' : '') +
            '</div>' +
            '<div style="margin-top:7px;display:flex;gap:6px;flex-wrap:wrap;">' + chips.join('') + '</div>' +
            (p.likes ? '<div style="margin-top:8px;font-size:12px;color:var(--gm-cream-dim);">❤ 喜好：' + HeiUI.escapeHtml(p.likes) + '</div>' : '') +
            (p.dislikes ? '<div style="margin-top:3px;font-size:12px;color:#E29B6B;">⚠ 忌口/雷区：' + HeiUI.escapeHtml(p.dislikes) + '</div>' : '') +
            '</div></div>' +
            daysBox +
            '<div style="display:flex;flex-direction:column;gap:8px;min-width:142px;">' +
            '<button type="button" class="fa-btn fa-btn-success" data-partner-act="interact">✦ 记录甜蜜互动</button>' +
            '<button type="button" class="fa-btn fa-btn-primary" data-partner-act="dossier">档案与回忆轴</button>' +
            '<button type="button" class="fa-btn fa-btn-default fa-btn-xs" data-partner-act="edit">编辑伴侣资料</button>' +
            '</div></div>';

        wrap.querySelectorAll('[data-partner-act]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                const act = btn.getAttribute('data-partner-act');
                if (act === 'interact') openQuickInteract(p.id);
                else if (act === 'dossier') openDossier(p.id);
                else if (act === 'edit') openBondForm(p, false);
            });
        });
    }

    function renderRadarStrip() {
        const el = document.getElementById('radar-strip');
        if (!state.alerts.length) {
            el.style.display = 'none';
            return;
        }
        el.style.display = 'flex';
        let html = '<span style="font-family:var(--gm-font-serif);font-size:13px;font-weight:700;color:var(--gm-ochre-hi);margin-right:4px;">✦ 羁绊雷达提醒</span>';
        html += state.alerts.map(function (a) {
            const icon = a.type === 'birthday' ? '🎂' : (a.type === 'anniversary' ? '💍' : '❄');
            const cls  = a.type === 'cooling' ? 'is-cooling' : 'is-birthday';
            return '<button type="button" class="gm-radar-chip ' + cls + '" data-radar-id="' + a.bond_id + '">' +
                '<span>' + icon + '</span>' +
                '<strong>' + HeiUI.escapeHtml(a.name) + '</strong>' +
                '<span style="color:var(--gm-cream-dim);">' + HeiUI.escapeHtml(a.message) + '</span>' +
                '</button>';
        }).join('');
        el.innerHTML = html;

        el.querySelectorAll('[data-radar-id]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                openDossier(parseInt(btn.getAttribute('data-radar-id'), 10));
            });
        });
    }

    function renderCircleTabs(counts) {
        const tabsEl = document.getElementById('circle-tabs');
        const defs = [
            { key: 'all',     name: '全部羁绊' },
            { key: 'partner', name: '挚爱伴侣' },
            { key: 'friend',  name: '核心挚友' },
            { key: 'family',  name: '家人亲友' },
            { key: 'mentor',  name: '导师贵人' },
            { key: 'peer',    name: '同好伙伴' }
        ];
        tabsEl.innerHTML = defs.map(function (c) {
            const act = state.circle === c.key ? ' is-active' : '';
            return '<button type="button" class="fa-nav-tab' + act + '" data-circle="' + c.key + '">' +
                '<span>' + c.name + '</span><span class="fa-tab-count">' + (counts[c.key] || 0) + '</span></button>';
        }).join('');
    }

    function renderBondGrid() {
        const grid = document.getElementById('bond-grid');
        if (!state.rows.length) {
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:44px;color:var(--gm-muted);">当前筛选下暂无羁绊档案，点击「✦ 缔结新羁绊」记下生命中重要的人吧 ✦</div>';
            return;
        }

        grid.innerHTML = state.rows.map(function (r) {
            const tp = tonePill[r.circle_tone] || 'fa-pill-slate';
            const wp = warmthPill[r.warmth_status] || 'fa-pill-warning';
            const coolCls = r.warmth_status === 'cooling' ? ' is-cooling' : '';
            const lastText = r.days_since_contact === null
                ? '尚未记录互动'
                : (r.days_since_contact === 0 ? '今天刚联系过' : r.days_since_contact + ' 天前联系');
            const bdayText = r.next_birthday_days !== null
                ? (r.next_birthday_days === 0 ? '🎂 今天生日！' : '🎂 距生日 ' + r.next_birthday_days + ' 天')
                : '未设生日';

            return '<div class="gm-bond-card tone-' + HeiUI.escapeHtml(r.circle_tone) + coolCls + '">' +
                '<div>' +
                '<div class="gm-bond-card-head">' +
                avatarHtml(r, '') +
                '<div style="min-width:0;flex:1;">' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">' +
                '<div style="font-family:var(--gm-font-serif);font-size:17px;font-weight:700;color:var(--gm-cream-hi);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
                HeiUI.escapeHtml(r.name) +
                (r.nickname ? ' <small style="font-size:12px;font-weight:400;color:var(--gm-muted);">(' + HeiUI.escapeHtml(r.nickname) + ')</small>' : '') +
                '</div>' +
                '<span class="fa-pill ' + wp + '" style="font-size:11px;padding:1px 7px;flex-shrink:0;">' + HeiUI.escapeHtml(r.warmth_label) + '</span>' +
                '</div>' +
                '<div style="margin-top:5px;display:flex;gap:5px;flex-wrap:wrap;">' +
                '<span class="fa-pill ' + tp + '" style="font-size:11px;padding:1px 7px;">' + HeiUI.escapeHtml(r.circle_name) + '</span>' +
                (r.relation_label ? '<span class="fa-pill fa-pill-slate" style="font-size:11px;padding:1px 7px;">' + HeiUI.escapeHtml(r.relation_label) + '</span>' : '') +
                (r.city ? '<span style="font-size:11.5px;color:var(--gm-muted);align-self:center;">📍 ' + HeiUI.escapeHtml(r.city) + '</span>' : '') +
                '</div></div></div>' +

                '<div style="margin-top:11px;">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;margin-bottom:4px;">' +
                '<strong style="color:var(--gm-brass-hi);font-family:var(--gm-font-serif);">Lv.' + r.bond_level + ' · ' + HeiUI.escapeHtml(r.bond_rank_title) + '</strong>' +
                '<span style="font-family:var(--gm-font-mono);color:var(--gm-muted);">' +
                (r.bond_level >= 10 ? 'MAX' : r.bond_exp + ' / ' + r.bond_next_exp + ' EXP') +
                '</span></div>' +
                '<div class="gm-gauge-track" style="height:6px;"><div class="gm-gauge-fill ' + (r.bond_level >= 8 ? 'is-full' : '') + '" style="width:' + Math.max(4, r.bond_exp_pct) + '%;"></div></div>' +
                '</div>' +

                '<div class="gm-bond-memory-snippet" style="margin-top:10px;">' +
                '<div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--gm-brass-hi);font-family:var(--gm-font-mono);">' +
                '<span>' + bdayText + '</span><span>' + lastText + '</span>' +
                '</div>' +
                (r.likes ? '<div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">❤ ' + HeiUI.escapeHtml(r.likes) + '</div>' : '') +
                (r.dislikes ? '<div style="color:#E29B6B;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">⚠ 忌口：' + HeiUI.escapeHtml(r.dislikes) + '</div>' : '') +
                (!r.likes && !r.dislikes ? '<div style="color:var(--gm-muted);">点击「档案」记下 TA 的喜好与送礼灵感 ✦</div>' : '') +
                '</div>' +

                '<div class="gm-bond-gift-bar" style="margin-top:9px;">' +
                '<span style="color:#E29B6B;">送出 ' + fmtMoney(r.gift_out_total) + '</span>' +
                '<span style="color:#8FBD8A;">收到 ' + fmtMoney(r.gift_in_total) + '</span>' +
                '<span style="color:var(--gm-muted);">回忆 ' + r.log_count + ' 条</span>' +
                '</div>' +
                '</div>' +

                '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;padding-top:9px;border-top:1px dashed rgba(168,132,77,0.28);">' +
                '<button type="button" class="fa-btn fa-btn-success fa-btn-xs" data-act="interact" data-id="' + r.id + '">✦ 记录互动</button>' +
                '<div class="fa-actions">' +
                '<button type="button" class="fa-btn fa-btn-primary fa-btn-xs" data-act="dossier" data-id="' + r.id + '">档案与回忆</button>' +
                '<button type="button" class="fa-btn fa-btn-default fa-btn-xs" data-act="edit" data-id="' + r.id + '">编辑</button>' +
                '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-act="del" data-id="' + r.id + '">删除</button>' +
                '</div></div></div>';
        }).join('');

        if (window.HeiGameFX) HeiGameFX.initTiltCards('#bond-grid .gm-bond-card');
    }

    async function loadLedger() {
        try {
            const qs = new URLSearchParams({
                direction: state.ledgerDir,
                bond_id: state.ledgerBondId,
                keyword: state.keyword
            });
            const res = await HeiUI.request('/admin/life/bond/ledger?' + qs.toString());
            const d = res.data || {};
            const rows = d.rows || [];
            const s = d.summary || {};

            document.getElementById('ledger-summary-bar').innerHTML =
                '<span>共 <strong>' + (s.count || 0) + '</strong> 笔</span>' +
                '<span style="color:#E29B6B;">送出合计 ' + fmtMoney(s.out_total || 0) + '</span>' +
                '<span style="color:#8FBD8A;">收到合计 ' + fmtMoney(s.in_total || 0) + '</span>' +
                '<span style="color:var(--gm-brass-hi);">净往来 ' + fmtSignedMoney(s.net || 0) + '</span>';

            const tbody = document.getElementById('ledger-tbody');
            if (!rows.length) {
                tbody.innerHTML = '<tr><td colspan="8" class="fa-table-empty">暂无符合条件的人情礼金往来记录，点击「记一笔互动 / 礼金」随时入账 ✦</td></tr>';
                return;
            }

            tbody.innerHTML = rows.map(function (r) {
                const isOut = r.gift_direction === 'out';
                const dirBadge = isOut
                    ? '<span class="fa-pill fa-pill-danger" style="font-size:11px;">我送出</span>'
                    : '<span class="fa-pill fa-pill-success" style="font-size:11px;">我收到</span>';
                const amtColor = isOut ? '#E29B6B' : '#8FBD8A';
                const sign = isOut ? '-' : '+';

                return '<tr>' +
                    '<td style="font-family:var(--gm-font-mono);font-size:12px;">' + HeiUI.escapeHtml(r.interact_date) + '</td>' +
                    '<td class="text-left">' +
                    '<div style="display:flex;align-items:center;gap:8px;cursor:pointer;" data-open-dossier="' + r.bond_id + '">' +
                    avatarHtml({ avatar: r.bond_avatar, name: r.bond_name }, 'is-sm') +
                    '<strong style="color:var(--gm-cream-hi);">' + HeiUI.escapeHtml(r.bond_name) + '</strong>' +
                    '</div></td>' +
                    '<td><span class="fa-pill ' + (tonePill[r.circle_tone] || 'fa-pill-slate') + '" style="font-size:11px;">' + HeiUI.escapeHtml(r.circle_name) + '</span></td>' +
                    '<td class="text-left">' + HeiUI.escapeHtml(r.interact_icon + ' ' + r.title) + '</td>' +
                    '<td>' + dirBadge + '</td>' +
                    '<td style="font-family:var(--gm-font-mono);font-weight:700;color:' + amtColor + ';">' + sign + fmtMoney(r.gift_amount) + '</td>' +
                    '<td class="text-left" style="font-size:12px;color:var(--gm-muted);max-width:220px;">' + HeiUI.escapeHtml(r.content || '—') + '</td>' +
                    '<td><button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-del-log="' + r.id + '">删除</button></td>' +
                    '</tr>';
            }).join('');
        } catch (e) {}
    }

    function syncBondSelects() {
        const ledgerSel = document.getElementById('ledger-bond');
        const qiSel     = document.getElementById('qi-bond-id');

        if (ledgerSel) {
            const prev = ledgerSel.value || '0';
            ledgerSel.innerHTML = '<option value="0">全部羁绊人物</option>' +
                state.allBonds.map(function (b) {
                    return '<option value="' + b.id + '">' + HeiUI.escapeHtml(b.name) + '</option>';
                }).join('');
            ledgerSel.value = prev;
        }
        if (qiSel) {
            const prevQ = qiSel.value;
            qiSel.innerHTML = state.allBonds.map(function (b) {
                return '<option value="' + b.id + '">' + HeiUI.escapeHtml(b.name) + '</option>';
            }).join('');
            if (prevQ && Array.from(qiSel.options).some(function (o) { return o.value === prevQ; })) {
                qiSel.value = prevQ;
            }
        }
    }

    function renderInteractPills(containerId, hiddenInputId, hintId) {
        const box = document.getElementById(containerId);
        const hidden = document.getElementById(hiddenInputId);
        const hint = document.getElementById(hintId);
        if (!box || !hidden) return;
        const cur = hidden.value || 'talk';

        box.innerHTML = state.interacts.map(function (it) {
            const act = it.key === cur ? ' is-active' : '';
            return '<button type="button" class="gm-interact-pill' + act + '" data-itype="' + it.key + '">' +
                it.icon + ' ' + HeiUI.escapeHtml(it.label) + '</button>';
        }).join('');

        function refreshHint() {
            const activeMeta = state.interacts.find(function (x) { return x.key === hidden.value; }) || state.interacts[0];
            if (hint && activeMeta) {
                hint.textContent = '奖励：羁绊 +' + activeMeta.bond_exp + ' · 魅力 CHA +' + activeMeta.cha +
                    ' · EXP +' + activeMeta.exp + ' · 金币 +' + activeMeta.gold;
            }
        }
        refreshHint();

        box.onclick = function (e) {
            const btn = e.target.closest('[data-itype]');
            if (!btn) return;
            hidden.value = btn.getAttribute('data-itype');
            box.querySelectorAll('.gm-interact-pill').forEach(function (p) {
                p.classList.toggle('is-active', p === btn);
            });
            refreshHint();
        };
    }

    function setAvatarPreview(url, fallbackName) {
        const preview = document.getElementById('bf-avatar-preview');
        document.getElementById('bf-avatar').value = url || '';
        if (url) {
            preview.innerHTML = '<img src="' + HeiUI.escapeHtml(url) + '" alt="avatar">';
        } else {
            preview.textContent = initialChar(fallbackName || document.getElementById('bf-name').value);
        }
    }

    async function uploadAvatarFile(file) {
        if (!file) return;
        if (file.size > 3 * 1024 * 1024) {
            HeiUI.toast('图片大小不能超过 3MB', 'error');
            return;
        }
        const statusEl = document.getElementById('bf-avatar-status');
        statusEl.textContent = '上传中...';

        const fd = new FormData();
        fd.append('avatar', file);
        try {
            const resp = await fetch('/admin/life/bond/upload', {
                method: 'POST',
                body: fd,
                credentials: 'same-origin',
                headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }
            });
            const payload = await resp.json();
            if (!payload || payload.code !== 0) {
                throw new Error((payload && payload.msg) || '上传失败');
            }
            setAvatarPreview(payload.data.url);
            statusEl.textContent = '✦ 已上传';
            HeiUI.toast('头像上传成功', 'success');
            if (window.HeiGameFX) HeiGameFX.playSound('click');
        } catch (err) {
            statusEl.textContent = '';
            HeiUI.toast(err.message || '头像上传失败', 'error');
        }
    }

    function openBondForm(row, presetPartner) {
        const isEdit = !!row;
        document.getElementById('bond-modal-title').textContent = isEdit
            ? ('编辑羁绊档案：' + row.name)
            : (presetPartner ? '✦ 点亮专属伴侣档案' : '✦ 缔结新羁绊档案');

        document.getElementById('bf-id').value           = isEdit ? row.id : '';
        document.getElementById('bf-name').value         = isEdit ? row.name : '';
        document.getElementById('bf-nickname').value     = isEdit ? (row.nickname || '') : '';
        document.getElementById('bf-circle').value       = isEdit ? row.circle : (presetPartner ? 'partner' : (state.circle !== 'all' ? state.circle : 'friend'));
        document.getElementById('bf-rel').value          = isEdit ? (row.relation_label || '') : (presetPartner ? '挚爱伴侣' : '');
        document.getElementById('bf-is-partner').checked = isEdit ? (row.is_partner === 1) : !!presetPartner;
        document.getElementById('bf-birthday').value     = isEdit ? (row.birthday || '') : '';
        document.getElementById('bf-ann-date').value     = isEdit ? (row.anniversary_date || '') : '';
        document.getElementById('bf-ann-title').value    = isEdit ? (row.anniversary_title || '') : (presetPartner ? '相恋纪念日' : '');
        document.getElementById('bf-cycle').value        = isEdit ? String(row.contact_cycle_days) : (presetPartner ? '3' : '14');
        document.getElementById('bf-last-contact').value = isEdit ? (row.last_contact_date || '') : todayIso();
        document.getElementById('bf-city').value         = isEdit ? (row.city || '') : '';
        document.getElementById('bf-contact').value      = isEdit ? (row.contact || '') : '';
        document.getElementById('bf-origin').value       = isEdit ? (row.origin || '') : '';
        document.getElementById('bf-likes').value        = isEdit ? (row.likes || '') : '';
        document.getElementById('bf-dislikes').value     = isEdit ? (row.dislikes || '') : '';
        document.getElementById('bf-gift-ideas').value   = isEdit ? (row.gift_ideas || '') : '';
        document.getElementById('bf-remark').value       = isEdit ? (row.remark || '') : '';
        document.getElementById('bf-avatar-status').textContent = '';
        document.getElementById('bf-avatar-file').value  = '';

        setAvatarPreview(isEdit ? (row.avatar || '') : '', isEdit ? row.name : '✦');
        HeiUI.openModal('bond-modal');
    }

    async function openDossier(bondId) {
        try {
            const res = await HeiUI.request('/admin/life/bond/detail?id=' + bondId);
            const d = res.data || {};
            const b = d.bond;
            const logs = d.logs || [];
            if (!b) return;
            state.activeDossierBond = b;

            document.getElementById('dm-title').textContent = '✦ ' + b.name + ' · 专属羁绊档案';
            document.getElementById('di-bond-id').value     = b.id;
            document.getElementById('di-date').value        = todayIso();
            document.getElementById('di-title').value       = '';
            document.getElementById('di-content').value     = '';
            document.getElementById('di-gift-dir').value    = 'none';
            document.getElementById('di-gift-amount').value = '';

            // 顶部卡片
            const metaBadges = [
                '<span class="fa-pill ' + (tonePill[b.circle_tone] || 'fa-pill-slate') + '">' + HeiUI.escapeHtml(b.circle_name) + '</span>',
                b.relation_label ? '<span class="fa-pill fa-pill-slate">' + HeiUI.escapeHtml(b.relation_label) + '</span>' : '',
                '<span class="fa-pill ' + (warmthPill[b.warmth_status] || 'fa-pill-warning') + '">热度：' + HeiUI.escapeHtml(b.warmth_label) + '</span>',
                b.next_birthday_days !== null ? '<span class="fa-pill fa-pill-warning">🎂 ' + (b.next_birthday_days === 0 ? '今天生日！' : '距生日 ' + b.next_birthday_days + ' 天') + (b.age_next ? ' (' + b.age_next + '岁)' : '') + '</span>' : '',
                b.together_days !== null ? '<span class="fa-pill fa-pill-blue">💍 ' + HeiUI.escapeHtml(b.anniversary_title || '纪念日') + ' · 第 ' + b.together_days + ' 天</span>' : ''
            ].filter(Boolean).join('');

            document.getElementById('dm-header-card').innerHTML =
                '<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-bottom:14px;padding:12px 14px;border-radius:6px;background:rgba(24,17,13,0.7);border:1px solid rgba(168,132,77,0.34);">' +
                avatarHtml(b, 'is-lg') +
                '<div style="flex:1;min-width:220px;">' +
                '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;">' +
                '<strong style="font-family:var(--gm-font-serif);font-size:20px;color:var(--gm-cream-hi);">' + HeiUI.escapeHtml(b.name) + '</strong>' +
                (b.nickname ? '<span style="font-size:13px;color:var(--gm-brass-hi);">「' + HeiUI.escapeHtml(b.nickname) + '」</span>' : '') +
                '<span style="font-family:var(--gm-font-mono);font-size:12px;color:var(--gm-ochre-hi);">Lv.' + b.bond_level + ' · ' + HeiUI.escapeHtml(b.bond_rank_title) + '</span>' +
                '</div>' +
                '<div style="margin:7px 0;display:flex;gap:6px;flex-wrap:wrap;">' + metaBadges + '</div>' +
                '<div class="gm-gauge-track" style="height:6px;margin-bottom:6px;"><div class="gm-gauge-fill ' + (b.bond_level >= 8 ? 'is-full' : '') + '" style="width:' + Math.max(4, b.bond_exp_pct) + '%;"></div></div>' +
                '<div style="font-size:12px;color:var(--gm-muted);display:flex;gap:14px;flex-wrap:wrap;">' +
                (b.city ? '<span>📍 ' + HeiUI.escapeHtml(b.city) + '</span>' : '') +
                (b.contact ? '<span>☎ ' + HeiUI.escapeHtml(b.contact) + '</span>' : '') +
                '<span>联系周期：' + (b.contact_cycle_days > 0 ? b.contact_cycle_days + ' 天' : '不限') + '</span>' +
                '</div></div></div>';

            // 记忆档案卡片
            document.getElementById('dm-memory-cards').innerHTML =
                '<div class="gm-dossier-box"><div class="gm-dossier-box-title">❤ 喜好与偏好</div><div>' + HeiUI.escapeHtml(b.likes || '尚未记录，编辑档案随时补充') + '</div></div>' +
                '<div class="gm-dossier-box"><div class="gm-dossier-box-title">⚠ 忌口 / 过敏 / 雷区</div><div style="color:' + (b.dislikes ? '#E29B6B' : 'var(--gm-muted)') + ';">' + HeiUI.escapeHtml(b.dislikes || '暂无特别忌口记录') + '</div></div>' +
                '<div class="gm-dossier-box"><div class="gm-dossier-box-title">🎁 送礼心愿池</div><div>' + HeiUI.escapeHtml(b.gift_ideas || '想到合适的礼物灵感可以记在这里') + '</div></div>' +
                '<div class="gm-dossier-box"><div class="gm-dossier-box-title">✦ 相识契机与备注</div><div>' + HeiUI.escapeHtml([b.origin, b.remark].filter(Boolean).join(' · ') || '暂无补充说明') + '</div></div>';

            // 人情礼金统计
            document.getElementById('dm-gift-summary').innerHTML =
                '<span style="color:var(--gm-cream-hi);font-family:var(--gm-font-serif);">✦ 与 TA 的人情礼金账本</span>' +
                '<div style="display:flex;gap:14px;flex-wrap:wrap;">' +
                '<span style="color:#E29B6B;">累计送出 ' + fmtMoney(b.gift_out_total) + ' (' + b.gift_out_count + '笔)</span>' +
                '<span style="color:#8FBD8A;">累计收到 ' + fmtMoney(b.gift_in_total) + ' (' + b.gift_in_count + '笔)</span>' +
                '<span style="color:var(--gm-brass-hi);">净往来 ' + fmtSignedMoney(b.gift_net) + '</span>' +
                '</div>';

            // 时间轴
            document.getElementById('dm-log-count').textContent = '共 ' + logs.length + ' 条回忆';
            const tl = document.getElementById('dm-timeline');
            if (!logs.length) {
                tl.innerHTML = '<div style="padding:18px;text-align:center;color:var(--gm-muted);">还没有共同回忆记录，在上方写下第一笔互动吧 ✦</div>';
            } else {
                tl.innerHTML = logs.map(function (lg) {
                    let giftTag = '';
                    if (lg.gift_direction === 'out' && lg.gift_amount > 0) {
                        giftTag = '<span class="fa-pill fa-pill-danger" style="font-size:11px;padding:1px 7px;">送出 ' + fmtMoney(lg.gift_amount) + '</span>';
                    } else if (lg.gift_direction === 'in' && lg.gift_amount > 0) {
                        giftTag = '<span class="fa-pill fa-pill-success" style="font-size:11px;padding:1px 7px;">收到 ' + fmtMoney(lg.gift_amount) + '</span>';
                    }
                    return '<div class="gm-timeline-item">' +
                        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">' +
                        '<div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap;">' +
                        '<span style="font-family:var(--gm-font-mono);font-size:11.5px;color:var(--gm-brass-hi);">' + HeiUI.escapeHtml(lg.interact_date) + '</span>' +
                        '<strong style="color:var(--gm-cream-hi);font-size:13.5px;">' + HeiUI.escapeHtml(lg.interact_icon + ' ' + lg.title) + '</strong>' +
                        giftTag +
                        '<span style="font-family:var(--gm-font-mono);font-size:11px;color:var(--gm-muted);">+' + lg.bond_exp_delta + ' 羁绊</span>' +
                        '</div>' +
                        '<button type="button" class="fa-btn fa-btn-danger fa-btn-xs" data-dm-del-log="' + lg.id + '">删除</button>' +
                        '</div>' +
                        (lg.content ? '<div style="margin-top:6px;font-size:12.5px;color:var(--gm-cream-dim);line-height:1.55;">' + HeiUI.escapeHtml(lg.content) + '</div>' : '') +
                        '</div>';
                }).join('');
            }

            HeiUI.openModal('dossier-modal');
        } catch (e) {}
    }

    function openQuickInteract(bondId) {
        if (!state.allBonds.length) {
            HeiUI.toast('请先缔结至少 1 位羁绊人物档案', 'info');
            openBondForm(null, false);
            return;
        }
        syncBondSelects();
        if (bondId) {
            document.getElementById('qi-bond-id').value = String(bondId);
        }
        document.getElementById('qi-date').value        = todayIso();
        document.getElementById('qi-title').value       = '';
        document.getElementById('qi-content').value     = '';
        document.getElementById('qi-gift-dir').value    = 'none';
        document.getElementById('qi-gift-amount').value = '';
        HeiUI.openModal('quick-interact-modal');
    }

    async function submitInteract(payload, onDone) {
        try {
            const res = await HeiUI.request('/admin/life/bond/interact', {
                method: 'POST',
                data: payload
            });
            HeiUI.toast(res.msg || '互动已记录', 'success');
            if (window.HeiGameFX) {
                const d = res.data || {};
                HeiGameFX.playSound(d.bond_leveled_up || d.player_leveled ? 'levelup' : 'complete');
            }
            if (onDone) await onDone();
            await loadList();
        } catch (e) {}
    }

    // Event bindings
    document.getElementById('circle-tabs').addEventListener('click', function (e) {
        const btn = e.target.closest('[data-circle]');
        if (!btn) return;
        state.circle = btn.getAttribute('data-circle');
        loadList();
    });

    document.getElementById('filter-warmth').addEventListener('change', function (e) {
        state.warmth = e.target.value;
        loadList();
    });

    const searchInput = document.getElementById('search-keyword');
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

    document.getElementById('btn-refresh').addEventListener('click', loadList);
    document.getElementById('btn-add-bond').addEventListener('click', function () { openBondForm(null, false); });
    document.getElementById('btn-quick-interact').addEventListener('click', function () { openQuickInteract(null); });

    document.getElementById('btn-view-cards').addEventListener('click', function () {
        state.viewMode = 'cards';
        document.getElementById('btn-view-cards').className  = 'fa-btn fa-btn-dark fa-btn-xs';
        document.getElementById('btn-view-ledger').className = 'fa-btn fa-btn-default fa-btn-xs';
        document.getElementById('bond-grid').style.display        = 'grid';
        document.getElementById('bond-ledger-wrap').style.display = 'none';
        document.getElementById('warmth-filter-wrap').style.display = 'block';
        renderBondGrid();
    });

    document.getElementById('btn-view-ledger').addEventListener('click', function () {
        state.viewMode = 'ledger';
        document.getElementById('btn-view-ledger').className = 'fa-btn fa-btn-dark fa-btn-xs';
        document.getElementById('btn-view-cards').className  = 'fa-btn fa-btn-default fa-btn-xs';
        document.getElementById('bond-grid').style.display        = 'none';
        document.getElementById('bond-ledger-wrap').style.display = 'block';
        document.getElementById('warmth-filter-wrap').style.display = 'none';
        loadLedger();
    });

    document.getElementById('ledger-dir').addEventListener('change', function (e) {
        state.ledgerDir = e.target.value;
        loadLedger();
    });
    document.getElementById('ledger-bond').addEventListener('change', function (e) {
        state.ledgerBondId = e.target.value;
        loadLedger();
    });

    // 卡片按钮代理
    document.getElementById('bond-grid').addEventListener('click', async function (e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const act = btn.getAttribute('data-act');
        const id  = parseInt(btn.getAttribute('data-id'), 10);
        const row = state.rows.find(function (r) { return r.id === id; });
        if (!row) return;

        if (act === 'interact') {
            openQuickInteract(id);
        } else if (act === 'dossier') {
            openDossier(id);
        } else if (act === 'edit') {
            openBondForm(row, false);
        } else if (act === 'del') {
            const ok = await HeiUI.confirm('移除羁绊档案', '确定将「' + row.name + '」及其互动记录一并移出羁绊星环吗？');
            if (!ok) return;
            try {
                const res = await HeiUI.request('/admin/life/bond/del', { method: 'POST', data: { id: id } });
                HeiUI.toast(res.msg || '已删除', 'success');
                loadList();
            } catch (err) {}
        }
    });

    // 人情总账簿代理
    document.getElementById('ledger-tbody').addEventListener('click', async function (e) {
        const openEl = e.target.closest('[data-open-dossier]');
        if (openEl) {
            openDossier(parseInt(openEl.getAttribute('data-open-dossier'), 10));
            return;
        }
        const delBtn = e.target.closest('[data-del-log]');
        if (!delBtn) return;
        const logId = parseInt(delBtn.getAttribute('data-del-log'), 10);
        const ok = await HeiUI.confirm('删除往来记录', '确定删除这条互动与人情礼金记录吗？');
        if (!ok) return;
        try {
            const res = await HeiUI.request('/admin/life/bond/del-log', { method: 'POST', data: { id: logId } });
            HeiUI.toast(res.msg || '已删除', 'success');
            loadList();
        } catch (err) {}
    });

    // 档案弹窗内时间轴删除 & 编辑档案
    document.getElementById('dm-timeline').addEventListener('click', async function (e) {
        const delBtn = e.target.closest('[data-dm-del-log]');
        if (!delBtn) return;
        const logId = parseInt(delBtn.getAttribute('data-dm-del-log'), 10);
        const ok = await HeiUI.confirm('删除回忆记录', '确定删除这条时光轴记录吗？');
        if (!ok) return;
        try {
            const res = await HeiUI.request('/admin/life/bond/del-log', { method: 'POST', data: { id: logId } });
            HeiUI.toast(res.msg || '已删除', 'success');
            if (state.activeDossierBond) {
                await openDossier(state.activeDossierBond.id);
            }
            loadList();
        } catch (err) {}
    });

    document.getElementById('dm-btn-edit').addEventListener('click', function () {
        if (!state.activeDossierBond) return;
        HeiUI.closeModal('dossier-modal');
        openBondForm(state.activeDossierBond, false);
    });

    // 头像上传交互（点击 + 拖拽 + 姓名首字实时预览）
    const avatarFileInput = document.getElementById('bf-avatar-file');
    const avatarDropzone  = document.getElementById('avatar-dropzone');
    document.getElementById('btn-pick-avatar').addEventListener('click', function () {
        avatarFileInput.click();
    });
    document.getElementById('btn-clear-avatar').addEventListener('click', function () {
        setAvatarPreview('');
        document.getElementById('bf-avatar-status').textContent = '已恢复默认徽章';
    });
    avatarFileInput.addEventListener('change', function () {
        if (avatarFileInput.files && avatarFileInput.files[0]) {
            uploadAvatarFile(avatarFileInput.files[0]);
        }
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
        avatarDropzone.addEventListener(ev, function (e) {
            e.preventDefault();
            avatarDropzone.classList.add('is-dragover');
        });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
        avatarDropzone.addEventListener(ev, function (e) {
            e.preventDefault();
            avatarDropzone.classList.remove('is-dragover');
        });
    });
    avatarDropzone.addEventListener('drop', function (e) {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files[0]) {
            uploadAvatarFile(files[0]);
        }
    });
    document.getElementById('bf-name').addEventListener('input', function () {
        if (!document.getElementById('bf-avatar').value) {
            setAvatarPreview('');
        }
    });
    document.getElementById('bf-circle').addEventListener('change', function (e) {
        if (e.target.value === 'partner' && !state.partner) {
            document.getElementById('bf-is-partner').checked = true;
        }
    });

    // 提交新增/编辑档案
    document.getElementById('bond-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const id = parseInt(document.getElementById('bf-id').value, 10) || 0;
        const payload = {
            id: id,
            name: document.getElementById('bf-name').value.trim(),
            nickname: document.getElementById('bf-nickname').value.trim(),
            avatar: document.getElementById('bf-avatar').value.trim(),
            circle: document.getElementById('bf-circle').value,
            relation_label: document.getElementById('bf-rel').value.trim(),
            is_partner: document.getElementById('bf-is-partner').checked ? 1 : 0,
            birthday: document.getElementById('bf-birthday').value,
            anniversary_date: document.getElementById('bf-ann-date').value,
            anniversary_title: document.getElementById('bf-ann-title').value.trim(),
            contact_cycle_days: parseInt(document.getElementById('bf-cycle').value, 10) || 0,
            last_contact_date: document.getElementById('bf-last-contact').value,
            city: document.getElementById('bf-city').value.trim(),
            contact: document.getElementById('bf-contact').value.trim(),
            origin: document.getElementById('bf-origin').value.trim(),
            likes: document.getElementById('bf-likes').value.trim(),
            dislikes: document.getElementById('bf-dislikes').value.trim(),
            gift_ideas: document.getElementById('bf-gift-ideas').value.trim(),
            remark: document.getElementById('bf-remark').value.trim()
        };

        try {
            const res = await HeiUI.request(id ? '/admin/life/bond/edit' : '/admin/life/bond/add', {
                method: 'POST',
                data: payload
            });
            HeiUI.closeModal('bond-modal');
            HeiUI.toast(res.msg || '保存成功', 'success');
            if (window.HeiGameFX) HeiGameFX.playSound('complete');
            loadList();
        } catch (err) {}
    });

    // 提交档案弹窗内互动
    document.getElementById('dm-interact-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const bondId = parseInt(document.getElementById('di-bond-id').value, 10);
        await submitInteract({
            bond_id: bondId,
            interact_type: document.getElementById('di-type').value,
            title: document.getElementById('di-title').value.trim(),
            interact_date: document.getElementById('di-date').value,
            gift_direction: document.getElementById('di-gift-dir').value,
            gift_amount: parseFloat(document.getElementById('di-gift-amount').value) || 0,
            content: document.getElementById('di-content').value.trim()
        }, async function () {
            await openDossier(bondId);
        });
    });

    // 提交快捷互动弹窗
    document.getElementById('qi-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        await submitInteract({
            bond_id: parseInt(document.getElementById('qi-bond-id').value, 10),
            interact_type: document.getElementById('qi-type').value,
            title: document.getElementById('qi-title').value.trim(),
            interact_date: document.getElementById('qi-date').value,
            gift_direction: document.getElementById('qi-gift-dir').value,
            gift_amount: parseFloat(document.getElementById('qi-gift-amount').value) || 0,
            content: document.getElementById('qi-content').value.trim()
        }, function () {
            HeiUI.closeModal('quick-interact-modal');
        });
    });

    // 关闭弹窗按钮
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            HeiUI.closeModal(btn.getAttribute('data-close-modal'));
        });
    });

    loadList();
})();
