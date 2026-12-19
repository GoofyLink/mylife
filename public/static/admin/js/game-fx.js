/* ==========================================================================
   HeiTask Game FX Engine — Retro-Futuristic Anime Game Micro-Interactions
   Zero-dependency 60fps: Canvas Arcane Dust, 3D Mouse Parallax, Card Tilt +
   Metallic Glare, Starburst Click Ripples, Web Audio Brass SFX, Typewriter &
   Rolling Count-Up Numbers.
   ========================================================================== */
(function (global) {
    'use strict';

    const STORE_SFX = 'heitask_game_sfx';
    const STORE_FX  = 'heitask_game_fx';

    function isSfxEnabled() {
        return localStorage.getItem(STORE_SFX) !== '0';
    }

    function isFxEnabled() {
        return localStorage.getItem(STORE_FX) !== '0';
    }

    function setSfxEnabled(on) {
        localStorage.setItem(STORE_SFX, on ? '1' : '0');
    }

    function setFxEnabled(on) {
        localStorage.setItem(STORE_FX, on ? '1' : '0');
    }

    /* ----------------------------------------------------------------------
       1. Web Audio API Synthesized Vintage Brass & Mechanical SFX Engine
       ---------------------------------------------------------------------- */
    const GameSFX = (function () {
        let ctx = null;
        let lastHoverAt = 0;

        function getCtx() {
            if (!isSfxEnabled()) return null;
            const AudioCtx = global.AudioContext || global.webkitAudioContext;
            if (!AudioCtx) return null;
            if (!ctx) {
                try { ctx = new AudioCtx(); } catch (e) { return null; }
            }
            if (ctx.state === 'suspended') {
                ctx.resume().catch(function () {});
            }
            return ctx;
        }

        function tone(freqStart, freqEnd, duration, type, volume, delay) {
            const c = getCtx();
            if (!c) return;
            const now = c.currentTime + (delay || 0);
            const osc = c.createOscillator();
            const gain = c.createGain();
            osc.type = type || 'triangle';
            osc.frequency.setValueAtTime(freqStart, now);
            if (freqEnd && freqEnd !== freqStart) {
                osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
            }
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(volume || 0.04, now + 0.006);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
            osc.connect(gain);
            gain.connect(c.destination);
            osc.start(now);
            osc.stop(now + duration + 0.02);
        }

        return {
            hover: function () {
                const now = Date.now();
                if (now - lastHoverAt < 65) return;
                lastHoverAt = now;
                tone(1320, 960, 0.028, 'sine', 0.018);
            },
            click: function () {
                tone(720, 480, 0.055, 'triangle', 0.045);
                tone(1440, 1180, 0.032, 'sine', 0.022, 0.008);
            },
            tab: function () {
                tone(540, 820, 0.075, 'triangle', 0.036);
            },
            chime: function () {
                tone(587.33, 587.33, 0.16, 'triangle', 0.05, 0);
                tone(880.00, 880.00, 0.24, 'sine', 0.045, 0.07);
                tone(1174.66, 1174.66, 0.28, 'sine', 0.032, 0.14);
            },
            stamp: function () {
                tone(160, 62, 0.12, 'triangle', 0.09, 0);
                tone(660, 990, 0.18, 'sine', 0.045, 0.06);
            },
            blip: function () {
                tone(860 + Math.random() * 140, 740, 0.025, 'sine', 0.015);
            }
        };
    })();

    /* ----------------------------------------------------------------------
       2. Canvas Floating Golden Arcane Dust Motes & 4-Point Stars
       ---------------------------------------------------------------------- */
    function attachDustCanvas(container, options) {
        if (!container || !isFxEnabled()) return null;
        if (container.querySelector('.gm-fx-canvas')) return null;

        const opts = Object.assign({
            count: 34,
            speed: 0.36,
            zIndex: 3,
            colors: ['#E7D8B5', '#D8B77C', '#B95825', '#FAF0D4']
        }, options || {});

        const canvas = document.createElement('canvas');
        canvas.className = 'gm-fx-canvas';
        canvas.style.zIndex = String(opts.zIndex);
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        let w = 0, h = 0;
        let rafId = 0;

        function resize() {
            const rect = container.getBoundingClientRect();
            const dpr = Math.min(global.devicePixelRatio || 1, 2);
            w = Math.max(100, Math.floor(rect.width));
            h = Math.max(80, Math.floor(rect.height));
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        resize();
        const ro = global.ResizeObserver ? new ResizeObserver(resize) : null;
        if (ro) ro.observe(container);
        else global.addEventListener('resize', resize);

        const particles = [];
        for (let i = 0; i < opts.count; i++) {
            particles.push({
                x: Math.random() * w,
                y: Math.random() * h,
                r: 0.8 + Math.random() * 2.1,
                vy: -(opts.speed * (0.45 + Math.random() * 0.95)),
                vx: (Math.random() - 0.5) * 0.25,
                phase: Math.random() * Math.PI * 2,
                pulse: 0.01 + Math.random() * 0.022,
                isStar: Math.random() < 0.24,
                color: opts.colors[Math.floor(Math.random() * opts.colors.length)]
            });
        }

        function drawStar(x, y, r, color, alpha) {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.moveTo(x, y - r * 2.2);
            ctx.quadraticCurveTo(x, y, x + r * 2.2, y);
            ctx.quadraticCurveTo(x, y, x, y + r * 2.2);
            ctx.quadraticCurveTo(x, y, x - r * 2.2, y);
            ctx.quadraticCurveTo(x, y, x, y - r * 2.2);
            ctx.fill();
            ctx.restore();
        }

        function tick() {
            if (!isFxEnabled()) {
                ctx.clearRect(0, 0, w, h);
                rafId = requestAnimationFrame(tick);
                return;
            }
            if (!document.hidden) {
                ctx.clearRect(0, 0, w, h);
                for (let i = 0; i < particles.length; i++) {
                    const p = particles[i];
                    p.phase += p.pulse;
                    p.y += p.vy;
                    p.x += p.vx + Math.sin(p.phase) * 0.18;

                    if (p.y < -12) {
                        p.y = h + 8;
                        p.x = Math.random() * w;
                    }
                    if (p.x < -10) p.x = w + 10;
                    if (p.x > w + 10) p.x = -10;

                    const alpha = 0.22 + 0.52 * (0.5 + 0.5 * Math.sin(p.phase));
                    if (p.isStar) {
                        drawStar(p.x, p.y, p.r, p.color, alpha);
                    } else {
                        ctx.save();
                        ctx.globalAlpha = alpha;
                        ctx.fillStyle = p.color;
                        ctx.shadowColor = p.color;
                        ctx.shadowBlur = p.r * 3.5;
                        ctx.beginPath();
                        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.restore();
                    }
                }
            }
            rafId = requestAnimationFrame(tick);
        }

        tick();
        return {
            destroy: function () {
                cancelAnimationFrame(rafId);
                if (ro) ro.disconnect();
                canvas.remove();
            }
        };
    }

    /* ----------------------------------------------------------------------
       3. Smooth 3D Mouse Parallax (Arknights / Reverse: 1999 Lobby Depth)
       ---------------------------------------------------------------------- */
    function initParallax(stageSelector, bgSelector, fgSelector) {
        const stage = typeof stageSelector === 'string' ? document.querySelector(stageSelector) : stageSelector;
        if (!stage) return;
        const bg = stage.querySelector(bgSelector || '.gm-lobby-bg');
        const fg = fgSelector ? stage.querySelector(fgSelector) : null;

        let targetX = 0, targetY = 0;
        let curX = 0, curY = 0;
        let idleT = 0;

        stage.addEventListener('mousemove', function (e) {
            if (!isFxEnabled()) return;
            const rect = stage.getBoundingClientRect();
            targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
            targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        });

        stage.addEventListener('mouseleave', function () {
            targetX = 0;
            targetY = 0;
        });

        function animate() {
            if (!document.hidden && isFxEnabled()) {
                idleT += 0.012;
                curX += (targetX - curX) * 0.08;
                curY += (targetY - curY) * 0.08;
                const breathX = Math.sin(idleT) * 2.2;
                const breathY = Math.cos(idleT * 0.7) * 1.4;
                const scale = 1.045 + Math.sin(idleT * 0.5) * 0.008;

                if (bg) {
                    const bx = (-curX * 14 + breathX).toFixed(2);
                    const by = (-curY * 9 + breathY).toFixed(2);
                    bg.style.transform = 'translate3d(' + bx + 'px,' + by + 'px,0) scale(' + scale.toFixed(4) + ')';
                }
                if (fg) {
                    const fx = (curX * 5).toFixed(2);
                    const fy = (curY * 3.5).toFixed(2);
                    fg.style.transform = 'translate3d(' + fx + 'px,' + fy + 'px,0)';
                }
            }
            requestAnimationFrame(animate);
        }

        animate();
    }

    /* ----------------------------------------------------------------------
       4. 3D Magnetic Card Tilt + Moving Metallic Brass Glare
       ---------------------------------------------------------------------- */
    function initTiltCards(selector) {
        const cards = document.querySelectorAll(selector || '.gm-ticket-cream, .gm-ticket-ledger, .gm-ticket-navy, .gm-boarding-ticket');
        cards.forEach(function (card) {
            card.classList.add('gm-tilt-card');
            card.addEventListener('mousemove', function (e) {
                if (!isFxEnabled()) return;
                const rect = card.getBoundingClientRect();
                const px = (e.clientX - rect.left) / rect.width;
                const py = (e.clientY - rect.top) / rect.height;
                const rotY = (px - 0.5) * 11;
                const rotX = (0.5 - py) * 9;
                card.style.transform = 'perspective(700px) rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg) translateY(-2px)';
                card.style.setProperty('--glare-x', (px * 100).toFixed(1) + '%');
                card.style.setProperty('--glare-y', (py * 100).toFixed(1) + '%');
            });
            card.addEventListener('mouseleave', function () {
                card.style.transform = '';
            });
        });
    }

    /* ----------------------------------------------------------------------
       5. Global Arcane Compass Starburst Click Ripples
       ---------------------------------------------------------------------- */
    function spawnBurst(x, y, extraLabel) {
        if (!isFxEnabled()) return;

        const ring = document.createElement('div');
        ring.className = 'gm-click-ring';
        ring.style.left = x + 'px';
        ring.style.top = y + 'px';
        document.body.appendChild(ring);
        setTimeout(function () { ring.remove(); }, 520);

        const sparkCount = 6;
        for (let i = 0; i < sparkCount; i++) {
            const sp = document.createElement('span');
            sp.className = 'gm-click-spark';
            const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() * 0.45 - 0.22);
            const dist = 20 + Math.random() * 24;
            sp.style.left = x + 'px';
            sp.style.top = y + 'px';
            sp.style.setProperty('--tx', (Math.cos(angle) * dist).toFixed(1) + 'px');
            sp.style.setProperty('--ty', (Math.sin(angle) * dist).toFixed(1) + 'px');
            document.body.appendChild(sp);
            setTimeout(function () { sp.remove(); }, 500);
        }

        if (extraLabel) {
            const pop = document.createElement('div');
            pop.className = 'gm-float-pop';
            pop.textContent = extraLabel;
            pop.style.left = x + 'px';
            pop.style.top = (y - 8) + 'px';
            document.body.appendChild(pop);
            setTimeout(function () { pop.remove(); }, 950);
        }
    }

    function initGlobalClickAndAudio() {
        document.addEventListener('pointerdown', function (e) {
            if (e.button !== 0) return;
            spawnBurst(e.clientX, e.clientY);
        });

        const interactiveSel = 'button, a, .fa-nav-tab, .fa-tab-item, .gm-res-pill, .gm-ticket-cream, .gm-ticket-ledger, .gm-ticket-navy, .gm-boarding-ticket, .gm-attr-item, .gm-cameo-tip, .gm-dialogue-box, .gm-mini-banner';

        document.addEventListener('click', function (e) {
            const target = e.target.closest(interactiveSel);
            if (!target) return;
            if (target.classList.contains('fa-tab-item') || target.classList.contains('fa-nav-tab')) {
                GameSFX.tab();
            } else {
                GameSFX.click();
            }
        });

        document.addEventListener('mouseenter', function (e) {
            if (!(e.target instanceof Element)) return;
            if (e.target.matches(interactiveSel)) {
                GameSFX.hover();
            }
        }, true);
    }

    /* ----------------------------------------------------------------------
       6. Typewriter Text Reveal & Rolling Count-Up Numbers
       ---------------------------------------------------------------------- */
    function typewriter(el, text, speed) {
        if (!el) return;
        if (el._twTimer) {
            clearInterval(el._twTimer);
            el._twTimer = null;
        }
        const chars = Array.from(String(text || ''));
        el.textContent = '';
        let idx = 0;
        el.classList.add('is-typing');
        el._twTimer = setInterval(function () {
            el.textContent += chars[idx];
            if (idx % 4 === 0) GameSFX.blip();
            idx++;
            if (idx >= chars.length) {
                clearInterval(el._twTimer);
                el._twTimer = null;
                el.classList.remove('is-typing');
            }
        }, speed || 24);
    }

    function initCountUp(selector) {
        document.querySelectorAll(selector || '[data-count-up]').forEach(function (el) {
            const target = parseInt(el.getAttribute('data-count-up') || el.textContent, 10);
            if (isNaN(target) || target <= 0) return;
            const duration = 680;
            const startAt = performance.now();
            function frame(now) {
                const progress = Math.min(1, (now - startAt) / duration);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = String(Math.round(target * eased));
                if (progress < 1) requestAnimationFrame(frame);
                else el.textContent = String(target);
            }
            el.textContent = '0';
            requestAnimationFrame(frame);
        });
    }

    /* ----------------------------------------------------------------------
       7. Interactive Cameo Cycling (RBAC Sub-Pages)
       ---------------------------------------------------------------------- */
    function initInteractiveCameos() {
        document.querySelectorAll('.gm-cameo-tip[data-quotes]').forEach(function (box) {
            let quotes = [];
            try { quotes = JSON.parse(box.getAttribute('data-quotes') || '[]'); } catch (e) {}
            if (!quotes.length) return;
            let idx = 0;
            const textEl = box.querySelector('.gm-cameo-text');
            box.style.cursor = 'pointer';
            box.title = '点击与档案官薇拉互动';
            box.addEventListener('click', function (e) {
                idx = (idx + 1) % quotes.length;
                spawnBurst(e.clientX, e.clientY, '✦');
                typewriter(textEl, quotes[idx], 22);
            });
        });
    }

    /* ----------------------------------------------------------------------
       8. Auto-Initialize Ambient Particles & Stagger Entrance on Ready
       ---------------------------------------------------------------------- */
    function autoInit() {
        initGlobalClickAndAudio();
        initInteractiveCameos();
        initCountUp();

        // Attach subtle dust particles to hero stages, split cards, and module banners
        const lobby = document.querySelector('.gm-lobby-stage');
        if (lobby) {
            attachDustCanvas(lobby, { count: 44, speed: 0.42, zIndex: 3 });
            initParallax(lobby, '.gm-lobby-bg', '.gm-collage-deck');
            initTiltCards();
        }

        const splitArt = document.querySelector('.gm-split-art');
        if (splitArt) {
            attachDustCanvas(splitArt, { count: 28, speed: 0.34, zIndex: 1 });
            splitArt.addEventListener('mousemove', function (e) {
                if (!isFxEnabled()) return;
                const r = splitArt.getBoundingClientRect();
                const ox = ((e.clientX - r.left) / r.width - 0.5) * -4.5;
                const oy = ((e.clientY - r.top) / r.height - 0.5) * -3.5;
                splitArt.style.backgroundPosition = (38 + ox).toFixed(2) + '% ' + (15 + oy).toFixed(2) + '%';
            });
            splitArt.addEventListener('mouseleave', function () {
                splitArt.style.backgroundPosition = '38% 15%';
            });
        }

        const profileHero = document.querySelector('.gm-profile-hero');
        if (profileHero) {
            attachDustCanvas(profileHero, { count: 24, speed: 0.32, zIndex: 1 });
        }

        const timerStage = document.querySelector('.gm-timer-stage');
        if (timerStage) {
            attachDustCanvas(timerStage, { count: 36, speed: 0.36, zIndex: 2 });
        }

        document.querySelectorAll('.gm-module-banner').forEach(function (banner) {
            attachDustCanvas(banner, { count: 18, speed: 0.28, zIndex: 1 });
        });

        // Stagger entrance reveal
        document.querySelectorAll('.fa-panel, .gm-module-banner, .gm-profile-hero, .gm-lobby-stage').forEach(function (el, idx) {
            el.classList.add('gm-reveal');
            el.style.animationDelay = (idx * 55) + 'ms';
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', autoInit);
    } else {
        autoInit();
    }

    global.HeiGameFX = {
        sfx: GameSFX,
        isSfxEnabled: isSfxEnabled,
        setSfxEnabled: setSfxEnabled,
        isFxEnabled: isFxEnabled,
        setFxEnabled: setFxEnabled,
        spawnBurst: spawnBurst,
        typewriter: typewriter,
        attachDustCanvas: attachDustCanvas,
        initTiltCards: initTiltCards
    };
})(window);
