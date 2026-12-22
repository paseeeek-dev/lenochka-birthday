/* ============================================================
   ОТКРЫТКА ДЛЯ ЛЕНОЧКИ  ·  script.js
   0) заставка «открыть открытку»    4) зайчики (пиксельная анимация)
   1) звёздное небо (canvas)         5) плеер «наш трек» (полная версия)
   2) сердце из слов                 6) появление блоков при скролле
   3) торт со свечами                7) прогресс прокрутки, параллакс неба
   ============================================================ */
(() => {
  'use strict';

  const doc = document;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const TAU = Math.PI * 2;
  const $ = (sel, ctx = doc) => ctx.querySelector(sel);
  const $$ = (sel, ctx = doc) => Array.from(ctx.querySelectorAll(sel));
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

  /* ---------- 0. ЗАСТАВКА: «ОТКРЫТЬ ОТКРЫТКУ» И ЗАПУСК МУЗЫКИ ----------
     Браузеры не дают включить звук без действия человека, поэтому при входе
     на сайт показывается заставка. Клик по «Открыть открытку» — это и есть
     то действие: трек стартует в тот же миг, а заставка тает и открывает
     открытку. Если браузер всё же разрешил автозапуск сам — музыка заиграет
     сразу, заставка напишет «музыка уже играет ♥» и раскроется через пару
     секунд. */
  (function initIntro() {
    const intro = $('#intro');
    const openBtn = $('#introOpen');
    const hint = $('#introHint');
    const root = doc.documentElement;
    if (!intro) { root.classList.remove('is-intro'); return; }

    let opened = false;
    let requested = false;
    let autoTimer = 0;
    let safetyTimer = 0;

    function dismiss() {
      if (opened) return;
      opened = true;
      clearTimeout(autoTimer);
      clearTimeout(safetyTimer);
      intro.classList.add('is-open');
      intro.setAttribute('aria-hidden', 'true');
      root.classList.remove('is-intro');
      // после анимации убираем заставку совсем, чтобы она не мешала кликам и скринридерам
      setTimeout(() => { intro.hidden = true; }, reduceMotion.matches ? 30 : 950);
    }

    function open() {
      if (opened || requested) return;
      requested = true;
      if (hint) hint.textContent = 'включаем музыку…';
      // запускаем трек прямо внутри клика — так браузер разрешает звук
      doc.dispatchEvent(new CustomEvent('lenochka:open'));
      // если плеер не успел загрузиться или звук не разрешили — всё равно открываем открытку
      safetyTimer = setTimeout(() => { if (!opened) dismiss(); }, 3200);
    }

    openBtn?.addEventListener('click', open);

    doc.addEventListener('lenochka:playing', () => {
      if (opened) return;
      // нажали кнопку — раскрываем открытку сразу, как только зазвучало
      if (requested) { dismiss(); return; }
      // автозапуск сработал сам — даём пару секунд полюбоваться заставкой
      if (hint) hint.textContent = 'музыка уже играет ♥';
      clearTimeout(autoTimer);
      autoTimer = setTimeout(() => { if (!opened) dismiss(); }, reduceMotion.matches ? 400 : 2200);
    });
  })();

  /* ---------- 1. ЗВЁЗДНОЕ НЕБО ---------- */
  const sky = (() => {
    const canvas = $('#sky');
    if (!canvas) return { start() {}, setScroll() {} };
    const ctx = canvas.getContext('2d');
    if (!ctx) return { start() {}, setScroll() {} };

    const STAR_COLORS = ['#ffffff', '#ffffff', '#ffffff', '#ffe9c9', '#ffd1e3', '#cfd6ff', '#bfe3ff'];
    let w = 0, h = 0, dpr = 1;
    let stars = [], shooting = [];
    let raf = 0, running = false, last = 0, nextShot = 0;
    let px = 0, py = 0, targetX = 0, targetY = 0, scrollY = 0;

    function resize() {
      w = window.innerWidth;
      h = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = clamp(Math.round((w * h) / 8200), 70, 240);
      stars = [];
      for (let i = 0; i < count; i++) {
        const big = Math.random() < 0.08;
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: big ? rand(1.25, 1.9) : rand(0.35, 1.15),
          base: rand(0.35, 0.85),
          amp: rand(0.12, 0.4),
          speed: rand(0.4, 1.8),
          phase: Math.random() * TAU,
          depth: rand(0.25, 1),
          color: big ? '#fff6e4' : STAR_COLORS[(Math.random() * STAR_COLORS.length) | 0],
          big,
        });
      }
    }

    function spawnShooting() {
      const fromLeft = Math.random() < 0.5;
      const angle = fromLeft ? rand(0.32, 0.62) : Math.PI - rand(0.32, 0.62);
      const speed = rand(620, 900);
      shooting.push({
        x: fromLeft ? rand(-0.05, 0.55) * w : rand(0.45, 1.05) * w,
        y: rand(-0.05, 0.3) * h,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        max: rand(0.7, 1.15),
        len: rand(0.16, 0.26),
      });
    }

    function render(now, dt) {
      ctx.clearRect(0, 0, w, h);
      const t = now / 1000;
      const still = reduceMotion.matches;

      for (const s of stars) {
        let alpha;
        if (still) alpha = s.base;
        else alpha = clamp(s.base + Math.sin(t * s.speed + s.phase) * s.amp, 0.05, 1);

        let x = s.x + px * 22 * s.depth;
        let y = s.y + py * 14 * s.depth - scrollY * 0.035 * s.depth;
        y = ((y % h) + h) % h;
        x = ((x % w) + w) % w;

        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(x, y, s.r, 0, TAU);
        ctx.fill();

        if (s.big && !still) {
          const L = s.r * 3.4;
          ctx.globalAlpha = alpha * 0.55;
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x - L, y); ctx.lineTo(x + L, y);
          ctx.moveTo(x, y - L); ctx.lineTo(x, y + L);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      if (still) return;

      if (now > nextShot && shooting.length < 2) {
        spawnShooting();
        nextShot = now + rand(4200, 9500);
      }
      for (let i = shooting.length - 1; i >= 0; i--) {
        const m = shooting[i];
        m.life += dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const k = m.life / m.max;
        if (k >= 1) { shooting.splice(i, 1); continue; }

        const fade = Math.sin(Math.PI * k);
        const tailX = m.x - m.vx * m.len;
        const tailY = m.y - m.vy * m.len;
        const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
        grad.addColorStop(0, 'rgba(255, 246, 230, ' + (0.95 * fade).toFixed(3) + ')');
        grad.addColorStop(0.35, 'rgba(255, 190, 215, ' + (0.5 * fade).toFixed(3) + ')');
        grad.addColorStop(1, 'rgba(255, 190, 215, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();

        ctx.globalAlpha = fade;
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.8, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    function loop(now) {
      if (!running) return;
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      const k = 1 - Math.pow(0.0005, dt);
      px = lerp(px, targetX, k);
      py = lerp(py, targetY, k);
      render(now, dt);
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (running || reduceMotion.matches || doc.hidden) return;
      running = true;
      last = performance.now();
      nextShot = last + 2200;
      raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    window.addEventListener('resize', () => {
      resize();
      if (reduceMotion.matches) render(performance.now(), 0);
    }, { passive: true });

    if (finePointer.matches) {
      window.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        targetX = (e.clientX / w - 0.5) * 2;
        targetY = (e.clientY / h - 0.5) * 2;
      }, { passive: true });
    }
    doc.addEventListener('visibilitychange', () => {
      if (doc.hidden) stop();
      else start();
    });
    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', () => {
        if (reduceMotion.matches) { stop(); render(performance.now(), 0); }
        else start();
      });
    }

    resize();
    if (reduceMotion.matches) render(performance.now(), 0);

    return {
      start,
      setScroll(y) { scrollY = y; },
    };
  })();

  /* ---------- 2. СЕРДЦЕ ИЗ СЛОВ ---------- */
  const heartStage = $('#heartStage');
  const heartBtn = $('#heart');
  const heartWords = $('#heartWords');
  const heartTilt = $('#heartTilt');
  const burstLayer = $('#burstLayer');
  const heroEl = $('#hero');

  const heartState = { rx: 0, ry: 0, tx: 0, ty: 0, lastW: 0, visible: true };
  const WORD_KINDS = ['love', 'you', 'name', 'love', 'you', 'love', 'you', 'name'];

  function buildHeart() {
    if (!heartBtn || !heartWords) return;
    const w = heartBtn.clientWidth;
    if (!w) return;
    heartState.lastW = w;

    const compact = w < 430;
    const count = compact ? 84 : 96;
    const scale = (w * 0.88) / 32;
    const fs = Math.max(13, scale * 1.16);
    const yOffset = -2.6 * scale;
    const dur = compact ? 4.2 : 4.8;

    heartBtn.style.setProperty('--fs', fs.toFixed(2) + 'px');

    const frag = doc.createDocumentFragment();
    for (let i = 0; i < count; i++) {
      const kind = WORD_KINDS[i % WORD_KINDS.length];
      const text = kind === 'name' ? 'Леночка' : kind === 'you' ? 'тебя' : 'люблю';

      // кардиоида: x = 16·sin³t, y = −(13·cos t − 5·cos 2t − 2·cos 3t − cos 4t)
      const t = (i / count) * TAU;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));

      // лёгкий «разброс» по толщине контура — сердце выглядит живым
      const jitter = (hash(i * 3.17 + 1.3) - 0.5) * 1.1 * scale;
      const x2 = x * scale + (x / 16) * jitter;
      const y2 = y * scale + (y / 14) * jitter + yOffset;
      const z = (hash(i * 7.31 + 4.2) - 0.5) * scale * 3.4;
      const rot = (hash(i * 5.73 + 9.1) - 0.5) * 9;

      const word = doc.createElement('span');
      word.className = 'heart-word is-' + kind;
      word.textContent = text;
      word.style.setProperty('--x', x2.toFixed(2) + 'px');
      word.style.setProperty('--y', y2.toFixed(2) + 'px');
      word.style.setProperty('--z', z.toFixed(2) + 'px');
      word.style.setProperty('--rot', rot.toFixed(2) + 'deg');
      word.style.setProperty('--dur', dur + 's');
      // отрицательная задержка: сердце «горит» целиком сразу, а не собирается по кусочкам
      word.style.setProperty('--delay', ((i / count) * dur - dur).toFixed(3) + 's');
      frag.appendChild(word);
    }
    heartWords.replaceChildren(frag);
  }

  /* лёгкий 3D-наклон сердца за курсором + «дыхание» */
  (function initHeartTilt() {
    if (!heartStage || !heartTilt || !heartBtn) return;

    if ('IntersectionObserver' in window && heroEl) {
      new IntersectionObserver((entries) => {
        heartState.visible = entries[0].isIntersecting;
      }, { threshold: 0.02 }).observe(heroEl);
    }

    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const r = heartStage.getBoundingClientRect();
      heartState.tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width / 1.15), -1, 1);
      heartState.ty = clamp((e.clientY - (r.top + r.height / 2)) / (r.height / 1.15), -1, 1);
    }, { passive: true });

    const reset = () => { heartState.tx = 0; heartState.ty = 0; };
    doc.addEventListener('pointerleave', reset);
    heroEl?.addEventListener('pointerleave', reset);

    if (reduceMotion.matches) return;

    let lastT = performance.now();
    function tick(now) {
      const dt = clamp((now - lastT) / 1000, 0, 0.05);
      lastT = now;
      if (heartState.visible) {
        const t = now / 1000;
        const idle = finePointer.matches ? 1 : 0.45;
        const targetRy = Math.sin(t * 0.55) * 3.2 * idle + heartState.tx * 10;
        const targetRx = Math.cos(t * 0.42) * 1.8 * idle - heartState.ty * 7;
        const k = 1 - Math.pow(0.002, dt);
        heartState.rx = lerp(heartState.rx, targetRx, k);
        heartState.ry = lerp(heartState.ry, targetRy, k);
        heartTilt.style.setProperty('--rx', heartState.rx.toFixed(2) + 'deg');
        heartTilt.style.setProperty('--ry', heartState.ry.toFixed(2) + 'deg');
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  })();

  /* клик по сердцу: вспышка, разлетающиеся сердечки и плавный переход к торту */
  (function initHeartBurst() {
    if (!heartBtn || !heartStage || !burstLayer) return;
    let bursting = false;

    heartBtn.addEventListener('click', () => {
      if (bursting) return;
      bursting = true;
      heartStage.classList.add('is-bursting');
      heartBtn.classList.add('is-bursting');

      if (!reduceMotion.matches) {
        const symbols = ['♥', '✦', '♡', '✧', '♥', '⋆'];
        const colors = ['#ff8fb1', '#ffd7a3', '#c3a6ff', '#ffb3c9', '#ffffff'];
        const total = 22;
        for (let i = 0; i < total; i++) {
          const ang = (i / total) * TAU + rand(-0.28, 0.28);
          const dist = rand(95, 255);
          const el = doc.createElement('span');
          el.className = 'burst';
          el.textContent = symbols[(Math.random() * symbols.length) | 0];
          el.style.setProperty('--dx', (Math.cos(ang) * dist * 1.05).toFixed(1) + 'px');
          el.style.setProperty('--dy', (Math.sin(ang) * dist * 0.85 - 16).toFixed(1) + 'px');
          el.style.setProperty('--rot', rand(-220, 220).toFixed(0) + 'deg');
          el.style.setProperty('--bs', rand(11, 24).toFixed(1) + 'px');
          el.style.setProperty('--bc', colors[(Math.random() * colors.length) | 0]);
          el.style.setProperty('--bd', rand(0.85, 1.35).toFixed(2) + 's');
          burstLayer.appendChild(el);
        }
      }

      const finish = () => {
        burstLayer.replaceChildren();
        heartStage.classList.remove('is-bursting');
        heartBtn.classList.remove('is-bursting');
        bursting = false;
      };
      setTimeout(finish, reduceMotion.matches ? 50 : 1050);

      const wish = $('#wish');
      if (wish) {
        setTimeout(() => {
          wish.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
        }, reduceMotion.matches ? 0 : 380);
      }
    });
  })();

  /* пересобираем сердце, если ширина заметно изменилась (поворот экрана, ресайз окна) */
  buildHeart();
  let heartResizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(heartResizeTimer);
    heartResizeTimer = setTimeout(() => {
      if (!heartBtn) return;
      const w = heartBtn.clientWidth;
      if (w && Math.abs(w - heartState.lastW) > 6) buildHeart();
    }, 160);
  }, { passive: true });

  /* ---------- 3. ТОРТ СО СВЕЧАМИ ---------- */
  (function initCake() {
    const wrap = $('#cakeWrap');
    const btn = $('#blowBtn');
    const done = $('#wishDone');
    const sparks = $('#cakeSparks');
    if (!wrap || !btn) return;

    const label = $('.btn__label', btn);
    const icon = $('.btn__icon', btn);
    let blown = false;

    function spawnSparks() {
      if (!sparks || reduceMotion.matches) return;
      sparks.replaceChildren();
      const symbols = ['✦', '✧', '⋆', '·', '✶'];
      const colors = ['#ffd7a3', '#ffb3c9', '#ffffff', '#c3a6ff'];
      for (let i = 0; i < 20; i++) {
        const el = doc.createElement('span');
        el.className = 'cake-spark';
        el.textContent = symbols[(Math.random() * symbols.length) | 0];
        el.style.left = rand(38, 62).toFixed(1) + '%';
        el.style.top = rand(22, 34).toFixed(1) + '%';
        el.style.setProperty('--dx', rand(-90, 90).toFixed(0) + 'px');
        el.style.setProperty('--dy', rand(-130, -40).toFixed(0) + 'px');
        el.style.setProperty('--rot', rand(-180, 180).toFixed(0) + 'deg');
        el.style.setProperty('--ss', rand(10, 19).toFixed(1) + 'px');
        el.style.setProperty('--sc', colors[(Math.random() * colors.length) | 0]);
        el.style.setProperty('--sdur', rand(1.1, 1.9).toFixed(2) + 's');
        sparks.appendChild(el);
      }
      setTimeout(() => sparks.replaceChildren(), 2200);
    }

    btn.addEventListener('click', () => {
      blown = !blown;
      wrap.classList.toggle('is-blown', blown);
      btn.setAttribute('aria-pressed', String(blown));
      done?.classList.toggle('is-visible', blown);
      if (label) label.textContent = blown ? 'Зажечь свечи снова' : 'Задуть свечи';
      if (icon) icon.textContent = blown ? '↺' : '✦';
      if (blown) spawnSparks();
    });
  })();

  /* ---------- 4. ЗАЙЧИКИ (кадры из гифки, прозрачный фон) ---------- */
  (function initBunnies() {
    const canvas = $('#bunniesCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    const SOURCES = ['assets/bunnies/frame-0.png', 'assets/bunnies/frame-1.png', 'assets/bunnies/frame-2.png'];
    const TIMES = [460, 230, 230]; // длительности кадров оригинальной гифки, мс
    const CYCLE = TIMES[0] + TIMES[1] + TIMES[2];
    const frames = new Array(SOURCES.length).fill(null);
    let visible = false, animating = false, raf = 0, last = 0, elapsed = 0, current = -1;

    ctx.imageSmoothingEnabled = false;

    function paint(index) {
      let i = index;
      let img = frames[i];
      if (!img) { i = 0; img = frames[0]; }
      if (!img) return;
      current = i;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
    }

    function tick(now) {
      if (!animating) return;
      const dt = Math.min(80, now - last);
      last = now;
      elapsed = (elapsed + dt) % CYCLE;
      const index = elapsed < TIMES[0] ? 0 : elapsed < TIMES[0] + TIMES[1] ? 1 : 2;
      if (index !== current) paint(index);
      raf = requestAnimationFrame(tick);
    }

    function start() {
      if (animating || reduceMotion.matches || !visible) return;
      animating = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      animating = false;
      cancelAnimationFrame(raf);
    }

    SOURCES.forEach((src, i) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        frames[i] = img;
        if (reduceMotion.matches) { paint(2); return; }
        if (i === 0) paint(0);
      };
      img.src = src;
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) start(); else stop();
      }, { threshold: 0.05 }).observe(canvas);
    } else {
      visible = true;
      start();
    }

    if (reduceMotion.addEventListener) {
      reduceMotion.addEventListener('change', () => {
        if (reduceMotion.matches) { stop(); paint(2); }
        else { elapsed = 0; start(); }
      });
    }
  })();

  /* ---------- 5. НАШ ТРЕК: ПЛЕЕР ----------
     Свой плеер в стиле открытки. Звук берётся из официального аудиопотока
     Panchiko — Topic на YouTube (полная версия, 4:22): сам YouTube-плеер
     спрятан за экраном (#ytAudio), а управляет им наш плеер.
     Если YouTube недоступен (например, index.html открыт двойным кликом
     с диска — там нет HTTP-реферера), плеер сам переключается на официальный
     30-секундный отрывок из iTunes, чтобы кнопка play никогда не была мёртвой. */
  (function initPlayer() {
    const box = $('#trackPlayer');
    const btn = $('#playBtn');
    const bar = $('#trackBar');
    const fill = $('#trackFill');
    const cur = $('#timeCur');
    const dur = $('#timeDur');
    const note = $('#trackNote');
    if (!box || !btn || !bar || !fill) return;

    const VIDEO_ID = '3dPvWnEpJJI'; // Panchiko — D>E>A>T>H>M>E>T>A>L (Panchiko - Topic)
    const FALLBACK_DURATION = 261.86;
    const PREVIEW_SRC = 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/de/43/b9/de43b986-50df-88d0-aa79-0d04d43524e7/mzaf_14366313128379069706.plus.aac.p.m4a';
    const NOTE = 'нажми play, и пусть этот вечер звучит именно так';
    const NOTE_ERROR = 'не получилось загрузить трек — открой его в Spotify';

    let mode = 'yt';      // 'yt' — полная версия с YouTube, 'audio' — запасной отрывок
    let player = null;    // YT.Player
    let audio = null;     // <audio> для запасного отрывка
    let ready = false;
    let playing = false;
    let duration = FALLBACK_DURATION;
    let pendingPlay = false;
    let openIntent = false;   // на заставке нажали «Открыть открытку»
    let startedOnce = false;  // трек уже хоть раз зазвучал
    let dragging = false, dragRatio = 0, raf = 0;

    const fmt = (sec) => {
      if (!isFinite(sec) || sec < 0) sec = 0;
      const s = Math.floor(sec);
      return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    };

    if (dur) dur.textContent = fmt(duration);

    const getTime = () => {
      if (mode === 'audio') return audio ? (audio.currentTime || 0) : 0;
      return player ? (player.getCurrentTime() || 0) : 0;
    };

    function setProgress(k) {
      k = clamp(k, 0, 1);
      fill.style.transform = 'scaleX(' + k.toFixed(4) + ')';
      bar.style.setProperty('--p', k.toFixed(4));
      bar.setAttribute('aria-valuenow', String(Math.round(k * 100)));
    }

    function paint() {
      if (!ready || dragging) return;
      if (mode === 'yt' && !player) return;
      if (!isFinite(duration) || duration <= 0) return;
      const t = Math.min(Math.max(0, getTime()), duration);
      setProgress(t / duration);
      if (cur) cur.textContent = fmt(t);
      bar.setAttribute('aria-valuetext', fmt(t) + ' из ' + fmt(duration));
    }

    function loop() {
      paint();
      if (playing) raf = requestAnimationFrame(loop);
    }

    function setPlaying(on) {
      const was = playing;
      playing = on;
      box.classList.toggle('is-playing', on);
      btn.setAttribute('aria-label', on ? 'Поставить трек на паузу' : 'Включить трек');
      btn.setAttribute('aria-pressed', String(on));
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(loop);
      if ('mediaSession' in navigator) {
        try { navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; } catch (err) { /* не критично */ }
      }
      // сообщаем заставке, что музыка зазвучала (тогда она раскрывает открытку)
      if (on) {
        startedOnce = true;
        if (!was) doc.dispatchEvent(new CustomEvent('lenochka:playing'));
      }
    }

    function previewRatio(k) {
      k = clamp(k, 0, 1);
      setProgress(k);
      if (isFinite(duration)) {
        if (cur) cur.textContent = fmt(k * duration);
        bar.setAttribute('aria-valuetext', fmt(k * duration) + ' из ' + fmt(duration));
      }
    }

    function seekTo(t) {
      t = clamp(t, 0, Math.max(0, duration - 0.1));
      if (mode === 'audio') {
        if (audio) { try { audio.currentTime = t; } catch (err) { /* не критично */ } }
      } else if (player) {
        player.seekTo(t, true);
      }
    }

    function finished() {
      setPlaying(false);
      cancelAnimationFrame(raf);
      setProgress(1);
      if (cur) cur.textContent = fmt(duration);
      bar.setAttribute('aria-valuetext', fmt(duration) + ' из ' + fmt(duration));
    }

    function finalUnavailable() {
      cancelAnimationFrame(raf);
      playing = false;
      box.classList.remove('is-playing');
      box.classList.add('is-unavailable');
      btn.disabled = true;
      if (note) note.textContent = NOTE_ERROR;
    }

    function startPlayback() {
      if (box.classList.contains('is-unavailable')) return;
      if (!ready) { pendingPlay = true; return; }
      pendingPlay = false;

      if (mode === 'audio') {
        if (!audio || !audio.paused) return;
        if (audio.ended || audio.currentTime >= duration - 0.2) {
          try { audio.currentTime = 0; } catch (err) { /* не критично */ }
        }
        const p = audio.play();
        // браузер может не разрешить звук без клика — тогда заиграет по кнопке play
        if (p && typeof p.catch === 'function') p.catch(() => {});
        return;
      }

      if (!player) return;
      const state = player.getPlayerState();
      if (state === 1) return;
      if (state === 0 || (player.getCurrentTime() || 0) >= duration - 0.25) {
        player.seekTo(0, true);
      }
      player.playVideo();
    }

    function pausePlayback() {
      if (mode === 'audio') {
        if (audio) audio.pause();
      } else if (player) {
        player.pauseVideo();
      }
    }

    /* --- запасной вариант: официальный 30-секундный отрывок из iTunes --- */
    function startPreview() {
      if (mode === 'audio') return;
      mode = 'audio';
      ready = false;
      clearTimeout(apiTimer);
      if (player && typeof player.destroy === 'function') {
        try { player.destroy(); } catch (err) { /* не критично */ }
      }
      player = null;
      audio = new Audio();
      audio.preload = 'auto';
      audio.addEventListener('loadedmetadata', () => {
        if (isFinite(audio.duration) && audio.duration > 0) duration = audio.duration;
        ready = true;
        if (dur) dur.textContent = fmt(duration);
        paint();
        startPlayback(); // пробуем заиграть сразу; если браузер против — заиграет по кнопке
      });
      audio.addEventListener('play', () => setPlaying(true));
      audio.addEventListener('pause', () => { setPlaying(false); paint(); });
      audio.addEventListener('ended', finished);
      audio.addEventListener('error', finalUnavailable);
      audio.src = PREVIEW_SRC;
      audio.load();
    }

    /* --- основной вариант: официальный YouTube-плеер --- */
    const apiTimer = setTimeout(() => { if (!ready) startPreview(); }, 10000);

    window.onYouTubeIframeAPIReady = () => {
      if (mode !== 'yt') return;
      if (!window.YT || !window.YT.Player) { startPreview(); return; }
      player = new YT.Player('ytPlayer', {
        width: 320,
        height: 180,
        videoId: VIDEO_ID,
        playerVars: {
          playsinline: 1,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          fs: 0,
          iv_load_policy: 3,
        },
        events: {
          onReady: () => {
            if (mode !== 'yt') return;
            clearTimeout(apiTimer);
            ready = true;
            const d = player.getDuration();
            if (isFinite(d) && d > 0) duration = d;
            if (dur) dur.textContent = fmt(duration);
            if (note) note.textContent = NOTE;
            paint();
            startPlayback(); // пробуем включить музыку сразу при открытии сайта
          },
          onStateChange: (e) => {
            if (mode !== 'yt') return;
            if (e.data === 1) {
              setPlaying(true);
            } else if (e.data === 2) {
              setPlaying(false);
              paint();
            } else if (e.data === 0) {
              finished();
            }
          },
          onError: () => startPreview(),
        },
      });
    };

    const tag = doc.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => startPreview();
    doc.head.appendChild(tag);

    /* --- play / pause --- */
    btn.addEventListener('click', () => {
      if (box.classList.contains('is-unavailable')) return;
      if (playing) pausePlayback();
      else startPlayback();
    });

    /* --- заставка попросила открыть открытку со звуком --- */
    doc.addEventListener('lenochka:open', () => {
      openIntent = true;
      startPlayback();
    });
    // если с первого клика звук не успел запуститься (плеер ещё грузился или браузер
    // попросил ещё один жест) — пробуем при первом же касании или клавише, но только
    // пока трек ни разу не заиграл, чтобы потом не мешать паузе
    const retryStart = () => { if (openIntent && !startedOnce) startPlayback(); };
    doc.addEventListener('pointerdown', retryStart, true);
    doc.addEventListener('keydown', retryStart, true);

    /* --- перемотка: клик, перетаскивание, клавиатура --- */
    const ratioFrom = (e) => {
      const r = bar.getBoundingClientRect();
      return r.width ? clamp((e.clientX - r.left) / r.width, 0, 1) : 0;
    };

    bar.addEventListener('pointerdown', (e) => {
      if (!ready || box.classList.contains('is-unavailable') || e.button > 0) return;
      dragging = true;
      dragRatio = ratioFrom(e);
      bar.classList.add('is-dragging');
      try { bar.setPointerCapture(e.pointerId); } catch (err) { /* не критично */ }
      previewRatio(dragRatio);
      e.preventDefault();
    });
    bar.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      dragRatio = ratioFrom(e);
      previewRatio(dragRatio);
    });
    function finishDrag() {
      if (!dragging) return;
      dragging = false;
      bar.classList.remove('is-dragging');
      if (ready) {
        const target = Math.min(dragRatio * duration, Math.max(0, duration - 0.1));
        seekTo(target);
        previewRatio(dragRatio);
        setTimeout(paint, 220);
      }
    }
    bar.addEventListener('pointerup', finishDrag);
    bar.addEventListener('pointercancel', finishDrag);
    window.addEventListener('pointerup', () => { if (dragging) finishDrag(); });

    bar.addEventListener('keydown', (e) => {
      if (!ready || box.classList.contains('is-unavailable')) return;
      if (!isFinite(duration) || duration <= 0) return;
      let handled = true;
      let target = null;
      const t = getTime();
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') target = Math.min(duration, t + 2);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') target = Math.max(0, t - 2);
      else if (e.key === 'Home') target = 0;
      else if (e.key === 'End') target = Math.max(0, duration - 0.1);
      else if (e.key === ' ' || e.key === 'Enter') btn.click();
      else handled = false;
      if (handled) {
        e.preventDefault();
        if (target !== null) {
          seekTo(target);
          previewRatio(target / duration);
          setTimeout(paint, 220);
        }
      }
    });

    /* --- экран блокировки (если браузер поддерживает) --- */
    if ('mediaSession' in navigator && 'MediaMetadata' in window) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'D>E>A>T>H>M>E>T>A>L',
          artist: 'Panchiko',
        });
        navigator.mediaSession.setActionHandler('play', () => {
          if (!ready) return;
          if (mode === 'audio' && audio && audio.paused) { const p = audio.play(); if (p && p.catch) p.catch(() => {}); }
          else if (mode === 'yt' && player && player.getPlayerState() !== 1) player.playVideo();
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          if (mode === 'audio' && audio) audio.pause();
          else if (mode === 'yt' && player) player.pauseVideo();
        });
      } catch (err) { /* просто без метаданных */ }
    }
  })();

  /* ---------- 6. ПОЯВЛЕНИЕ БЛОКОВ ПРИ ПРОКРУТКЕ ---------- */
  (function initReveal() {
    const els = $$('[data-reveal]');
    if (!els.length) return;

    if (!('IntersectionObserver' in window) || reduceMotion.matches) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        el.classList.add('is-visible');
        io.unobserve(el);
        // после появления убираем задержку, чтобы hover-эффекты срабатывали мгновенно
        setTimeout(() => el.style.setProperty('--reveal-delay', '0ms'), 1400);
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });

    els.forEach((el) => io.observe(el));
  })();

  /* ---------- 7. ПРОГРЕСС ПРОКРУТКИ И ПАРАЛЛАКС НЕБА ---------- */
  (function initScrollFx() {
    const bar = $('#progressBar');
    const topbar = $('.topbar');
    let ticking = false;

    function update() {
      ticking = false;
      const y = window.scrollY || window.pageYOffset || 0;
      const max = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
      if (bar) bar.style.transform = 'scaleX(' + clamp(y / max, 0, 1).toFixed(4) + ')';
      if (topbar) topbar.classList.toggle('is-scrolled', y > 28);
      sky.setScroll(y);
    }

    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  })();

  /* ---------- СТАРТ ---------- */
  sky.start();
})();
