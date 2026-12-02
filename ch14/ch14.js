/* 14장 「연구 노트」 — “AI야, 왜 그렇게 생각했어?” 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / Deck.rgba / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  // 받침 유무(0이면 없음, 8이면 ㄹ). 조사를 고를 때 쓴다
  const _bat = (s) => { const t = String(s), c = t.charCodeAt(t.length - 1) - 0xAC00; return c >= 0 && c <= 11171 ? c % 28 : 0; };
  const _ro = (s) => { const b = _bat(s); return b === 0 || b === 8 ? "로" : "으로"; };
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** 펜으로 긋기: 길이를 재서 dashoffset 으로 그린다 */
  const pen = (tl, paths, at, o = {}) => {
    paths = [].concat(paths).filter(Boolean);
    if (!paths.length) return tl;
    paths.forEach((p) => { const L = p.getTotalLength ? p.getTotalLength() : 100; p.style.strokeDasharray = L + 1; p.dataset.len = L + 1; });
    return tl.fromTo(paths, { strokeDashoffset: (i, p) => +p.dataset.len }, { strokeDashoffset: 0, duration: o.dur || 0.7, stagger: o.stagger || 0.1, ease: o.ease || 'power2.inOut' }, at);
  };
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => { els = [].concat(els).filter(Boolean); return els.length ? tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', stagger: 0.15, ...o }, at) : tl; };
  const hlNow = (els) => { els = [].concat(els).filter(Boolean); if (els.length) gsap.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, ease: 'power2.inOut', stagger: 0.15 }); };
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const handIn = (tl, el, at) => tl.from(el, { opacity: 0, y: 14, duration: 0.5 }, at);
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');
  const won = (v) => (v >= 10000 ? `${(v / 10000).toFixed(v % 10000 ? 1 : 0)}억` : `${fmt(v)}만`) + ' 원';

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch14_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shuffle = (r, a) => { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* A. 폐렴 환자(시연용으로 지어낸 값). 사망 확률: 천식이 없으면 일반 병동 8%·중환자실 2%, 천식이 있으면 일반 병동 20%·중환자실 5%.
        과거의 방침: 천식 환자는 모두 즉시 중환자실, 천식이 없는 환자는 10%만 중환자실. 환자마다 같은 운(u)을 쓰므로 병동만 바꾼 비교가 공정하다. */
  ALG.PR = { ward: [0.08, 0.2], icu: [0.02, 0.05] };
  ALG.makePatients = (seed) => {
    const r = ALG.rng(seed);
    const grp = (asthma, icuN) => {
      const ps = [];
      const sub = (m, icu) => shuffle(r, Array.from({ length: m }, (_, k) => (k + 0.5) / m)).forEach((u) => ps.push({ asthma, icu, u }));
      sub(100 - icuN, false); sub(icuN, true);
      return shuffle(r, ps);
    };
    return [grp(0, 10), grp(1, 100)];
  };
  ALG.dies = (p, icu) => p.u < (icu ? ALG.PR.icu : ALG.PR.ward)[p.asthma];
  /** ward=true 이면 ‘AI 말대로’ 천식 환자를 일반 병동에 둔다 */
  ALG.icuOf = (p, ward) => (ward && p.asthma ? false : p.icu);
  ALG.rate = (ps, ward) => ps.filter((p) => ALG.dies(p, ALG.icuOf(p, ward))).length / ps.length;

  /* B. 화이트박스: 의사결정 트리(시연용 규칙). a = [연체, 빚 많음, 3년 이상] (1/0) */
  ALG.tree = (a) => (a[0] ? ['q0', 'L0'] : !a[1] ? ['q0', 'q1', 'L1'] : a[2] ? ['q0', 'q1', 'q2', 'L2'] : ['q0', 'q1', 'q2', 'L3']);
  ALG.USED = { L0: [0], L1: [0, 1], L2: [0, 1, 2], L3: [0, 1, 2] };

  /* C. 블랙박스: 입력 6개 → 은닉층 L개(층마다 W개) → 답 1개 */
  ALG.netCount = (L, W, I = 6) => ({ edges: I * W + (L - 1) * W * W + W, paths: I * Math.pow(W, L) });

  /* E. 시연용 대출 심사 모델: 입력 4개 → 은닉 4개(tanh) → 승인 확률(시그모이드) */
  const sig = (z) => 1 / (1 + Math.exp(-z));
  ALG.loan = (x) => {
    const inc = (x[0] - 4500) / 2000, debt = (x[1] - 3000) / 2500, late = x[2], ten = (x[3] - 5) / 5;
    const h1 = Math.tanh(0.9 * inc - 1.0 * debt + 0.2), h2 = Math.tanh(-0.7 * late + 0.5), h3 = Math.tanh(0.7 * ten + 0.3 * inc), h4 = Math.tanh(-0.6 * debt - 0.4 * late + 0.3);
    return sig(-0.1 + 1.3 * h1 + 1.3 * h2 + 0.6 * h3 + 0.7 * h4);
  };
  ALG.BASE = [4500, 3000, 0, 5];      // ‘평균적인 신청자’
  ALG.APP = [5200, 5000, 1, 3];       // 화면의 신청자
  ALG.mix = (x, base, mask) => x.map((v, i) => ((mask >> i) & 1 ? v : base[i]));
  /** 샤플리 값: 조건을 평균값으로 바꿔 보는 실험을 모든 순서로 평균. 합 = f(x) − f(평균) */
  ALG.shap = (x, base = ALG.BASE, f = ALG.loan) => {
    const n = x.length, N = 1 << n, v = [], fact = [1, 1, 2, 6, 24, 120, 720];
    for (let m = 0; m < N; m++) v.push(f(ALG.mix(x, base, m)));
    const pc = (m) => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };
    return x.map((_, i) => {
      let s = 0;
      for (let m = 0; m < N; m++) if (!((m >> i) & 1)) { const k = pc(m); s += (fact[k] * fact[n - k - 1] / fact[n]) * (v[m | (1 << i)] - v[m]); }
      return s;
    });
  };
  /** 하나만 평균값으로 바꿨을 때의 변화(탐정의 실험 한 번) */
  ALG.swap = (x, i, base = ALG.BASE) => { const y = x.slice(); y[i] = base[i]; return ALG.loan(y) - ALG.loan(x); };

  /* F. 희소 오토인코더(시연용 사전): 개념 8개를 뉴런 12개 공간의 서로 직교하는 방향으로 둔다.
        신호 = Σ 세기×개념 방향 + 잡음, 분해 = ReLU(개념 방향·신호 − 문턱) */
  ALG.CONCEPTS = ['강아지', '귀 모양', '시대', '인물', '인과관계', '사실 주장', '기만적 행동', '위험한 능력'];
  ALG.makeDict = (seed, k = 8, d = 12) => {
    const r = ALG.rng(seed), gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
    const out = [];
    while (out.length < k) {
      let v = Array.from({ length: d }, gauss);
      for (const u of out) { const p = v.reduce((s, x, i) => s + x * u[i], 0); v = v.map((x, i) => x - p * u[i]); }
      const n = Math.hypot(...v); if (n < 1e-6) continue;
      out.push(v.map((x) => x / n));
    }
    return out;
  };
  ALG.signal = (dict, amps, seed) => {
    const r = ALG.rng(seed), d = dict[0].length, x = Array(d).fill(0);
    amps.forEach((a, k) => { if (a) dict[k].forEach((v, i) => { x[i] += a * v; }); });
    return x.map((v) => v + (r() - 0.5) * 0.08);
  };
  ALG.TH = 0.15;
  ALG.encode = (dict, x, b = ALG.TH) => dict.map((u) => Math.max(0, u.reduce((s, v, i) => s + v * x[i], 0) - b));
  ALG.SCEN = [[1, 0.8, 0, 0, 0, 0, 0, 0], [0, 0, 0.9, 0.8, 0.7, 0.6, 0, 0]];
  ALG.randScen = (seed) => {
    const r = ALG.rng(seed), a = Array(8).fill(0), n = 2 + ((r() * 2) | 0);
    const pool = shuffle(r, [0, 1, 2, 3, 4, 5, 6, 7]);
    for (let k = 0; k < n; k++) a[pool[k]] = Math.round((0.5 + r() * 0.5) * 100) / 100;
    return a;
  };
  D.ch14 = ALG;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.3, { dur: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.7)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.5);
      handIn(tl, $('.cv-hand', el), 3.0);
      pen(tl, $('.cv-arrow path', el), 3.1, { dur: 0.5 });
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el) {
      const img = $('.cv-print img', el), box = $('.cv-whys', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let last = 0, alive = true;
      const tws = [];
      const spawn = (x, y) => {
        const s = document.createElement('span'); s.className = 'hand cv-why'; s.textContent = Math.random() < 0.7 ? '왜?' : '왜 그렇게?';
        s.style.left = x + 'px'; s.style.top = y + 'px'; box.appendChild(s);
        tws.push(gsap.fromTo(s, { opacity: 0, y: 0, scale: 0.6, rotation: (Math.random() - 0.5) * 20 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }));
        tws.push(gsap.to(s, { y: -130 - Math.random() * 60, x: (Math.random() - 0.5) * 80, opacity: 0, duration: 2.0, delay: 0.9, ease: 'power1.out', onComplete: () => s.remove() }));
        if (box.children.length > 14) box.firstChild.remove();
      };
      const tick = () => {
        const p = D.pointer, now = performance.now();
        qx((p.x - 960) * -0.02); qy((p.y - 540) * -0.02);
        if (now - p.moved < 100 && p.x > 1340 && p.x < 1820 && p.y > 380 && p.y < 820 && now - last > 260) { last = now; spawn(p.x - 30, p.y - 40); }
      };
      gsap.ticker.add(tick);
      const id = setInterval(() => { if (alive && performance.now() - last > 900) spawn(1460 + Math.random() * 260, 470 + Math.random() * 120); }, 1100);
      return () => { alive = false; clearInterval(id); gsap.ticker.remove(tick); tws.forEach((t) => t.kill()); box.innerHTML = ''; };
    },
  });

  /* ═════════ 02 천식의 역설 ═════════ */
  D.define('asthma', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.as-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.as-ill', el), { y: 80, rotation: -3, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3);
      tap(tl, $('.as-card', el), 0.6, { rotation: 4 });
      tl.from($$('.as-row u', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.35, duration: 0.7, ease: 'power2.out' }, 1.0)
        .from($$('.as-row .lv', el), { opacity: 0, x: -10, stagger: 0.35, duration: 0.3 }, 1.4);
      const s1 = D.tl();
      pen(s1, $('.as-circ path', el), 0, { dur: 0.6 });
      handIn(s1, $('.as-hand', el), 0.4);
      tap(s1, $('.as-why', el), 0.6, { rotation: -5 }); hl(s1, $('.as-why .hl', el), 1.0);
      s1.from($('.as-next', el), { opacity: 0, y: 20, duration: 0.5 }, 1.3);
      return [tl, s1];
    },
  });

  /* ═════════ 03 숫자만 본 AI ═════════ */
  D.define('data', {
    build(el, c) {
      const grids = $$('.dt-grid', el), rates = $$('.dt-rate b', el), msg = $('.dt-msg', el), bC = $('[data-act=ctx]', el), bW = $('[data-act=ward]', el), chain = $('.dt-chain', el), rule = $('.dt-rule', el);
      c.G = ALG.makePatients(14);
      c.dots = c.G.map((ps, g) => ps.map((p, k) => {
        const x = 20 + 40 * (k % 10), y = 20 + 40 * Math.floor(k / 10);
        const ring = S(grids[g], 'circle', { class: 'dt-icu', cx: x, cy: y, r: 18 });
        const dot = S(grids[g], 'circle', { class: 'dt-p', cx: x, cy: y, r: 12 });
        return { p, ring, dot, g };
      }));
      c.mode = 0;
      c.paint = (mode) => {
        c.mode = mode;
        el.classList.toggle('ctx', mode >= 1); el.classList.toggle('ward', mode === 2);
        c.dots.forEach((arr) => arr.forEach((d) => {
          const icu = ALG.icuOf(d.p, mode === 2);
          d.dot.classList.toggle('dead', ALG.dies(d.p, icu));
          d.ring.classList.toggle('on', mode >= 1 && icu);
        }));
        rates[0].textContent = Math.round(ALG.rate(c.G[0], false) * 100);
        rates[1].textContent = Math.round(ALG.rate(c.G[1], mode === 2) * 100);
      };
      const MSG0 = '과거 데이터에서 그룹별 사망률을 세면, 천식 환자 쪽이 <b>더 낮습니다</b>. AI는 이 결과만을 학습했습니다. ① 버튼으로 숫자 뒤에 숨은 맥락을 켜 보세요.';
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.paint(0); gsap.set(chain, { opacity: 0 }); gsap.set(c.dots.flat().map((d) => d.ring), { attr: { r: 18 } });
        bC.disabled = false; bW.disabled = true; rule.innerHTML = '천식이 있으면<br>사망 위험도가 <b>낮다</b>'; $('.dt-ai', el).classList.remove('bad');
        msg.innerHTML = MSG0;
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.dt-btns [data-act]'); if (!b) return;
        const a = b.dataset.act;
        if (a === 'reset') { c.reset(); D.sfx('flip'); return; }
        if (a === 'ctx' && c.mode === 0) {
          c.paint(1); bC.disabled = true; bW.disabled = false; D.sfx('tick');
          const on = c.dots.flat().filter((d) => d.ring.classList.contains('on')).map((d) => d.ring);
          c.anim = gsap.timeline()
            .from(on, { attr: { r: 0 }, duration: 0.35, stagger: { each: 0.006, from: 'random' }, ease: 'back.out(3)' })
            .to(chain, { opacity: 1, duration: 0.4 }, 0.5)
            .from($$('span, i', chain), { opacity: 0, x: -14, stagger: 0.12, duration: 0.3 }, 0.5)
            .add(() => hlNow($('.hl', chain)), 1.2);
          msg.innerHTML = '천식 환자는 폐렴 진단 <b>즉시 중환자실로 이송</b>되어 집중 치료를 받았습니다. 그래서 사망률이 낮았던 것이죠. 숫자에는 이 맥락이 적혀 있지 않습니다.';
        } else if (a === 'ward' && c.mode === 1) {
          bW.disabled = true; D.sfx('thud');
          const before = new Set(c.dots[1].filter((d) => d.dot.classList.contains('dead')));
          const rings = c.dots[1].map((d) => d.ring);
          c.anim = gsap.timeline()
            .to(rings, { attr: { r: 0 }, duration: 0.3, stagger: { each: 0.004, from: 'random' } })
            .call(() => {
              c.paint(2);
              const fresh = c.dots[1].filter((d) => d.dot.classList.contains('dead') && !before.has(d)).map((d) => d.dot);
              gsap.fromTo(fresh, { attr: { r: 20 } }, { attr: { r: 12 }, duration: 0.45, stagger: 0.07, ease: 'back.out(3)' });
              D.count(rates[1], 5, Math.round(ALG.rate(c.G[1], true) * 100), 1.2, (v) => Math.round(v), 'power2.out');
            }, null, 0.5);
          rule.innerHTML = '천식이 있으면<br>사망 위험도가 <b>낮다?</b>'; $('.dt-ai', el).classList.add('bad');
          msg.innerHTML = `의사가 AI의 판단을 그대로 믿고 천식 환자를 일반 병동에 배치했다면 — 이 시연에서는 <b>100명 중 ${Math.round(ALG.rate(c.G[1], true) * 100)}명</b>. AI는 ‘천식 환자는 잘 치료되었으니 안전하다’는 <span class="hl">뒤집힌 인과관계</span>를 학습했던 겁니다.`;
          gsap.delayedCall(0.9, () => hlNow($('.dt-msg .hl', el)));
        }
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.dt-g h3, .dt-rate', el), { y: 20, opacity: 0, stagger: 0.08, duration: 0.4 }, 0.3)
        .from(c.dots.flat().map((d) => d.dot), { attr: { r: 0 }, duration: 0.25, stagger: { each: 0.004, from: 'random' }, ease: 'back.out(3)' }, 0.4)
        .from([$('.dt-ai', el), $('.dt-btns', el), msg, $('.dt-leg', el)], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from([$('.dt-quote', el), $('.dt-src', el)], { opacity: 0, duration: 0.6, stagger: 0.15 }, 1.4);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) c.anim.kill(); c.anim = null; },
  });

  /* ═════════ 04 두 개의 질문 ═════════ */
  D.define('why', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.q1 .mono', el), { scale: 0, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 0.2)
        .add(D.typed($('.q1 p', el), { dur: 1.4 }), 0.3)
        .from($('.q2 .mono', el), { scale: 0, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 1.8)
        .add(D.typed($('.q2 p', el), { dur: 1.5 }), 1.9);
      pen(tl, $$('.wq-mark path', el), 2.9, { dur: 0.6, stagger: 0.3 });
      const s1 = D.tl();
      s1.to($$('.wq', el), { opacity: 0.35, duration: 0.4 }, 0)
        .from($('.wx-big .x', el), { yPercent: 60, opacity: 0, rotation: -12, duration: 0.6, ease: 'back.out(2)' }, 0.1)
        .from($('.wx-big .ai', el), { yPercent: 60, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 0.25)
        .from($('.wx-en', el), { opacity: 0, x: -30, duration: 0.5 }, 0.7)
        .from($('.wx-ko', el), { opacity: 0, x: -30, duration: 0.5 }, 0.85)
        .from($('.wx-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 1.0);
      hl(s1, $('.wx-lead .hl', el), 1.4);
      handIn(s1, $('.wx-hand', el), 1.6);
      return [tl, s1];
    },
  });

  /* ═════════ 05 화이트박스 ═════════ */
  const TN = {
    q0: { x: 560, y: 60, w: 400, t: '최근 연체 기록이 있다?' },
    L0: { x: 170, y: 270, w: 210, t: '거절', leaf: 0 },
    q1: { x: 740, y: 270, w: 420, t: '소득에 비해 빚이 많다?' },
    L1: { x: 470, y: 450, w: 210, t: '승인', leaf: 1 },
    q2: { x: 880, y: 450, w: 400, t: '한 직장에 3년 이상?' },
    L2: { x: 700, y: 580, w: 210, t: '승인', leaf: 1 },
    L3: { x: 1000, y: 580, w: 190, t: '거절', leaf: 0 },
  };
  const TE = [['q0', 'L0', '예'], ['q0', 'q1', '아니오'], ['q1', 'L1', '아니오'], ['q1', 'q2', '예'], ['q2', 'L2', '예'], ['q2', 'L3', '아니오']];
  const WHY = {
    L0: '최근 연체 기록이 <span class="hl">있으므로</span> → <b>거절</b>',
    L1: '연체 기록이 없고 → 소득에 비해 빚이 <span class="hl">많지 않으므로</span> → <b>승인</b>',
    L2: '연체 기록이 없고 → 빚은 많지만 → 한 직장에 <span class="hl">3년 이상 다녔으므로</span> → <b>승인</b>',
    L3: '연체 기록은 없지만 → 소득에 비해 빚이 많고 → <span class="hl">재직 3년이 안 되므로</span> → <b>거절</b>',
  };
  D.define('white', {
    build(el, c) {
      const svg = $('.wb-tree', el), why = $('.wb-why p', el), qs = $$('.wb-q', el);
      const H = (k) => (TN[k].leaf !== undefined ? 64 : 76);
      c.edges = TE.map(([a, b, lab]) => {
        const A = TN[a], B = TN[b], x1 = A.x, y1 = A.y + H(a) / 2, x2 = B.x, y2 = B.y - H(b) / 2, my = (y1 + y2) / 2;
        const d = `M${x1} ${y1}C${x1} ${my} ${x2} ${my} ${x2} ${y2}`;
        S(svg, 'path', { class: 'wb-e', d });
        const hot = S(svg, 'path', { class: 'wb-eh', d });
        const L = hot.getTotalLength(); hot.style.strokeDasharray = L + 1; hot.style.strokeDashoffset = L + 1;
        const t = S(svg, 'text', { class: 'wb-el', x: (x1 + x2) / 2 + (x2 < x1 ? -18 : 18), y: my + 6, 'text-anchor': x2 < x1 ? 'end' : 'start' }); t.textContent = lab;
        return { a, b, hot, L, t };
      });
      c.nodes = {};
      Object.entries(TN).forEach(([k, n]) => {
        const g = S(svg, 'g', { class: 'wb-n' + (n.leaf !== undefined ? ' leaf ' + (n.leaf ? 'yes' : 'no') : ''), 'data-n': k });
        const h = H(k);
        S(g, 'rect', { x: n.x - n.w / 2, y: n.y - h / 2, width: n.w, height: h, rx: n.leaf !== undefined ? 32 : 10 });
        S(g, 'text', { x: n.x, y: n.y + (n.leaf !== undefined ? 11 : 9), 'text-anchor': 'middle' }).textContent = n.t;
        c.nodes[k] = g;
        gsap.set(g, { svgOrigin: `${n.x} ${n.y}` });
      });
      c.a = [0, 1, 0];
      c.render = (anim, reverse) => {
        const path = ALG.tree(c.a), leaf = path[path.length - 1], used = ALG.USED[leaf];
        qs.forEach((q, i) => {
          $$('.sw button', q).forEach((b) => b.classList.toggle('on', +b.dataset.v === c.a[i]));
          q.classList.toggle('unused', !used.includes(i));
        });
        Object.entries(c.nodes).forEach(([k, g]) => g.classList.toggle('on', path.includes(k)));
        const on = c.edges.filter((e) => path.includes(e.a) && path.includes(e.b) && path.indexOf(e.b) === path.indexOf(e.a) + 1);
        c.edges.forEach((e) => {
          const lit = on.includes(e); gsap.killTweensOf(e.hot);
          e.t.classList.toggle('on', lit);
          if (!anim) { e.hot.style.strokeDashoffset = lit ? 0 : e.L + 1; return; }
          const k = on.indexOf(e), delay = reverse ? (on.length - 1 - k) * 0.28 : k * 0.28;
          gsap.to(e.hot, { strokeDashoffset: lit ? 0 : (reverse ? -(e.L + 1) : e.L + 1), duration: lit ? 0.32 : 0.2, delay: lit ? delay : 0, ease: 'power2.inOut' });
        });
        why.innerHTML = WHY[leaf] + (used.length < 3 ? '<small>나머지 질문은 이 결론에 <b>쓰이지 않았습니다</b></small>' : '');
        if (anim) { gsap.fromTo(c.nodes[leaf], { scale: 1.25 }, { scale: 1, duration: 0.5, delay: reverse ? 0 : on.length * 0.28, ease: 'back.out(3)' }); hlNow($('.hl', why)); }
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.wb-q .sw button'), leaf = e.target.closest('.wb-n.leaf');
        if (b) { const i = +b.closest('.wb-q').dataset.k; c.a[i] = +b.dataset.v; D.sfx('key'); c.render(true, false); }
        else if (leaf) {
          const k = leaf.dataset.n;
          c.a = k === 'L0' ? [1, c.a[1], c.a[2]] : k === 'L1' ? [0, 0, c.a[2]] : k === 'L2' ? [0, 1, 1] : [0, 1, 0];
          D.sfx('flip'); c.render(true, true);
        }
      });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.wb-app', el), { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from(Object.values(c.nodes), { scale: 0, stagger: 0.08, duration: 0.4, ease: 'back.out(2.4)' }, 0.5)
        .from($$('.wb-e, .wb-el', svg), { opacity: 0, duration: 0.5 }, 0.9)
        .from($('.wb-why', el), { y: 20, opacity: 0, duration: 0.5 }, 1.2)
        .from([$('.wb-foot', el), $('.wb-src', el)], { opacity: 0, duration: 0.5, stagger: 0.1 }, 1.4);
      hl(tl, $('.wb-foot .hl', el), 1.8);
      handIn(tl, $('.wb-hand', el), 1.9);
      return [tl];
    },
    enter(el, c) { c.a = [0, 1, 0]; c.render(false); gsap.delayedCall(1.2, () => { if (D.ctx[D.cur].el === el) c.render(true, false); }); },
  });

  /* ═════════ 06 블랙박스 ═════════ */
  D.define('black', {
    build(el, c) {
      const cv = $('.bb-box canvas', el), ctx = cv.getContext('2d'), msg = $('.bb-msg', el), pB = $('.bb-p', el), rB = $('.bb-r', el);
      const ranges = $$('.bb-ctl input', el);
      c.L = 2; c.W = 5; c.trace = 0; c.tracing = false;
      c.layout = () => {
        const L = c.L, W = c.W, cols = L + 2, r = ALG.rng(L * 31 + W);
        c.cols = Array.from({ length: cols }, (_, j) => {
          const n = j === 0 ? 6 : j === cols - 1 ? 1 : W, x = 70 + (j / (cols - 1)) * 900;
          return Array.from({ length: n }, (_, i) => [x, n === 1 ? 220 : 36 + (i / (n - 1)) * 368]);
        });
        c.edges = [];
        for (let j = 0; j < cols - 1; j++) c.cols[j].forEach((a) => c.cols[j + 1].forEach((b) => c.edges.push({ a, b, j, w: (r() * 2 - 1) })));
        const n = ALG.netCount(L, W);
        pB.textContent = fmt(n.edges); rB.textContent = fmt(n.paths);
        c.dots = Array.from({ length: 26 }, () => ({ e: null, t: 1 + Math.random() }));
      };
      c.draw = () => {
        const ink = D.rgba('ink', 1), inkA = (a) => D.rgba('ink', a), redA = (a) => D.rgba('red', a), segs = c.cols.length - 1;
        ctx.clearRect(0, 0, 1040, 440);
        const dim = Math.min(1, 9 / Math.sqrt(c.edges.length));
        ctx.lineCap = 'round';
        for (const e of c.edges) {
          ctx.strokeStyle = inkA((0.08 + Math.abs(e.w) * 0.3) * dim + 0.03); ctx.lineWidth = 0.6 + Math.abs(e.w) * 1.6;
          ctx.beginPath(); ctx.moveTo(e.a[0], e.a[1]); ctx.lineTo(e.b[0], e.b[1]); ctx.stroke();
        }
        if (c.trace > 0) {
          for (const e of c.edges) {
            const f = D.clamp(c.trace * segs - (segs - 1 - e.j), 0, 1); if (f <= 0) continue;
            ctx.strokeStyle = redA((0.25 + Math.abs(e.w) * 0.6) * Math.min(1, 14 / Math.sqrt(c.edges.length)) + 0.08); ctx.lineWidth = 1 + Math.abs(e.w) * 2;
            ctx.beginPath(); ctx.moveTo(e.b[0], e.b[1]); ctx.lineTo(e.b[0] + (e.a[0] - e.b[0]) * f, e.b[1] + (e.a[1] - e.b[1]) * f); ctx.stroke();
          }
        }
        if (!c.tracing && c.trace === 0) for (const d of c.dots) {
          if (!d.e || d.t >= 1 || d.t < 0) continue;
          const x = d.e.a[0] + (d.e.b[0] - d.e.a[0]) * d.t, y = d.e.a[1] + (d.e.b[1] - d.e.a[1]) * d.t;
          ctx.fillStyle = D.rgba('sky', 1); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
        }
        c.cols.forEach((col, j) => col.forEach(([x, y]) => {
          const R = j === c.cols.length - 1 ? 16 : Math.max(5, 11 - c.W * 0.4);
          ctx.fillStyle = D.color('card'); ctx.strokeStyle = j === c.cols.length - 1 ? D.color('red') : ink; ctx.lineWidth = j === c.cols.length - 1 ? 4 : 2.2;
          ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke();
        }));
      };
      const MSG0 = '입력 데이터가 이 거미줄 속을 지나가면서 각 연결점에서 <b>미세한 가중치가 곱해지고 변환되어</b> 최종 답이 나옵니다. 손잡이로 층을 늘려 보세요.';
      c.reset = () => { if (c.tw) c.tw.kill(); c.tw = null; c.trace = 0; c.tracing = false; msg.innerHTML = MSG0; c.layout(); c.draw(); };
      c.run = () => {
        if (c.tracing) return;
        c.tracing = true; c.trace = 0; D.sfx('tick');
        const n = ALG.netCount(c.L, c.W);
        msg.innerHTML = '답에서 출발해 입력 쪽으로, 이 답에 손을 보탠 연결을 거꾸로 따라갑니다…';
        c.tw = gsap.to(c, { trace: 1, duration: 0.8 + c.L * 0.35, ease: 'power1.inOut', onUpdate: c.draw, onComplete() {
          c.tracing = false; D.sfx('bell');
          msg.innerHTML = `답 하나에 <b>${fmt(n.paths)}갈래</b>의 길이 모두 조금씩 기여했습니다. 수십만 명이 동시에 귓속말 게임을 하는데, 마지막 사람이 말한 문장이 어떻게 그렇게 됐는지를 <span class="hl">역추적하는 것</span>과 비슷하죠.`;
          hlNow($('.bb-msg .hl', el));
        } });
        D.count(rB, 0, n.paths, 0.8 + c.L * 0.35, fmt, 'power2.in');
      };
      ranges.forEach((r) => {
        r.addEventListener('input', () => { c[r.dataset.k] = +r.value; r.nextElementSibling.textContent = r.value; c.reset(); });
        r.addEventListener('change', () => r.blur());
      });
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=trace]')) { if (c.trace >= 1) { c.trace = 0; c.draw(); } c.run(); } });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.bb-box', el), { opacity: 0, scale: 0.96, duration: 0.7 }, 0.3)
        .from([$('.bb-ctl', el), $('.bb-read', el), msg], { y: 30, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.7);
      tap(tl, $('.bb-gpt', el), 1.1); hl(tl, $('.bb-gpt .hl', el), 1.5);
      const s1 = D.tl(); tap(s1, $('.bb-dl', el), 0, { rotation: 4 });
      s1.from($('.bb-dl .lo', el), { opacity: 0, x: -20, duration: 0.4 }, 0.3).from($('.bb-dl .hi', el), { opacity: 0, x: -20, duration: 0.4 }, 0.6);
      hl(s1, $$('.bb-dl .hl', el), 0.8);
      const s2 = D.tl(); tap(s2, $('.bb-term', el), 0, { rotation: -4 });
      return [tl, s1, s2];
    },
    enter(el, c) { c.L = 2; c.W = 5; $$('.bb-ctl input', el).forEach((r) => { r.value = c[r.dataset.k]; r.nextElementSibling.textContent = r.value; }); c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); c.tracing = false; },
    live(el, c) {
      let last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (c.tracing || c.trace > 0) return;
        for (const d of c.dots) {
          d.t += dt * 2.2;
          if (d.t >= 1) {
            const j = d.e && d.e.j < c.cols.length - 2 && Math.random() < 0.85 ? d.e.j + 1 : 0;
            const pool = c.edges.filter((e) => e.j === j && (!d.e || j === 0 || e.a === d.e.b));
            d.e = pool[(Math.random() * pool.length) | 0]; d.t = Math.random() < 0.3 ? -Math.random() : 0;
          }
        }
        c.draw();
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 07 그냥 믿으라고? ═════════ */
  const SHRUG = '“저도 왜 그런지 모르겠는데, 그렇게 결과가 나왔을 뿐입니다.”';
  D.define('trust', {
    build(el, c) {
      const cards = $$('.tr-c', el), say = $('.tr-say', el), ill = $('.tr-ill', el);
      c.asked = new Set();
      c.clear = () => { if (c.tw) c.tw.kill(); c.asked.clear(); cards.forEach((b) => b.classList.remove('asked', 'cur')); say.textContent = '카드를 눌러 ‘왜요?’라고 물어보세요.'; say.classList.add('hint'); };
      cards.forEach((b) => b.addEventListener('click', () => {
        cards.forEach((x) => x.classList.toggle('cur', x === b));
        b.classList.add('asked'); c.asked.add(b.dataset.i);
        if (c.tw) c.tw.kill(); say.classList.remove('hint');
        c.tw = D.typed(say, { text: SHRUG, dur: 1.4 });
        gsap.fromTo(ill, { rotation: -3 }, { rotation: 3, duration: 0.18, yoyo: true, repeat: 3, ease: 'sine.inOut', onComplete: () => gsap.set(ill, { rotation: 0 }) });
        gsap.fromTo($('.st', b), { scale: 1.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, delay: 1.2, ease: 'power3.in' });
        D.sfx('key');
      }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tr-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from(cards, { y: 80, opacity: 0, rotation: (i) => (i - 1) * 4, stagger: 0.12, duration: 0.6, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }, 0.5)
        .from(ill, { opacity: 0, y: 60, duration: 0.8, ease: 'power3.out' }, 0.8)
        .from($('.tr-bub', el), { opacity: 0, scale: 0.9, duration: 0.5, ease: 'back.out(2)' }, 1.1);
      hl(tl, $('.tr-lead .hl', el), 1.0);
      const s1 = D.tl(); s1.from($('.tr-q', el), { opacity: 0, x: -40, duration: 0.6 }, 0); hl(s1, $('.tr-q .hl', el), 0.4, { duration: 0.8 });
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });

  /* ═════════ 08 85%의 두 대답 ═════════ */
  D.define('xray', {
    build(el, c) {
      const svg = $('.xr-svg', el), say = $('.xr-say', el), tabs = $$('.xt', el), rs = $$('.xr-rs li', el), ans = $('.xr-ans', el);
      const r = ALG.rng(85);
      const defs = S(svg, 'defs');
      const pat = S(defs, 'pattern', { id: 'xrh', width: 10, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(35)' }); S(pat, 'path', { d: 'M0 0V10', class: 'xr-hp' });
      S(svg, 'path', { class: 'xr-body', d: 'M40 30C300 30 600 190 600 360C600 530 300 680 40 680Z' });
      const fib = S(svg, 'g', { class: 'xr-fib' });
      for (let k = 0; k < 16; k++) {
        const y0 = 80 + k * 36, cy = 360 + (y0 - 360) * 0.25 + (r() - 0.5) * 40, x2 = 380 + r() * 180;
        S(fib, 'path', { d: `M44 ${y0}C${160 + r() * 80} ${y0 + (r() - 0.5) * 60} ${260 + r() * 60} ${cy} ${x2} ${cy + (r() - 0.5) * 70}` });
      }
      // 종괴: 경계가 불규칙한 다각형
      const MX = 360, MY = 330, pts = [];
      for (let k = 0; k < 22; k++) { const a = (k / 22) * Math.PI * 2, rr = 64 + (k % 2 ? 18 : -4) + (r() - 0.5) * 22; pts.push([MX + Math.cos(a) * rr * 1.12, MY + Math.sin(a) * rr]); }
      const mass = 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z';
      S(svg, 'path', { class: 'xr-mass', d: mass });
      const calc = Array.from({ length: 9 }, (_, k) => { const a = r() * 6.28, d = 12 + r() * 46; return [MX + 10 + Math.cos(a) * d, MY - 6 + Math.sin(a) * d * 0.8, 3.5 + r() * 2.5]; });
      calc.forEach(([x, y, rr]) => S(svg, 'circle', { class: 'xr-calc', cx: x, cy: y, r: rr }));
      // 표시 겹
      const o0 = S(svg, 'g', { class: 'xr-o o0' });
      S(o0, 'rect', { x: MX - 120, y: MY - 110, width: 240, height: 220, rx: 6 });
      S(o0, 'text', { x: MX, y: MY - 124, 'text-anchor': 'middle' }).textContent = '이 부위';
      const o1 = S(svg, 'g', { class: 'xr-o o1', 'data-r': 0 });
      const edge = S(o1, 'path', { d: mass, class: 'pen-l' });
      S(o1, 'text', { x: MX, y: MY - 112, 'text-anchor': 'middle' }).textContent = '① 경계선이 고르지 않다';
      const o2 = S(svg, 'g', { class: 'xr-o o2', 'data-r': 1 });
      const rings = calc.map(([x, y]) => S(o2, 'circle', { cx: x, cy: y, r: 13 }));
      S(o2, 'text', { x: MX - 230, y: MY + 140 }).textContent = '② 미세한 석회화 점들';
      const o3 = S(svg, 'g', { class: 'xr-o o3', 'data-r': 2 });
      S(o3, 'path', { class: 'scan', d: `M90 ${MY}H590` });
      S(o3, 'rect', { class: 'hz', x: 90, y: 540, width: 500, height: 110, rx: 6 });
      const prof = []; for (let x = 90; x <= 590; x += 10) { const d = Math.abs(x - MX) < 76 ? 1 : Math.abs(x - MX) < 96 ? 0.55 : 0.18 + 0.08 * Math.sin(x / 17); prof.push(`${prof.length ? 'L' : 'M'}${x} ${640 - d * 88}`); }
      const pl = S(o3, 'path', { class: 'prof', d: prof.join('') });
      S(o3, 'text', { x: 100, y: 530 }).textContent = '③ 가로줄을 따라 잰 밀도';
      c.o = [o1, o2, o3]; c.parts = [edge, rings, pl];
      const SAY = ['“이 부위가 암입니다.”', '“경계선 불규칙성과 미세 석회화 패턴, 주변 조직과의 밀도 차이를 종합한 결과입니다.”'];
      c.focus = (k) => {
        rs.forEach((li, i) => li.classList.toggle('on', k === -1 || i === k));
        c.o.forEach((g, i) => { gsap.to(g, { opacity: k === -1 || i === k ? 1 : 0.12, duration: 0.3 }); });
        if (k >= 0) {
          D.sfx('tick');
          if (k === 0) gsap.fromTo(edge, { strokeDashoffset: +edge.dataset.len }, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' });
          if (k === 1) gsap.fromTo(rings, { attr: { r: 0 } }, { attr: { r: 13 }, stagger: 0.06, duration: 0.3, ease: 'back.out(3)' });
          if (k === 2) gsap.fromTo(pl, { strokeDashoffset: +pl.dataset.len }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' });
        }
      };
      [edge, pl].forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L + 1; p.dataset.len = L + 1; });
      c.mode = (m, anim) => {
        if (c.tw) c.tw.kill(); if (c.seq) c.seq.kill();
        tabs.forEach((t) => t.classList.toggle('on', +t.dataset.m === m));
        ans.classList.toggle('why', m === 1); el.classList.toggle('m1', m === 1);
        $$('.xr-cmp > div', el).forEach((d, i) => d.classList.toggle('dim', i !== m));
        gsap.set(o0, { opacity: m === 0 ? 1 : 0 });
        if (m === 0) { gsap.set(c.o, { opacity: 0 }); }
        c.tw = anim ? D.typed(say, { text: SAY[m], dur: m ? 2.2 : 0.8 }) : null;
        if (!anim) say.textContent = SAY[m];
        if (m === 1) {
          gsap.set(c.o, { opacity: 0 }); rs.forEach((li) => li.classList.remove('on'));
          c.seq = gsap.timeline({ delay: anim ? 0.6 : 0 });
          [0, 1, 2].forEach((k) => c.seq.call(() => { rs[k].classList.add('on'); gsap.to(c.o[k], { opacity: 1, duration: 0.3 }); if (k === 0) gsap.fromTo(edge, { strokeDashoffset: +edge.dataset.len }, { strokeDashoffset: 0, duration: 0.8 }); if (k === 1) gsap.fromTo(rings, { attr: { r: 0 } }, { attr: { r: 13 }, stagger: 0.05, duration: 0.3, ease: 'back.out(3)' }); if (k === 2) gsap.fromTo(pl, { strokeDashoffset: +pl.dataset.len }, { strokeDashoffset: 0, duration: 0.8 }); D.sfx('tick'); }, null, k * 0.7));
          if (!anim) c.seq.progress(1);
        }
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.xt'), li = e.target.closest('.xr-rs li');
        if (t) { D.sfx('flip'); c.mode(+t.dataset.m, true); }
        else if (li && ans.classList.contains('why')) { if (c.seq) c.seq.progress(1); const k = +li.dataset.r; c.cur = c.cur === k ? -1 : k; c.focus(c.cur); }
      });
      gsap.set(c.o, { opacity: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.xr-img', el), { opacity: 0, x: -60, duration: 0.7 }, 0.1)
        .from($$('.xr-fib path', svg), { opacity: 0, duration: 0.8, stagger: 0.03 }, 0.4)
        .from($('.xr-p', el), { opacity: 0, scale: 0.7, duration: 0.5, ease: 'back.out(2)' }, 0.5)
        .add(D.count($('.xr-pct', el), 0, 85, 1.0, (v) => Math.round(v), 'power2.out'), 0.5)
        .from($('.xr-pl', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from([$('.xr-tabs', el), ans], { y: 30, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.9)
        .from($$('.xr-cmp > div', el), { y: 40, opacity: 0, stagger: 0.2, duration: 0.5 }, 1.3);
      hl(tl, $$('.xr-cmp .hl', el), 1.8, { stagger: 0.3 });
      handIn(tl, $('.xr-hand', el), 2.0);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.cur = -1; c.mode(atEnd ? 1 : 0, false); if (!atEnd) gsap.delayedCall(1.3, () => { if (D.ctx[D.cur].el === el && !el.classList.contains('m1')) c.mode(0, true); }); },
    leave(el, c) { if (c.tw) c.tw.kill(); if (c.seq) c.seq.kill(); },
  });

  /* ═════════ 09 세 가지 열쇠 ═════════ */
  D.define('keys', {
    build(el, c) {
      const svg = $('.ky-box', el), cards = $$('.ky-c', el);
      const web = S(svg, 'g', { class: 'ky-web' });
      const r = ALG.rng(9), pts = Array.from({ length: 16 }, () => [150 + r() * 460, 60 + r() * 80]);
      pts.forEach((a, i) => pts.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 130) S(web, 'path', { d: `M${a[0]} ${a[1]}L${b[0]} ${b[1]}` }); }));
      pts.forEach(([x, y]) => S(web, 'circle', { cx: x, cy: y, r: 6 }));
      S(svg, 'path', { class: 'ky-back', d: 'M100 150L160 110H600L660 150' });
      S(svg, 'rect', { class: 'ky-front', x: 100, y: 150, width: 560, height: 230, rx: 6 });
      const hatch = S(svg, 'g', { class: 'ky-hatch' }); for (let x = 120; x < 660; x += 26) S(hatch, 'path', { d: `M${x} 376L${x + 40} 154` });
      const lid = S(svg, 'path', { class: 'ky-lid', d: 'M92 150H668L640 120H120Z' });
      c.lid = lid;
      c.locks = [220, 380, 540].map((x, i) => {
        const g = S(svg, 'g', { class: 'ky-lock' });
        const sh = S(g, 'path', { class: 'sh', d: `M${x - 22} 250V226A22 22 0 0 1 ${x + 22} 226V250` });
        S(g, 'rect', { x: x - 36, y: 248, width: 72, height: 62, rx: 8 });
        S(g, 'circle', { class: 'kh', cx: x, cy: 274, r: 7 }); S(g, 'path', { class: 'kh', d: `M${x} 278V294` });
        S(g, 'text', { x, y: 344, 'text-anchor': 'middle' }).textContent = String(i + 1).padStart(2, '0');
        return { g, sh, x };
      });
      c.open = new Set();
      c.set = (k, on, anim) => {
        const L = c.locks[k];
        if (on) c.open.add(k); else c.open.delete(k);
        cards[k].classList.toggle('on', on); L.g.classList.toggle('open', on);
        gsap.to(L.sh, { y: on ? -18 : 0, rotation: on ? -24 : 0, svgOrigin: `${L.x + 22} 250`, duration: anim ? 0.45 : 0, ease: on ? 'back.out(3)' : 'power2.out' });
        const all = c.open.size === 3;
        gsap.to(lid, { rotation: all ? -7 : 0, y: all ? -76 : 0, x: all ? -10 : 0, svgOrigin: '92 150', duration: anim ? 0.7 : 0, ease: 'power3.out' });
        gsap.to(web, { opacity: all ? 1 : 0, duration: anim ? 0.6 : 0, delay: all && anim ? 0.3 : 0 });
        if (anim && on) { D.sfx(all ? 'bell' : 'key'); hlNow($$('.hl', cards[k])); }
      };
      cards.forEach((b, k) => {
        const go = () => c.set(k, !c.open.has(k), true);
        b.addEventListener('click', go);
      });
      c.reset = () => { [0, 1, 2].forEach((k) => c.set(k, false, false)); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ky-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(svg, { opacity: 0, y: 30, duration: 0.6 }, 0.3)
        .from(c.locks.map((l) => l.g), { scale: 0, transformOrigin: '50% 50%', stagger: 0.1, duration: 0.4, ease: 'back.out(2.4)' }, 0.6)
        .from(cards, { y: 90, opacity: 0, stagger: 0.12, duration: 0.6, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      handIn(tl, $('.ky-hand', el), 1.3);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    key(e, c) { if (e.key >= '1' && e.key <= '3') { const k = +e.key - 1; c.set(k, !c.open.has(k), true); return true; } return false; },
  });

  /* ═════════ 10 탐정의 실험 ═════════ */
  const FEAT = [
    { name: '연소득', f: (v) => won(v) },
    { name: '기존 대출', f: (v) => (v ? won(v) : '없음') },
    { name: '최근 연체', f: (v) => `${v}회` },
    { name: '재직 기간', f: (v) => `${v}년` },
  ];
  D.define('probe', {
    build(el, c) {
      const ins = $$('.pb-f input', el), outs = $$('.pb-f output', el), labs = $$('.pb-f', el), bars = $$('.pb-b', el), outB = $('.pb-out b', el), msg = $('.pb-msg', el), sum = $('.pb-sum', el), btn = $('[data-act=probe]', el);
      c.x = ALG.APP.slice();
      const PX = 7.5; // 1%p = 7.5px
      c.showBars = (phi, anim) => {
        bars.forEach((b, i) => {
          const v = phi[i] * 100, u = $('u', b);
          gsap.to(u, { width: Math.min(210, Math.abs(v) * PX), x: v < 0 ? -Math.min(210, Math.abs(v) * PX) : 0, duration: anim ? 0.6 : 0, delay: anim ? i * 0.12 : 0, ease: 'power2.out' });
          u.classList.toggle('neg', v < 0);
          $('b', b).textContent = (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
        });
        const f = ALG.loan(c.x) * 100, f0 = ALG.loan(ALG.BASE) * 100;
        sum.innerHTML = `평균적인 신청자 <b class="mono">${f0.toFixed(1)}%</b> ${f >= f0 ? '+' : '−'} 막대의 합 <b class="mono">${Math.abs(f - f0).toFixed(1)}%p</b> = 이 신청자 <b class="mono">${f.toFixed(1)}%</b>`;
      };
      c.render = (anim) => {
        ins.forEach((r, i) => { r.value = c.x[i]; outs[i].textContent = FEAT[i].f(c.x[i]); });
        const p = ALG.loan(c.x) * 100;
        outB.textContent = Math.round(p);
        $('.pb-box', el).classList.toggle('ok', p >= 50);
        c.showBars(ALG.shap(c.x), anim);
      };
      c.stop = () => { if (c.seq) c.seq.kill(); c.seq = null; labs.forEach((l) => l.classList.remove('probe')); bars.forEach((b) => b.classList.remove('probe')); btn.disabled = false; };
      c.probe = () => {
        c.stop(); btn.disabled = true;
        const x = c.x.slice(), p0 = ALG.loan(x) * 100;
        const seq = gsap.timeline({ onComplete() { btn.disabled = false; c.seq = null; } }); c.seq = seq;
        x.forEach((v, i) => {
          const at = i * 1.5, y = x.slice(); y[i] = ALG.BASE[i];
          const p1 = ALG.loan(y) * 100, o = { v };
          seq.call(() => { labs.forEach((l, k) => l.classList.toggle('probe', k === i)); bars.forEach((b, k) => b.classList.toggle('probe', k === i)); D.sfx('tick');
            msg.innerHTML = `<b>${FEAT[i].name}</b>${_bat(FEAT[i].name) ? "을" : "를"} ${FEAT[i].f(v)} → 평균값 ${FEAT[i].f(ALG.BASE[i])}${_ro(FEAT[i].f(ALG.BASE[i]))} 바꿔 보면…`; }, null, at)
            .to(o, { v: ALG.BASE[i], duration: 0.45, ease: 'power2.inOut', onUpdate() { const z = x.slice(); z[i] = o.v; ins[i].value = o.v; outB.textContent = Math.round(ALG.loan(z) * 100); } }, at + 0.15)
            .call(() => { msg.innerHTML = `<b>${FEAT[i].name}</b>${_bat(FEAT[i].name) ? "을" : "를"} ${FEAT[i].f(v)} → ${FEAT[i].f(ALG.BASE[i])}${_ro(FEAT[i].f(ALG.BASE[i]))} 바꾸면 승인 확률 ${p0.toFixed(0)}% → <b>${p1.toFixed(0)}%</b> <span class="mono">(${p1 >= p0 ? '+' : '−'}${Math.abs(p1 - p0).toFixed(1)}%p)</span>`; }, null, at + 0.65)
            .to(o, { v, duration: 0.35, ease: 'power2.inOut', onUpdate() { const z = x.slice(); z[i] = o.v; ins[i].value = o.v; outB.textContent = Math.round(ALG.loan(z) * 100); } }, at + 1.1);
        });
        seq.call(() => {
          labs.forEach((l) => l.classList.remove('probe')); bars.forEach((b) => b.classList.remove('probe'));
          const phi = ALG.shap(c.x), order = phi.map((v, i) => [v, i]).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0]));
          c.showBars(phi, true); D.sfx('bell');
          const [v, i] = order[0];
          msg.innerHTML = `조건을 하나씩, 모든 순서로 바꿔 본 결과: 이 판정에 가장 크게 작용한 것은 <span class="hl">${FEAT[i].name}(${FEAT[i].f(c.x[i])})</span> — 승인 확률을 ${Math.abs(v * 100).toFixed(1)}%p ${v < 0 ? '낮췄습니다' : '높였습니다'}. 블랙박스를 열지 않고도 각 입력이 기여한 정도를 알아냈습니다.`;
          gsap.delayedCall(0.3, () => hlNow($('.pb-msg .hl', el)));
        }, null, x.length * 1.5);
      };
      ins.forEach((r, i) => {
        r.addEventListener('input', () => { c.stop(); c.x[i] = +r.value; c.render(false); msg.innerHTML = '조건을 바꾸면 승인 확률과 막대가 바로 따라 움직입니다. 다시 ‘탐정 모드’를 눌러 보세요.'; });
        r.addEventListener('change', () => r.blur());
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.pb-btns [data-act]'); if (!b) return;
        if (b.dataset.act === 'probe') c.probe(); else { c.stop(); c.x = ALG.APP.slice(); c.render(true); msg.innerHTML = MSG0; D.sfx('flip'); }
      });
      const MSG0 = '이 신청자는 왜 승인 확률이 낮을까요? 블랙박스 속은 볼 수 없지만, <b>입력값을 조금씩 바꿔 보면서</b> 결과가 어떻게 달라지는지 실험할 수는 있습니다.';
      c.reset = () => { c.stop(); c.x = ALG.APP.slice(); c.render(false); bars.forEach((b) => { gsap.set($('u', b), { width: 0, x: 0 }); $('b', b).textContent = '?'; }); sum.textContent = '탐정 모드로 실험해 보세요'; msg.innerHTML = MSG0; };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pb-in', el), { x: -60, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.pb-box', el), { scale: 0.8, opacity: 0, duration: 0.6, ease: 'back.out(1.8)' }, 0.5)
        .from($('.pb-bars', el), { x: 60, opacity: 0, duration: 0.6 }, 0.7)
        .from([$('.pb-btns', el), msg, $('.pb-src', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.9);
      hl(tl, $('.pb-bars h3 .hl', el), 1.2);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 11 회로 추적 ═════════ */
  const STAGES = [
    { t: '시대', d: '먼저 시대 관련 특징이 켜지고' },
    { t: '관련 인물', d: '다음으로 관련 인물에 대한 특징이 켜지며' },
    { t: '인과관계', d: '인과관계를 인코딩하는 특징이 작동하고' },
    { t: '서술 구조 · 사실 주장', d: '마지막으로 서술 구조와 사실 주장에 관한 특징이 활성화되면서' },
  ];
  D.define('circuit', {
    build(el, c) {
      const svg = $('.ct-svg', el), msg = $('.ct-msg', el), bR = $('[data-act=run]', el), bS = $('[data-act=scan]', el);
      const r = ALG.rng(1414), XS = [430, 700, 970, 1240];
      const q = S(svg, 'g', { class: 'ct-io q' });
      S(q, 'rect', { x: 10, y: 170, width: 250, height: 150, rx: 10 });
      const qt = S(q, 'text', { x: 135, y: 232, 'text-anchor': 'middle' }); qt.textContent = '역사적 사건에';
      S(q, 'text', { x: 135, y: 268, 'text-anchor': 'middle' }).textContent = '대해 묻는다';
      const an = S(svg, 'g', { class: 'ct-io a' });
      S(an, 'rect', { x: 1420, y: 170, width: 250, height: 150, rx: 10 });
      S(an, 'text', { x: 1545, y: 252, 'text-anchor': 'middle' }).textContent = '응답 생성';
      const eg = S(svg, 'g'), hg = S(svg, 'g');
      c.cols = XS.map((x, s) => Array.from({ length: 5 }, (_, i) => ({ x, y: 90 + i * 80 + (s % 2 ? 20 : 0), on: false })));
      c.lit = c.cols.map(() => { const a = shuffle(r, [0, 1, 2, 3, 4]); return [a[0], a[1]]; });
      c.lines = [];
      const line = (a, b, hot, s) => {
        const d = `M${a[0]} ${a[1]}C${(a[0] + b[0]) / 2} ${a[1]} ${(a[0] + b[0]) / 2} ${b[1]} ${b[0]} ${b[1]}`;
        S(eg, 'path', { class: 'ct-e', d });
        if (hot) { const p = S(hg, 'path', { class: 'ct-eh', d }); const L = p.getTotalLength(); p.style.strokeDasharray = L + 1; p.style.strokeDashoffset = L + 1; c.lines.push({ p, L, s }); }
      };
      c.cols[0].forEach((n, i) => line([260, 245], [n.x, n.y], c.lit[0].includes(i), 0));
      for (let s = 0; s < 3; s++) c.cols[s].forEach((a, i) => c.cols[s + 1].forEach((b, j) => { if (r() < 0.45 || (c.lit[s].includes(i) && c.lit[s + 1].includes(j))) line([a.x, a.y], [b.x, b.y], c.lit[s].includes(i) && c.lit[s + 1].includes(j), s + 1); }));
      c.cols[3].forEach((n, i) => line([n.x, n.y], [1420, 245], c.lit[3].includes(i), 4));
      c.nodes = c.cols.map((col, s) => col.map((n, i) => { const e = S(svg, 'circle', { class: 'ct-n', cx: n.x, cy: n.y, r: 17 }); e.dataset.s = s; e.dataset.i = i; return e; }));
      c.labs = XS.map((x, s) => { const t = S(svg, 'text', { class: 'ct-lb', x, y: 40, 'text-anchor': 'middle' }); t.textContent = STAGES[s].t; return t; });
      XS.forEach((x, s) => { S(svg, 'text', { class: 'ct-no', x, y: 520, 'text-anchor': 'middle' }).textContent = `${s + 1}단계`; });
      // 안전 점검 줄
      const rail = S(svg, 'g', { class: 'ct-rail' });
      S(rail, 'rect', { x: 330, y: 470 + 70, width: 1020, height: 0, rx: 0 });
      c.safe = [['기만적 행동', 560], ['위험한 능력', 1110]].map(([t, x]) => {
        const g = S(svg, 'g', { class: 'ct-safe' });
        S(g, 'rect', { x: x - 170, y: 548, width: 340, height: 50, rx: 25 });
        S(g, 'circle', { cx: x - 140, cy: 573, r: 10 });
        const tx = S(g, 'text', { x: x - 118, y: 581 }); tx.textContent = `${t} 관련 특징`;
        return { g, tx, t };
      });
      const scanL = S(svg, 'rect', { class: 'ct-scan', x: 300, y: 60, width: 14, height: 540, rx: 7 });
      c.scanL = scanL;
      c.reset = () => {
        if (c.tl) c.tl.kill(); c.tl = null;
        c.lines.forEach((l) => { l.p.style.strokeDashoffset = l.L + 1; });
        c.nodes.flat().forEach((n) => n.classList.remove('on'));
        c.labs.forEach((t) => t.classList.remove('on')); an.classList.remove('on'); q.classList.remove('on');
        c.safe.forEach((s) => { s.g.classList.remove('done'); s.tx.textContent = `${s.t} 관련 특징`; });
        gsap.set(scanL, { opacity: 0, x: 0 });
        bR.disabled = false; bS.disabled = true; bR.textContent = '▶ 경로 추적';
        msg.innerHTML = '모델에게 역사적 사건에 대해 물으면 내부에서 어떤 회로가 켜질까요? <b>▶ 경로 추적</b>을 눌러 보세요.';
      };
      c.run = () => {
        c.reset(); bR.disabled = true; q.classList.add('on');
        const tl = gsap.timeline({ onComplete() { bS.disabled = false; bR.disabled = false; bR.textContent = '↺ 다시 추적'; } }); c.tl = tl;
        for (let s = 0; s < 5; s++) {
          const at = s * 1.0;
          tl.to(c.lines.filter((l) => l.s === s).map((l) => l.p), { strokeDashoffset: 0, duration: 0.5, ease: 'power1.inOut' }, at);
          if (s < 4) {
            tl.call(() => {
              c.lit[s].forEach((i) => c.nodes[s][i].classList.add('on')); c.labs[s].classList.add('on'); D.sfx('tick');
              msg.innerHTML = `<span class="mono">${s + 1}/4</span> ${STAGES[s].d}…`;
            }, null, at + 0.45)
              .fromTo(c.lit[s].map((i) => c.nodes[s][i]), { attr: { r: 28 } }, { attr: { r: 17 }, duration: 0.4, ease: 'back.out(3)' }, at + 0.45);
          } else tl.call(() => { an.classList.add('on'); D.sfx('bell'); msg.innerHTML = '응답이 생성됩니다. AI의 사고 과정을 <span class="hl">실시간으로 관찰할 수 있다</span>는 것을 증명한 셈이죠. 이제 <b>안전 점검</b>을 눌러 보세요.'; hlNow($('.ct-msg .hl', el)); }, null, at + 0.5);
        }
      };
      c.scan = () => {
        bS.disabled = true; bR.disabled = true;
        const tl = gsap.timeline({ onComplete() { bR.disabled = false; } }); c.tl = tl;
        tl.set(scanL, { opacity: 1, x: 0 }).to(scanL, { x: 1060, duration: 1.8, ease: 'power1.inOut' })
          .call(() => { c.safe[0].g.classList.add('done'); c.safe[0].tx.textContent = '기만적 행동 — 켜지지 않음'; D.sfx('key'); }, null, 0.75)
          .call(() => { c.safe[1].g.classList.add('done'); c.safe[1].tx.textContent = '위험한 능력 — 켜지지 않음'; D.sfx('key'); }, null, 1.55)
          .to(scanL, { opacity: 0, duration: 0.3 })
          .call(() => { msg.innerHTML = '모델 내부에서 기만적 행동이나 위험한 능력과 관련된 특징이 존재하는지를 검사하는 <span class="hl">실제 안전장치로 활용된 첫 사례</span>로 기록되었습니다. <small>(화면의 점검 결과는 시연)</small>'; hlNow($('.ct-msg .hl', el)); D.sfx('bell'); });
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.ct-btns [data-act]'); if (!b) return; if (b.dataset.act === 'run') c.run(); else c.scan(); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ct-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from([q, an], { opacity: 0, scale: 0.8, transformOrigin: '50% 50%', duration: 0.5, stagger: 0.15 }, 0.3)
        .from(c.nodes.flat(), { attr: { r: 0 }, stagger: 0.02, duration: 0.3, ease: 'back.out(3)' }, 0.5)
        .from($$('.ct-e', svg), { opacity: 0, duration: 0.6 }, 0.8)
        .from([...c.labs, ...$$('.ct-no', svg)], { opacity: 0, y: 10, stagger: 0.05, duration: 0.4 }, 0.9)
        .from(c.safe.map((s) => s.g), { opacity: 0, y: 20, stagger: 0.1, duration: 0.4 }, 1.1)
        .from([$('.ct-btns', el), msg, $('.ct-src', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.4 }, 1.2);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.tl) c.tl.kill(); },
  });

  /* ═════════ 12 개념 단위로 (SAE) ═════════ */
  D.define('sae', {
    build(el, c) {
      const nsvg = $('.sa-n svg', el), list = $('.sa-c ul', el), sbs = $$('.sb', el), dec = $('[data-act=dec]', el);
      c.dict = ALG.makeDict(2026);
      S(nsvg, 'path', { class: 'sa-ax', d: 'M10 150H590' });
      c.nb = Array.from({ length: 12 }, (_, i) => {
        const x = 30 + i * 47;
        const b = S(nsvg, 'rect', { class: 'sa-nb', x: x - 15, y: 150, width: 30, height: 0, rx: 3 });
        S(nsvg, 'text', { class: 'sa-nt', x, y: 292, 'text-anchor': 'middle' }).textContent = i + 1;
        return b;
      });
      list.innerHTML = ALG.CONCEPTS.map((t, k) => `<li class="${k >= 6 ? 'risk' : ''}"><span>${t}</span><i><u></u></i><b class="mono">·</b></li>`).join('');
      c.rows = $$('li', list);
      c.setNeurons = (x, anim) => x.forEach((v, i) => {
        const h = Math.min(135, Math.abs(v) * 160);
        gsap.to(c.nb[i], { attr: { y: v >= 0 ? 150 - h : 150, height: h }, duration: anim ? 0.5 : 0, delay: anim ? i * 0.02 : 0, ease: 'power2.out' });
        c.nb[i].classList.toggle('neg', v < 0);
      });
      c.clearC = () => c.rows.forEach((li) => { gsap.set($('u', li), { width: 0 }); $('b', li).textContent = '·'; li.classList.remove('on'); });
      c.pick = (s) => {
        c.s = s; c.n = (c.n || 0) + 1;
        sbs.forEach((b) => b.classList.toggle('on', +b.dataset.s === s));
        c.amps = s < 2 ? ALG.SCEN[s] : ALG.randScen(c.n * 7 + 3);
        c.x = ALG.signal(c.dict, c.amps, c.n);
        c.setNeurons(c.x, true); c.clearC(); dec.disabled = false; c.done = false;
        $('.sa-c', el).classList.remove('alert');
        D.sfx('tick');
      };
      c.decode = () => {
        if (!c.x) return;
        const f = ALG.encode(c.dict, c.x);
        c.rows.forEach((li, k) => {
          const v = f[k] / (1 - ALG.TH), on = f[k] > 0.05;
          gsap.to($('u', li), { width: Math.min(1, v) * 230, duration: 0.6, delay: k * 0.06, ease: 'power2.out' });
          li.classList.toggle('on', on); $('b', li).textContent = on ? v.toFixed(2) : '0';
        });
        const risk = f[6] > 0.05 || f[7] > 0.05;
        $('.sa-c', el).classList.toggle('alert', risk);
        c.done = true; D.sfx(risk ? 'thud' : 'bell');
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.sb'); if (b) { c.pick(+b.dataset.s); return; }
        if (e.target.closest('[data-act=dec]')) c.decode();
      });
      c.reset = () => { c.n = 0; c.x = null; sbs.forEach((b) => b.classList.remove('on')); c.setNeurons(Array(12).fill(0), false); c.clearC(); dec.disabled = true; $('.sa-c', el).classList.remove('alert'); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sa-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sa-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0.3)
        .from([$('.sa-sc', el), $('.sa-n', el)], { x: -50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.5)
        .from($('.sa-fn', el), { opacity: 0, scale: 0.8, duration: 0.5 }, 0.7)
        .from(c.rows, { x: 40, opacity: 0, stagger: 0.05, duration: 0.4 }, 0.8)
        .from($('.sa-c h3', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from($('.sa-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      hl(tl, $('.sa-lead .hl', el), 0.9);
      tl.call(() => { if (!c.x) c.pick(0); }, null, 1.4);
      const s1 = D.tl();
      tap(s1, $('.sa-ibm', el), 0, { rotation: 5 }); hl(s1, $('.sa-ibm .hl', el), 0.4);
      tap(s1, $('.sa-pal', el), 0.35, { rotation: -5 }); hl(s1, $('.sa-pal .hl', el), 0.8);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 13 검증하고 설명하라 ═════════ */
  D.define('motto', {
    build(el, c) {
      const left = D.split($('.mt-l', el));
      c.br = D.split($('.mt-r', el)); c.ch = [...left, ...c.br];
      const tl = D.tl(); kick(tl, el);
      tl.from(c.ch, { y: 60, opacity: 0, stagger: 0.04, duration: 0.5, ease: 'back.out(2)' }, 0.2)
        .from($('.mt-why', el), { opacity: 0, y: 20, duration: 0.5 }, 0.9)
        .from($('.mt-ill', el), { opacity: 0, x: 60, duration: 0.8, ease: 'power3.out' }, 0.6);
      handIn(tl, $('.mt-hand', el), 1.3);
      const s1 = D.tl();
      pen(s1, $('.mt-strike path', el), 0, { dur: 0.5 });
      s1.to(c.br, { y: (i) => 40 + i * 14, rotation: (i) => (i - 1) * 18, opacity: 0.35, duration: 0.6, ease: 'power2.in', stagger: 0.05 }, 0.3)
        .to($('.mt-hand', el), { opacity: 0, duration: 0.3 }, 0)
        .from($('.mt-to', el), { opacity: 0, x: -30, duration: 0.4 }, 0.6)
        .add(D.typed($('.mt-new', el), { dur: 1.0 }), 0.8)
        .from($('.mt-end', el), { opacity: 0, y: 20, duration: 0.6 }, 1.8);
      hl(s1, $('.mt-end .hl', el), 2.2, { duration: 0.9 });
      return [tl, s1];
    },
    live(el, c) {
      // 화면 전환 중에도 맞도록, 변형과 상관없는 레이아웃 위치(offsetLeft)로 잰다
      const h = $('.mt-old', el);
      const pos = c.ch.map((e) => ({ e, x: h.offsetLeft + e.offsetLeft + e.offsetWidth / 2, y: h.offsetTop + e.offsetTop + e.offsetHeight / 2, dx: 0, dy: 0, rot: 0 }));
      const sets = pos.map((p) => ({ x: gsap.quickSetter(p.e, 'x', 'px'), r: gsap.quickSetter(p.e, 'rotation', 'deg') }));
      const tick = () => {
        if (D.step >= 1) return;
        const P = D.pointer;
        pos.forEach((p, i) => {
          const isBr = c.br.includes(p.e), dx = p.x - P.x, dy = p.y - P.y, d = Math.hypot(dx, dy), R = isBr ? 190 : 120;
          const k = d < R ? (1 - d / R) : 0, tx = k * (dx / (d || 1)) * (isBr ? 70 : 26), tr = k * (isBr ? 30 : 8) * Math.sign(dx || 1);
          p.dx += (tx - p.dx) * 0.18; p.rot += (tr - p.rot) * 0.18;
          sets[i].x(p.dx); sets[i].r(p.rot);
        });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); if (D.step < 1) gsap.set(c.ch, { x: 0, rotation: 0 }); };
    },
  });

  /* ═════════ 14 ‘왜?’라고 물을 권리 ═════════ */
  const TIERS = [
    { t: '허용 불가 위험', r: '전면 금지', y0: 0, y1: 120 },
    { t: '고위험', r: '엄격한 규제 · ‘설명을 받을 권리’', y0: 132, y1: 262 },
    { t: '제한 위험', r: '투명성 의무', y0: 274, y1: 394 },
    { t: '최소 위험', r: '자율 규제', y0: 406, y1: 526 },
  ];
  const CHIPS = [['의료 진단', 1], ['스팸 필터', 3], ['사회적 점수 매기기', 0], ['챗봇', 2], ['채용 심사', 1]];
  D.define('law', {
    build(el, c) {
      const svg = $('.lw-pyr', el), box = $('.lw-chips', el), score = $('.lw-score', el), wrap = $('.lw', el);
      const HW = (y) => 96 + 180 * (y / 526), CX = 290;
      c.tiers = TIERS.map((T, k) => {
        const g = S(svg, 'g', { class: 'lw-t t' + k });
        S(g, 'path', { d: `M${CX - HW(T.y0)} ${T.y0}H${CX + HW(T.y0)}L${CX + HW(T.y1)} ${T.y1}H${CX - HW(T.y1)}Z` });
        S(g, 'text', { class: 'nm', x: 610, y: (T.y0 + T.y1) / 2 - 6 }).textContent = T.t;
        S(g, 'text', { class: 'rl', x: 610, y: (T.y0 + T.y1) / 2 + 26 }).textContent = T.r;
        S(g, 'path', { class: 'ld', d: `M${CX + HW((T.y0 + T.y1) / 2) + 10} ${(T.y0 + T.y1) / 2}H596` });
        return { g, T, n: 0 };
      });
      c.chips = CHIPS.map(([t, k], i) => {
        const b = document.createElement('button'); b.className = 'lw-chip'; b.textContent = t; b.dataset.k = k; box.appendChild(b);
        return { b, k, t, done: false, i };
      });
      const sx = () => svg.getBoundingClientRect();
      const tierAt = (cx, cy) => { const r = sx(), sy = (cy - r.top) / r.height * 560; return c.tiers.findIndex((t) => sy >= t.T.y0 - 6 && sy <= t.T.y1 + 6 && cx >= r.left && cx <= r.right); };
      c.place = (ch, anim) => {
        const t = c.tiers[ch.k], slot = t.n++, wr = wrap.getBoundingClientRect(), r = sx(), k = r.height / 560;
        const n = CHIPS.filter((x) => x[1] === ch.k).length, cy = r.top + ((t.T.y0 + t.T.y1) / 2) * k, cx = r.left + (CX + (n > 1 ? (slot - 0.5) * 150 : 0)) * k;
        ch.done = true; ch.b.classList.add('done'); ch.b.disabled = true;
        const br = ch.b.getBoundingClientRect();
        gsap.to(ch.b, { x: '+=' + (cx - (br.left + br.width / 2)) / D.scale, y: '+=' + (cy - (br.top + br.height / 2)) / D.scale, scale: 0.92, duration: anim ? 0.45 : 0, ease: 'back.out(1.6)' });
        void wr;
        t.g.classList.add('hit'); setTimeout(() => t.g.classList.remove('hit'), 500);
        const m = c.chips.filter((x) => x.done).length; score.textContent = `${m} / 5`;
        if (m === 5) { score.classList.add('win'); c.tiers[1].g.classList.add('star'); D.sfx('bell'); } else D.sfx('key');
      };
      c.wrong = (ch) => { D.sfx('thud'); gsap.fromTo(ch.b, { x: '-=10' }, { x: '+=10', duration: 0.07, repeat: 5, yoyo: true, onComplete: () => gsap.to(ch.b, { x: 0, y: 0, duration: 0.35, ease: 'power2.out' }) }); };
      c.chips.forEach((ch) => {
        let drag = false, x0 = 0, y0 = 0, moved = false;
        ch.b.addEventListener('pointerdown', (e) => { if (ch.done) return; drag = true; moved = false; x0 = e.clientX; y0 = e.clientY; ch.b.setPointerCapture(e.pointerId); ch.b.classList.add('drag'); c.sel = ch; c.chips.forEach((o) => o.b.classList.toggle('sel', o === ch)); });
        ch.b.addEventListener('pointermove', (e) => { if (!drag) return; const dx = (e.clientX - x0) / D.scale, dy = (e.clientY - y0) / D.scale; if (Math.hypot(dx, dy) > 6) moved = true; gsap.set(ch.b, { x: dx, y: dy }); });
        const up = (e) => {
          if (!drag) return; drag = false; ch.b.classList.remove('drag');
          if (!moved) { gsap.set(ch.b, { x: 0, y: 0 }); return; }  // 클릭: 선택만(이어서 단계를 누르면 놓인다)
          const k = tierAt(e.clientX, e.clientY);
          if (k < 0) gsap.to(ch.b, { x: 0, y: 0, duration: 0.35, ease: 'power2.out' });
          else if (k === ch.k) { c.sel = null; ch.b.classList.remove('sel'); c.place(ch, true); }
          else c.wrong(ch);
        };
        ch.b.addEventListener('pointerup', up); ch.b.addEventListener('pointercancel', up);
      });
      svg.addEventListener('click', (e) => {
        const g = e.target.closest('.lw-t'); if (!g || !c.sel || c.sel.done) return;
        const k = c.tiers.findIndex((t) => t.g === g), ch = c.sel;
        if (k === ch.k) { c.sel = null; ch.b.classList.remove('sel'); c.place(ch, true); } else c.wrong(ch);
      });
      c.reset = () => {
        c.sel = null; c.tiers.forEach((t) => { t.n = 0; t.g.classList.remove('star', 'hit'); });
        c.chips.forEach((ch) => { ch.done = false; ch.b.disabled = false; ch.b.classList.remove('done', 'sel', 'drag'); gsap.set(ch.b, { x: 0, y: 0, scale: 1 }); });
        score.textContent = '0 / 5'; score.classList.remove('win');
      };
      c.solve = () => { c.chips.forEach((ch) => { if (!ch.done) c.place(ch, false); }); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.lw-gdpr', el), { opacity: 0, y: 20, duration: 0.5 }, 0.3)
        .from(c.tiers.map((t) => t.g), { opacity: 0, y: -30, stagger: 0.12, duration: 0.5, ease: 'back.out(1.6)' }, 0.5)
        .from($$('.lw-chips > *', el), { opacity: 0, x: 40, stagger: 0.07, duration: 0.4, clearProps: 'opacity' }, 0.9)
        .from(score, { opacity: 0, duration: 0.4 }, 1.2);
      hl(tl, $('.lw-gdpr .hl', el), 0.8);
      tap(tl, $('.lw-k', el), 1.3, { rotation: 4 }); hl(tl, $('.lw-k .hl', el), 1.7);
      tap(tl, $('.lw-us', el), 1.6, { rotation: -4 });
      const s1 = D.tl();
      s1.from($('.lw-bal', el), { opacity: 0, y: 20, duration: 0.5 }, 0); hl(s1, $('.lw-bal .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.reset(); if (atEnd) requestAnimationFrame(() => c.solve()); },
  });

  /* ═════════ 15 일리야 수츠케버 ═════════ */
  const YX = [165, 380, 630, 810, 1040];
  D.define('ilya', {
    build(el) {
      const svg = $('.il-line', el);
      S(svg, 'path', { class: 'base', d: 'M20 60H1220' });
      const fire = S(svg, 'path', { class: 'fire', d: 'M20 60H1220' });
      const dots = YX.map((x) => S(svg, 'circle', { class: 'yd', cx: x, cy: 60, r: 12 }));
      const wall = S(svg, 'g', { class: 'wall' });
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) S(wall, 'rect', { x: 1160 + k * 26 + (r % 2 ? 13 : 0), y: 18 + r * 28, width: 24, height: 24, rx: 2 });
      const L = 1200; fire.style.strokeDasharray = L + 1; fire.style.strokeDashoffset = L + 1;
      const seg = (x) => L + 1 - (x - 20);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.il-por', el), { opacity: 0, scale: 0.9, duration: 0.8, ease: 'power3.out' }, 0.1)
        .from($('.il-name', el), { x: -40, opacity: 0, duration: 0.6 }, 0.3)
        .from($('.il-en', el), { opacity: 0, duration: 0.5 }, 0.6)
        .from($('.il-line .base', el), { opacity: 0, duration: 0.5 }, 0.5)
        .from(dots, { attr: { r: 0 }, stagger: 0.08, duration: 0.3, ease: 'back.out(3)' }, 0.6)
        .to(fire, { strokeDashoffset: seg(YX[1]), duration: 1.0, ease: 'power2.inOut' }, 0.8);
      tap(tl, $('.il-c.c0', el), 0.9); tap(tl, $('.il-c.c1', el), 1.4); hl(tl, $('.c1 .hl', el), 1.8);
      const s1 = D.tl();
      s1.to(fire, { strokeDashoffset: seg(YX[2]), duration: 0.6 }, 0);
      tap(s1, $('.il-c.c2', el), 0.3); hl(s1, $('.c2 .hl', el), 0.7);
      const s2 = D.tl();
      s2.to(fire, { strokeDashoffset: 0, duration: 0.9 }, 0);
      tap(s2, $('.il-c.c3', el), 0.2); tap(s2, $('.il-c.c4', el), 0.6); hl(s2, $('.c4 .hl', el), 1.0);
      s2.from(wall.children, { y: -40, opacity: 0, stagger: 0.08, duration: 0.3, ease: 'bounce.out' }, 0.9);
      const s3 = D.tl();
      s3.from($('.il-fire', el), { opacity: 0, y: 40, duration: 0.8, ease: 'power3.out' }, 0);
      tap(s3, $('.il-q', el), 0.3, { rotation: -3 });
      handIn(s3, $('.il-hand', el), 0.8);
      return [tl, s1, s2, s3];
    },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '폐렴 AI를 떠올려 보세요. 과거 데이터의 숫자만 보면 그럴듯했지만, AI는 ‘천식 환자는 안전하다’는 뒤집힌 인과관계를 배웠습니다. 이유를 들여다볼 수 없다면 그런 오류도 알아챌 수 없습니다.',
        'XAI의 시대에 실리콘 밸리의 모토는 ‘검증하고 설명하라’로 바뀌고 있습니다. AI에게 ‘왜?’라고 물을 수 있는 권리도 전 세계에서 법으로 보장되기 시작했죠.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.2 }); D.sfx('key');
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
