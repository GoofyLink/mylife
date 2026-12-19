/* 人生计时 (Life Chronometer) 实时星盘计算与人生周历星图渲染 */
(function () {
    'use strict';

    let cfg = Object.assign({
        has_birth: false,
        birth_date: '1998-01-01',
        birth_time: '00:00',
        birth_datetime: '1998-01-01 00:00:00',
        expect_age: 80
    }, window.LIFE_TIMER_CONFIG || {});

    function parseBirthDate(str) {
        const clean = String(str || '1998-01-01 00:00:00').replace(' ', 'T');
        const d = new Date(clean);
        return isNaN(d.getTime()) ? new Date('1998-01-01T00:00:00') : d;
    }

    function pad(n) { return n < 10 ? '0' + n : String(n); }
    function fmtNum(n) { return Math.max(0, Math.floor(n)).toLocaleString('en-US'); }
    function fmtDate(d) {
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    // 精确日历年/月/日/时/分/秒差值计算
    function calcCalendarDiff(birth, now) {
        if (now <= birth) {
            return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
        }
        let years   = now.getFullYear() - birth.getFullYear();
        let months  = now.getMonth() - birth.getMonth();
        let days    = now.getDate() - birth.getDate();
        let hours   = now.getHours() - birth.getHours();
        let minutes = now.getMinutes() - birth.getMinutes();
        let seconds = now.getSeconds() - birth.getSeconds();

        if (seconds < 0) { seconds += 60; minutes--; }
        if (minutes < 0) { minutes += 60; hours--; }
        if (hours < 0) { hours += 24; days--; }
        if (days < 0) {
            const prevMonthDays = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
            days += prevMonthDays;
            months--;
        }
        if (months < 0) { months += 12; years--; }

        return { years: Math.max(0, years), months: months, days: days, hours: hours, minutes: minutes, seconds: seconds };
    }

    function calcNextBirthday(birth, now) {
        let nextAge = now.getFullYear() - birth.getFullYear();
        let target = new Date(now.getFullYear(), birth.getMonth(), birth.getDate(), birth.getHours(), birth.getMinutes(), 0);
        if (target <= now) {
            nextAge++;
            target = new Date(now.getFullYear() + 1, birth.getMonth(), birth.getDate(), birth.getHours(), birth.getMinutes(), 0);
        }
        const diffSec = Math.max(0, Math.floor((target - now) / 1000));
        const d = Math.floor(diffSec / 86400);
        const h = Math.floor((diffSec % 86400) / 3600);
        const m = Math.floor((diffSec % 3600) / 60);
        const s = diffSec % 60;
        return { age: nextAge, dateStr: fmtDate(target), days: d, hms: pad(h) + ':' + pad(m) + ':' + pad(s) };
    }

    function renderMilestones(birth, now) {
        const totalDays = Math.floor((now - birth) / 86400000);
        const totalSec  = Math.floor((now - birth) / 1000);
        const items = [];

        // 下一个整千天
        const nextThousand = (Math.floor(totalDays / 1000) + 1) * 1000;
        const d1 = new Date(birth.getTime() + nextThousand * 86400000);
        items.push({
            tag: '整千日',
            title: '存活第 ' + fmtNum(nextThousand) + ' 天',
            date: fmtDate(d1),
            left: '还有 ' + fmtNum(nextThousand - totalDays) + ' 天'
        });

        // 下一个整五千天 / 万天
        const next5k = (Math.floor(totalDays / 5000) + 1) * 5000;
        if (next5k !== nextThousand) {
            const d2 = new Date(birth.getTime() + next5k * 86400000);
            items.push({
                tag: '大里程碑',
                title: '存活第 ' + fmtNum(next5k) + ' 天',
                date: fmtDate(d2),
                left: '还有 ' + fmtNum(next5k - totalDays) + ' 天'
            });
        }

        // 下一个亿秒（每 1 亿秒）
        const next100m = (Math.floor(totalSec / 100000000) + 1) * 100000000;
        const d3 = new Date(birth.getTime() + next100m * 1000);
        const daysToSec = Math.ceil((d3 - now) / 86400000);
        items.push({
            tag: '整亿秒',
            title: '生命第 ' + (next100m / 100000000) + ' 亿秒',
            date: fmtDate(d3),
            left: '还有 ' + fmtNum(daysToSec) + ' 天'
        });

        document.getElementById('milestone-list').innerHTML = items.map(function (m) {
            return '<div class="gm-strip-row" style="padding:9px 12px;">' +
                '<div class="gm-strip-main"><span class="gm-strip-pip"></span><div class="gm-strip-info">' +
                '<div class="gm-strip-title"><span class="fa-pill fa-pill-warning" style="font-size:11px;padding:1px 6px;">' + m.tag + '</span><span>' + m.title + '</span></div>' +
                '<div class="gm-strip-meta"><span>抵达日期：' + m.date + '</span></div>' +
                '</div></div>' +
                '<span class="fa-pill fa-pill-blue" style="font-size:11.5px;">' + m.left + '</span>' +
                '</div>';
        }).join('');
    }

    // 绘制人生周历星图 (Life in Weeks Canvas — 60fps 零卡顿)
    let weeksMeta = { cols: 52, rows: 80, cell: 10, gap: 3, padLeft: 38, padTop: 12, livedWeeks: 0, birthYear: 1998 };

    function renderWeeksCanvas(birth, now, expectAge) {
        const canvas = document.getElementById('life-weeks-canvas');
        if (!canvas) return;

        const rows = Math.max(30, Math.min(120, expectAge));
        const cols = 52;
        const cell = 9;
        const gap  = 3;
        const padLeft = 38;
        const padTop  = 12;
        const width  = padLeft + cols * (cell + gap) + 12;
        const height = padTop + rows * (cell + gap) + 12;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        canvas.width = width * dpr;
        canvas.height = height * dpr;

        const livedWeeks = Math.max(0, Math.floor((now - birth) / (7 * 86400000)));
        weeksMeta = { cols: cols, rows: rows, cell: cell, gap: gap, padLeft: padLeft, padTop: padTop, livedWeeks: livedWeeks, birthYear: birth.getFullYear() };

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        ctx.font = '10px Consolas, monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';

        for (let r = 0; r < rows; r++) {
            const y = padTop + r * (cell + gap);
            if (r % 5 === 0 || r === rows - 1) {
                ctx.fillStyle = '#9D8D74';
                ctx.fillText(r + '岁', padLeft - 7, y + cell / 2);
            }
            for (let c = 0; c < cols; c++) {
                const idx = r * cols + c;
                const x = padLeft + c * (cell + gap);
                if (idx < livedWeeks) {
                    ctx.fillStyle = (idx % 52 === 0) ? '#D8B77C' : '#A8844D';
                    ctx.fillRect(x, y, cell, cell);
                } else if (idx === livedWeeks) {
                    ctx.fillStyle = '#E7D8B5';
                    ctx.shadowColor = '#B95825';
                    ctx.shadowBlur = 8;
                    ctx.fillRect(x - 1, y - 1, cell + 2, cell + 2);
                    ctx.shadowBlur = 0;
                    ctx.strokeStyle = '#B95825';
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(x - 1, y - 1, cell + 2, cell + 2);
                } else {
                    ctx.fillStyle = '#251C17';
                    ctx.fillRect(x, y, cell, cell);
                    ctx.strokeStyle = 'rgba(168, 132, 77, 0.22)';
                    ctx.lineWidth = 0.7;
                    ctx.strokeRect(x + 0.35, y + 0.35, cell - 0.7, cell - 0.7);
                }
            }
        }

        const totalWeeks = rows * cols;
        document.getElementById('weeks-summary').textContent =
            '已点亮 ' + fmtNum(Math.min(livedWeeks, totalWeeks)) + ' 周 / 剩余 ' + fmtNum(Math.max(0, totalWeeks - livedWeeks)) + ' 周（共 ' + fmtNum(totalWeeks) + ' 周）';
    }

    function bindCanvasHover() {
        const canvas = document.getElementById('life-weeks-canvas');
        const tipEl  = document.getElementById('weeks-hover-tip');
        if (!canvas || !tipEl) return;

        canvas.addEventListener('mousemove', function (e) {
            const rect = canvas.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const step = weeksMeta.cell + weeksMeta.gap;
            const c = Math.floor((mx - weeksMeta.padLeft) / step);
            const r = Math.floor((my - weeksMeta.padTop) / step);
            if (c >= 0 && c < weeksMeta.cols && r >= 0 && r < weeksMeta.rows) {
                const idx = r * weeksMeta.cols + c;
                const stateTxt = idx < weeksMeta.livedWeeks ? '已珍藏的时光' : (idx === weeksMeta.livedWeeks ? '✦ 正在经历的本周' : '尚未抵达的未来');
                tipEl.textContent = '第 ' + r + ' 岁 · 第 ' + (c + 1) + ' 周（约 ' + (weeksMeta.birthYear + r) + ' 年）— ' + stateTxt;
            }
        });
    }

    let lastWeekKey = '';

    function tick() {
        const birth = parseBirthDate(cfg.birth_datetime);
        const now   = new Date();
        const expectAge = Math.max(30, Math.min(150, parseInt(cfg.expect_age, 10) || 80));

        const diff = calcCalendarDiff(birth, now);
        document.getElementById('t-years').textContent   = pad(diff.years);
        document.getElementById('t-months').textContent  = pad(diff.months);
        document.getElementById('t-days').textContent    = pad(diff.days);
        document.getElementById('t-hours').textContent   = pad(diff.hours);
        document.getElementById('t-minutes').textContent = pad(diff.minutes);
        document.getElementById('t-seconds').textContent = pad(diff.seconds);

        const totalSec   = Math.max(0, (now - birth) / 1000);
        const totalMin   = totalSec / 60;
        const totalHours = totalSec / 3600;
        const totalDays  = totalSec / 86400;

        document.getElementById('tot-days').textContent    = fmtNum(totalDays);
        document.getElementById('tot-hours').textContent   = fmtNum(totalHours);
        document.getElementById('tot-minutes').textContent = fmtNum(totalMin);
        document.getElementById('tot-seconds').textContent = fmtNum(totalSec);

        // 人生进度（精确到小数点后 5 位实时跳动）
        const expectEnd = new Date(birth.getFullYear() + expectAge, birth.getMonth(), birth.getDate(), birth.getHours(), birth.getMinutes(), 0);
        const lifeTotalMs = Math.max(1, expectEnd - birth);
        const lifePct = Math.min(100, Math.max(0, ((now - birth) / lifeTotalMs) * 100));
        const remainDays = Math.max(0, Math.floor((expectEnd - now) / 86400000));

        document.getElementById('life-pct-text').textContent = lifePct.toFixed(5) + '%';
        document.getElementById('life-bar-fill').style.width = Math.min(100, lifePct).toFixed(3) + '%';
        document.getElementById('life-expect-label').textContent = '按预期寿命 ' + expectAge + ' 岁计算 · 剩余约 ' + fmtNum(remainDays) + ' 天';

        // 下一次生日
        const bday = calcNextBirthday(birth, now);
        document.getElementById('bday-age').textContent  = '距离 ' + bday.age + ' 岁生日';
        document.getElementById('bday-days').textContent = bday.days + ' 天';
        document.getElementById('bday-sub').textContent  = bday.dateStr + ' · ' + bday.hms;

        // 生命体征与宇宙航行估算
        document.getElementById('stat-hearts').textContent  = fmtNum(totalMin * 72);
        document.getElementById('stat-breaths').textContent = fmtNum(totalMin * 16);
        const orbits = totalDays / 365.2422;
        document.getElementById('stat-orbits').textContent  = orbits.toFixed(2) + ' 圈';
        document.getElementById('stat-km').textContent      = '随地球绕日航行约 ' + (orbits * 9.4).toFixed(1) + ' 亿公里';

        // 剩余趣味估算
        document.getElementById('rem-weekends').textContent = fmtNum(remainDays / 7) + ' 个周末';
        document.getElementById('rem-summers').textContent  = Math.max(0, Math.floor(remainDays / 365.2422)) + ' 个盛夏';
        document.getElementById('rem-awake').textContent    = fmtNum(remainDays * 16) + ' 小时';

        // 周历星图与里程碑（仅当生辰变化或跨天时重绘）
        const key = cfg.birth_datetime + '|' + expectAge + '|' + fmtDate(now);
        if (key !== lastWeekKey) {
            lastWeekKey = key;
            renderWeeksCanvas(birth, now, expectAge);
            renderMilestones(birth, now);
        }
    }

    document.getElementById('birth-form').addEventListener('submit', async function (e) {
        e.preventDefault();
        const payload = {
            birth_date: document.getElementById('f-birth-date').value,
            birth_time: document.getElementById('f-birth-time').value || '00:00',
            expect_age: parseInt(document.getElementById('f-expect-age').value, 10) || 80
        };
        try {
            const res = await HeiUI.request('/admin/life/timer/save', { method: 'POST', data: payload });
            if (res.data) {
                cfg = Object.assign(cfg, res.data);
            }
            const banner = document.getElementById('demo-birth-tip');
            if (banner) banner.style.display = 'none';
            if (window.HeiGameFX) HeiGameFX.sfx.chime();
            HeiUI.toast(res.msg || '生辰校准成功！', 'success');
            lastWeekKey = '';
            tick();
        } catch (err) {}
    });

    bindCanvasHover();
    tick();
    setInterval(tick, 1000);
})();
