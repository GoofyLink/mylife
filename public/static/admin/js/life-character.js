/* 角色属性档案页面逻辑 (5-Axis Brass Radar Chart, Achievements & Ledger) */
(function () {
    'use strict';

    function renderRadar(containerId, attrs, size) {
        const box = document.getElementById(containerId);
        if (!box || !Array.isArray(attrs) || attrs.length < 3) return;
        const s = size || 250;
        const cx = s / 2, cy = s / 2, maxR = s * 0.35;
        const maxVal = Math.max(25, ...attrs.map(function (a) { return a.val; }));
        const n = attrs.length;

        function pt(i, ratio) {
            const angle = -Math.PI / 2 + (Math.PI * 2 * i) / n;
            return [cx + Math.cos(angle) * maxR * ratio, cy + Math.sin(angle) * maxR * ratio];
        }

        let rings = '';
        [0.25, 0.5, 0.75, 1].forEach(function (r) {
            const pts = attrs.map(function (_, i) { return pt(i, r).join(','); }).join(' ');
            rings += '<polygon points="' + pts + '" fill="none" stroke="rgba(168,132,77,0.34)" stroke-width="1"/>';
        });

        let axes = '', labels = '';
        attrs.forEach(function (a, i) {
            const p = pt(i, 1);
            const lp = pt(i, 1.25);
            axes += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="rgba(168,132,77,0.28)" stroke-width="1"/>';
            labels += '<text x="' + lp[0].toFixed(1) + '" y="' + (lp[1] + 4).toFixed(1) + '" text-anchor="middle" fill="#FAF1D8" font-size="12" font-weight="700">' + a.name + ' (' + a.val + ')</text>';
        });

        const dataPts = attrs.map(function (a, i) {
            return pt(i, Math.max(0.16, a.val / maxVal)).join(',');
        }).join(' ');

        const dots = attrs.map(function (a, i) {
            const p = pt(i, Math.max(0.16, a.val / maxVal));
            return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4" fill="#FAF1D8" stroke="#B95825" stroke-width="2"/>';
        }).join('');

        box.innerHTML = '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '">' +
            rings + axes +
            '<polygon points="' + dataPts + '" fill="rgba(185,88,37,0.38)" stroke="#E7D8B5" stroke-width="2"/>' +
            dots + labels + '</svg>';
    }

    async function loadData() {
        try {
            const res = await HeiUI.request('/admin/life/character/data');
            const d = res.data;
            const p = d.profile;

            document.getElementById('char-lv').textContent = p.level;
            document.getElementById('char-title').textContent = p.title;
            document.getElementById('char-motto').textContent = p.motto;
            document.getElementById('char-exp-text').textContent = p.exp + ' / ' + p.next_exp + ' EXP (累计 ' + p.total_exp + ')';
            document.getElementById('char-exp-bar').style.width = p.exp_pct + '%';
            document.getElementById('char-gold').textContent = p.gold;
            document.getElementById('char-gems').textContent = p.gems;
            document.getElementById('char-power').textContent = p.total_power;
            document.getElementById('sum-quests').textContent = d.summary.quest_done + ' 次';
            document.getElementById('sum-focus').textContent = d.summary.focus_min + ' 分钟';
            document.getElementById('sum-goals').textContent = d.summary.goal_done + ' 项';

            renderRadar('char-radar', p.attributes, 260);

            document.getElementById('char-attr-bars').innerHTML = (p.attributes || []).map(function (a) {
                return '<div class="gm-attr-item">' +
                    '<div class="gm-attr-top">' +
                    '<span class="gm-attr-name">✦ ' + HeiUI.escapeHtml(a.name) + ' <small style="color:var(--gm-muted);font-family:var(--gm-font-mono);">' + a.en + '</small></span>' +
                    '<span class="gm-attr-num" style="font-size:14px;font-weight:700;">' + a.val + '</span>' +
                    '</div>' +
                    '<div class="gm-gauge-track"><div class="gm-gauge-fill ' + (a.val >= 20 ? 'is-full' : '') + '" style="width:' + a.pct + '%;"></div></div>' +
                    '<div style="margin-top:5px;font-size:11.5px;color:var(--gm-muted);">' + HeiUI.escapeHtml(a.desc) + '</div>' +
                    '</div>';
            }).join('');

            const unlocked = (d.achievements || []).filter(function (m) { return m.unlocked; }).length;
            document.getElementById('medal-count').textContent = unlocked + ' / ' + (d.achievements || []).length + ' 枚已点亮';
            document.getElementById('medal-grid').innerHTML = (d.achievements || []).map(function (m) {
                return '<div class="gm-medal-card tier-' + m.tier + (m.unlocked ? ' is-unlocked' : '') + '">' +
                    '<div class="gm-medal-disc">' + (m.unlocked ? '✦' : '🔒') + '</div>' +
                    '<div style="font-family:var(--gm-font-serif);font-weight:700;font-size:14px;color:var(--gm-cream-hi);">' + HeiUI.escapeHtml(m.name) + '</div>' +
                    '<div style="font-size:11.5px;color:var(--gm-muted);margin:5px 0 8px;line-height:1.4;">' + HeiUI.escapeHtml(m.desc) + '</div>' +
                    '<span class="fa-pill ' + (m.unlocked ? 'fa-pill-success' : 'fa-pill-slate') + '" style="font-size:11px;">' + (m.unlocked ? '已点亮 · ' : '') + HeiUI.escapeHtml(m.progress) + '</span>' +
                    '</div>';
            }).join('');

            const ledgerBody = document.getElementById('ledger-body');
            if (!d.ledger || !d.ledger.length) {
                ledgerBody.innerHTML = '<tr><td colspan="5" class="fa-table-empty">暂无成长流水</td></tr>';
            } else {
                const curLabels = { gold: '金币', gems: '星钻', exp: '经验' };
                ledgerBody.innerHTML = d.ledger.map(function (r) {
                    const sign = r.delta >= 0 ? ('+' + r.delta) : String(r.delta);
                    const cls = r.delta >= 0 ? 'fa-pill-success' : 'fa-pill-danger';
                    return '<tr>' +
                        '<td><span class="fa-pill fa-pill-slate">' + (curLabels[r.currency] || r.currency) + '</span></td>' +
                        '<td><span class="fa-pill ' + cls + '">' + sign + '</span></td>' +
                        '<td>' + HeiUI.escapeHtml(r.source) + '</td>' +
                        '<td class="text-left">' + HeiUI.escapeHtml(r.remark || '—') + '</td>' +
                        '<td>' + HeiUI.escapeHtml(r.create_time) + '</td>' +
                        '</tr>';
                }).join('');
            }
        } catch (e) {}
    }

    document.getElementById('btn-edit-motto').addEventListener('click', function () {
        document.getElementById('m-title').value = document.getElementById('char-title').textContent.trim();
        document.getElementById('m-motto').value = document.getElementById('char-motto').textContent.trim();
        HeiUI.openModal('motto-modal');
    });

    document.getElementById('motto-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
            const res = await HeiUI.request('/admin/life/character/motto', {
                method: 'POST',
                data: {
                    title: document.getElementById('m-title').value.trim(),
                    motto: document.getElementById('m-motto').value.trim()
                }
            });
            HeiUI.toast(res.msg || '已更新', 'success');
            HeiUI.closeModal('motto-modal');
            loadData();
        } catch (err) {}
    });

    document.querySelectorAll('[data-close-modal="motto-modal"]').forEach(function (el) {
        el.addEventListener('click', function () { HeiUI.closeModal('motto-modal'); });
    });

    loadData();
})();
