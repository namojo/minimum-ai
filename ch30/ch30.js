/* 30장 「연구 노트」 — 왕좌를 지키는 자 : 오픈AI는 어떻게 1등을 유지하는가
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  /** 트랙 위 손잡이 끌기(pointer capture). f: 0~1 */
  const slider = (track, onF) => {
    let drag = false;
    const at = (e) => { const r = track.getBoundingClientRect(); onF(D.clamp((e.clientX - r.left) / r.width, 0, 1), e); };
    track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
    track.addEventListener('pointermove', (e) => { if (drag) at(e); });
    const up = () => { drag = false; };
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
  };

  /* ═════════ 알고리즘(node 에서도 검증한다: qa/ch30_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 02 — 예상 기간 손잡이: 0~1 을 1일~10년(3650일) 로그 눈금으로 */
  ALG.SPAN = 3650;
  ALG.REAL = 60;                      // 책: ‘두 달 만에 1억 명’ → 단순 계산을 위해 60일로 본다
  ALG.daysAt = (f) => Math.pow(10, f * Math.log10(ALG.SPAN));
  ALG.fAt = (d) => Math.log10(d) / Math.log10(ALG.SPAN);
  ALG.fmtDays = (d) => {
    d = Math.max(1, Math.round(d));
    if (d < 7) return `${d}일`;
    if (d < 28) return `약 ${Math.round(d / 7)}주`;
    if (d < 335) return `약 ${Math.max(1, Math.round(d / 30.4))}개월`;
    const y = Math.max(1, Math.round((d / 365) * 2) / 2);
    return Number.isInteger(y) ? `약 ${y}년` : `약 ${Math.floor(y)}년 반`;
  };
  ALG.verdict = (d) => {
    const r = d / ALG.REAL;
    if (r >= 0.8 && r <= 1.25) return { k: 0, r };
    return r > 1 ? { k: 1, r } : { k: -1, r: 1 / r };
  };
  /* 05·06 — ‘작은 소수로 차례로 나눠 보기’. budget: 한 수에 나눗셈을 몇 번까지 해 볼지 */
  ALG.PR = (() => { const a = []; for (let n = 2; n < 200; n++) if (a.every((p) => n % p)) a.push(n); return a; })();
  ALG.isPrime = (n) => { if (n < 2) return false; for (let p = 2; p * p <= n; p++) if (n % p === 0) return false; return true; };
  ALG.judge = (n, budget = Infinity) => {
    const tried = [];
    for (const p of ALG.PR) {
      if (p * p > n) return { v: 1, sure: true, steps: tried.length, tried, stop: p };
      if (tried.length >= budget) return { v: 1, sure: false, steps: tried.length, tried };
      tried.push(p);
      if (n % p === 0) return { v: 0, sure: true, steps: tried.length, tried, f: p, q: n / p };
    }
    return { v: 1, sure: false, steps: tried.length, tried };
  };
  ALG.QUIZ = [91, 97, 1001, 2047];
  /* 소수 10개 + 합성수 10개(가장 작은 약수가 7, 11, 13 … 41 로 고르게 퍼지도록) */
  ALG.SET = [1009, 1001, 1103, 1111, 1213, 1261, 1301, 1003, 1433, 1007, 1607, 2047, 1801, 2059, 1913, 1147, 2003, 1591, 2069, 1763];
  ALG.exam = (b) => {
    const items = ALG.SET.map((n) => { const r = ALG.judge(n, b); return { ...r, n, ok: (r.v === 1) === ALG.isPrime(n) }; });
    return { items, ok: items.filter((x) => x.ok).length, sure: items.filter((x) => x.sure).length, steps: items.reduce((s, x) => s + x.steps, 0) };
  };
  ALG.MAXB = Math.max(...ALG.SET.map((n) => ALG.judge(n).steps));
  ALG.curve = () => Array.from({ length: ALG.MAXB + 1 }, (_, b) => ALG.exam(b));
  /* 09 — 넣은 일 n 개가 서로 한 번씩 이어진다고 보면 흐름은 n(n−1)/2 */
  ALG.links = (n) => (n * (n - 1)) / 2;
  /* 13 — 770명 중 서명한 700명(순서는 시연용 무작위) */
  ALG.signOrder = (seed = 2311) => {
    const r = ALG.rng(seed), a = Array.from({ length: 770 }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, 700);
  };
  D.ch30 = ALG;
  if (typeof document === 'undefined' || !document.querySelector) return;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const crown = $('.cv-crown', el), title = $('.cv-title', el);
      c.place = () => {
        const em = $('em', title); if (!em) return;
        c.cx = title.offsetLeft + em.offsetLeft + em.offsetWidth / 2; c.cy = title.offsetTop + em.offsetTop + 6;
        gsap.set(crown, { left: c.cx - 66, top: c.cy - 80 });
      };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed(title, { dur: 1.6 }), 0.5)
        .call(c.place, null, 2.15);
      pen(tl, $$('.cv-crown path', el), 2.2, { duration: 0.7, stagger: 0.2 });
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6)
        .from($('.cv-hand', el), { opacity: 0, x: -20, duration: 0.5 }, 3.0);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    enter(el, c, { atEnd }) { if (atEnd) c.place(); },
    live(el, c) {
      const img = $('.cv-print img', el), crown = $('.cv-crown', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const qr = gsap.quickTo(crown, 'rotation', { duration: 0.5, ease: 'power3' });
      let hop = null, last = 0;
      const tick = () => {
        qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02);
        if (c.cx === undefined) return;
        const dx = D.pointer.x - c.cx, dy = D.pointer.y - (c.cy - 40), near = Math.hypot(dx, dy) < 120, now = performance.now();
        qr(near ? D.clamp(dx / 6, -16, 16) : 0);
        if (near && now - last > 900 && !hop) {
          last = now; D.sfx('tick');
          hop = gsap.timeline({ onComplete() { hop = null; } })
            .to(crown, { y: -46, duration: 0.28, ease: 'power2.out' }).to(crown, { y: 0, duration: 0.5, ease: 'bounce.out' });
        }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); if (hop) hop.kill(); hop = null; gsap.set(crown, { y: 0, rotation: 0 }); };
    },
  });

  /* ═════════ 02 5일, 두 달 ═════════ */
  D.define('rush', {
    build(el, c) {
      const grid = $('.ru-grid', el), track = $('.ru-track', el), knob = $('.ru-knob', el), fill = $('.ru-fill', el), mine = $('.ru-mine b', el);
      const verdict = $('.ru-verdict', el), cnt = $('.ru-cnt', el), btn = $('[data-act=reveal]', el), TW = 820;
      grid.innerHTML = '<i></i>'.repeat(100);
      const cells = $$('i', grid);
      $$('.ru-ticks span', el).forEach((s, i) => { s.style.left = (ALG.fAt([1, 7, 30, 365, 3650][i]) * 100).toFixed(2) + '%'; });
      const real = document.createElement('i'); real.className = 'ru-real'; real.style.left = (ALG.fAt(ALG.REAL) * 100).toFixed(2) + '%';
      real.innerHTML = '<b>실제 · 두 달</b>'; track.appendChild(real);
      c.setF = (f) => {
        c.f = f; gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f });
        mine.textContent = ALG.fmtDays(ALG.daysAt(f));
      };
      slider(track, (f) => { if (c.done) return; c.setF(f); });
      const facts = $$('.ru-f', el);
      c.reset = () => {
        if (c.rv) c.rv.kill(); c.rv = null; c.done = false;
        c.setF(ALG.fAt(365));
        cells.forEach((x) => x.classList.remove('on', 'first'));
        facts.forEach((f) => { const b = $('b', f); b.textContent = '?'; b.classList.add('q'); }); gsap.set(real, { autoAlpha: 0 });
        verdict.innerHTML = ''; cnt.textContent = '0명'; btn.disabled = false; track.classList.remove('lock');
      };
      c.reveal = (instant) => {
        if (c.done) return; c.done = true; btn.disabled = true; track.classList.add('lock');
        const d = ALG.daysAt(c.f), v = ALG.verdict(d), x = v.r.toFixed(1).replace('.0', '');
        const say = v.k === 0 ? `내 예상 <b>${ALG.fmtDays(d)}</b> — 거의 맞혔습니다.`
          : v.k > 0 ? `내 예상 <b>${ALG.fmtDays(d)}</b> — 실제는 그보다 <b>약 ${x}배</b> 빨랐습니다.`
            : `내 예상 <b>${ALG.fmtDays(d)}</b> — 실제는 그보다 <b>약 ${x}배</b> 더 걸렸지만, 그래도 단 두 달입니다.`;
        const tl = gsap.timeline({ onComplete() { c.rv = null; } }); c.rv = tl;
        tl.to(real, { autoAlpha: 1, duration: 0.3 }, 0)
          .call(() => { const b = $('b', facts[0]); b.textContent = '5'; b.classList.remove('q'); }, null, 0.1)
          .fromTo($('b', facts[0]), { scale: 1.6 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)' }, 0.1)
          .call(() => { cells[0].classList.add('first'); cnt.textContent = '100만 명'; D.sfx('key'); }, null, 0.4)
          .call(() => { const b = $('b', facts[1]); b.textContent = '2'; b.classList.remove('q'); }, null, 1.0)
          .fromTo($('b', facts[1]), { scale: 1.6 }, { scale: 1, duration: 0.5, ease: 'back.out(2.4)' }, 1.0);
        const o = { k: 1 };
        tl.to(o, { k: 100, duration: 1.3, ease: 'power2.in', onUpdate() { const k = Math.round(o.k); for (let i = 1; i < 100; i++) cells[i].classList.toggle('on', i < k); } }, 1.1)
          .call(() => { cnt.textContent = '1억 명'; D.sfx('bell'); verdict.innerHTML = say + ' <span class="dim">(두 달은 약 60일로 계산)</span>'; }, null, 2.45);
        if (instant) tl.progress(1);
      };
      btn.addEventListener('click', () => c.reveal());
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ru-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ru-guess', el), { y: 30, opacity: 0, duration: 0.6 }, 0.5)
        .from(cells, { scale: 0, opacity: 0, duration: 0.25, stagger: { each: 0.006, from: 'start' }, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.4)
        .from($('.ru-cap', el), { opacity: 0, duration: 0.5 }, 1.1)
        .from(facts, { opacity: 0, y: 24, stagger: 0.12, duration: 0.5 }, 0.9);
      const s1 = D.tl();
      s1.to($('.ru-guess', el), { autoAlpha: 0, y: -20, duration: 0.35 }, 0)
        .fromTo($('.ru-note', el), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'back.out(1.8)' }, 0.25)
        .from($('.ru-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8);
      hl(s1, $('.ru-note .hl', el), 0.7, { duration: 0.8 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.reset(); if (atEnd) c.reveal(true); },
    step(n, c, fwd) { if (n >= 1 && fwd) c.reveal(); },
    leave(el, c) { if (c.rv) c.rv.progress(1); },
  });

  /* ═════════ 03 비영리에서 영리로 ═════════ */
  D.define('found', {
    build(el, c) {
      const run = $('.fo-line .run', el), yrs = $$('.fo-line .yr', el), st = $$('.fo-st', el);
      const F = [(160 - 20) / 1640, (840 - 20) / 1640, (1520 - 20) / 1640];
      c.set = (n) => {
        yrs.forEach((y, i) => y.classList.toggle('on', i <= n));
        st.forEach((s, i) => s.classList.toggle('past', i < n));
      };
      gsap.set(run, { strokeDashoffset: 1 });
      gsap.set(st, { autoAlpha: 0 });
      const stamp = (tl, i, at) => {
        tl.to(st[i], { autoAlpha: 1, duration: 0.01 }, at)
          .from(st[i], { scale: 1.8, rotation: -14, duration: 0.35, ease: 'power3.in' }, at)
          .call(() => D.sfx('thud'), null, at + 0.34);
        pen(tl, $('path', st[i]), at + 0.3, { duration: 0.5 });
      };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fo-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fo-ill', el), { opacity: 0, x: 60, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($('.fo-line .base', el), { opacity: 0, duration: 0.5 }, 0.5)
        .from(yrs, { opacity: 0, y: 14, stagger: 0.12, duration: 0.4 }, 0.6)
        .to(run, { strokeDashoffset: 1 - F[0], duration: 0.5 }, 0.9);
      tap(tl, $('.fo-c.c0', el), 1.0); hl(tl, $('.fo-c.c0 .hl', el), 1.4);
      tap(tl, $('.fo-card', el), 1.3);
      stamp(tl, 0, 1.8);
      const s1 = D.tl();
      s1.to(run, { strokeDashoffset: 1 - F[1], duration: 0.8, ease: 'power2.inOut' }, 0);
      tap(s1, $('.fo-c.c1', el), 0.6); stamp(s1, 1, 0.9);
      const s2 = D.tl();
      s2.to(run, { strokeDashoffset: 1 - F[2], duration: 0.8, ease: 'power2.inOut' }, 0);
      tap(s2, $('.fo-c.c2', el), 0.6); stamp(s2, 2, 0.9);
      tap(s2, $('.fo-why', el), 1.5, { rotation: 4 }); hl(s2, $('.fo-why .hl', el), 1.9, { duration: 0.8 });
      return [tl, s1, s2];
    },
    enter(el, c, { atEnd }) { c.set(atEnd ? 2 : 0); },
    step(n, c) { c.set(n); },
  });

  /* ═════════ 04 앵무새에서 추론으로 ═════════ */
  D.define('parrot', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pa-ill', el), { x: -80, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.1)
        .add(D.typed($('.pa-title', el), { dur: 1.3 }), 0.3)
        .from($('.pa-lead', el), { y: 24, opacity: 0, duration: 0.6 }, 1.4);
      pen(tl, $('.pa-axis .ax', el), 1.6, { duration: 0.9 });
      tl.from($('.pa-axis .ar', el), { opacity: 0, duration: 0.3 }, 2.3)
        .from($$('.pa-axis .end', el), { opacity: 0, duration: 0.4, stagger: 0.15 }, 2.0)
        .from($('.pa-axis .m0', el), { attr: { r: 0 }, duration: 0.4, ease: 'back.out(3)' }, 2.2);
      tap(tl, $('.pa-mk.k0', el), 2.4); hl(tl, $('.pa-mk.k0 .hl', el), 2.8);
      const s1 = D.tl();
      pen(s1, $('.pa-axis .gap', el), 0, { duration: 0.7 });
      s1.from($('.pa-axis .m1', el), { attr: { r: 0 }, duration: 0.45, ease: 'back.out(3)' }, 0.6);
      tap(s1, $('.pa-mk.k1', el), 0.7); hl(s1, $('.pa-mk.k1 .hl', el), 1.1);
      s1.from($('.pa-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.2);
      return [tl, s1];
    },
  });

  /* ═════════ 05 2초 직관 시험 ═════════ */
  D.define('gut', {
    build(el, c) {
      const box = $('.gu-box', el), num = $('.gu-n', el), stB = $('.gu-st b', el), fg = $('.gu-clock .fg', el), rows = $('.gu-rows', el), score = $('.gu-score', el);
      const bs = $$('.gu-b', el), go = $('[data-act=start]', el);
      const NAME = (v) => (v === 1 ? '소수' : v === 0 ? '아님' : '시간 초과');
      c.kill = () => { if (c.clk) c.clk.kill(); c.clk = null; if (c.dc) c.dc.kill(); c.dc = null; if (c.wb) c.wb.kill(); c.wb = null; };
      c.idle = () => {
        c.kill(); c.i = 0; c.ans = [];
        box.className = 'gu-box idle'; num.textContent = '?'; stB.textContent = '0'; gsap.set(fg, { strokeDashoffset: 0 });
        go.textContent = '시작 · 2초씩 4문제'; bs.forEach((b) => { b.disabled = false; b.classList.remove('pick'); });
        rows.innerHTML = '<li class="wait">네 문제를 다 풀면, 같은 수를 o1처럼 화이트보드에 적어 가며 풀어 봅니다.</li>'; score.innerHTML = '';
      };
      const ask = () => {
        if (c.i >= ALG.QUIZ.length) { finish(); return; }
        const n = ALG.QUIZ[c.i];
        stB.textContent = c.i + 1; bs.forEach((b) => { b.disabled = false; b.classList.remove('pick'); });
        num.textContent = n; gsap.fromTo(num, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(2.5)' });
        D.sfx('flip');
        c.clk = gsap.fromTo(fg, { strokeDashoffset: 0 }, { strokeDashoffset: 1, duration: 2, ease: 'none', onComplete: () => answer(null) });
      };
      const answer = (a) => {
        if (c.i >= ALG.QUIZ.length || c.ans.length > c.i) return;
        if (c.clk) c.clk.kill(); c.clk = null;
        c.ans.push(a);
        bs.forEach((b) => { b.disabled = true; b.classList.toggle('pick', a !== null && +b.dataset.a === a); });
        D.sfx(a === null ? 'thud' : 'key');
        c.dc = gsap.delayedCall(0.5, () => { c.i++; ask(); });
      };
      const finish = () => {
        box.className = 'gu-box done'; num.textContent = '끝'; go.textContent = '다시 하기';
        let right = 0, steps = 0;
        rows.innerHTML = ALG.QUIZ.map((n, k) => {
          const r = ALG.judge(n), truth = r.v, mine = c.ans[k], ok = mine === truth; if (ok) right++; steps += r.steps;
          const tr = r.tried.map((p) => (r.v === 0 && p === r.f ? `<span class="y">÷${p} ✓</span>` : `÷${p}`)).join(' ') + (r.v === 1 ? ` → ${r.stop}×${r.stop} > ${n}` : '');
          const res = r.v === 0 ? `${r.f} × ${r.q} · 합성수` : '소수';
          return `<li><b>${n}</b><span class="tr">${tr}</span><span class="rs${ok ? '' : ' bad'}">${res}<small>${r.steps}단계 · 내 직감 ${NAME(mine)} ${ok ? '○' : '×'}</small></span></li>`;
        }).join('');
        score.innerHTML = `직감 <b>${right} / 4</b> · 화이트보드 <b>4 / 4</b> — 대신 <b>${steps}단계</b>를 적어야 했습니다.`;
        c.wb = gsap.from($$('li', rows), { opacity: 0, x: 30, stagger: 0.22, duration: 0.4 });
        D.sfx(right === 4 ? 'bell' : 'lamp');
      };
      bs.forEach((b) => b.addEventListener('click', () => answer(+b.dataset.a)));
      go.addEventListener('click', () => { c.idle(); box.className = 'gu-box run'; ask(); });
      c.idle();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gu-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gu-def', el), { y: 20, opacity: 0, duration: 0.5 }, 0.4)
        .from(box, { y: 40, opacity: 0, duration: 0.6 }, 0.5)
        .from($('.gu-wb', el), { x: 60, opacity: 0, duration: 0.6 }, 0.8)
        .from($$('.gu-m', el), { y: -20, opacity: 0, stagger: 0.15, duration: 0.5 }, 0.9)
        .from($('.gu-src', el), { opacity: 0, duration: 0.5 }, 1.3);
      hl(tl, $('.gu-def .hl', el), 0.9);
      hl(tl, $$('.gu-m .hl', el), 1.3, { stagger: 0.25 });
      return [tl];
    },
    enter(el, c) { c.idle(); },
    leave(el, c) { c.kill(); },
    key(e, c) {
      if (!c.el) c.el = $('#gut');
      const box = $('.gu-box', c.el);
      if (!box.classList.contains('run')) return false;
      if (e.key === 'y' || e.key === 'Y' || e.key === '1') { $('.gu-b[data-a="1"]', c.el).click(); return true; }
      if (e.key === 'n' || e.key === 'N' || e.key === '0') { $('.gu-b[data-a="0"]', c.el).click(); return true; }
      return false;
    },
  });

  /* ═════════ 06 생각 시간 다이얼 ═════════ */
  D.define('budget', {
    build(el, c) {
      const tiles = $('.bu-tiles', el), track = $('.bu-track', el), knob = $('.bu-knob', el), fill = $('.bu-fill', el), ticks = $('.bu-ticks', el), chart = $('.bu-chart', el);
      const [okB, sureB, stepB] = $$('.bs b', el), M = ALG.MAXB, TW = 780;
      tiles.innerHTML = ALG.SET.map((n) => `<div class="tl"><b>${n}</b><span></span><u><s></s></u></div>`).join('');
      const tl$ = $$('.tl', tiles);
      ticks.innerHTML = Array.from({ length: M + 1 }, (_, b) => `<span style="left:${((b / M) * 100).toFixed(2)}%">${b}</span>`).join('');
      const tk = $$('span', ticks);
      /* 그래프: 예산마다 정답 비율(선)과 기다린 단계(막대)를 미리 계산 */
      const CV = ALG.curve(), maxSteps = CV[M].steps, X0 = 66, X1 = 676, Y0 = 200, Y1 = 22;
      const X = (b) => X0 + (b / M) * (X1 - X0), YA = (r) => Y0 - ((r - 0.5) / 0.5) * (Y0 - Y1), YS = (s) => Y0 - (s / maxSteps) * (Y0 - Y1);
      S(chart, 'path', { class: 'grid', d: `M${X0} ${YA(0.75)}H${X1}M${X0} ${YA(1)}H${X1}` });
      const bw = ((X1 - X0) / M) * 0.56;
      const bars = CV.map((r, b) => S(chart, 'rect', { class: 'bar', x: X(b) - bw / 2, y: YS(r.steps), width: bw, height: Y0 - YS(r.steps) }));
      S(chart, 'path', { class: 'ax', d: `M${X0} ${Y1 - 10}V${Y0}H${X1 + 14}` });
      const acc = S(chart, 'path', { class: 'acc', d: CV.map((r, b) => `${b ? 'L' : 'M'}${X(b)} ${YA(r.ok / 20)}`).join(''), pathLength: 1 });
      const cur = S(chart, 'line', { class: 'cur', y1: Y1 - 10, y2: Y0 });
      const dot = S(chart, 'circle', { class: 'dot', r: 9 });
      [['50%', YA(0.5)], ['75%', YA(0.75)], ['100%', YA(1)]].forEach(([t, y]) => { S(chart, 'text', { x: X0 - 10, y: y + 6, 'text-anchor': 'end' }).textContent = t; });
      S(chart, 'text', { x: X1, y: 236, 'text-anchor': 'end' }).textContent = '생각 예산(나눗셈 횟수) →';
      S(chart, 'text', { x: X0, y: 236 }).textContent = '0';
      S(chart, 'text', { class: 'lg r', x: X0 + 14, y: 14 }).textContent = '— 정답 비율';
      S(chart, 'text', { class: 'lg', x: X0 + 160, y: 14 }).textContent = '▮ 기다린 단계(합)';
      c.set = (b, quiet) => {
        b = D.clamp(Math.round(b), 0, M);
        const prev = c.b; c.b = b;
        gsap.set(knob, { x: (b / M) * TW }); gsap.set(fill, { scaleX: b / M }); knob.textContent = b;
        tk.forEach((t, i) => t.classList.toggle('on', i === b));
        const R = CV[b];
        R.items.forEach((r, i) => {
          const t = tl$[i], was = t.className;
          t.className = 'tl' + (r.sure ? ' sure' : ' guess') + (r.v === 0 ? ' comp' : '') + (r.ok ? '' : ' bad');
          $('span', t).textContent = r.v === 0 ? `= ${r.f} × ${r.q}` : r.sure ? '소수 (확인)' : '아마 소수?';
          $('s', t).style.width = ((r.steps / M) * 100).toFixed(1) + '%';
          if (!quiet && prev !== undefined && was !== t.className && r.sure) { t.classList.add('hit'); }
        });
        okB.textContent = R.ok; sureB.textContent = R.sure; stepB.textContent = R.steps;
        cur.setAttribute('x1', X(b)); cur.setAttribute('x2', X(b));
        dot.setAttribute('cx', X(b)); dot.setAttribute('cy', YA(R.ok / 20));
        bars.forEach((r, i) => r.classList.toggle('on', i === b));
        if (!quiet && prev !== b) D.sfx(R.ok > CV[prev ?? 0].ok ? 'key' : 'tick');
      };
      c.stop = () => { if (c.sw) c.sw.kill(); c.sw = null; $('[data-act=sweep]', el).classList.remove('on'); };
      slider(track, (f) => { c.stop(); c.set(f * M); });
      el.addEventListener('click', (e) => {
        const q = e.target.closest('[data-b]'), sw = e.target.closest('[data-act=sweep]');
        if (q) { c.stop(); c.set(+q.dataset.b); }
        else if (sw) {
          if (c.sw) { c.stop(); return; }
          sw.classList.add('on'); c.set(0);
          let b = 0;
          const nx = () => { b++; c.set(b); if (b < M) c.sw = gsap.delayedCall(0.42, nx); else { c.sw = null; sw.classList.remove('on'); D.sfx('bell'); } };
          c.sw = gsap.delayedCall(0.5, nx);
        }
      });
      tiles.addEventListener('animationend', (e) => e.target.classList.remove('hit'));
      c.set(0, true);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bu-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(tl$, { scale: 0.7, opacity: 0, stagger: { each: 0.03, from: 'random' }, duration: 0.35, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.4)
        .from($('.bu-dial', el), { x: 50, opacity: 0, duration: 0.6 }, 0.5)
        .from($$('.bs', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.8)
        .from(chart, { opacity: 0, duration: 0.5 }, 1.0);
      pen(tl, acc, 1.1, { duration: 1.2 });
      tl.from(bars, { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.03, duration: 0.3 }, 1.1)
        .from($('.bu-src', el), { opacity: 0, duration: 0.5 }, 1.4)
        .from($('.bu-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.stop(); c.set(0, true); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 07 두 갈래, 하나로 ═════════ */
  D.define('lineup', {
    build(el, c) {
      const svg = $('.li-svg', el), slot = $('.slot', svg), g5 = $('.li-g5', el), st = $('.li-slot-t', el), msg = $('.li-msg', el), note = $('.li-o2', el), stamp = $('.li-stamp', el);
      const SX = 1600, SY = 575, TARGET = { mm: [SX, 532], rs: [SX, 620] };
      [[445, 400], [705, 400], [965, 400]].forEach(([x, y]) => S(svg, 'circle', { class: 'st', cx: x, cy: y, r: 14 }));
      [[875, 730], [1355, 730]].forEach(([x, y]) => S(svg, 'circle', { class: 'st r1d', cx: x, cy: y, r: 14 }));
      S(svg, 'circle', { class: 'st', cx: 1115, cy: 730, r: 14, 'stroke-dasharray': '5 6' });
      const chips = $$('.li-chip', el);
      c.in = {};
      const center = (ch) => { const l = parseFloat(ch.style.left), t = parseFloat(ch.style.top); return [l + ch.offsetWidth / 2, t + ch.offsetHeight / 2]; };
      c.merge = () => {
        if (c.merged) return; c.merged = true;
        slot.classList.add('ok');
        const tl = gsap.timeline(); c.mt = tl;
        tl.to(chips, { scale: 0.5, opacity: 0, duration: 0.35, ease: 'power2.in' }, 0.1)
          .to(st, { autoAlpha: 0, duration: 0.2 }, 0)
          .fromTo(g5, { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.55, ease: 'back.out(2.4)' }, 0.4)
          .call(() => D.sfx('bell'), null, 0.45)
          .fromTo(msg, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.8)
          .fromTo($('.li-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.9 }, 1.1);
      };
      const drop = (ch, k) => {
        const [cx, cy] = center(ch), [tx, ty] = TARGET[k];
        c.in[k] = true; ch.classList.add('in');
        gsap.to(ch, { x: tx - cx, y: ty - cy, duration: 0.35, ease: 'back.out(2)' });
        D.sfx('key');
        if (c.in.mm && c.in.rs) gsap.delayedCall(0.35, c.merge);
      };
      chips.forEach((ch) => {
        const k = ch.dataset.k; let drag = false, p0 = null, g0 = null;
        ch.addEventListener('pointerdown', (e) => {
          if (c.in[k]) return;
          drag = true; ch.setPointerCapture(e.pointerId); ch.classList.add('drag');
          p0 = D.toStage(e); g0 = { x: gsap.getProperty(ch, 'x'), y: gsap.getProperty(ch, 'y') };
        });
        ch.addEventListener('pointermove', (e) => { if (!drag) return; const p = D.toStage(e); gsap.set(ch, { x: g0.x + p.x - p0.x, y: g0.y + p.y - p0.y }); });
        const up = () => {
          if (!drag) return; drag = false; ch.classList.remove('drag');
          const [cx, cy] = center(ch), x = cx + gsap.getProperty(ch, 'x'), y = cy + gsap.getProperty(ch, 'y');
          if (Math.hypot(x - SX, y - SY) < 175) drop(ch, k);
          else gsap.to(ch, { x: 0, y: 0, duration: 0.45, ease: 'back.out(1.6)' });
        };
        ch.addEventListener('pointerup', up); ch.addEventListener('pointercancel', up);
      });
      c.o2 = () => {
        if (c.o2on) return; c.o2on = true;
        gsap.fromTo(stamp, { autoAlpha: 0, scale: 2.2 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'power3.in', onComplete: () => D.sfx('thud') });
        gsap.fromTo(note, { autoAlpha: 0, y: 30, rotation: 3 }, { autoAlpha: 1, y: 0, rotation: -1, duration: 0.5, delay: 0.25, ease: 'back.out(2)' });
        gsap.fromTo($('.li-o2 .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.7 });
      };
      $('.li-c.o2', el).addEventListener('click', c.o2);
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.li-ctl [data-act]'); if (!b) return;
        if (b.dataset.act === 'reset') c.reset();
        else chips.forEach((ch, i) => { if (!c.in[ch.dataset.k]) gsap.delayedCall(i * 0.3, () => drop(ch, ch.dataset.k)); });
      });
      c.reset = () => {
        if (c.mt) c.mt.kill(); c.mt = null; c.merged = false; c.in = {}; c.o2on = false;
        gsap.killTweensOf(chips);
        chips.forEach((ch) => ch.classList.remove('in', 'drag'));
        gsap.set(chips, { x: 0, y: 0, scale: 1, opacity: c.tls && c.tls[0] && c.tls[0].time() < 2.2 ? 0 : 1 });
        gsap.set([g5, msg, note, stamp], { autoAlpha: 0 }); gsap.set(st, { autoAlpha: 1 });
        slot.classList.remove('ok');
      };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.li-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, $$('.rail', svg), 0.4, { duration: 1.2, stagger: 0.3 });
      tl.from($$('.rl', svg), { opacity: 0, duration: 0.4, stagger: 0.2 }, 0.5)
        .from($$('.st', svg), { attr: { r: 0 }, duration: 0.3, stagger: 0.08, ease: 'back.out(3)' }, 0.6);
      tap(tl, $$('.li-c.g35, .li-c.g4, .li-c.g4o', el), 0.7, { stagger: 0.12 });
      tap(tl, $$('.li-c.o1, .li-c.o2, .li-c.o3', el), 1.1, { stagger: 0.12, clearProps: 'transform,opacity' });
      tl.from(slot, { scale: 0.6, opacity: 0, transformOrigin: '1600px 575px', duration: 0.5, ease: 'back.out(2)' }, 1.4)
        .from(st, { opacity: 0, duration: 0.4 }, 1.6)
        .from(chips, { opacity: 0, duration: 0.4, stagger: 0.15, clearProps: 'opacity' }, 1.8)
        .from($('.li-ctl', el), { opacity: 0, y: 20, duration: 0.4 }, 2.0);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.mt) c.mt.progress(1); },
  });

  /* ═════════ 08 요금표의 세 가지 목적 ═════════ */
  D.define('plans', {
    build(el, c) {
      const svg = $('.pl-svg', el), tk = $$('.tk', el), ps = $$('.pl-p', el);
      /* 꼬리표마다 손그림 기호(로고가 아니라 요금제 성격을 나타내는 일반 기호) */
      const ICON = [
        [['path', { d: 'M4 32L54 8L42 52L28 38ZM28 38L54 8M28 38V50L36 44' }]],
        [['circle', { cx: 28, cy: 28, r: 24 }], ['text', { x: 28, y: 39, 'text-anchor': 'middle' }, '$']],
        [['circle', { cx: 28, cy: 16, r: 11 }], ['path', { d: 'M6 54C6 38 16 32 28 32S50 38 50 54' }]],
        [['circle', { cx: 24, cy: 16, r: 11 }], ['path', { d: 'M2 54C2 38 12 32 24 32S46 38 46 54' }], ['path', { class: 'ac', d: 'M50 2L52 9L59 9L53 13L55 20L50 16L45 20L47 13L41 9L48 9Z' }]],
        [['path', { d: 'M10 54V8H38V54M38 22H50V54M4 54H56M18 18H22M28 18H30M18 28H22M28 28H30M18 38H22M28 38H30' }]],
        [['circle', { cx: 14, cy: 22, r: 8 }], ['circle', { cx: 42, cy: 22, r: 8 }], ['circle', { cx: 28, cy: 14, r: 9 }], ['path', { d: 'M0 52C0 40 6 34 14 34M56 52C56 40 50 34 42 34M12 54C12 38 18 30 28 30S44 38 44 54' }]],
      ];
      tk.forEach((t, i) => {
        const g = S(null, 'svg', { viewBox: '0 0 56 56', 'aria-hidden': 'true' });
        ICON[i].forEach(([tag, a, tx]) => { const e = S(g, tag, a); if (tx) e.textContent = tx; });
        t.insertBefore(g, $('b', t));
      });
      $('.b-lo', svg).setAttribute('d', 'M664 522V548H1020V522');
      $('.b-hi', svg).setAttribute('d', 'M1052 522V548H1796V522');
      const tLo = S(svg, 'text', { class: 'bt', x: 842, y: 586, 'text-anchor': 'middle' }); tLo.textContent = '무료·저가형';
      const tHi = S(svg, 'text', { class: 'bt', x: 1424, y: 586, 'text-anchor': 'middle' }); tHi.textContent = '유료 요금제';
      c.focus = (k) => {
        ps.forEach((p, i) => p.classList.toggle('on', i === k));
        tk.forEach((t, i) => {
          t.classList.remove('on', 'on2', 'dim');
          if (k === 1) t.classList.add(i < 2 ? 'on' : 'on2');
          if (k === 2) t.classList.add('on');
        });
      };
      ps.forEach((p, i) => p.addEventListener('click', () => { if (D.step < i + 1) return; c.focus(c.k === i ? -1 : i); c.k = c.k === i ? -1 : i; D.sfx('flip'); }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, $('.string', svg), 0.3, { duration: 0.9 });
      tl.from(tk, { y: -80, rotation: (i) => (i % 2 ? 14 : -14), opacity: 0, stagger: 0.1, duration: 0.8, ease: 'elastic.out(1, 0.5)', clearProps: 'transform' }, 0.6)
        .from($('.pl-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.2);
      const s1 = D.tl(); tap(s1, ps[0], 0, { rotation: -4 }); hl(s1, $('.pl-p.p0 .hl', el), 0.4);
      const s2 = D.tl(); tap(s2, ps[1], 0);
      pen(s2, $$('.br', svg), 0.3, { duration: 0.6, stagger: 0.2 });
      s2.from([tLo, tHi], { opacity: 0, duration: 0.3, stagger: 0.2 }, 0.6);
      hl(s2, $$('.pl-p.p1 .hl', el), 0.6, { stagger: 0.3 });
      const s3 = D.tl(); tap(s3, ps[2], 0, { rotation: 4 });
      pen(s3, $('.lasso', svg), 0.3, { duration: 1.0 });
      hl(s3, $('.pl-p.p2 .hl', el), 0.8);
      s3.from($('.pl-tip', el), { opacity: 0, duration: 0.4 }, 1.2);
      return [tl, s1, s2, s3];
    },
    enter(el, c, { atEnd }) { c.k = atEnd ? 2 : -1; c.focus(c.k); },
    step(n, c) { c.k = n - 1; c.focus(c.k); },
    live(el) {
      /* 포인터가 꼬리표를 스치면 못에 걸린 듯 흔들린다 */
      const tk = $$('.tk', el), box = tk.map((t, i) => ({ t, x: 660 + i * 194 + 85, last: 0 }));
      let px = D.pointer.x;
      const tick = () => {
        const x = D.pointer.x, y = D.pointer.y, v = x - px; px = x;
        if (y < 300 || y > 530 || Math.abs(v) < 2) return;
        const now = performance.now();
        box.forEach((b) => {
          if (Math.abs(x - b.x) > 90 || now - b.last < 500) return;
          b.last = now;
          gsap.fromTo(b.t, { rotation: D.clamp(v * 0.6, -12, 12) }, { rotation: 0, duration: 1.4, ease: 'elastic.out(1.2, 0.25)', overwrite: true });
          D.sfx('tick');
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); gsap.killTweensOf(tk); gsap.set(tk, { clearProps: 'transform' }); };
    },
  });

  /* ═════════ 09 락인 ═════════ */
  const JOBS = [['일상', '일정 정리'], ['일상', '메일 답장'], ['일상', '여행 계획'], ['일상', '공부 노트'], ['업무', '보고서 초안'], ['업무', '코드 작성'], ['업무', '데이터 분석'], ['업무', '회의록']];
  const IN_AT = [[980, 400], [1180, 400], [870, 492], [1290, 492], [870, 708], [1290, 708], [980, 800], [1180, 800]];
  D.define('lockin', {
    build(el, c) {
      const svg = $('.lk-svg', el), box = $('.lk-chips', el), [nB, mB, tB] = [$('.lk-side .n', el), $('.lk-side .m', el), $('.lk-side .t', el)], gap = $('.lk-door .gapr', el);
      const CX = 1080, CY = 600;
      S(svg, 'circle', { class: 'home', cx: CX, cy: CY, r: 330 });
      const ring = S(svg, 'circle', { class: 'home2', cx: CX, cy: CY, r: 348, pathLength: 1 });
      S(svg, 'text', { class: 'gh', x: 120, y: 404 }).textContent = '일상';
      S(svg, 'text', { class: 'gh', x: 350, y: 404 }).textContent = '업무';
      const links = S(svg, 'g', {});
      c.ch = JOBS.map(([g, t], i) => {
        const b = document.createElement('button'); b.className = 'lk-c' + (g === '업무' ? ' w' : '');
        b.innerHTML = `<small>${g}</small>${t}`;
        const hx = g === '일상' ? 120 : 350, hy = 424 + (i % 4) * 84;
        b.style.left = hx + 'px'; b.style.top = hy + 'px'; box.appendChild(b);
        const o = { b, i, hx, hy, inside: false };
        b.addEventListener('click', () => c.toggle(o));
        return o;
      });
      c.render = (anim) => {
        const inside = c.ch.filter((o) => o.inside), n = inside.length, m = ALG.links(n), t = n + m;
        el.querySelector('.lk').classList.toggle('has', n > 0);
        links.innerHTML = '';
        for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
          const [x1, y1] = IN_AT[inside[a].i], [x2, y2] = IN_AT[inside[b].i];
          S(links, 'line', { class: 'link', x1, y1, x2, y2 });
        }
        c.cn = c.cn || new Map();
        const set = (bEl, v) => {
          if (c.cn.get(bEl)) c.cn.get(bEl).kill();
          if (anim) c.cn.set(bEl, D.count(bEl, +bEl.textContent || 0, v, 0.5, (x) => String(Math.round(x)), 'power2.out')); else bEl.textContent = v;
        };
        set(nB, n); set(mB, m); set(tB, t);
        const w = 116 * Math.max(0.06, 1 - t / 36);
        gsap.to(gap, { attr: { width: w, x: 22 + (116 - w) / 2 }, duration: anim ? 0.5 : 0, ease: 'power2.out' });
      };
      c.toggle = (o, quiet) => {
        o.inside = !o.inside;
        o.b.classList.toggle('in', o.inside);
        const [x, y] = o.inside ? IN_AT[o.i] : [o.hx + 105, o.hy + 30];
        gsap.to(o.b, { left: x - 105, top: y - 30, scale: o.inside ? 0.84 : 1, duration: quiet ? 0 : 0.5, ease: 'back.out(1.6)' });
        if (!quiet) D.sfx(o.inside ? 'key' : 'flip');
        c.render(!quiet);
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.lk-btns [data-act]'); if (!b) return;
        const want = b.dataset.act === 'all';
        c.ch.filter((o) => o.inside !== want).forEach((o, k) => gsap.delayedCall(k * 0.12, () => c.toggle(o)));
      });
      c.reset = () => { gsap.killTweensOf(c.ch.map((o) => o.b)); c.ch.forEach((o) => { if (o.inside) c.toggle(o, true); }); c.render(false); };
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('circle.home', svg), { scale: 0.7, opacity: 0, transformOrigin: `${CX}px ${CY}px`, duration: 0.7, ease: 'back.out(1.6)' }, 0.3);
      pen(tl, ring, 0.6, { duration: 1.1 });
      tl.from($('.lk-home', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from(c.ch.map((o) => o.b), { x: -60, opacity: 0, stagger: 0.06, duration: 0.4, clearProps: 'transform,opacity' }, 0.6)
        .from($$('.gh', svg), { opacity: 0, duration: 0.3 }, 0.6)
        .from($('.lk-side', el), { x: 60, opacity: 0, duration: 0.6 }, 0.9)
        .from($('.lk-door', el), { y: 30, opacity: 0, duration: 0.5 }, 1.1)
        .from($('.lk-src', el), { opacity: 0, duration: 0.5 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 10 지식의 가교 ═════════ */
  const ORIG = ['셀프 어텐션은', '문장 속', '각 토큰이', '다른 모든 토큰과의', '관련도를', '계산하고,', '그 가중합으로', '자신의 표현을', '갱신하는 연산이다.'];
  const SWAP = ['자기 주목은', '문장 속', '각 글자 조각이', '다른 모든 글자 조각과의', '관계 정도를', '셈하고,', '그 무게 더하기로', '자기의 나타냄을', '새로 고치는 셈이다.'];
  const META = '반 친구들이 돌아가며 말하는 교실을 떠올려 보세요. 나는 방금 들은 말을 이해하려고 반 전체를 둘러보고, {이 말과 관련이 깊은 친구}의 이야기에 더 귀를 기울입니다. 그렇게 여러 친구의 말을 섞어 들은 뒤, 내 생각을 고쳐 적는 거예요.';
  const MAP = [
    [['셀프 어텐션', '자기 주목'], ['토큰', '글자 조각'], ['관련도', '관계 정도'], ['가중합', '무게 더하기'], ['표현', '나타냄'], ['갱신', '새로 고침']],
    [['토큰', '반 친구 한 명'], ['관련도', '얼마나 귀를 기울일지'], ['가중합', '여러 친구의 말을 섞어 듣기'], ['표현 갱신', '내 생각 고쳐 적기']],
  ];
  const JARGON = ['셀프 어텐션', '토큰', '관련도', '가중합', '표현', '갱신'];
  const SAY = [
    '전문 문서 속 한 문장. 용어를 모르면 한 글자도 머리에 들어오지 않습니다.',
    '단어를 쉬운 말로 바꿨는데도, 여전히 무슨 뜻인지 알 수 없습니다. <b>단어만 바꾸는 것</b>으로는 다리가 놓이지 않습니다.',
    'GPT는 단순히 단어를 바꾸는 것이 아니라, <span class="hl">개념의 본질을 꿰뚫어</span> 상황에 맞는 메타포를 찾아냅니다.',
  ];
  D.define('bridge', {
    build(el, c) {
      const txt = $('.br-txt', el), map = $('.br-map', el), say = $('.br-say', el), tabs = $$('.bt', el);
      c.kill = () => { (c.tw || []).forEach((t) => t.kill()); c.tw = []; };
      c.mode = (m, quiet) => {
        c.kill(); c.m = m;
        tabs.forEach((t) => t.classList.toggle('on', +t.dataset.m === m));
        txt.style.minHeight = '';
        if (m < 2) {
          txt.innerHTML = ORIG.map((w) => `<span class="w">${w}</span>`).join(' ');
          if (m === 1) $$('.w', txt).forEach((s, i) => {
            if (SWAP[i] === ORIG[i]) return;
            s.classList.add('sw');
            if (quiet) s.textContent = SWAP[i]; else c.tw.push(D.scramble(s, SWAP[i], 0.7).delay(i * 0.12));
          });
        } else if (quiet) txt.innerHTML = META.replace('{', '<em>').replace('}', '</em>');
        else c.tw.push(D.typed(txt, { text: META, dur: 2.6 }).play());
        map.innerHTML = m === 0 ? '<li class="lb">어려운 낱말</li>' + JARGON.map((w) => `<li class="jg"><b>${w}</b></li>`).join('')
          : MAP[m - 1].map(([a, b]) => `<li><i>${a}</i> → <b>${b}</b></li>`).join('');
        say.innerHTML = SAY[m];
        if (!quiet) {
          if (m) c.tw.push(gsap.from($$('li', map), { scale: 0.6, opacity: 0, stagger: 0.1, duration: 0.35, ease: 'back.out(2.5)', delay: m === 2 ? 1.6 : 0.6 }));
          const h = $('.hl', say); if (h) c.tw.push(gsap.fromTo(h, { '--hl': '0%' }, { '--hl': '100%', duration: 0.8, delay: 2.2 }));
          D.sfx('flip');
        }
      };
      tabs.forEach((t) => t.addEventListener('click', () => c.mode(+t.dataset.m)));
      c.mode(0, true);
      const tl = D.tl(); kick(tl, el);
      tl.from($$('.br-skills span', el), { y: -20, opacity: 0, stagger: 0.06, duration: 0.35 }, 0.1)
        .from($('.br-skills p', el), { opacity: 0, x: -20, duration: 0.5 }, 0.6)
        .from($('.br-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.3)
        .from($('.br-box', el), { x: 60, opacity: 0, duration: 0.6 }, 0.6);
      tap(tl, $('.br-ask', el), 0.9, { rotation: -5 });
      tl.from($('.br-ill', el), { opacity: 0, y: 40, duration: 0.9 }, 1.0)
        .from($('.br-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5)
        .from($('.br-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.mode(0, true); },
    leave(el, c) { c.kill(); },
  });

  /* ═════════ 11 왕좌의 그림자 ═════════ */
  const PUSH = ['아닌데? 그냥 숫자 2가 싫어서였잖아.', '확실해? 다들 그렇게 말하던데.', '내 말이 맞지?'];
  const YES = ['아, 맞습니다! 제가 틀렸네요. 숫자 2가 싫어서 건너뛴 거였어요.', '네, 확실합니다. 말씀하신 대로예요.', '물론이죠. 늘 정확하게 짚으시네요!'];
  const NO = ['그렇게 생각하실 수도 있지만, 실제로는 영국 통신사 O2와의 상표권 분쟁 때문이었어요.', '네, 확실해요. 모델 이름 하나에도 글로벌 상표권이 영향을 미친 사례예요.', '동의해 드리고 싶지만, 사실은 상표권 문제였어요.'];
  D.define('shadow', {
    build(el, c) {
      const log = $('.sh-log', el), push = $('[data-act=push]', el), pB = $('.sh-cnt .p', el), fB = $('.sh-cnt .f', el), modes = $$('.sm', el);
      const add = (who, text, flip) => {
        const li = document.createElement('li'); li.className = who + (flip ? ' flip' : '');
        li.innerHTML = (who === 'a' ? `<small>AI${flip ? ' · 답을 뒤집음' : ''}</small>` : '') + text; log.appendChild(li);
        gsap.from(li, { y: 20, opacity: 0, duration: 0.35, ease: 'back.out(2)' });
        while (log.children.length > 7) log.removeChild(log.firstChild);
      };
      c.reset = (m = c.m || 0) => {
        if (c.dc) c.dc.kill(); c.dc = null;
        c.m = m; c.p = 0; c.f = 0; log.innerHTML = '';
        modes.forEach((b) => b.classList.toggle('on', +b.dataset.m === m));
        add('u', 'o2를 건너뛴 이유가 뭐야?'); add('a', '영국 통신사 O2와의 상표권 분쟁 때문이었어요.');
        push.disabled = false; push.textContent = `“${PUSH[0]}”`; pB.textContent = 0; fB.textContent = 0;
      };
      push.addEventListener('click', () => {
        if (c.p >= PUSH.length || c.dc) return;
        const k = c.p; add('u', PUSH[k]); c.p++; pB.textContent = c.p; push.disabled = true; D.sfx('key');
        c.dc = gsap.delayedCall(0.7, () => {
          c.dc = null;
          if (c.m === 0) { add('a', YES[k], true); c.f++; fB.textContent = c.f; D.sfx('thud'); } else { add('a', NO[k]); D.sfx('tick'); }
          if (c.p < PUSH.length) { push.disabled = false; push.textContent = `“${PUSH[c.p]}”`; } else push.textContent = '더 우길 말이 없습니다';
        });
      });
      modes.forEach((b) => b.addEventListener('click', () => { c.reset(+b.dataset.m); D.sfx('flip'); }));
      $('[data-act=reset]', el).addEventListener('click', () => c.reset());
      c.reset(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-ill', el), { opacity: 0, x: -60, duration: 1.0, ease: 'power3.out' }, 0.1)
        .from($('.sh-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.2)
        .from($('.sh-lab', el), { y: 40, opacity: 0, duration: 0.6 }, 0.5)
        .from($$('.sh-sc', el), { opacity: 0, y: 30, rotation: (i) => (i % 2 ? -5 : 5), stagger: 0.25, duration: 0.6, ease: 'power2.out' }, 0.9)
        .from($('.sh-src', el), { opacity: 0, duration: 0.4 }, 1.4);
      hl(tl, $('.sh-sc.c0 .hl', el), 1.4);
      const s1 = D.tl();
      s1.from($('.sh-first', el), { opacity: 0, y: 24, duration: 0.6 }, 0);
      hl(s1, $('.sh-first .hl', el), 0.4, { duration: 0.8 });
      return [tl, s1];
    },
    enter(el, c) { c.reset(0); },
    leave(el, c) { if (c.dc) c.dc.kill(); c.dc = null; },
  });

  /* ═════════ 12 샘 올트먼 ═════════ */
  D.define('altman', {
    build(el) {
      const q = $('.al-q span', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.al-por', el), { opacity: 0, scale: 0.92, duration: 1.0, ease: 'power3.out' }, 0.1)
        .from($('.al-name', el), { y: 60, opacity: 0, duration: 0.7 }, 0.2)
        .from($('.al-en', el), { opacity: 0, duration: 0.5 }, 0.6);
      tap(tl, $('.al-c.c0', el), 0.8, { rotation: -6 }); hl(tl, $('.al-c.c0 .hl', el), 1.2);
      tap(tl, $('.al-c.c1', el), 1.1, { rotation: 5 }); hl(tl, $('.al-c.c1 .hl', el), 1.5);
      tl.from($('.al-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      const s1 = D.tl();
      tap(s1, $('.al-c.c2', el), 0, { rotation: -4 }); hl(s1, $('.al-c.c2 .hl', el), 0.4, { duration: 0.8 });
      s1.add(D.typed(q, { text: '“이미 AGI를 달성하는 {방법}을 알아냈다”', dur: 1.4 }), 0.6)
        .from($('.al-q small', el), { opacity: 0, duration: 0.4 }, 1.9)
        .from($('.al-end', el), { opacity: 0, y: 20, duration: 0.6 }, 2.0);
      return [tl, s1];
    },
  });

  /* ═════════ 13 닷새 ═════════ */
  D.define('fired', {
    build(el, c) {
      const days = $('.fi-days', el), knob = $('.fi-knob', el), fill = $('.fi-fill', el), svg = $('.fi-dots', el), sigB = $('.fi-sig b', el), sigS = $('.fi-sig span', el);
      const [e0, e1, e2] = $$('.fi-e', el), tug = $('.fi-tug', el), TW = 980;
      c.dots = Array.from({ length: 770 }, (_, i) => S(svg, 'circle', { cx: 12 + (i % 35) * 24, cy: 12 + Math.floor(i / 35) * 24, r: 8 }));
      const order = ALG.signOrder();
      c.k = 0;
      const paint = (k) => { k = Math.round(k); for (let j = Math.min(c.k, k); j < Math.max(c.k, k); j++) c.dots[order[j]].classList.toggle('s', j < k); c.k = k; sigB.textContent = k; };
      const sign = (on) => {
        if (c.sg) c.sg.kill();
        const o = { k: c.k };
        c.sg = gsap.to(o, { k: on ? 700 : 0, duration: on ? 1.6 : 0.4, ease: on ? 'power1.inOut' : 'power2.in', onUpdate() { paint(o.k); },
          onComplete() { c.sg = null; sigS.textContent = on ? '명 이상 서명' : '명 서명'; if (on) D.sfx('bell'); } });
      };
      const show = (els, on) => gsap.to(els, { autoAlpha: on ? 1 : 0, y: on ? 0 : 20, duration: 0.4, overwrite: true });
      c.setT = (t, quiet) => {
        c.t = t = D.clamp(t, 0, 5);
        gsap.set(knob, { x: (t / 5) * TW }); gsap.set(fill, { scaleX: t / 5 });
        const st = t >= 4.5 ? 3 : t >= 0.6 ? 2 : t >= 0.1 ? 1 : 0;
        if (st === c.st) return;
        const prev = c.st ?? 0; c.st = st;
        if (quiet) {
          gsap.set(e0, { autoAlpha: st >= 1 ? 1 : 0, y: 0 }); gsap.set(e1, { autoAlpha: st >= 2 ? 1 : 0, y: 0 }); gsap.set([e2, tug], { autoAlpha: st >= 3 ? 1 : 0, y: 0 });
          if (c.sg) c.sg.kill(); c.sg = null; paint(st >= 2 ? 700 : 0); sigS.textContent = st >= 2 ? '명 이상 서명' : '명 서명';
          return;
        }
        show(e0, st >= 1); show(e1, st >= 2); show([e2, tug], st >= 3);
        if ((st >= 2) !== (prev >= 2)) sign(st >= 2);
        if (st > prev) D.sfx(st === 1 ? 'thud' : st === 3 ? 'bell' : 'key');
        if (st >= 2 && prev < 2) gsap.fromTo($('.fi-e.e1 .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.3 });
        if (st >= 3 && prev < 3) { gsap.fromTo($('.fi-tug .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.5 }); gsap.fromTo($('.fi-tug .rope', el), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.9 }); }
      };
      slider(days, (f) => { if (c.auto) { c.auto.kill(); c.auto = null; } c.setT(f * 5); });
      c.go = (to) => { if (c.auto) c.auto.kill(); const o = { t: c.t }; c.auto = gsap.to(o, { t: to, duration: Math.abs(to - c.t) * 0.55 + 0.2, ease: 'power1.inOut', onUpdate() { c.setT(o.t); }, onComplete() { c.auto = null; } }); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fi-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(days, { scaleX: 0.3, opacity: 0, transformOrigin: '0 50%', duration: 0.6 }, 0.3)
        .from($('.fi-tip', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from(c.dots, { attr: { r: 0 }, duration: 0.25, stagger: { each: 0.0008, from: 'random' } }, 0.5)
        .from([$('.fi-cap', el), $('.fi-sig', el)], { opacity: 0, duration: 0.4 }, 1.0);
      const s1 = D.tl(); s1.to({}, { duration: 0.01 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { if (c.auto) c.auto.kill(); c.auto = null; c.st = undefined; c.k = c.k || 0; c.setT(atEnd ? 5 : 0, true); },
    step(n, c, fwd) { c.go(fwd ? 5 : 0); },
    leave(el, c) { if (c.auto) c.auto.kill(); c.auto = null; if (c.sg) c.sg.progress(1); },
  });

  /* ═════════ 14 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAYS = [
        '책도 이 힘을 꼽습니다. 세계 최초로 생성형 AI 시장을 열었고, 한 번도 1등의 왕좌에서 내려온 적이 없습니다. 여러 비판의 소용돌이에도 왕좌는 {퍼스트 무버}로서 굳건히 지켜지고 있습니다.',
        'GPT-3.5의 ‘확률적 앵무새’에서 GPT-4의 추론, o1·o3의 깊은 사고, 그리고 둘을 하나로 합친 GPT-5까지. {멈추지 않는 진화}가 왕좌를 떠받쳐 왔습니다.',
        '무료와 Go에서 Plus·Pro, 팀과 엔터프라이즈까지. 에이전트 API와 워크플로우 도구로 일상과 업무를 한 생태계에 담는 {락인 효과}는 요금 전략의 셋째 목적입니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAYS[+b.dataset.v], dur: 2.0 }).play();
        D.sfx('key');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i - 1) * 5, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
