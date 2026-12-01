/* 8장 — 한 문장이 AI를 깨운다 · 슬라이드별 움직임과 조작
   색은 Deck.color()/Deck.rgba() 로 그때그때 읽는다(값을 직접 적지 않는다). */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.6 }, 0);
  /** 시드 고정 난수(그림이 매번 같게) */
  const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  /** 펜으로 긋기: path 길이를 재서 dashoffset 으로 그린다 */
  const pen = (tl, paths, at, o = {}) => {
    paths = [].concat(paths).filter(Boolean);
    if (!paths.length) return tl;
    paths.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.dataset.len = L; });
    tl.fromTo(paths, { strokeDashoffset: (i, p) => +p.dataset.len, opacity: 0 }, { strokeDashoffset: 0, opacity: 1, duration: o.dur || 0.6, stagger: o.stagger || 0.12, ease: o.ease || 'power2.inOut' }, at);
    return tl;
  };
  /** 형광펜이 왼쪽에서 오른쪽으로 쓱 */
  const sweep = (tl, els, at, dur = 0.6) => {
    els = [].concat(els).filter(Boolean);
    if (els.length) tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: dur, stagger: 0.15, ease: 'power2.inOut' }, at);
    return tl;
  };
  const handIn = (tl, el, at) => tl.from(el, { opacity: 0, y: 14, duration: 0.5 }, at);
  /** 세 가지 역할 탭: 지금 슬라이드 표시 + 눌러서 이동 */
  const roles = (el, tl) => {
    const bs = $$('.roles button', el);
    bs.forEach((b) => {
      b.classList.toggle('on', b.dataset.go === el.id);
      b.addEventListener('click', () => { const i = D.ctx.findIndex((c) => c.el.id === b.dataset.go); if (i >= 0 && i !== D.cur) D.go(i); });
    });
    tl.from(bs, { y: -30, opacity: 0, stagger: 0.08, duration: 0.5, clearProps: 'transform' }, 0.1);
  };

  /* ───────── 01 표지 ───────── */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.4, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.5);
      pen(tl, $('.ch-mark path', el), 1.2, { dur: 0.8 });
      tl.from($('.ch-mark span', el), { scale: 0, rotation: -20, duration: 0.5, ease: 'back.out(2.4)' }, 1.7)
        .from($('.cv-sub', el), { y: 24, opacity: 0 }, 2.0)
        .from($('.cv-term', el), { y: 40, opacity: 0 }, 2.2);
      handIn(tl, $('.cv-hand', el), 2.6);
      pen(tl, $('.cv-arrow path', el), 2.7, { dur: 0.5 });
      return [tl];
    },
    live(el) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const tick = () => { qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02); };
      gsap.ticker.add(tick);
      // 터미널: 한 문장을 쳤다 지웠다
      const cmd = $('.cv-cmd', el), lines = ['한 문장이면 충분합니다', 'AI를 깨울 첫 문장을 기다리는 중'];
      let alive = true; const timers = [];
      const later = (f, ms) => timers.push(setTimeout(() => alive && f(), ms));
      const type = (k) => {
        const s = lines[k % lines.length]; let i = 0;
        const step = () => { cmd.textContent = s.slice(0, ++i); if (i < s.length) later(step, 85); else later(() => erase(k), 2300); };
        step();
      };
      const erase = (k) => { const s = cmd.textContent; if (s.length) { cmd.textContent = s.slice(0, -1); later(() => erase(k), 30); } else later(() => type(k + 1), 500); };
      later(() => type(0), 3000);
      return () => { alive = false; timers.forEach(clearTimeout); gsap.ticker.remove(tick); cmd.textContent = ''; };
    },
  });

  /* ───────── 02 어원 ───────── */
  D.define('origin', {
    build(el, c) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.og-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.p1', el), { x: -60, opacity: 0 }, 0.5)
        .from($('.p2', el), { x: 60, opacity: 0 }, 0.65)
        .from($('.og-plus', el), { scale: 0, duration: 0.4, ease: 'back.out(3)' }, 0.8);
      pen(tl, $$('.og-lines path', el), 1.0, { dur: 0.5 });
      tl.add(D.scramble($('.og-word b', el), 'Promptus', 1.0), 1.5)
        .from($('.og-word small', el), { opacity: 0 }, 2.3);
      const s1 = D.tl()
        .from($('.m1', el), { y: 30, opacity: 0 }, 0)
        .from($('.or', el), { opacity: 0 }, 0.5)
        .from($('.m2', el), { y: 30, opacity: 0 }, 0.7);
      sweep(s1, $$('.og-means .hl', el), 0.3, 0.7);
      const s2 = D.tl()
        .from($('.og-lead', el), { y: 30, opacity: 0 }, 0)
        .from($('.og-term', el), { y: 60, opacity: 0, duration: 0.6 }, 0.3);
      sweep(s2, $('.og-lead .hl', el), 0.6);
      handIn(s2, $('.og-hand', el), 1.0);
      pen(s2, $('.og-arrow path', el), 1.1, { dur: 0.5 });
      c.inp = $('.og-in', el);
      return [tl, s1, s2];
    },
    enter(el, c) { c.inp.textContent = ''; },
    key(e, c) {
      if (e.key.length !== 1 || !/[0-9A-Za-z가-힣.,?!]/.test(e.key)) return false;
      if (c.inp.textContent.length >= 14) c.inp.textContent = '';
      c.inp.textContent += e.key; D.sfx('tick');
      return true;
    },
  });

  /* ───────── 03 프롬프터 ───────── */
  D.define('prompter', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pm-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.pm-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .from($('.pm-title', el), { y: 50, opacity: 0 }, 0.3)
        .from($('.pm-screen', el), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6 }, 0.8)
        .from($$('.pm-uses li', el), { y: 30, opacity: 0, stagger: 0.1, ease: 'back.out(2)' }, 1.2)
        .from($('.pm-stage', el), { y: 60, opacity: 0 }, 1.6);
      handIn(tl, $('.pm-hand', el), 1.9);
      pen(tl, $('.pm-arrow path', el), 2.0, { dur: 0.5 });
      const s1 = D.tl().from($('.pm-q', el), { y: 30, opacity: 0 });
      return [tl, s1];
    },
    live(el) {
      const tw = gsap.fromTo($('.roll', el), { y: 0 }, { y: -248, duration: 7, ease: 'none', repeat: -1 });
      return () => tw.kill();
    },
  });

  /* ───────── 04 대리석 — 끌어서 돌을 깎으면 천사가 드러난다 ───────── */
  const MB_MSG = [
    '오른쪽 돌덩이를 끌어서 깎아 보세요.',
    '조금씩 형체가 드러납니다. 계속 깎아 보세요.',
    '날개가 보이나요? 처음부터 그 안에 있던 것입니다.',
    '<b>프롬프트 역시 이와 같습니다.</b> 아무리 뛰어난 지능이 그 안에 잠들어 있어도, 정교한 설계도를 가진 조각가가 정을 휘두르지 않으면 그저 투박한 돌덩이에 머무를 뿐입니다.',
  ];
  D.define('marble', {
    build(el, c) {
      const cv = $('.mb-stone', el), g = cv.getContext('2d'), W = 960, H = 640;
      const POLY = [[17, 2], [79, 0], [81, 58], [66, 63], [61, 98], [14, 98], [16, 44]].map(([x, y]) => [(x * W) / 100, (y * H) / 100]);
      const path = () => { g.beginPath(); POLY.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
      const samples = []; path();
      for (let y = 5; y < H; y += 10) for (let x = 5; x < W; x += 10) if (g.isPointInPath(x, y)) samples.push((y * W + x) * 4 + 3);
      const meterB = $('.mb-meter b', el), meterU = $('.mb-meter u', el), msg = $('.mb-msg', el), chips = $('.mb-chips', el), work = $('.mb-work', el);

      c.paint = () => {
        const R = rng(7);
        g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
        path(); g.fillStyle = D.color('paper'); g.fill();
        g.fillStyle = D.rgba('sky', 0.28); g.fill();
        g.save(); path(); g.clip();
        for (let i = 0; i < 30; i++) {
          const x = R() * W, y = R() * H, s = 60 + R() * 130;
          g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * (R() - 0.3), y + s * (R() - 0.5)); g.lineTo(x + s * (R() - 0.5), y + s * (R() + 0.2)); g.closePath();
          g.fillStyle = D.rgba(R() < 0.5 ? 'ink' : 'sky', 0.05 + R() * 0.07); g.fill();
        }
        g.strokeStyle = D.rgba('ink', 0.22); g.lineWidth = 2; g.lineCap = 'round';
        for (let k = 0; k < 36; k++) {
          const x = R() * W, y = R() * H, n = 3 + ((R() * 4) | 0);
          for (let j = 0; j < n; j++) { g.beginPath(); g.moveTo(x + j * 9, y); g.lineTo(x + j * 9 + 16, y - 22); g.stroke(); }
        }
        g.strokeStyle = D.rgba('ink', 0.45); g.lineWidth = 2.5;
        for (let k = 0; k < 7; k++) {
          let x = R() * W, y = R() * H; g.beginPath(); g.moveTo(x, y);
          for (let j = 0; j < 5; j++) { x += (R() - 0.5) * 60; y += 10 + R() * 30; g.lineTo(x, y); }
          g.stroke();
        }
        g.restore();
        path(); g.strokeStyle = D.color('ink'); g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
      };
      const chip = (x, y) => {
        if (chips.childElementCount > 36) return;
        const i = document.createElement('i'), s = 8 + Math.random() * 14;
        i.style.width = s + 'px'; i.style.height = s + 'px'; chips.appendChild(i);
        gsap.fromTo(i, { x, y, rotation: Math.random() * 360, opacity: 1 },
          { x: x + (Math.random() - 0.5) * 180, y: y + 80 + Math.random() * 160, rotation: '+=' + (Math.random() * 400 - 200), opacity: 0, duration: 0.7 + Math.random() * 0.4, ease: 'power2.in', onComplete: () => i.remove() });
      };
      const bite = (x, y, r = 40) => {
        g.globalCompositeOperation = 'destination-out'; g.beginPath();
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = r * (0.7 + Math.random() * 0.45); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; k ? g.lineTo(px, py) : g.moveTo(px, py); }
        g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
      };
      let last = null, moves = 0;
      c.carve = (x, y) => {
        if (c.done) return;
        if (last) { const dx = x - last[0], dy = y - last[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 16)); for (let k = 1; k <= n; k++) bite(last[0] + (dx * k) / n, last[1] + (dy * k) / n); }
        else bite(x, y);
        last = [x, y];
        if (Math.random() < 0.5) chip(x, y);
        if (++moves % 6 === 0) c.measure();
        if (moves % 5 === 0) D.sfx('tick');
      };
      c.measure = () => {
        const d = g.getImageData(0, 0, W, H).data; let n = 0;
        for (const k of samples) if (d[k] < 40) n++;
        c.set(n / samples.length, true);
      };
      c.set = (p, anim) => {
        meterB.textContent = Math.round(p * 100) + '%'; gsap.set(meterU, { scaleX: p });
        const lv = p >= 0.72 ? 3 : p >= 0.35 ? 2 : p >= 0.03 ? 1 : 0;
        if (lv !== c.lv) { c.lv = lv; msg.innerHTML = MB_MSG[lv]; if (anim) gsap.fromTo(msg, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 }); }
        if (p >= 0.72 && !c.done) {
          c.done = true; meterB.textContent = '100%';
          gsap.to(cv, { opacity: 0, duration: 1, ease: 'power2.inOut' }); gsap.to(meterU, { scaleX: 1, duration: 1 }); D.sfx('bell');
        }
      };
      const at = (e) => { const p = D.toStage(e); return [p.x - 860, p.y - 150]; };
      let down = false;
      work.addEventListener('pointerdown', (e) => { if (c.tw) return; down = true; last = null; work.setPointerCapture(e.pointerId); c.carve(...at(e)); });
      work.addEventListener('pointermove', (e) => { if (down) c.carve(...at(e)); });
      const up = () => { if (down) { down = false; last = null; c.measure(); } };
      work.addEventListener('pointerup', up); work.addEventListener('pointercancel', up);
      /* 발표용: 정이 지그재그로 지나가며 한 번에 깎는다 */
      c.auto = () => {
        if (c.tw) c.tw.kill();
        const o = { t: 0 }, rows = 12; last = null;
        c.tw = gsap.to(o, {
          t: 1, duration: 3.6, ease: 'none',
          onUpdate() { const tt = o.t * rows, r = Math.min(rows - 1, Math.floor(tt)), f = Math.min(1, tt - r); c.carve(140 + (r % 2 ? 1 - f : f) * 660, 18 + r * 52); },
          onComplete() { last = null; c.tw = null; c.measure(); },
        });
      };
      c.reset = () => {
        if (c.tw) { c.tw.kill(); c.tw = null; }
        c.done = false; c.lv = -1; last = null; moves = 0; down = false;
        gsap.killTweensOf([cv, meterU]); gsap.set(cv, { opacity: 1 }); chips.innerHTML = '';
        c.paint(); c.set(0, false);
      };
      $('[data-act=reset]', el).addEventListener('click', () => c.reset());
      c.reset();

      const tl = D.tl(); kick(tl, el);
      tl.from($('.mb-quote .qm', el), { scale: 0.4, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.1)
        .from($('.mb-q', el), { y: 40, opacity: 0 }, 0.3)
        .from($('.mb-quote cite', el), { opacity: 0, x: -20 }, 0.8)
        .from(work, { y: 80, opacity: 0, duration: 0.9 }, 0.4)
        .from([$('.mb-meter', el), msg, $('.mb-btns', el)], { y: 30, opacity: 0, stagger: 0.12 }, 1.0);
      sweep(tl, $('.mb-q .hl', el), 1.2);
      handIn(tl, $('.mb-hand', el), 1.6);
      return [tl, D.tl()];
    },
    enter(el, c) { c.reset(); },
    step(n, c, fwd) { if (n === 1 && fwd) c.auto(); else if (!fwd) c.reset(); },
    leave(el, c) { if (c.tw) { c.tw.kill(); c.tw = null; } },
  });

  /* ───────── 05 역할 ① 트리거 — 잔잔한 바다(파동 방정식)와 수면 아래 잠든 신경망 ───────── */
  D.define('trigger', {
    build(el, c) {
      const tl = D.tl(); kick(tl, el); roles(el, tl);
      const W = 1920, H = 560, Y0 = 150, DX = 12, N = 161, R = rng(42), nodes = [];
      for (let t = 0; t < 4000 && nodes.length < 64; t++) {
        const x = 70 + R() * 1780, y = 250 + R() * 280;
        if (x > 1250 && y > 290) continue;                // 쪽지 자리
        if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 92)) continue;
        nodes.push({ x, y, w: 0, lit: false, i: Math.round(x / DX) });
      }
      const edges = [];
      nodes.forEach((a, ia) => {
        nodes.map((b, ib) => [ib, Math.hypot(a.x - b.x, a.y - b.y)]).filter(([ib, d]) => ib !== ia && d < 180)
          .sort((p, q) => p[1] - q[1]).slice(0, 3)
          .forEach(([ib]) => { if (!edges.some(([p, q]) => (p === ib && q === ia) || (p === ia && q === ib))) edges.push([ia, ib]); });
      });
      const dash = Array.from({ length: 90 }, () => [R() * W, Y0 + 30 + R() * (H - Y0 - 40), 14 + R() * 26]);
      c.S = { W, H, Y0, DX, N, nodes, edges, dash, y: new Float32Array(N), v: new Float32Array(N), pulse: -1, px0: 960 };
      $('.tg-stat i', el).textContent = nodes.length;
      c.statB = $('.tg-stat b', el); c.hand = $('.tg-hand', el);
      c.reset = () => {
        const S = c.S; S.y.fill(0); S.v.fill(0); S.pulse = -1;
        nodes.forEach((n) => { n.w = 0; n.lit = false; });
        c.lit = 0; c.statB.textContent = '0'; c.hand.textContent = '수면 위를 휘저어 바람을 일으켜 보세요';
      };
      c.knock = (x) => {
        const S = c.S, i0 = Math.round(x / DX); S.pulse = 0; S.px0 = x;
        for (let i = 1; i < N - 1; i++) S.v[i] -= 10 * Math.exp(-((i - i0) ** 2) / 40);
        D.sfx('thud');
      };
      $('[data-act=knock]', el).addEventListener('click', () => c.knock(960));
      $('.tg-sea canvas', el).addEventListener('pointerdown', (e) => { const p = D.toStage(e); if (p.y - 380 > Y0 + 30) c.knock(p.x); });
      c.reset();

      tl.from($('.tg-title', el), { y: 40, opacity: 0 }, 0.2)
        .from($('.tg-lead', el), { y: 30, opacity: 0 }, 0.5)
        .from($('.tg-sea', el), { opacity: 0, duration: 1.0 }, 0.6)
        .from($('.tg-ctl', el), { y: 30, opacity: 0 }, 1.0);
      sweep(tl, $('.tg-lead .hl', el), 1.0);
      handIn(tl, c.hand, 1.5);
      const s1 = D.tl().from($('.tg-note', el), { y: 80, opacity: 0, ease: 'back.out(1.3)' }, 0);
      sweep(s1, $('.tg-note .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    step(n, c, fwd) { if (n === 1 && fwd) c.knock(960); },
    live(el, c) {
      const S = c.S, { W, H, Y0, DX, N } = S, g = $('.tg-sea canvas', el).getContext('2d');
      const INK = D.color('ink'), RED = D.color('red'), PAPER = D.color('paper');
      const ink = (a) => D.rgba('ink', a);
      let lp = null; const t0 = performance.now();
      const sy = (i, t) => Y0 + S.y[i] + Math.sin(t * 1.1 + i * 0.21) * 2.2;
      const tick = () => {
        const t = (performance.now() - t0) / 1000, p = D.pointer, cx = p.x, cy = p.y - 380;
        // 바람: 수면 가까이에서 포인터를 움직이면 물결이 인다
        if (lp && performance.now() - p.moved < 120) {
          const vx = cx - lp[0], vy = cy - lp[1], i = Math.round(cx / DX);
          if (i > 2 && i < N - 3 && Math.abs(cy - (Y0 + S.y[i])) < 110) {
            const f = D.clamp(vy * 0.35 + Math.abs(vx) * 0.05, -14, 14);
            for (let k = -2; k <= 2; k++) S.v[i + k] += f * (1 - Math.abs(k) * 0.3);
          }
        }
        lp = [cx, cy];
        for (let s = 0; s < 2; s++) {
          for (let i = 1; i < N - 1; i++) S.v[i] += 0.22 * (S.y[i - 1] + S.y[i + 1] - 2 * S.y[i]) - 0.012 * S.v[i] - 0.003 * S.y[i];
          for (let i = 1; i < N - 1; i++) S.y[i] = D.clamp(S.y[i] + S.v[i], -95, 95);
        }
        // 물결 에너지가 수면 아래 노드를 깨운다(깊을수록 덜)
        let lit = 0;
        S.nodes.forEach((n) => {
          if (!n.lit) {
            const e = (Math.abs(S.y[n.i]) + Math.abs(S.v[n.i]) * 4) * 1.6 * Math.exp(-(n.y - 250) / 180);
            n.w = Math.min(1, n.w * 0.985 + e * 0.004);
            if (n.w > 0.7 || (S.pulse >= 0 && Math.hypot(n.x - S.px0, n.y - Y0) < S.pulse)) n.lit = true;
          }
          if (n.lit) { n.w += (1 - n.w) * 0.12; lit++; }
        });
        if (lit !== c.lit) {
          c.lit = lit; c.statB.textContent = lit;
          if (lit === S.nodes.length) c.hand.textContent = '모두 깨어났다!';
          else if (lit > 0) c.hand.textContent = '수면 아래에서 무언가 깨어난다…';
        }
        g.clearRect(0, 0, W, H);
        g.beginPath(); g.moveTo(0, H); for (let i = 0; i < N; i++) g.lineTo(i * DX, sy(i, t)); g.lineTo(W, H); g.closePath();
        g.fillStyle = D.rgba('sky', 0.16); g.fill();
        g.strokeStyle = ink(0.12); g.lineWidth = 2;
        S.dash.forEach(([x, y, l]) => { g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y); g.stroke(); });
        const ny = (n) => n.y - n.w * 10;
        S.edges.forEach(([a, b]) => {
          const A = S.nodes[a], B = S.nodes[b], al = Math.min(A.w, B.w);
          g.strokeStyle = ink(0.07 + 0.55 * al); g.lineWidth = 1.5 + 1.8 * al;
          g.beginPath(); g.moveTo(A.x, ny(A)); g.lineTo(B.x, ny(B)); g.stroke();
        });
        S.nodes.forEach((n) => {
          g.beginPath(); g.arc(n.x, ny(n), 6 + 8 * n.w, 0, Math.PI * 2);
          g.globalAlpha = n.lit ? 1 : 0.3 + 0.7 * n.w; g.fillStyle = n.lit ? RED : PAPER; g.fill();
          g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke(); g.globalAlpha = 1;
        });
        if (S.pulse >= 0) {
          g.strokeStyle = D.rgba('red', Math.max(0, 0.6 - S.pulse / 2400)); g.lineWidth = 4;
          g.beginPath(); g.arc(S.px0, Y0, S.pulse, 0, Math.PI); g.stroke();
          S.pulse += 24; if (S.pulse > 2200) S.pulse = -1;
        }
        g.beginPath(); for (let i = 0; i < N; i++) (i ? g.lineTo : g.moveTo).call(g, i * DX, sy(i, t));
        g.strokeStyle = INK; g.lineWidth = 3.5; g.lineJoin = 'round'; g.stroke();
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ───────── 06 역할 ② 필터 — 정교할수록 답의 갈래가 좁아진다(개념도) ───────── */
  // 표준정규분포의 분위수(Acklam 근사): 갈래 끝을 정규분포 모양으로 흩뿌린다
  const qnorm = (p) => {
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
    const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const cc = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); return (((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) return -qnorm(1 - p);
    const q = p - 0.5, r = q * q;
    return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  D.qnorm = qnorm;
  const FP = ['글 좀 써 줘', '광고 문구 좀 써 줘', '신제품 텀블러 광고 문구를 써 줘', '20대 대학생에게 신제품 텀블러를 홍보하는 SNS 광고 문구 3개. 한 문구당 50자 이내로.'];
  D.define('filter', {
    build(el, c) {
      const tl = D.tl(); kick(tl, el); roles(el, tl);
      const gp = $('.ft-paths', el), n = 41, Z = Array.from({ length: n }, (_, i) => qnorm((i + 0.5) / n));
      const paths = Z.map(() => { const p = document.createElementNS(NS, 'path'); gp.appendChild(p); return p; });
      const curve = $('.ft-curve', el), range = $('input', el), prm = $('.ft-prompt', el), ticks = $$('.ft-ticks li', el);
      const tInt = $('.t-int', el), tAvg = [$('.t-avg', el), $('.t-avg2', el)], hand = $('.ft-hand', el);
      c.v = { v: 0 }; let stop = -1;
      c.update = (v) => {
        c.v.v = v; range.value = v;
        const t = v / 3, e = t * t * (3 - 2 * t), mean = 320 + (100 - 320) * e, sd = 150 * Math.pow(16 / 150, t);
        paths.forEach((p, i) => { const y = D.clamp(mean + sd * Z[i], 24, 616).toFixed(1); p.setAttribute('d', `M40 320C320 320 560 ${y} 838 ${y}`); });
        const amp = Math.min(200, 5600 / sd); let d = 'M840 20';
        for (let y = 20; y <= 620; y += 6) d += `L${(840 - amp * Math.exp(-(((y - mean) / sd) ** 2) / 2)).toFixed(1)} ${y}`;
        curve.setAttribute('d', d + 'L840 620Z');
        tInt.style.opacity = 0.25 + 0.75 * e; tAvg.forEach((x) => { x.style.opacity = 1 - 0.7 * e; });
        const s = Math.round(v);
        if (s !== stop) {
          stop = s; ticks.forEach((li, i) => li.classList.toggle('on', i === s));
          if (c.tw) c.tw.kill(); prm.style.minHeight = '';
          c.tw = D.typed(prm, { text: FP[s], dur: Math.min(1, FP[s].length * 0.03) });
        }
        hand.style.opacity = v > 2.6 ? 1 : 0;
      };
      range.addEventListener('input', () => c.update(+range.value));
      c.update(0);
      tl.from($('.ft-title', el), { y: 40, opacity: 0 }, 0.2)
        .from($('.ft-card', el), { y: 60, opacity: 0 }, 0.4)
        .from($('.ft-src', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 0.6)
        .from(gp, { scaleX: 0, transformOrigin: '0% 50%', duration: 1.0, ease: 'power3.out' }, 0.7)
        .from([$('.ft-axis', el), curve, $('.ft-lab', el)], { opacity: 0, stagger: 0.15 }, 1.2)
        .from($('.ft-body', el), { y: 30, opacity: 0 }, 1.3)
        .from($('.ft-cap', el), { opacity: 0 }, 1.6);
      sweep(tl, $$('.ft-body .hl', el), 1.6);
      const s1 = D.tl().to(c.v, { v: 3, duration: 2.6, ease: 'power1.inOut', onUpdate: () => c.update(c.v.v) });
      return [tl, s1];
    },
    enter(el, c, o) { c.update(o && o.atEnd ? 3 : 0); },
  });

  /* ───────── 07 역할 ③ 공동 작업자 ───────── */
  const CW = ['강의실까지 따뜻하게, 오늘도 한 잔', '일회용 컵 대신, 내 손에 맞는 텀블러', '도서관 밤샘에도 끝까지 따뜻한 친구', '가방 속에 쏙, 하루 종일 든든하게', '새 학기, 새 텀블러로 시작하세요', '커피 한 잔의 온기를 오래오래'];
  D.define('cowork', {
    build(el, c) {
      const tl = D.tl(); kick(tl, el); roles(el, tl);
      const scr = $('.scr b', el), oldLog = $('.old-log', el), aiLog = $('.ai-log', el), key = $('.key', el);
      const say = document.createElement('p'); say.className = 'cw-say'; $('.cw-pane.old', el).appendChild(say);
      c.timers = [];
      c.reset = () => {
        c.timers.forEach(clearTimeout); c.timers = [];
        scr.textContent = '?'; oldLog.innerHTML = ''; aiLog.innerHTML = ''; say.textContent = '';
        c.n = 0; c.m = 0; c.busy = false; c.bag = [];
      };
      c.eq = () => {
        c.n++; scr.textContent = '5';
        gsap.fromTo(scr, { scale: 1.6 }, { scale: 1, duration: 0.3, ease: 'back.out(3)' });
        key.classList.add('down'); c.timers.push(setTimeout(() => key.classList.remove('down'), 120)); D.sfx('key');
        const li = document.createElement('li'); li.textContent = '5'; oldLog.appendChild(li);
        gsap.from(li, { scale: 0, duration: 0.25, ease: 'back.out(3)' });
        while (oldLog.children.length > 11) oldLog.firstChild.remove();
        say.textContent = c.n >= 3 ? `${c.n}번을 눌러도, 언제나 5` : '';
      };
      c.send = () => {
        if (c.busy) return; c.busy = true; D.sfx('flip');
        const li = document.createElement('li'); li.className = 'dots'; li.textContent = '…'; aiLog.prepend(li);
        gsap.from(li, { y: -20, opacity: 0, duration: 0.3 });
        c.timers.push(setTimeout(() => {
          if (!c.bag.length) c.bag = gsap.utils.shuffle(CW.slice());
          const text = c.bag.pop(); c.m++;
          li.className = ''; li.innerHTML = `<b>${c.m}번째</b><span></span>`;
          D.typed(li.querySelector('span'), { text, dur: text.length * 0.035 });
          while (aiLog.children.length > 4) aiLog.lastChild.remove();
          c.busy = false;
        }, 650));
      };
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=eq]')) c.eq(); else if (e.target.closest('[data-act=send]')) c.send(); });
      c.reset();
      tl.from($('.cw-title', el), { y: 40, opacity: 0 }, 0.2)
        .from($('.cw-pane.old', el), { x: -80, opacity: 0 }, 0.4)
        .from($$('.cw-mid i', el), { scaleY: 0, duration: 0.6 }, 0.6)
        .from($('.cw-mid span', el), { opacity: 0 }, 0.8)
        .from($('.cw-pane.ai', el), { x: 80, opacity: 0 }, 0.6);
      handIn(tl, $('.cw-hand', el), 1.3);
      const s1 = D.tl().from($('.cw-shift', el), { y: 40, opacity: 0 }, 0);
      pen(s1, $('.cw-shift .strike path', el), 0.5, { dur: 0.45 });
      sweep(s1, $$('.cw-shift .hl', el), 0.9);
      return [tl, s1];
    },
    enter(el, c) {
      c.reset();
      // 처음 들어오면 양쪽을 한 번씩 눌러 보여 준다
      [[1500, c.eq], [1900, c.send], [2700, c.eq], [3400, c.send]].forEach(([ms, f]) => c.timers.push(setTimeout(f, ms)));
    },
    leave(el, c) { c.timers.forEach(clearTimeout); c.timers = []; c.busy = false; },
  });

  /* ───────── 08 다섯 가지 재료 ───────── */
  D.define('ingredients', {
    build(el) {
      const lbls = $$('.lbl', el); gsap.set(lbls, { xPercent: -50, yPercent: -50 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ig-title', el), { y: 40, opacity: 0 }, 0.1)
        .from($('.ig-def', el), { y: 30, opacity: 0 }, 0.3)
        .from($('.ig-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.4)
        .from($$('.ig-vs .row', el), { x: -40, opacity: 0, stagger: 0.2 }, 0.8);
      sweep(tl, $('.ig-def .hl', el), 0.8);
      pen(tl, $$('.ig-vs .pen path', el), 1.1, { dur: 0.4 });
      tl.from(lbls, { scale: 0, rotation: () => gsap.utils.random(-12, 12), duration: 0.45, stagger: 0.14, ease: 'back.out(2.2)' }, 1.4);
      handIn(tl, $('.ig-hand', el), 2.3);
      return [tl];
    },
  });

  /* ───────── 09 프롬프트 조리대 — 재료를 켜고 끄면 미리 써 둔 예시 답이 바뀐다 ───────── */
  const ING = ['너는 20년 경력의 마케팅 전문가야.', '신제품 텀블러를 20대 대학생에게 홍보하려고 해.', 'SNS 광고 문구를 3개 작성해줘.', '한 문구당 50자 이내로, 이모지를 사용해줘.', '표 형식으로 정리해줘.'];
  // [맥락 있음?][페르소나 있음?] → [제약 없을 때(길게), 제약 있을 때(50자 이내)]
  const COPY = {
    '00': [['지금 바로 만나 보세요. 당신의 일상을 바꿔 줄 특별한 선택이 바로 여기에 준비되어 있습니다.', '놓치면 후회할 기회입니다. 오늘 단 하루, 특별한 혜택과 함께 여러분을 찾아갑니다. 서두르세요.', '새로운 경험을 원한다면 지금이 바로 그때입니다. 망설이지 말고 오늘 바로 시작해 보세요, 후회 없을 거예요.'],
      ['지금 바로 만나 보세요, 특별한 선택', '놓치면 후회할 오늘의 혜택', '새로운 경험, 지금 시작하세요']],
    '01': [['고객은 제품이 아니라 변화를 삽니다. 이것 하나로 당신의 하루가 어떻게 달라지는지, 직접 확인해 보세요.', '첫 사용 후기가 증명합니다. 한 번 써 본 사람이 다시 찾는 데에는 이유가 있습니다. 이제 당신이 경험할 차례입니다.', '한정 수량으로 준비했습니다. 지금 신청하시면 첫 구매 고객만을 위한 특별한 혜택을 함께 드립니다.'],
      ['제품이 아니라, 달라질 하루를 드립니다', '한 번 써 본 사람은 다시 찾습니다', '한정 수량, 첫 구매 고객만의 혜택']],
    '10': [['새 학기를 맞은 대학생 여러분, 신제품 텀블러와 함께 따뜻한 음료를 하루 종일 오래오래 즐겨 보세요.', '강의실에서도 도서관에서도 쓰기 좋은 신제품 텀블러가 드디어 출시되었습니다. 지금 바로 만나 보세요.', '일회용 컵 대신 텀블러를 쓰면 환경도 지키고 나만의 스타일도 챙길 수 있어요. 대학생 여러분, 함께해요.'],
      ['새 학기, 새 텀블러로 따뜻하게', '강의실에서도 도서관에서도 함께', '일회용 컵 대신, 나만의 텀블러']],
    '11': [['9시 수업, 식어 버린 커피는 이제 그만. 마지막 강의가 끝나는 순간까지 따뜻한 텀블러가 당신 곁에 있습니다.', '과제는 쌓여도 가방은 가볍게. 한 손에 쏙 들어오는 텀블러 하나로 캠퍼스를 누비세요. 지금은 신학기 특가.', '일회용 컵 대신 고른 텀블러 하나가 당신의 취향을 말해 줍니다. 오늘부터, 가장 당신다운 한 잔을 시작하세요.'],
      ['9시 수업, 식은 커피는 이제 그만', '과제는 무겁게, 텀블러는 가볍게', '텀블러 하나가 당신 취향을 말해 줘요']],
  };
  D.KT_COPY = COPY;
  const ICO = [
    '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 11h15l-2 16H10z"/><path d="M6 11h19M11 6h9"/><path d="M23 14h3a3 3 0 0 1 0 6h-4"/></svg>',
    '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3l3 10 10 3-10 3-3 10-3-10-10-3 10-3z"/></svg>',
    '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27S4 19 4 11a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 8-12 16-12 16z"/></svg>',
  ];
  const len = (s) => [...s].length;
  D.define('kitchen', {
    build(el, c) {
      const out = $('.kt-out', el), txt = $('.kt-text', el), hand = $('.kt-hand', el), score = $('.kt-score b', el), jars = $$('.jar', el);
      c.on = [false, false, false, false, false]; c.timers = []; c.auto = [];
      const answer = () => {
        const [P, C, T, K, F] = c.on;
        if (!c.on.some(Boolean)) return '<p class="empty">아직 아무것도 묻지 않았습니다.<br>AI는 누군가 문을 두드리기 전까지 아무것도 하지 않습니다.</p>';
        if (!T) {
          let s;
          if (C) s = (P ? '마케터의 눈으로 보면 좋은 소재입니다. ' : '') + '20대 대학생 대상 텀블러 홍보군요. 광고 문구, 이벤트 기획, 홍보 채널 가운데 무엇을 도와드릴까요?';
          else if (P) s = '네, 20년 경력의 마케팅 전문가로서 돕겠습니다. 무엇을 해 드릴까요?';
          else s = `${[K && '50자 이내 · 이모지', F && '표 형식'].filter(Boolean).join(' · ')} — 규칙은 알겠습니다. 그런데 무엇을 만들어 드릴까요?`;
          return `<p class="ask">${s}</p>`;
        }
        const lines = COPY[`${C ? 1 : 0}${P ? 1 : 0}`][K ? 1 : 0];
        const lead = P ? (C ? '20년 차 마케터의 눈으로, 타깃이 멈춰 설 문구를 골랐습니다.' : '20년 차 마케터로서 써 봤습니다. 무엇을, 누구에게 파는지 알려 주시면 더 날카로워집니다.')
          : (C ? '20대 대학생을 위한 텀블러 광고 문구입니다.' : '광고 문구 3개입니다.');
        const cnt = (s) => `<span class="cnt${K ? ' ok' : ''}">${len(s)}자</span>`;
        const body = (s, i) => s + (K ? ICO[i] : '');
        if (F) return `<p class="lead">${lead}</p><table><thead><tr><th>번호</th><th>광고 문구</th><th>글자 수</th></tr></thead><tbody>${lines.map((s, i) => `<tr><td>${i + 1}</td><td>${body(s, i)}</td><td>${cnt(s)}</td></tr>`).join('')}</tbody></table>`;
        return `<p class="lead">${lead}</p><ol>${lines.map((s, i) => `<li>${body(s, i)}${cnt(s)}</li>`).join('')}</ol>`;
      };
      const note = (k) => {
        const [P, C, T] = c.on, n = c.on.filter(Boolean).length;
        if (n === 5) return '다섯 재료가 모두 들어갔다!';
        if (n === 0) return '재료를 하나씩 넣어 보세요';
        if (k == null) return '';
        const on = c.on[k];
        switch (k) {
          case 0: return on ? (T ? (C ? '전문가의 눈 — 타깃의 하루를 파고든다' : '말투는 노련해졌지만, 무엇을 파는지 모른다') : '역할은 생겼는데, 할 일이 없다') : '역할을 빼자 평범한 말투로';
          case 1: return on ? (T ? '‘20대 대학생’과 ‘텀블러’가 문구에 들어왔다' : '상황은 알았지만, 무엇을 할지 모른다') : '맥락이 빠지자 누구에게 하는 말인지 흐려졌다';
          case 2: return on ? (C || P ? '드디어 할 일이 생겼다 — 문구 3개' : '할 일은 생겼지만, 답이 평균적이고 뻔하다') : '작업이 빠지자 AI가 되묻는다';
          case 3: return on ? (T ? '50자 이내로 짧아지고, 그림 기호가 붙었다' : '규칙만으로는 쓸 것이 없다') : '제약을 풀자 문구가 길어졌다';
          default: return on ? (T ? '같은 내용이 표로 정리됐다' : '표로 만들 내용이 아직 없다') : '표가 풀려 목록으로';
        }
      };
      c.draw = (changed, anim = true) => {
        jars.forEach((j, i) => j.classList.toggle('on', c.on[i]));
        const n = c.on.filter(Boolean).length; score.textContent = n;
        txt.innerHTML = n
          ? c.on.map((v, i) => (v ? `<p class="seg" data-k="${i}"><i>${i + 1}</i><span class="hl">${ING[i]}</span></p>` : '')).join('')
          : '<p class="empty">위의 재료를 눌러 프롬프트를 조립해 보세요.</p>';
        gsap.set($$('.seg .hl', txt), { '--hl': '0%' });
        const nw = changed != null && c.on[changed] ? $(`.seg[data-k="${changed}"]`, txt) : null;
        if (nw && anim) {
          gsap.from(nw, { x: -30, opacity: 0, duration: 0.35 });
          gsap.fromTo($('.hl', nw), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, delay: 0.2, ease: 'power2.inOut' });
        }
        hand.textContent = note(changed);
        if (anim) gsap.fromTo(hand, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4 });
        c.timers.forEach(clearTimeout); c.timers = [];
        const html = answer();
        if (!anim) { out.innerHTML = html; return; }
        out.innerHTML = '<p class="think">···</p>';
        c.timers.push(setTimeout(() => {
          out.innerHTML = html;
          gsap.from(out.querySelectorAll('.lead, li, tr, .ask, .empty'), { y: 14, opacity: 0, stagger: 0.08, duration: 0.35 });
        }, 380));
      };
      c.toggle = (k) => { c.on[k] = !c.on[k]; D.sfx('flip'); c.draw(k); };
      c.stopAuto = () => { c.auto.forEach(clearTimeout); c.auto = []; };
      c.set = (all) => { c.stopAuto(); c.on = c.on.map((_, i) => (all === 'task' ? i === 2 : all)); c.draw(null, false); };
      $('.kt-jars', el).addEventListener('click', (e) => { const j = e.target.closest('.jar'); if (j) { c.stopAuto(); c.toggle(+j.dataset.k); } });
      c.set('task');

      const tl = D.tl(); kick(tl, el);
      tl.from($('.kt-title', el), { y: 40, opacity: 0 }, 0.1)
        .from($('.kt-score', el), { opacity: 0 }, 0.4)
        .from(jars, { y: 50, opacity: 0, stagger: 0.08, duration: 0.5, ease: 'back.out(1.8)', clearProps: 'transform' }, 0.3)
        .from($('.kt-prompt', el), { x: -50, opacity: 0 }, 0.7)
        .from($('.kt-answer', el), { x: 50, opacity: 0 }, 0.8)
        .from($('.kt-foot', el), { opacity: 0 }, 1.2);
      pen(tl, $('.kt-arrow path', el), 1.0, { dur: 0.4 });
      return [tl, D.tl()];
    },
    enter(el, c, o) { c.set(o && o.atEnd ? true : 'task'); },
    step(n, c, fwd) {
      if (n === 1 && fwd) {
        c.set(false);
        [2, 1, 0, 3, 4].forEach((k, i) => c.auto.push(setTimeout(() => c.toggle(k), 300 + i * 1300)));
      } else if (!fwd) c.set('task');
    },
    leave(el, c) { c.stopAuto(); c.timers.forEach(clearTimeout); c.timers = []; },
  });

  /* ───────── 10 사고의 기술 ───────── */
  D.define('thinking', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.th-rule', el), { scaleY: 0, transformOrigin: '50% 0%', duration: 1 }, 0)
        .from($('.th-l1', el), { y: 30, opacity: 0 }, 0.2);
      pen(tl, $('.th-l1 .strike path', el), 0.9, { dur: 0.5 });
      tl.from($('.th-l2', el), { y: 40, opacity: 0 }, 1.3);
      sweep(tl, $('.th-l2 .hl', el), 1.7, 0.8);
      tl.from($('.th-l3', el), { y: 30, opacity: 0 }, 2.3);
      pen(tl, $('.th-qm path', el), 2.4, { dur: 0.9 });
      tl.from($('.th-qm circle', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 3.2);
      const s1 = D.tl().from($('.th-end', el), { y: 40, opacity: 0 }, 0);
      handIn(s1, $('.th-hand', el), 0.6);
      return [tl, s1];
    },
    live(el) {
      const dw = $('.dw', el), stage = $('#stage'), t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000, idle = performance.now() - D.pointer.moved > 2500;
        let w;
        if (idle) w = 500 + 400 * Math.sin(t * 1.6);
        else {
          const r = dw.getBoundingClientRect(), s = stage.getBoundingClientRect();
          const cx = (r.left + r.width / 2 - s.left) / D.scale, cy = (r.top + r.height / 2 - s.top) / D.scale;
          const d = Math.hypot(D.pointer.x - cx, (D.pointer.y - cy) * 0.6);
          w = 100 + 800 * Math.exp(-((d / 420) ** 2));
        }
        dw.style.fontWeight = Math.round(w);
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); dw.style.fontWeight = ''; };
    },
  });

  /* ───────── 11 거대언어모델 — 다음 단어 고르기(확률은 시연용) ───────── */
  const NW = [['좋다', 0.5], ['춥다', 0.3], ['덥다', 0.2]];
  D.define('llm', {
    build(el, c) {
      const bars = $('.lm-bars', el);
      bars.innerHTML = NW.map(([w, p]) => `<li><b>${w}</b><i class="tr"><u style="width:${p * 100}%"></u></i><span>${Math.round(p * 100)}%</span></li>`).join('');
      const lis = $$('li', bars), wEl = $('.blank .w', el), tally = $('.lm-tally', el);
      c.reset = () => {
        if (c.tw) { c.tw.kill(); c.tw = null; }
        c.cnt = [0, 0, 0]; c.busy = false; wEl.innerHTML = '&nbsp;'; tally.textContent = '';
        lis.forEach((l) => l.classList.remove('hit'));
      };
      c.pick = () => {
        if (c.busy) return; c.busy = true;
        let r = Math.random(), k = 0;
        while (k < NW.length - 1 && r > NW[k][1]) { r -= NW[k][1]; k++; }
        const hops = 3 * (3 + ((Math.random() * 2) | 0)) + k, o = { h: 0 }; let shown = -1;
        c.tw = gsap.to(o, {
          h: hops, duration: 1.4, ease: 'power3.out',
          onUpdate() { const s = Math.round(o.h) % 3; if (s !== shown) { shown = s; lis.forEach((l, i) => l.classList.toggle('hit', i === s)); D.sfx('tick'); } },
          onComplete() {
            lis.forEach((l, i) => l.classList.toggle('hit', i === k)); c.cnt[k]++;
            wEl.textContent = NW[k][0]; gsap.fromTo(wEl, { y: -30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(2)' });
            tally.textContent = NW.map(([w], i) => `${w} ${c.cnt[i]}`).join(' · ');
            c.busy = false; c.tw = null;
          },
        });
      };
      $('[data-act=pick]', el).addEventListener('click', () => c.pick());
      // 트랜스포머라는 설계도 위에 지은 건물들(회사 이름은 글자로만)
      const B = [['GPT 시리즈', '오픈AI', 150, 0], ['제미나이', '구글', 118, 1], ['클로드', '앤트로픽', 138, 2], ['라마', '메타', 104, 0], ['딥시크', '중국', 126, 1]];
      let h = '<path class="gl" d="M0 172H1160"/>';
      B.forEach(([nm, mk, ht, f], i) => {
        const x = 40 + i * 228, w = 150, top = 172 - ht;
        const roof = [`M${x} ${top}L${x + w / 2} ${top - 26}L${x + w} ${top}Z`, `M${x} ${top}Q${x + w / 2} ${top - 44} ${x + w} ${top}Z`, `M${x + 22} ${top}V${top - 22}H${x + w - 22}V${top}Z`][i % 3];
        let win = '';
        for (let r = 0; r < Math.floor((ht - 24) / 30); r++) for (let k = 0; k < 3; k++) win += `<rect class="win" x="${x + 20 + k * 42}" y="${top + 16 + r * 30}" width="24" height="16"/>`;
        h += `<g class="bd"><path class="f${f}" d="${roof}"/><rect class="f${f}" x="${x}" y="${top}" width="${w}" height="${ht}"/>${win}</g><text x="${x + w / 2}" y="204">${nm}</text><text class="mk" x="${x + w / 2}" y="230">${mk}</text>`;
      });
      $('.lm-skyline', el).innerHTML = h;

      const tl = D.tl(); kick(tl, el);
      tl.from($$('.lm-letters .lt', el), { x: -60, opacity: 0, stagger: 0.15 }, 0.1)
        .from($$('.lm-letters b', el), { scale: 1.6, transformOrigin: '50% 60%', stagger: 0.15, duration: 0.5, ease: 'back.out(2)' }, 0.1)
        .from($('.lm-why', el), { y: 20, opacity: 0 }, 0.8)
        .from([$('.lm-lead', el), $('.lm-sent', el)], { y: 30, opacity: 0, stagger: 0.15 }, 0.5)
        .from(lis, { x: 20, opacity: 0, stagger: 0.1 }, 0.9)
        .from($$('.lm-bars u', el), { scaleX: 0, stagger: 0.12, duration: 0.7 }, 1.0)
        .from([$('.lm-ctl', el), $('.lm-cap', el)], { y: 20, opacity: 0, stagger: 0.1 }, 1.3);
      sweep(tl, $('.lm-why .hl', el), 1.1);
      const s1 = D.tl()
        .from($('.lm-skyline .gl', el), { opacity: 0 }, 0)
        .from($('.lm-city .bp', el), { x: -40, opacity: 0 }, 0)
        .from($$('.lm-skyline .bd', el), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.12, duration: 0.6, ease: 'back.out(1.4)' }, 0.2)
        .from($$('.lm-skyline text', el), { opacity: 0, stagger: 0.05 }, 0.6)
        .from($('.lm-gpt', el), { y: 20, opacity: 0 }, 1.0);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tw) { c.tw.kill(); c.tw = null; c.busy = false; } },
  });

  /* ───────── 12 프롬프트 엔지니어링 ───────── */
  const PE = {
    zero: { lab: '제로샷 · 예시 없이 바로 지시', body: '<p class="ph">예시 없음</p><p class="ins">“이 리뷰가 긍정적인지 부정적인지 분류해줘”</p><span class="cue">— 이 한 줄이 전부입니다</span>', say: '가장 기본적인 방식입니다. 예시 없이 바로 지시합니다.' },
    few: { lab: '퓨샷 Few-shot · 몇 개의 예시를 먼저 보여 주기', body: '<div class="ex"><small>예시 1</small>이건 긍정 리뷰야: ‘정말 맛있었어요.’</div><div class="ex"><small>예시 2</small>이건 부정 리뷰야: ‘다시는 안 갈 거예요.’</div><p class="ins">그러면 이 리뷰는? ‘가격 대비 괜찮았습니다.’</p>', say: '예시를 보여 주면 AI가 <span class="hl">패턴을 파악해</span> 더 정확한 결과를 냅니다.' },
    cot: { lab: '사고의 사슬 Chain of Thought · CoT', body: '<p class="ph">(복잡한 수학 문제나 논리 추론 문제)</p><p class="ins"><span class="hl">단계별로 생각해봐(Step by Step)</span></p><span class="cue">— 이 한마디를 덧붙이는 것만으로</span>', say: 'AI의 추론 능력이 크게 향상됩니다. 중간 과정을 하나씩 풀어 가도록 유도하면 <span class="hl">최종 답의 정확도</span>가 눈에 띄게 올라갑니다.' },
  };
  const AI = '<circle class="fs" cx="340" cy="150" r="54"/><text x="340" y="158" text-anchor="middle">AI</text>';
  const DIA = {
    zero: `<text class="m" x="20" y="84">예시 0개</text><rect x="20" y="105" width="160" height="90" rx="10"/><text x="100" y="158" text-anchor="middle">지시</text><path class="hot" d="M190 150H270M254 136L272 150L254 164"/>${AI}`,
    few: `<text class="m" x="20" y="26">예시 2개 + 질문</text><rect x="20" y="40" width="130" height="64" rx="8"/><text x="85" y="80" text-anchor="middle">긍정</text><rect x="20" y="120" width="130" height="64" rx="8"/><text x="85" y="160" text-anchor="middle">부정</text><rect class="hot" x="20" y="200" width="130" height="64" rx="8"/><text x="85" y="240" text-anchor="middle">?</text><path d="M158 72C210 80 240 120 276 142M158 152H278M158 232C210 224 240 180 276 158"/><path class="hot" d="M262 138L282 150L264 166"/>${AI}`,
    cot: '<text class="m" x="20" y="26">중간 과정을 하나씩</text><path d="M20 280H100V220H180V160H260V100H340V54H410"/><circle class="fl" cx="100" cy="220" r="12"/><circle class="fl" cx="180" cy="160" r="12"/><circle class="fl" cx="260" cy="100" r="12"/><circle class="fl" cx="340" cy="54" r="12"/><text class="m" x="100" y="258" text-anchor="middle">1</text><text class="m" x="180" y="198" text-anchor="middle">2</text><text class="m" x="260" y="138" text-anchor="middle">3</text><text x="380" y="98" text-anchor="middle">답</text>',
  };
  D.define('engineering', {
    build(el, c) {
      const tabs = $$('.tab', el), lab = $('.pe-lab', el), body = $('.pe-body', el), say = $('.pe-say', el), dia = $('.pe-dia', el);
      c.set = (m, anim = true) => {
        c.mode = m; tabs.forEach((t) => t.classList.toggle('on', t.dataset.t === m));
        lab.textContent = PE[m].lab; body.innerHTML = PE[m].body; say.innerHTML = PE[m].say; dia.innerHTML = DIA[m];
        if (!anim) return;
        D.sfx('flip');
        gsap.from(body.children, { y: 20, opacity: 0, stagger: 0.12, duration: 0.4 });
        gsap.from(say, { opacity: 0, duration: 0.4, delay: 0.2 });
        const t2 = gsap.timeline();
        pen(t2, $$('path, rect, circle', dia), 0, { dur: 0.5, stagger: 0.05 });
        t2.from($$('text', dia), { opacity: 0, stagger: 0.04, duration: 0.3 }, 0.3);
        sweep(t2, [...$$('.hl', body), ...$$('.hl', say)], 0.5);
      };
      $('.pe-tabs', el).addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t && t.dataset.t !== c.mode) c.set(t.dataset.t); });
      c.set('zero', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pe-title', el), { y: 40, opacity: 0 }, 0.1)
        .from(tabs, { x: -50, opacity: 0, stagger: 0.12, clearProps: 'transform' }, 0.3)
        .from($('.pe-card', el), { y: 50, opacity: 0 }, 0.6)
        .from($('.pe-side', el), { opacity: 0, x: 40 }, 0.8);
      const s1 = D.tl().from($$('.pe-chain > span', el), { y: 24, opacity: 0, stagger: 0.35 }, 0);
      pen(s1, $$('.pe-chain .pen path', el), 0.3, { dur: 0.35, stagger: 0.35 });
      sweep(s1, $('.pe-chain .hl', el), 1.1);
      return [tl, s1];
    },
    enter(el, c) { c.set('zero', false); },
  });

  /* ───────── 13 벤지오 ① 겨울 ───────── */
  D.define('bengio', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bg-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.4, ease: 'power3.inOut' }, 0.1)
        .from($('.bg-print img', el), { scale: 1.15, duration: 2.6, ease: 'power2.out' }, 0.1)
        .from($('.bg-name', el), { y: 60, opacity: 0, duration: 0.9 }, 0.3)
        .from($('.bg-en', el), { opacity: 0, x: -20 }, 0.8)
        .from($$('.bg-tl li', el), { x: 40, opacity: 0, stagger: 0.25 }, 1.0);
      handIn(tl, $('.bg-hand', el), 2.2);
      pen(tl, $('.bg-arrow path', el), 2.3, { dur: 0.5 });
      const s1 = D.tl().from($('.bg-trio', el), { y: -60, opacity: 0, ease: 'back.out(1.4)' }, 0);
      pen(s1, $('.bg-trio .ln', el), 0.4, { dur: 0.8 });
      s1.from($$('.bg-trio circle', el), { scale: 0, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.35, ease: 'back.out(3)' }, 0.5)
        .from($$('.bg-trio .n', el), { opacity: 0, stagger: 0.1 }, 0.8);
      return [tl, s1];
    },
    live(el) {
      // 창밖 눈: 삽화의 유리창 안쪽에만 내린다
      const cv = $('.bg-snow', el), g = cv.getContext('2d'), X = 1514, Y = 160, Wd = 324, Ht = 436;
      const fl = Array.from({ length: 70 }, () => ({ x: X + Math.random() * Wd, y: Y + Math.random() * Ht, r: 1.5 + Math.random() * 2.5, v: 0.4 + Math.random() * 0.8, p: Math.random() * 6 }));
      const tick = () => {
        g.clearRect(X - 10, Y - 10, Wd + 20, Ht + 20);
        g.save(); g.beginPath(); g.rect(X, Y, Wd, Ht); g.clip(); g.fillStyle = '#fff';
        fl.forEach((f) => {
          f.y += f.v; f.p += 0.02; f.x += Math.sin(f.p) * 0.35;
          if (f.y > Y + Ht) { f.y = Y - 4; f.x = X + Math.random() * Wd; }
          g.beginPath(); g.arc(f.x, f.y, f.r, 0, Math.PI * 2); g.fill();
        });
        g.restore();
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); g.clearRect(0, 0, 1920, 1080); };
    },
  });

  /* ───────── 14 벤지오 ② 족적 — 씨앗을 누르면 이어진 것이 그려진다 ───────── */
  const AXY = 580, ROW = 460, X = (yr) => 80 + (yr - 2004) * 76;
  const LG = [
    { x: X(2006), yr: 2006, t: '깊게 쌓아도 무너지지 않는 학습', s: '힌튼과 거의 같은 시기', lw: 300, card: [250, 110, 360, '두 번째 AI 겨울을 끝내다', '신경망을 깊게 쌓아도 학습이 무너지지 않는 방법을 제시했습니다.'] },
    { x: 760, yr: 2014, t: '바다나우 어텐션', s: '제자와 함께 발표', lw: 190, card: [610, 8, 400, '<i>2017</i> 트랜스포머의 핵심 토대', '3년 뒤 구글이 발표한 〈Attention Is All You Need〉 — 7장에서 다룬 그 논문'], to: X(2017) },
    { x: 960, yr: 2014, t: 'GAN', s: '제자 이안 굿펠로우와', lw: 190, card: [1110, 236, 360, '이미지 생성 AI의 뿌리', '가짜 이미지를 생성하는 기술. 훗날 미드저니 같은 이미지 생성 AI로 이어집니다.'] },
  ];
  const MILE = [{ x: X(2018), yr: 2018, t: '튜링상 공동 수상', s: '힌튼, 르쿤과 함께', lw: 170 }, { x: X(2023), yr: 2023, t: 'BBC 인터뷰', s: '기술의 위험성을 경고', lw: 210 }];
  D.define('legacy', {
    build(el, c) {
      const svg = $('.lg-svg', el), box = $('.lg-graph', el), hint = $('.lg-hint', el);
      const years = [2006, 2014, 2017, 2018, 2023];
      let h = `<rect class="wb" x="0" y="0" width="${X(2006)}" height="${AXY}"/><text class="wt" x="16" y="34">AI 겨울</text>`;
      h += `<path class="ax" d="M0 ${AXY}H1680"/>`;
      years.forEach((y) => { h += `<path class="tk" d="M${X(y)} ${AXY - 10}V${AXY + 10}"/><text class="yr" x="${X(y)}" y="${AXY + 44}">${y}</text>`; });
      h += `<path class="row" d="M${X(2006)} ${ROW}H${X(2023)}"/>`;
      [...LG, ...MILE].forEach((s) => { h += `<path class="drop" d="M${s.x} ${ROW + 18}L${X(s.yr)} ${AXY - 12}"/>`; });
      LG.forEach((s, k) => {
        const [cx, cy, cw] = s.card, ax = Math.max(cx + 30, Math.min(cx + cw - 30, s.x + (k === 2 ? 160 : 40)));
        h += `<path class="link" data-k="${k}" d="M${s.x} ${ROW - 18}C${s.x} ${ROW - 120} ${ax} ${cy + 220} ${ax} ${cy + 128}"/>`;
        if (s.to) h += `<path class="link d" data-k="${k}" d="M${cx + cw - 40} ${cy + 128}L${s.to} ${AXY - 12}"/>`;
      });
      MILE.forEach((m) => { h += `<circle class="mile" cx="${m.x}" cy="${ROW}" r="11" style="fill:var(--ink)"/>`; });
      LG.forEach((s, k) => { h += `<g class="lg-seed" data-k="${k}"><circle class="r" cx="${s.x}" cy="${ROW}" r="17"/><circle class="c" cx="${s.x}" cy="${ROW}" r="17"/></g>`; });
      svg.innerHTML = h;
      [...LG, ...MILE].forEach((s) => {
        const d = document.createElement('div'); d.className = 'lg-lab';
        d.style.cssText = `left:${s.x}px;top:${ROW + 28}px;width:${s.lw}px`; d.innerHTML = `<b>${s.t}</b><span>${s.s}</span>`; box.appendChild(d);
      });
      c.seeds = LG.map((s, k) => {
        const [cx, cy, cw, ttl, p] = s.card, card = document.createElement('div');
        card.className = 'lg-card'; card.style.cssText = `left:${cx}px;top:${cy}px;width:${cw}px`; card.innerHTML = `<div class="ct"><b>${ttl}</b><p>${p}</p></div><div class="gh mono">?</div>`; box.appendChild(card);
        const links = $$(`.link[data-k="${k}"]`, svg);
        links.forEach((l) => { const L = l.getTotalLength(); l.style.strokeDasharray = l.classList.contains('d') ? '3 9' : L; l.dataset.len = L; });
        return { g: $(`.lg-seed[data-k="${k}"]`, svg), card, ct: $('.ct', card), gh: $('.gh', card), links, on: false };
      });
      const solid = (s) => s.links.filter((l) => !l.classList.contains('d'));
      const dotted = (s) => s.links.filter((l) => l.classList.contains('d'));
      c.open = (k, on, anim = true) => {
        const s = c.seeds[k]; if (s.on === on && anim) return; s.on = on;
        s.g.classList.toggle('open', on);
        gsap.killTweensOf([s.ct, s.gh, ...s.links]);
        s.card.classList.toggle('open', on);
        if (on) {
          gsap.fromTo(solid(s), { strokeDashoffset: (i, l) => +l.dataset.len }, { strokeDashoffset: 0, duration: anim ? 0.6 : 0, ease: 'power2.inOut' });
          gsap.fromTo(dotted(s), { opacity: 0 }, { opacity: 1, duration: anim ? 0.5 : 0, delay: anim ? 0.8 : 0 });
          gsap.to(s.gh, { opacity: 0, duration: anim ? 0.2 : 0, delay: anim ? 0.4 : 0 });
          gsap.fromTo(s.ct, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: anim ? 0.45 : 0, delay: anim ? 0.5 : 0, ease: 'back.out(2)' });
          if (anim) D.sfx('flip');
        } else {
          gsap.set(solid(s), { strokeDashoffset: (i, l) => +l.dataset.len }); gsap.set(dotted(s), { opacity: 0 }); gsap.set(s.ct, { opacity: 0 }); gsap.set(s.gh, { opacity: 1 });
        }
        const n = c.seeds.filter((x) => x.on).length;
        hint.textContent = n === 3 ? '세 갈래 모두, 오늘 우리가 쓰는 AI로 이어집니다' : '주황 점을 눌러 이어진 것을 따라가 보세요';
      };
      c.timers = [];
      c.closeAll = () => { c.timers.forEach(clearTimeout); c.timers = []; c.seeds.forEach((s, k) => { s.on = true; c.open(k, false, false); }); };
      svg.addEventListener('click', (e) => { const g = e.target.closest('.lg-seed'); if (g) { const k = +g.dataset.k; c.open(k, !c.seeds[k].on); } });
      c.closeAll();

      const tl = D.tl(); kick(tl, el);
      tl.from($('.lg-title', el), { y: 30, opacity: 0 }, 0.1);
      sweep(tl, $('.lg-title .hl', el), 0.5);
      pen(tl, $('.lg-svg .ax', el), 0.4, { dur: 0.9 });
      tl.from($$('.lg-svg .tk, .lg-svg .yr, .lg-svg .wb, .lg-svg .wt', el), { opacity: 0, stagger: 0.04 }, 0.8)
        .from($$('.lg-svg .drop, .lg-svg .row', el), { opacity: 0 }, 1.1)
        .from($$('.lg-seed, .lg-svg .mile', el), { scale: 0, transformOrigin: '50% 50%', stagger: 0.1, duration: 0.4, ease: 'back.out(3)' }, 1.2)
        .from($$('.lg-lab', el), { opacity: 0, y: 10, stagger: 0.08 }, 1.4)
        .from($$('.lg-card', el), { opacity: 0, scale: 0.9, stagger: 0.12, duration: 0.4 }, 1.6)
        .from([hint, $('.lg-cap', el)], { opacity: 0 }, 1.8);
      return [tl, D.tl()];
    },
    enter(el, c, o) { c.closeAll(); if (o && o.atEnd) c.seeds.forEach((s, k) => c.open(k, true, false)); },
    step(n, c, fwd) {
      if (n === 1 && fwd) c.seeds.forEach((s, k) => c.timers.push(setTimeout(() => c.open(k, true), 200 + k * 700)));
      else if (!fwd) c.closeAll();
    },
    leave(el, c) { c.timers.forEach(clearTimeout); c.timers = []; },
  });

  /* ───────── 15 벤지오 ③ 파수꾼 ───────── */
  D.define('watch', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wt-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.3, ease: 'power3.inOut' }, 0.1)
        .from($('.wt-print img', el), { scale: 1.15, duration: 2.4, ease: 'power2.out' }, 0.1)
        .from($('.wt-glow', el), { opacity: 0, scale: 0.4, duration: 1.2 }, 1.0)
        .from($('.wt-src', el), { opacity: 0, x: -20 }, 0.5)
        .add(D.typed($('.wt-quote', el), { dur: 1.2 }), 0.7)
        .from($('.wt-body', el), { y: 30, opacity: 0 }, 1.8)
        .from($('.wt-now', el), { y: 30, opacity: 0 }, 2.1);
      sweep(tl, $('.wt-body .hl', el), 2.2);
      const s1 = D.tl().from($('.wt-end', el), { y: 60, opacity: 0, ease: 'back.out(1.3)' }, 0);
      sweep(s1, $('.wt-end .hl', el), 0.5);
      return [tl, s1];
    },
  });

  /* ───────── 16 당신의 첫 문장 ───────── */
  const SAY = [
    '역할부터 주는 쪽이군요. “너는 20년 경력의 마케팅 전문가야” — 잠든 지능을 깨우는 첫 단추입니다.',
    '배경과 목적을 먼저 건네면, AI는 가장 평균적이고 뻔한 대답 대신 당신의 상황에 맞는 좁은 길을 찾기 시작합니다.',
    '무엇을 해야 하는지가 빠지면 AI는 되묻기만 합니다. 가장 기본이 되는 재료를 고르셨네요.',
    '지켜야 할 규칙을 먼저 정하는 쪽. “한 문구당 50자 이내로” 같은 한 줄이 답의 모양을 깎아 냅니다.',
    '어떤 모양으로 받고 싶은지부터 알려 주는 쪽. “표 형식으로 정리해줘” 한마디면 받자마자 쓸 수 있습니다.',
  ];
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.6 }); D.sfx('flip');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.9 }, 0.2)
        .from($('.en-ask', el), { y: 30, opacity: 0 }, 0.7)
        .from(vbs, { y: 80, opacity: 0, stagger: 0.08, duration: 0.6, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }, 0.9);
      const s1 = D.tl()
        .from($$('.recap .note', el), { y: 300, opacity: 0, stagger: 0.14, duration: 0.8, ease: 'back.out(1.1)' }, 0)
        .from($('.next-note', el), { x: 600, opacity: 0, duration: 0.8, ease: 'power4.out' }, 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
