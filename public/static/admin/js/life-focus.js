/* 复古怀表番茄专注钟 & 时光手账与热力图交互逻辑 */
(function () {
    'use strict';

    const CIRCUMFERENCE = 2 * Math.PI * 96; // r=96
    const ringEl   = document.getElementById('chrono-progress');
    const digitsEl = document.getElementById('chrono-digits');
    const statusEl = document.getElementById('chrono-status');
    const startBtn = document.getElementById('btn-chrono-start');
    const finishBtn = document.getElementById('btn-chrono-finish');

    let totalSec = 25 * 60;
    let remainSec = totalSec;
    let durationMin = 25;
    let timer = null;
    let moodVal = 4;
    let energyVal = 4;

    if (ringEl) {
        ringEl.style.strokeDasharray = String(CIRCUMFERENCE);
        ringEl.style.strokeDashoffset = '0';
    }

    function pad(n) { return n < 10 ? '0' + n : String(n); }

    function renderClock() {
        const m = Math.floor(remainSec / 60);
        const s = remainSec % 60;
        digitsEl.textContent = pad(m) + ':' + pad(s);
        const ratio = totalSec > 0 ? (1 - remainSec / totalSec) : 0;
        ringEl.style.strokeDashoffset = (CIRCUMFERENCE * (1 - ratio)).toFixed(2);
    }

    function stopTimer() {
        if (timer) {
            clearInterval(timer);
            timer = null;
        }
        startBtn.textContent = '开始计时';
        statusEl.textContent = 'PAUSED';
    }

    async function settleFocus(actualMinutes) {
        stopTimer();
        const selQuest = document.getElementById('focus-quest');
        const questId  = parseInt(selQuest.value, 10) || 0;
        const customTitle = document.getElementById('focus-title').value.trim();
        const questTitle  = selQuest.selectedIndex > 0 ? selQuest.options[selQuest.selectedIndex].text : '';
        const taskTitle   = customTitle || questTitle || '深度专注训练';
        const attrKey     = document.getElementById('focus-attr').value;

        try {
            const res = await HeiUI.request('/admin/life/focus/complete', {
                method: 'POST',
                data: {
                    duration_min: Math.max(1, actualMinutes),
                    task_title: taskTitle,
                    attr_key: attrKey,
                    quest_id: questId
                }
            });
            if (window.HeiGameFX) HeiGameFX.sfx.chime();
            HeiUI.toast(res.msg || '专注结算成功！', 'success');
            if (res.data && res.data.leveled_up) {
                HeiUI.toast('✦ 专注突破！角色晋升至 Lv.' + res.data.new_level + '！', 'success');
            }
            remainSec = totalSec;
            statusEl.textContent = 'COMPLETED ✦';
            renderClock();
            loadData();
        } catch (err) {}
    }

    document.querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            stopTimer();
            document.querySelectorAll('[data-preset]').forEach(function (b) { b.classList.remove('is-active'); });
            btn.classList.add('is-active');
            durationMin = parseInt(btn.getAttribute('data-preset'), 10) || 25;
            totalSec = durationMin * 60;
            remainSec = totalSec;
            statusEl.textContent = 'READY · ' + durationMin + ' MIN';
            renderClock();
        });
    });

    startBtn.addEventListener('click', function () {
        if (timer) {
            stopTimer();
            return;
        }
        if (remainSec <= 0) remainSec = totalSec;
        startBtn.textContent = '暂停计时';
        statusEl.textContent = 'FOCUSING...';
        timer = setInterval(function () {
            remainSec--;
            renderClock();
            if (remainSec <= 0) {
                settleFocus(durationMin);
            }
        }, 1000);
    });

    document.getElementById('btn-chrono-reset').addEventListener('click', function () {
        stopTimer();
        remainSec = totalSec;
        statusEl.textContent = 'READY';
        renderClock();
    });

    finishBtn.addEventListener('click', function () {
        const elapsedMin = Math.max(1, Math.round((totalSec - remainSec) / 60) || durationMin);
        settleFocus(elapsedMin);
    });

    // Mood & Energy buttons
    function setRating(group, val) {
        if (group === 'mood') moodVal = val;
        if (group === 'energy') energyVal = val;
        document.querySelectorAll('[data-rate-group="' + group + '"]').forEach(function (b) {
            b.classList.toggle('is-active', parseInt(b.getAttribute('data-val'), 10) === val);
        });
    }

    document.querySelectorAll('[data-rate-group]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            setRating(btn.getAttribute('data-rate-group'), parseInt(btn.getAttribute('data-val'), 10));
        });
    });

    async function loadData() {
        try {
            const res = await HeiUI.request('/admin/life/focus/data');
            const d = res.data;
            document.getElementById('focus-today-min').textContent = d.today_focus_min + ' 分钟';
            document.getElementById('focus-total-min').textContent = d.total_focus_min + ' 分钟';

            if (d.today_diary) {
                setRating('mood', d.today_diary.mood);
                setRating('energy', d.today_diary.energy);
                document.getElementById('diary-wins').value = d.today_diary.wins || '';
                document.getElementById('diary-reflection').value = d.today_diary.reflection || '';
            }

            // Render 84-day heatmap
            const hm = document.getElementById('heatmap-grid');
            hm.innerHTML = (d.heatmap || []).map(function (c) {
                return '<div class="gm-heat-cell lv-' + c.level + '" title="' + c.date + ' · 活跃 ' + c.count + ' 次"></div>';
            }).join('');

            // Recent focus sessions
            const fl = document.getElementById('focus-log-list');
            if (!d.focus_logs || !d.focus_logs.length) {
                fl.innerHTML = '<div style="text-align:center;padding:24px;color:var(--gm-muted);">暂无专注记录，点击上方怀表开启第一次专注吧 ✦</div>';
            } else {
                fl.innerHTML = d.focus_logs.map(function (f) {
                    return '<div class="gm-strip-row" style="padding:9px 12px;">' +
                        '<div class="gm-strip-main"><span class="gm-strip-pip"></span><div class="gm-strip-info">' +
                        '<div class="gm-strip-title"><span>' + HeiUI.escapeHtml(f.task_title) + '</span>' +
                        '<span class="fa-pill fa-pill-blue" style="font-size:11px;">' + HeiUI.escapeHtml(f.attr_name) + '</span>' +
                        '<span class="fa-pill fa-pill-warning" style="font-size:11px;">' + f.duration_min + ' 分钟</span></div>' +
                        '<div class="gm-strip-meta"><span>+' + f.reward_exp + ' EXP</span><span>+' + f.reward_gold + ' 金币</span><span>' + f.create_time + '</span></div>' +
                        '</div></div></div>';
                }).join('');
            }

            // Past diaries
            const dl = document.getElementById('diary-history');
            const moodIcons = ['', '🌧 低落', '🌥 平淡', '⛅ 平稳', '☀ 愉悦', '✦ 绝佳'];
            if (!d.diaries || !d.diaries.length) {
                dl.innerHTML = '<div style="text-align:center;padding:20px;color:var(--gm-muted);">暂无历史手账</div>';
            } else {
                dl.innerHTML = d.diaries.map(function (item) {
                    return '<div class="gm-attr-item" style="cursor:default;">' +
                        '<div class="gm-attr-top">' +
                        '<span class="gm-attr-name">✦ ' + HeiUI.escapeHtml(item.diary_date) + '</span>' +
                        '<span><span class="fa-pill fa-pill-slate" style="font-size:11px;">' + (moodIcons[item.mood] || '') + '</span> ' +
                        '<span class="fa-pill fa-pill-warning" style="font-size:11px;">精力 ' + item.energy + '/5</span></span>' +
                        '</div>' +
                        (item.wins ? '<div style="font-size:12.5px;color:var(--gm-cream-hi);margin-top:4px;">成就：' + HeiUI.escapeHtml(item.wins) + '</div>' : '') +
                        (item.reflection ? '<div style="font-size:12px;color:var(--gm-cream-dim);margin-top:4px;line-height:1.5;">' + HeiUI.escapeHtml(item.reflection) + '</div>' : '') +
                        '</div>';
                }).join('');
            }
        } catch (e) {}
    }

    document.getElementById('diary-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
            const res = await HeiUI.request('/admin/life/focus/diary', {
                method: 'POST',
                data: {
                    diary_date: document.getElementById('diary-date').value,
                    mood: moodVal,
                    energy: energyVal,
                    wins: document.getElementById('diary-wins').value.trim(),
                    reflection: document.getElementById('diary-reflection').value.trim()
                }
            });
            if (window.HeiGameFX) HeiGameFX.sfx.stamp();
            HeiUI.toast(res.msg || '手账已归档', 'success');
            loadData();
        } catch (err) {}
    });

    renderClock();
    setRating('mood', 4);
    setRating('energy', 4);
    loadData();
})();
