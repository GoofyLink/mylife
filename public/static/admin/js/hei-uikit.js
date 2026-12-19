/* ==========================================================================
   HeiUI Kit — Zero-Dependency Retro-Futuristic Game Form Component Library
   Auto-enhances:
     - <input type="date">   -> Vintage Brass Astrolabe Calendar (Day/Month/Year)
     - <input type="time">   -> Vintage Dual-Column Chronometer Time Picker
     - <select.fa-select>    -> Vintage Brass Portal Dropdown (Auto-Syncs DOM)
     - <input type="number"> -> Vintage Brass (- / +) Stepper
   ========================================================================== */
(function (global) {
    'use strict';

    const CALENDAR_ICON = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    const CLOCK_ICON    = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 15"/></svg>';
    const CHEVRON_ICON  = '<svg class="hk-select-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 12 15 18 9"/></svg>';

    const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
    const MONTHS   = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];

    let activePopover = null;
    let activeCleanup = null;

    function pad(n) { return n < 10 ? '0' + n : String(n); }

    function playSfx(kind) {
        if (global.HeiGameFX && global.HeiGameFX.sfx && global.HeiGameFX.sfx[kind]) {
            global.HeiGameFX.sfx[kind]();
        }
    }

    function dispatchChange(el) {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    function closeAll() {
        if (activePopover) {
            activePopover.remove();
            activePopover = null;
        }
        if (activeCleanup) {
            activeCleanup();
            activeCleanup = null;
        }
    }

    function positionPopover(pop, anchorEl, matchWidth) {
        document.body.appendChild(pop);
        const rect = anchorEl.getBoundingClientRect();
        if (matchWidth) {
            pop.style.minWidth = Math.max(120, Math.round(rect.width)) + 'px';
        }
        const pw = pop.offsetWidth;
        const ph = pop.offsetHeight;
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        let top = rect.bottom + 6;
        if (top + ph > vh - 10 && rect.top - ph - 6 >= 8) {
            top = rect.top - ph - 6;
        } else if (top + ph > vh - 10) {
            top = Math.max(8, vh - ph - 10);
        }

        let left = rect.left;
        if (left + pw > vw - 10) {
            left = Math.max(8, vw - pw - 10);
        }

        pop.style.top  = Math.round(top) + 'px';
        pop.style.left = Math.round(left) + 'px';
    }

    function openPopover(pop, anchorEl, onClose, matchWidth) {
        closeAll();
        activePopover = pop;
        activeCleanup = onClose || null;
        positionPopover(pop, anchorEl, matchWidth);
    }

    document.addEventListener('mousedown', function (e) {
        if (!activePopover) return;
        if (activePopover.contains(e.target)) return;
        if (e.target.closest && e.target.closest('.hk-field, .hk-select-wrap')) return;
        closeAll();
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && activePopover) closeAll();
    });

    window.addEventListener('resize', closeAll);

    /* ----------------------------------------------------------------------
       1. Vintage Brass Astrolabe Calendar Date Picker (<input type="date">)
       ---------------------------------------------------------------------- */
    function parseYMD(val) {
        const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(val || '').trim());
        if (!m) return null;
        const y = parseInt(m[1], 10), mo = parseInt(m[2], 10) - 1, d = parseInt(m[3], 10);
        const dt = new Date(y, mo, d);
        if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
        return { year: y, month: mo, day: d };
    }

    function enhanceDateInput(input) {
        if (input.dataset.hkReady) return;
        input.dataset.hkReady = '1';
        input.dataset.hkType  = 'date';

        const initVal = input.value;
        input.type = 'text';
        input.readOnly = true;
        input.autocomplete = 'off';
        if (!input.placeholder) input.placeholder = 'YYYY-MM-DD';
        input.value = initVal;

        const wrap = document.createElement('div');
        wrap.className = 'hk-field';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        const icon = document.createElement('span');
        icon.className = 'hk-field-icon';
        icon.innerHTML = CALENDAR_ICON;
        wrap.appendChild(icon);

        function openCalendar() {
            if (input.disabled) return;
            if (activePopover && activePopover._owner === input) {
                closeAll();
                return;
            }

            const now = new Date();
            const parsed = parseYMD(input.value);
            let viewYear  = parsed ? parsed.year  : now.getFullYear();
            let viewMonth = parsed ? parsed.month : now.getMonth();
            let mode = 'days'; // 'days' | 'months' | 'years'
            let decadeStart = Math.floor(viewYear / 12) * 12;

            const pop = document.createElement('div');
            pop.className = 'hk-popover hk-calendar';
            pop._owner = input;

            function render() {
                const sel = parseYMD(input.value);
                const todayY = now.getFullYear(), todayM = now.getMonth(), todayD = now.getDate();

                let bodyHtml = '';
                let centerHtml = '';

                if (mode === 'days') {
                    centerHtml =
                        '<button type="button" class="hk-cal-title-btn" data-mode="years">' + viewYear + '年 ▾</button>' +
                        '<button type="button" class="hk-cal-title-btn" data-mode="months">' + pad(viewMonth + 1) + '月 ▾</button>';

                    const firstDow = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Monday=0
                    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
                    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();

                    let cells = '';
                    for (let i = firstDow - 1; i >= 0; i--) {
                        const d = prevMonthDays - i;
                        const prevD = new Date(viewYear, viewMonth - 1, d);
                        cells += '<button type="button" class="hk-cal-day is-other" data-ymd="' + prevD.getFullYear() + '-' + pad(prevD.getMonth() + 1) + '-' + pad(d) + '">' + d + '</button>';
                    }
                    for (let d = 1; d <= daysInMonth; d++) {
                        const isToday = viewYear === todayY && viewMonth === todayM && d === todayD;
                        const isSel   = sel && sel.year === viewYear && sel.month === viewMonth && sel.day === d;
                        const cls = 'hk-cal-day' + (isToday ? ' is-today' : '') + (isSel ? ' is-selected' : '');
                        cells += '<button type="button" class="' + cls + '" data-ymd="' + viewYear + '-' + pad(viewMonth + 1) + '-' + pad(d) + '">' + d + '</button>';
                    }
                    const totalCells = firstDow + daysInMonth;
                    const trailing = (7 - (totalCells % 7)) % 7;
                    for (let d = 1; d <= trailing; d++) {
                        const nextD = new Date(viewYear, viewMonth + 1, d);
                        cells += '<button type="button" class="hk-cal-day is-other" data-ymd="' + nextD.getFullYear() + '-' + pad(nextD.getMonth() + 1) + '-' + pad(d) + '">' + d + '</button>';
                    }

                    bodyHtml =
                        '<div class="hk-cal-weekdays">' + WEEKDAYS.map(function (w) { return '<span>' + w + '</span>'; }).join('') + '</div>' +
                        '<div class="hk-cal-days">' + cells + '</div>';
                } else if (mode === 'months') {
                    centerHtml = '<button type="button" class="hk-cal-title-btn" data-mode="years">' + viewYear + '年 ▾</button>';
                    bodyHtml = '<div class="hk-cal-grid-ym">' + MONTHS.map(function (label, mIdx) {
                        const act = mIdx === viewMonth ? ' is-active' : '';
                        return '<button type="button" class="hk-cal-ym-btn' + act + '" data-pick-month="' + mIdx + '">' + label + '</button>';
                    }).join('') + '</div>';
                } else {
                    centerHtml = '<span class="hk-cal-title-btn" style="cursor:default;">' + decadeStart + ' — ' + (decadeStart + 11) + '</span>';
                    let yBtns = '';
                    for (let y = decadeStart; y < decadeStart + 12; y++) {
                        const act = y === viewYear ? ' is-active' : '';
                        yBtns += '<button type="button" class="hk-cal-ym-btn' + act + '" data-pick-year="' + y + '">' + y + '年</button>';
                    }
                    bodyHtml = '<div class="hk-cal-grid-ym">' + yBtns + '</div>';
                }

                pop.innerHTML =
                    '<div class="hk-cal-head">' +
                    '<div style="display:flex;gap:3px;">' +
                    '<button type="button" class="hk-cal-nav" data-nav="prev-year" title="上一年">«</button>' +
                    (mode === 'days' ? '<button type="button" class="hk-cal-nav" data-nav="prev-month" title="上一月">‹</button>' : '') +
                    '</div>' +
                    '<div class="hk-cal-title-group">' + centerHtml + '</div>' +
                    '<div style="display:flex;gap:3px;">' +
                    (mode === 'days' ? '<button type="button" class="hk-cal-nav" data-nav="next-month" title="下一月">›</button>' : '') +
                    '<button type="button" class="hk-cal-nav" data-nav="next-year" title="下一年">»</button>' +
                    '</div></div>' +
                    bodyHtml +
                    '<div class="hk-cal-foot">' +
                    '<button type="button" class="hk-cal-foot-btn" data-act="clear">清除</button>' +
                    '<button type="button" class="hk-cal-foot-btn is-primary" data-act="today">✦ 今天</button>' +
                    '</div>';
            }

            pop.addEventListener('click', function (e) {
                e.stopPropagation();
                const navBtn = e.target.closest('[data-nav]');
                if (navBtn) {
                    playSfx('tab');
                    const nav = navBtn.getAttribute('data-nav');
                    if (mode === 'years') {
                        decadeStart += (nav === 'prev-year' ? -12 : 12);
                    } else if (nav === 'prev-year') {
                        viewYear--;
                    } else if (nav === 'next-year') {
                        viewYear++;
                    } else if (nav === 'prev-month') {
                        viewMonth--;
                        if (viewMonth < 0) { viewMonth = 11; viewYear--; }
                    } else if (nav === 'next-month') {
                        viewMonth++;
                        if (viewMonth > 11) { viewMonth = 0; viewYear++; }
                    }
                    render();
                    return;
                }

                const modeBtn = e.target.closest('[data-mode]');
                if (modeBtn) {
                    playSfx('tab');
                    mode = modeBtn.getAttribute('data-mode');
                    decadeStart = Math.floor(viewYear / 12) * 12;
                    render();
                    return;
                }

                const pickYear = e.target.closest('[data-pick-year]');
                if (pickYear) {
                    playSfx('click');
                    viewYear = parseInt(pickYear.getAttribute('data-pick-year'), 10);
                    mode = 'months';
                    render();
                    return;
                }

                const pickMonth = e.target.closest('[data-pick-month]');
                if (pickMonth) {
                    playSfx('click');
                    viewMonth = parseInt(pickMonth.getAttribute('data-pick-month'), 10);
                    mode = 'days';
                    render();
                    return;
                }

                const dayBtn = e.target.closest('[data-ymd]');
                if (dayBtn) {
                    playSfx('click');
                    input.value = dayBtn.getAttribute('data-ymd');
                    dispatchChange(input);
                    closeAll();
                    return;
                }

                const actBtn = e.target.closest('[data-act]');
                if (actBtn) {
                    playSfx('click');
                    const act = actBtn.getAttribute('data-act');
                    if (act === 'clear') {
                        input.value = '';
                    } else if (act === 'today') {
                        input.value = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
                    }
                    dispatchChange(input);
                    closeAll();
                }
            });

            render();
            wrap.classList.add('is-open');
            playSfx('tab');
            openPopover(pop, wrap, function () { wrap.classList.remove('is-open'); }, false);
        }

        input.addEventListener('click', function (e) {
            e.stopPropagation();
            openCalendar();
        });
    }

    /* ----------------------------------------------------------------------
       2. Vintage Brass Dual-Column Time Picker (<input type="time">)
       ---------------------------------------------------------------------- */
    function enhanceTimeInput(input) {
        if (input.dataset.hkReady) return;
        input.dataset.hkReady = '1';
        input.dataset.hkType  = 'time';

        const initVal = (input.value || '00:00').slice(0, 5);
        input.type = 'text';
        input.readOnly = true;
        input.autocomplete = 'off';
        if (!input.placeholder) input.placeholder = 'HH:MM';
        input.value = initVal;

        const wrap = document.createElement('div');
        wrap.className = 'hk-field';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);

        const icon = document.createElement('span');
        icon.className = 'hk-field-icon';
        icon.innerHTML = CLOCK_ICON;
        wrap.appendChild(icon);

        function openTimePicker() {
            if (input.disabled) return;
            if (activePopover && activePopover._owner === input) {
                closeAll();
                return;
            }

            const parts = String(input.value || '00:00').split(':');
            let curH = Math.max(0, Math.min(23, parseInt(parts[0], 10) || 0));
            let curM = Math.max(0, Math.min(59, parseInt(parts[1], 10) || 0));

            const pop = document.createElement('div');
            pop.className = 'hk-popover hk-timepicker';
            pop._owner = input;

            let hHtml = '', mHtml = '';
            for (let h = 0; h < 24; h++) {
                hHtml += '<button type="button" class="hk-time-item' + (h === curH ? ' is-selected' : '') + '" data-h="' + h + '">' + pad(h) + ' 时</button>';
            }
            for (let m = 0; m < 60; m++) {
                mHtml += '<button type="button" class="hk-time-item' + (m === curM ? ' is-selected' : '') + '" data-m="' + m + '">' + pad(m) + ' 分</button>';
            }

            const presets = ['00:00', '06:00', '08:30', '12:00', '18:00', '22:00'];
            pop.innerHTML =
                '<div class="hk-time-head"><span>✦ 选择时刻</span><span id="hk-time-preview" style="font-family:var(--gm-font-mono);color:var(--gm-cream-hi);">' + pad(curH) + ':' + pad(curM) + '</span></div>' +
                '<div class="hk-time-cols"><div class="hk-time-col" id="hk-col-h">' + hHtml + '</div><div class="hk-time-col" id="hk-col-m">' + mHtml + '</div></div>' +
                '<div class="hk-time-presets">' + presets.map(function (t) {
                    return '<button type="button" class="hk-cal-foot-btn" style="padding:2px 8px;font-size:11px;" data-preset="' + t + '">' + t + '</button>';
                }).join('') + '</div>' +
                '<div class="hk-cal-foot">' +
                '<button type="button" class="hk-cal-foot-btn" data-act="now">此刻</button>' +
                '<button type="button" class="hk-cal-foot-btn is-primary" data-act="ok">确定</button>' +
                '</div>';

            function apply() {
                input.value = pad(curH) + ':' + pad(curM);
                const prev = pop.querySelector('#hk-time-preview');
                if (prev) prev.textContent = input.value;
                dispatchChange(input);
            }

            pop.addEventListener('click', function (e) {
                e.stopPropagation();
                const hBtn = e.target.closest('[data-h]');
                if (hBtn) {
                    playSfx('click');
                    curH = parseInt(hBtn.getAttribute('data-h'), 10);
                    pop.querySelectorAll('[data-h]').forEach(function (b) { b.classList.toggle('is-selected', b === hBtn); });
                    apply();
                    return;
                }
                const mBtn = e.target.closest('[data-m]');
                if (mBtn) {
                    playSfx('click');
                    curM = parseInt(mBtn.getAttribute('data-m'), 10);
                    pop.querySelectorAll('[data-m]').forEach(function (b) { b.classList.toggle('is-selected', b === mBtn); });
                    apply();
                    return;
                }
                const pBtn = e.target.closest('[data-preset]');
                if (pBtn) {
                    playSfx('click');
                    const sp = pBtn.getAttribute('data-preset').split(':');
                    curH = parseInt(sp[0], 10);
                    curM = parseInt(sp[1], 10);
                    apply();
                    closeAll();
                    return;
                }
                const actBtn = e.target.closest('[data-act]');
                if (actBtn) {
                    playSfx('click');
                    if (actBtn.getAttribute('data-act') === 'now') {
                        const n = new Date();
                        curH = n.getHours();
                        curM = n.getMinutes();
                        apply();
                    }
                    closeAll();
                }
            });

            wrap.classList.add('is-open');
            playSfx('tab');
            openPopover(pop, wrap, function () { wrap.classList.remove('is-open'); }, false);

            // Auto-scroll to selected hour/minute
            const selH = pop.querySelector('#hk-col-h .is-selected');
            const selM = pop.querySelector('#hk-col-m .is-selected');
            if (selH) selH.scrollIntoView({ block: 'center' });
            if (selM) selM.scrollIntoView({ block: 'center' });
        }

        input.addEventListener('click', function (e) {
            e.stopPropagation();
            openTimePicker();
        });
    }

    /* ----------------------------------------------------------------------
       3. Vintage Brass Custom Select Dropdown (<select.fa-select>)
       ---------------------------------------------------------------------- */
    const nativeSelectValDesc  = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const nativeSelectDisDesc  = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'disabled');

    function enhanceSelect(sel) {
        if (sel.dataset.hkReady) return;
        sel.dataset.hkReady = '1';

        const wrap = document.createElement('div');
        wrap.className = 'hk-select-wrap';
        if (sel.style.width) {
            wrap.style.width = sel.style.width;
            wrap.style.flexShrink = '0';
        }
        sel.parentNode.insertBefore(wrap, sel);
        wrap.appendChild(sel);
        sel.classList.add('hk-native-select');

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'hk-select-trigger';
        const textSpan = document.createElement('span');
        textSpan.className = 'hk-select-text';
        trigger.appendChild(textSpan);
        trigger.insertAdjacentHTML('beforeend', CHEVRON_ICON);
        wrap.appendChild(trigger);

        function sync() {
            const opt = sel.options[sel.selectedIndex];
            textSpan.textContent = opt ? opt.textContent.trim() : '请选择';
            trigger.disabled = !!sel.disabled;
        }

        // Intercept programmatic .value & .disabled assignments so existing page JS stays 100% in sync
        if (nativeSelectValDesc && nativeSelectValDesc.set) {
            Object.defineProperty(sel, 'value', {
                configurable: true,
                get: function () { return nativeSelectValDesc.get.call(this); },
                set: function (v) { nativeSelectValDesc.set.call(this, v); sync(); }
            });
        }
        if (nativeSelectDisDesc && nativeSelectDisDesc.set) {
            Object.defineProperty(sel, 'disabled', {
                configurable: true,
                get: function () { return nativeSelectDisDesc.get.call(this); },
                set: function (v) { nativeSelectDisDesc.set.call(this, v); sync(); }
            });
        }

        // Watch dynamic <option> DOM mutations (e.g. page-group.js / page-rule.js)
        const mo = new MutationObserver(sync);
        mo.observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
        sel.addEventListener('change', sync);
        sync();

        trigger.addEventListener('click', function (e) {
            e.stopPropagation();
            if (sel.disabled) return;
            if (activePopover && activePopover._owner === sel) {
                closeAll();
                return;
            }

            const pop = document.createElement('div');
            pop.className = 'hk-popover hk-select-menu';
            pop._owner = sel;

            Array.from(sel.options).forEach(function (opt, idx) {
                const item = document.createElement('div');
                item.className = 'hk-select-option' + (idx === sel.selectedIndex ? ' is-selected' : '');
                item.textContent = opt.textContent;
                item.addEventListener('click', function (ev) {
                    ev.stopPropagation();
                    playSfx('click');
                    sel.selectedIndex = idx;
                    sync();
                    dispatchChange(sel);
                    closeAll();
                });
                pop.appendChild(item);
            });

            trigger.classList.add('is-open');
            playSfx('tab');
            openPopover(pop, trigger, function () { trigger.classList.remove('is-open'); }, true);

            const selectedEl = pop.querySelector('.is-selected');
            if (selectedEl) selectedEl.scrollIntoView({ block: 'nearest' });
        });
    }

    /* ----------------------------------------------------------------------
       4. Vintage Brass Number Stepper (<input type="number">)
       ---------------------------------------------------------------------- */
    function enhanceNumberInput(input) {
        if (input.dataset.hkReady) return;
        input.dataset.hkReady = '1';

        const wrap = document.createElement('div');
        wrap.className = 'hk-number-wrap';
        input.parentNode.insertBefore(wrap, input);

        const minusBtn = document.createElement('button');
        minusBtn.type = 'button';
        minusBtn.className = 'hk-step-btn';
        minusBtn.textContent = '−';
        minusBtn.tabIndex = -1;

        const plusBtn = document.createElement('button');
        plusBtn.type = 'button';
        plusBtn.className = 'hk-step-btn';
        plusBtn.textContent = '+';
        plusBtn.tabIndex = -1;

        wrap.appendChild(minusBtn);
        wrap.appendChild(input);
        wrap.appendChild(plusBtn);

        function stepBy(dir) {
            if (input.disabled || input.readOnly) return;
            const step = parseFloat(input.step) || 1;
            const min  = input.min !== '' ? parseFloat(input.min) : -Infinity;
            const max  = input.max !== '' ? parseFloat(input.max) : Infinity;
            const cur  = parseFloat(input.value);
            const base = isNaN(cur) ? 0 : cur;
            const next = Math.max(min, Math.min(max, base + dir * step));
            input.value = String(next);
            playSfx('click');
            dispatchChange(input);
        }

        minusBtn.addEventListener('click', function () { stepBy(-1); });
        plusBtn.addEventListener('click', function () { stepBy(1); });
    }

    /* ----------------------------------------------------------------------
       5. Auto-Enhance All Matching Controls on Page
       ---------------------------------------------------------------------- */
    function enhanceAll(root) {
        const scope = root || document;
        scope.querySelectorAll('input[type="date"]').forEach(enhanceDateInput);
        scope.querySelectorAll('input[type="time"]').forEach(enhanceTimeInput);
        scope.querySelectorAll('select.fa-select').forEach(enhanceSelect);
        scope.querySelectorAll('input[type="number"].fa-input').forEach(enhanceNumberInput);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { enhanceAll(document); });
    } else {
        enhanceAll(document);
    }

    global.HeiKit = {
        enhanceAll: enhanceAll,
        closeAll: closeAll
    };
})(window);
