/* 24장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');
  /** 만 단위 수를 ‘1억 5백만’처럼 */
  const man = (v) => {
    const a = Math.abs(Math.round(v)), s = v < -0.5 ? '−' : v > 0.5 ? '+' : '';
    if (a >= 10000) { const e = Math.floor(a / 10000), r = a % 10000; return `${s}${e}억${r ? ' ' + r.toLocaleString('ko-KR') + '만' : ''}`; }
    return `${s}${a.toLocaleString('ko-KR')}만`;
  };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch24_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.man = man;

  /* 05 과도기 자: 1811년에 age살인 직공과 그해 태어난 아이의 일하는 삶(15~60살, 가정) 중 과도기(gap년)에 걸친 몫 */
  ALG.life = (age, gap, w0 = 15, w1 = 60) => {
    const y0 = 1811, end = y0 + gap, born = y0 - age;
    const ws = Math.max(y0, born + w0), we = born + w1;
    const remain = Math.max(0, we - ws), inGap = Math.max(0, Math.min(we, end) - ws);
    const cs = y0 + w0, ce = y0 + w1, cIn = Math.max(0, Math.min(ce, end) - cs);
    return { end, born, ageAtEnd: age + gap, ws, we, remain, inGap, frac: remain ? inGap / remain : 0, cs, ce, cIn, cFrac: cIn / (ce - cs) };
  };

  /* 06 일자리의 질: 시급 1만 5천원 × 주당 시간 × 52주 와 연봉 1억원 */
  ALG.pay = (h, wage = 15000, weeks = 52, old = 1e8) => { const y = wage * h * weeks; return { y, ratio: y / old, need: old / y }; };

  /* 07 시간차의 골짜기: 누적 소멸 L·s((t−tL)/wL), 누적 생성 N·s((t−tG)/wG) (만 개, t 는 년). 0년에 0, T년에 총량이 되도록 맞춘다 */
  const sg = (x) => 1 / (1 + Math.exp(-x));
  ALG.valley = ({ L = 8500, N = 10000, tL = 1, wL = 0.2, tG = 4, T = 10, n = 401 } = {}) => {
    const wG = Math.max(0.15, tG / 4);
    const cum = (t, c, w) => (sg((t - c) / w) - sg(-c / w)) / (sg((T - c) / w) - sg(-c / w));
    const pts = []; let min = 0, tMin = 0, neg = 0, negStart = null, negEnd = null;
    for (let i = 0; i < n; i++) {
      const t = (T * i) / (n - 1), lost = L * cum(t, tL, wL), made = N * cum(t, tG, wG), net = made - lost;
      pts.push({ t, lost, made, net });
      if (net < min) { min = net; tMin = t; }
      if (net < -1 && i) { neg += T / (n - 1); if (negStart === null) negStart = t; negEnd = t; }
    }
    return { pts, min, tMin, neg, negStart, negEnd, final: N - L };
  };

  /* 10 두 개의 문: 시연용 지원자 48명. 문 A = 석사 이상 ∧ 프로그래밍, 문 B = 포트폴리오(실무 역량) ≥ 0.6 */
  ALG.crowd = (seed = 7, n = 48) => {
    const r = ALG.rng(seed), P = [];
    for (let i = 0; i < n; i++) { const deg = r() < 0.2, prog = r() < (deg ? 0.6 : 0.4), sk = Math.round((0.15 + 0.85 * r()) * 100) / 100; P.push({ i, deg, prog, sk }); }
    return P;
  };
  ALG.pass = (p, g) => (g === 'deg' ? p.deg && p.prog : p.sk >= 0.6);

  /* 11 일을 조각내면: 한 주 40시간을 조각으로. y = AI에게 넘어가는 해(시연용), q = 질문의 자리(넘어가지 않는다) */
  const Q3 = [{ n: '문제 정의', h: 2, q: 1 }, { n: '질문 설계', h: 2, q: 1 }, { n: '허점 찾기', h: 2, q: 1 }];
  ALG.JOBS = [
    { n: '주니어 개발자', t: [{ n: '문서·주석 정리', h: 3, y: 2023 }, { n: '기능 코드 짜기', h: 9, y: 2024 }, { n: '테스트 쓰고 돌리기', h: 5, y: 2024 }, { n: '에러 찾아 고치기', h: 5, y: 2025 }, { n: '기존 코드 읽기', h: 5, y: 2026 }, { n: '배포·환경 설정', h: 4, y: 2028 }, { n: '리뷰 반영', h: 3, y: 2030 }, ...Q3] },
    { n: '마케터', t: [{ n: '시장 자료 찾기', h: 6, y: 2023 }, { n: '보고서 초안 쓰기', h: 7, y: 2024 }, { n: '광고 문구 만들기', h: 6, y: 2024 }, { n: '성과 표 정리', h: 5, y: 2025 }, { n: '예산 계산', h: 3, y: 2026 }, { n: '매체 집행·관리', h: 5, y: 2028 }, { n: '동향 정리', h: 2, y: 2030 }, ...Q3] },
    { n: '변호사', t: [{ n: '서식 정리', h: 4, y: 2023 }, { n: '판례 찾기', h: 7, y: 2024 }, { n: '문서 분석·요약', h: 7, y: 2025 }, { n: '계약서 초안', h: 6, y: 2025 }, { n: '법률 문서 번역', h: 3, y: 2026 }, { n: '의견서 작성', h: 5, y: 2027 }, { n: '증거 목록', h: 2, y: 2029 }, ...Q3] },
  ];
  ALG.stage = (y) => (y < 2023 ? 0 : y <= 2025 ? 1 : y <= 2028 ? 2 : y <= 2035 ? 3 : 4);
  ALG.work = (j, year) => {
    const T = ALG.JOBS[j].t, auto = T.map((t) => !t.q && year >= t.y);
    const total = T.reduce((s, t) => s + t.h, 0), human = T.reduce((s, t, i) => s + (auto[i] ? 0 : t.h), 0);
    return { auto, total, human, n: auto.filter(Boolean).length, m: T.filter((t) => !t.q).length, lv: total / human, left: T.filter((t, i) => !auto[i]) };
  };

  /* 12 질문의 설계: 시연용 예산 1,000만 원. 설치 수 = Σ 반응지수 × √(채널 예산[만 원]) (수확 체감)
     질문에 들어 있는 단계만 계산한다: ① 타겟 분석 ② 비용 배분 ③ 성과 예측 ④ 리스크 검토 */
  ALG.CH = ['검색 광고', 'SNS 광고', '동영상 광고', '인플루언서'];
  ALG.SEG = [{ n: '20대', s: 0.45 }, { n: '30대', s: 0.35 }, { n: '40대', s: 0.2 }];
  ALG.K = [[40, 60, 70], [110, 70, 30], [90, 60, 40], [120, 40, 15]];
  ALG.inst = (b, k) => b.reduce((s, v, i) => s + k[i] * Math.sqrt(Math.max(0, v)), 0);
  /** k² 에 비례해 나누되(√ 수확 체감의 최적해) 10만 원 단위로 반올림해 합을 맞춘다. fixed = {채널: 금액} 은 먼저 떼어 둔다 */
  ALG.alloc = (k, B, fixed = {}) => {
    const free = k.map((_, i) => !(i in fixed)), rest = B - Object.values(fixed).reduce((a, b) => a + b, 0);
    const w = k.map((v, i) => (free[i] ? v * v : 0)), sw = w.reduce((a, b) => a + b, 0);
    const raw = w.map((v) => (rest * v) / sw / 10), fl = raw.map(Math.floor);
    let left = rest / 10 - fl.reduce((a, b) => a + b, 0);
    raw.map((v, i) => [v - fl[i], i]).filter(([, i]) => free[i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    return fl.map((v, i) => (free[i] ? v * 10 : fixed[i]));
  };
  ALG.plan = (on, B = 1000) => {
    const out = { n: on.filter(Boolean).length };
    let k;
    if (on[0]) {
      const sums = ALG.SEG.map((_, j) => ALG.K.reduce((s, r) => s + r[j], 0)), seg = sums.indexOf(Math.max(...sums));
      out.target = { seg, sums }; k = ALG.K.map((r) => r[seg]);
    } else k = ALG.K.map((r) => ALG.SEG.reduce((s, g, j) => s + g.s * r[j], 0));
    out.k = k;
    out.b = on[1] ? ALG.alloc(k, B) : k.map(() => B / k.length);
    out.installs = ALG.inst(out.b, k);
    if (on[2]) out.pred = { installs: out.installs, cpi: (B * 10000) / out.installs };
    if (on[3]) {
      const top = out.b.indexOf(Math.max(...out.b)), share = out.b[top] / B;
      const shock = k.map((v, i) => (i === top ? v * 0.7 : v)), hit = ALG.inst(out.b, shock);
      const risk = { top, share, drop: 1 - hit / out.installs };
      if (share > 0.35) {
        const cap = ALG.alloc(k, B, { [top]: Math.round((B * 0.3) / 10) * 10 });
        const ci = ALG.inst(cap, k), ch = ALG.inst(cap, shock);
        Object.assign(risk, { cap, capInst: ci, capDrop: 1 - ch / ci, cost: 1 - ci / out.installs });
      }
      out.risk = risk;
    }
    return out;
  };

  /* 13 밑바닥 경험: 해마다 신입 hire명, lag년 뒤 pass 만큼 숙련자, 숙련자는 해마다 att 만큼 떠난다(시연용 가정) */
  ALG.ladder = (p, { start = 2025, end = 2045, hire = 100, lag = 7, pass = 0.6, att = 0.08 } = {}) => {
    const base = (hire * pass) / att, series = [];
    let s = base, first = null;
    for (let y = start; y <= end; y++) {
      const cohort = y - lag >= start ? hire * (1 - p) : hire;
      s = s * (1 - att) + cohort * pass;
      if (first === null && s < base - 0.5) first = y;
      series.push({ y, s });
    }
    return { base, series, first, last: s, ratio: s / base, saved: hire * p };
  };
  D.ch24 = ALG;

  /* ═════════ 01 표지 ═════════ */
  const CHIPS = ['자료 찾기', '초안 쓰기', '코드 짜기', '표 정리', '요약하기', '번역하기', '일정 잡기', '보고서 쓰기', '계산하기', '검색하기', '테스트하기', '질문'];
  D.define('cover', {
    build(el, c) {
      const box = $('.cv-chips', el);
      c.chips = CHIPS.map((t, i) => {
        const w = document.createElement('div'); w.className = 'cv-chip' + (i === CHIPS.length - 1 ? ' q' : '');
        w.innerHTML = `<span class="cv-c">${t}</span>`; box.appendChild(w);
        return { w, in: $('.cv-c', w), q: i === CHIPS.length - 1, done: false };
      });
      // 두 줄로 늘어놓는다(무대 좌표)
      let x = 120, y = 662;
      c.chips.forEach((ch, i) => {
        if (i === 6) { x = 120; y = 736; }
        ch.x = x; ch.y = y; ch.w.style.left = x + 'px'; ch.w.style.top = y + 'px';
        ch.ww = ch.w.offsetWidth || 130; ch.hh = ch.w.offsetHeight || 54; x += ch.ww + 14;
      });
      const qc = c.chips[c.chips.length - 1], lab = $('.cv-last', el);
      lab.style.left = qc.x + qc.ww + 18 + 'px'; lab.style.top = qc.y + 6 + 'px';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.6 }), 0.4);
      pen(tl, $('.cv-ring path', el), 1.9, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.3)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.2)
        .from(c.chips.map((ch) => ch.w), { scale: 0.5, opacity: 0, y: 20, stagger: 0.05, duration: 0.36, ease: 'back.out(2.4)' }, 2.6)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.2);
      tap(tl, $('.cv-note', el), 3.5);
      c.reset = () => {
        c.chips.forEach((ch) => { ch.done = false; gsap.killTweensOf(ch.in); gsap.set(ch.in, { clearProps: 'transform,opacity' }); ch.in.classList.remove('ai', 'last'); });
        el.classList.remove('left');
      };
      c.flip = (ch) => {
        if (ch.done || ch.q) return;
        ch.done = true; ch.in.classList.add('ai'); D.sfx('flip');
        const tx = 1590 - ch.x, ty = 380 - ch.y;
        gsap.timeline()
          .to(ch.in, { y: -16, rotation: (Math.random() - 0.5) * 30, duration: 0.18, ease: 'power2.out' })
          .to(ch.in, { x: tx, y: ty, scale: 0.35, rotation: (Math.random() - 0.5) * 80, opacity: 0, duration: 0.9, ease: 'power2.in' });
        if (c.chips.every((k) => k.done || k.q)) {
          const q = c.chips.find((k) => k.q);
          gsap.delayedCall(0.8, () => { q.in.classList.add('last'); el.classList.add('left'); gsap.fromTo(q.in, { scale: 1.5 }, { scale: 1, duration: 0.6, ease: 'back.out(3)' }); D.sfx('bell'); });
        }
      };
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const t0 = performance.now(); let demo = 0, last = 0;
      const tick = () => {
        const p = D.pointer, now = performance.now();
        qx((p.x - 960) * -0.015); qy((p.y - 540) * -0.015);
        if (now - t0 < 3600) return;
        if (now - p.moved < 150) c.chips.forEach((ch) => { if (!ch.done && p.x > ch.x - 6 && p.x < ch.x + ch.ww + 6 && p.y > ch.y - 6 && p.y < ch.y + ch.hh + 6) c.flip(ch); });
        else if (now - p.moved > 2500 && demo < 3 && now - last > 1300 && now - t0 > 4600) {
          const free = c.chips.filter((ch) => !ch.done && !ch.q);
          if (free.length) { c.flip(free[(Math.random() * free.length) | 0]); demo++; last = now; }
        }
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 02 내려진 채용공고 ═════════ */
  D.define('posting', {
    build(el) {
      const grid = $('.po-grid', el);
      for (let i = 0; i < 200; i++) { const d = document.createElement('i'); if (i < 17) d.className = 'on'; grid.appendChild(d); }
      const card = $('.po-card', el), f1 = $$('.po-row.r1 .f', el), f2 = $('.po-row.r2 .f', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.po-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, card, 0.5, { rotation: -6 });
      tl.from($('.po-why', el), { opacity: 0, x: -30, duration: 0.5 }, 0.9)
        .from($$('.po-row', el), { opacity: 0, x: 60, stagger: 0.15, duration: 0.5 }, 1.0)
        .from(f1, { scaleX: 0, transformOrigin: '0 50%', stagger: 0.5, duration: 0.5, ease: 'none' }, 1.6)
        .from(f2, { scaleX: 0, transformOrigin: '0 50%', duration: 0.5, ease: 'none' }, 1.6)
        .from($('.po-row.r2 .po-t', el), { scale: 1.6, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.1)
        .from($('.po-row.r1 .po-t', el), { opacity: 0, duration: 0.4 }, 4.1);
      const s1 = D.tl();
      s1.from($('.po-stamp', el), { scale: 2.4, opacity: 0, rotation: -30, duration: 0.35, ease: 'power4.in' }, 0)
        .call(() => D.sfx('thud'), null, 0.35)
        .to(card, { y: 150, rotation: 12, scale: 0.92, opacity: 0, duration: 0.8, ease: 'power3.in' }, 0.75)
        .from($('.po-slot', el), { opacity: 0, duration: 0.4 }, 1.1);
      const s2 = D.tl();
      tap(s2, $('.po-fact.f1', el), 0);
      tap(s2, $('.po-fact.f2', el), 0.2);
      s2.from($$('.po-grid i', el), { scale: 0, duration: 0.2, stagger: { each: 0.004, from: 'start' } }, 0.5);
      hl(s2, $('.po-fact .hl', el), 1.0);
      s2.from($('.po-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.4);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 03 1811 ═════════ */
  D.define('luddite', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.add(D.count($('.ld-year', el), 1700, 1811, 1.2, (v) => String(Math.round(v)), 'power3.out'), 0.1)
        .from($('.ld-year', el), { opacity: 0, duration: 0.3 }, 0.1)
        .from($('.ld-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.4)
        .from($('.ld-where', el), { x: -40, opacity: 0, duration: 0.5 }, 0.9)
        .from($('.ld-txt', el), { y: 24, opacity: 0, duration: 0.5 }, 1.2);
      hl(tl, $('.ld-txt .hl', el), 1.6, { duration: 0.9 });
      const s1 = D.tl();
      tap(s1, $('.ld-name', el), 0, { rotation: -4 });
      pen(s1, $('.ld-arrow path', el), 0.45, { duration: 0.6 });
      s1.from($('.ld-to', el), { opacity: 0, y: -10, duration: 0.4 }, 0.9);
      pen(s1, $('.ld-ring path', el), 1.2, { duration: 0.8, ease: 'power2.out' });
      s1.from($('.ld-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.7);
      return [tl, s1];
    },
  });

  /* ═════════ 04 사라진 일, 생겨난 일 ═════════ */
  const ERAS = [
    { out: ['직물공들의 생계'], in: ['공장 노동자', '엔지니어', '운송업자'], say: '직물 산업은 기계화 덕분에 <span class="hl">폭발적으로 성장</span>했고, 이전에는 존재하지 않았던 직업군이 <b>수백만 개</b> 생겨났습니다.' },
    { out: ['마부', '마차 제조공', '건초 상인'], in: ['자동차 조립공', '주유소 직원', '자동차 정비사', '도로 건설 노동자', '교통경찰'], say: '자동차는 마부·마차 제조공·건초 상인의 일자리를 <b>통째로</b> 사라지게 했지만, 그 자리를 <span class="hl">새 직업들이 채웠습니다.</span>' },
    { out: ['창구의 단순 현금 출납'], in: ['금융상담', '상품 판매', '더 많은 지점'], say: '창구 직원이 사라질 거라는 예측과 달리, 지점 운영 비용이 줄어 <span class="hl">오히려 더 많은 지점</span>을 열었고 창구 직원은 금융상담과 상품 판매를 맡게 되었습니다.' },
  ];
  D.define('swap', {
    build(el, c) {
      const tabs = $$('.sw-tab', el), lo = $('.sw-col.out .sw-list', el), li = $('.sw-col.in .sw-list', el), say = $('.sw-say', el);
      c.show = (e, anim = true) => {
        c.e = e; tabs.forEach((t, i) => t.classList.toggle('on', i === e));
        const E = ERAS[e];
        lo.innerHTML = E.out.map((t) => `<div class="sw-c">${t}<i></i></div>`).join('');
        li.innerHTML = E.in.map((t) => `<div class="sw-c">${t}</div>`).join('');
        say.innerHTML = E.say;
        el.classList.toggle('atm', e === 2);
        if (c.tw) c.tw.kill();
        const T = (c.tw = gsap.timeline());
        if (!anim) { T.progress(1); $$('.sw-c i', lo).forEach((x) => gsap.set(x, { scaleX: 1 })); $$('.sw-c', lo).forEach((x) => x.classList.add('gone')); return; }
        T.from($$('.sw-c', lo), { x: -40, opacity: 0, stagger: 0.1, duration: 0.35 }, 0)
          .fromTo($$('.sw-c i', lo), { scaleX: 0 }, { scaleX: 1, stagger: 0.12, duration: 0.35, ease: 'power2.inOut' }, 0.5)
          .call(() => { $$('.sw-c', lo).forEach((x) => x.classList.add('gone')); D.sfx('thud'); }, null, 0.9)
          .from($$('.sw-c', li), { y: 40, opacity: 0, scale: 0.8, stagger: 0.12, duration: 0.42, ease: 'back.out(2.2)' }, 1.0)
          .from(say, { opacity: 0, y: 14, duration: 0.5 }, 1.2)
          .fromTo($$('.hl', say), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }, 1.6);
      };
      tabs.forEach((t) => t.addEventListener('click', () => { if (+t.dataset.e !== c.e) { D.sfx('key'); c.show(+t.dataset.e); } }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(tabs, { x: -60, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform' }, 0.4)
        .from($$('.sw-col h3', el), { opacity: 0, y: -14, stagger: 0.1, duration: 0.4 }, 0.6)
        .from($('.sw-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.0, ease: 'power3.inOut' }, 0.8);
      pen(tl, $('.sw-mid path', el), 0.8, { duration: 0.6 });
      const s1 = D.tl();
      s1.from($('.sw-foot', el), { opacity: 0, y: 20, duration: 0.5 }, 0);
      hl(s1, $('.sw-foot .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.e = -1; $$('.sw-tab', el).forEach((t) => t.classList.remove('on')); $('.sw-col.out .sw-list', el).innerHTML = ''; $('.sw-col.in .sw-list', el).innerHTML = ''; $('.sw-say', el).innerHTML = ''; c.dc = gsap.delayedCall(atEnd ? 0.1 : 1.1, () => c.show(0)); },
    leave(el, c) { if (c.dc) c.dc.kill(); },
  });

  /* ═════════ 05 생략된 주석 · 과도기 자 ═════════ */
  D.define('gap', {
    build(el, c) {
      const svg = $('.gp-svg', el), X = (y) => 60 + (y - 1800) * 15.6;
      S(svg, 'path', { class: 'gp-ax', d: `M${X(1800)} 250H${X(1900)}` });
      for (let y = 1800; y <= 1900; y += 10) { S(svg, 'path', { class: 'gp-tk', d: `M${X(y)} 244V256` }); S(svg, 'text', { class: 'gp-yr', x: X(y), y: 290, 'text-anchor': 'middle' }).textContent = y; }
      const band = S(svg, 'rect', { class: 'gp-band', y: 20, height: 230 });
      const bandT = S(svg, 'text', { class: 'gp-bt', y: 46 });
      const m11 = S(svg, 'path', { class: 'gp-m', d: `M${X(1811)} 14V256` });
      S(svg, 'text', { class: 'gp-mt', x: X(1811) + 8, y: 238 }).textContent = '1811';
      const row = (y, lab) => ({ lab: Object.assign(S(svg, 'text', { class: 'gp-lab', y: y - 14 }), { textContent: lab }), all: S(svg, 'rect', { class: 'gp-bar', y, height: 34, rx: 4 }), in: S(svg, 'rect', { class: 'gp-in', y, height: 34, rx: 4 }) });
      const r1 = row(100, ''), r2 = row(190, '');
      c.render = () => {
        const L = ALG.life(c.age, c.gap);
        band.setAttribute('x', X(1811)); band.setAttribute('width', X(L.end) - X(1811));
        bandT.setAttribute('x', X(1811) + 14); bandT.textContent = `과도기 ${c.gap}년 (1811~${L.end})`;
        const set = (r, a, b, e, lab) => { r.all.setAttribute('x', X(a)); r.all.setAttribute('width', Math.max(0, X(b) - X(a))); r.in.setAttribute('x', X(a)); r.in.setAttribute('width', Math.max(0, X(Math.min(b, e)) - X(a))); r.lab.setAttribute('x', X(a)); r.lab.textContent = lab; };
        set(r1, L.ws, L.we, L.end, `1811년에 ${c.age}살인 직공 · 일하는 삶 ${L.ws}~${L.we}`);
        set(r2, L.cs, L.ce, L.end, `그해 태어난 아이 · 일하는 삶 ${L.cs}~${L.ce}`);
        $('.gp-age', el).textContent = c.age; $('.gp-yrs', el).textContent = c.gap;
        $('.gp-read', el).innerHTML = `새 일자리가 자리 잡을 무렵(<b class="mono">${L.end}</b>년) 이 직공은 <b class="mono">${L.ageAtEnd}</b>살 — 남은 일하는 삶 <b class="mono">${L.remain}</b>년 중 <span class="hl"><b class="mono">${Math.round(L.frac * 100)}%</b>가 과도기 안</span>. 그해 태어난 아이도 <b class="mono">${Math.round(L.cFrac * 100)}%</b>.`;
      };
      const ia = $('.gp-in-age', el), iy = $('.gp-in-yrs', el);
      ia.addEventListener('input', () => { c.age = +ia.value; c.render(); });
      iy.addEventListener('input', () => { c.gap = +iy.value; c.render(); });
      c.age = 25; c.gap = 60; c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gp-quote', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.gp-quote sup', el), { scale: 3, opacity: 0, duration: 0.4, ease: 'back.out(3)' }, 0.8)
        .from(svg, { opacity: 0, duration: 0.5 }, 0.9)
        .from(band, { scaleX: 0, transformOrigin: '0 0', duration: 0.9, ease: 'power2.inOut' }, 1.2)
        .from([r1.all, r2.all, r1.in, r2.in], { scaleX: 0, transformOrigin: '0 0', stagger: 0.15, duration: 0.6 }, 1.6)
        .from($('.gp-ctl', el), { y: 20, opacity: 0, duration: 0.5 }, 2.0)
        .from($('.gp-read', el), { opacity: 0, duration: 0.5 }, 2.2)
        .from($('.fn.f1', el), { opacity: 0, y: 20, duration: 0.5 }, 2.5)
        .from($('.gp-src', el), { opacity: 0, duration: 0.4 }, 2.7);
      hl(tl, $('.fn.f1 .hl', el), 2.9);
      void m11;
      const s1 = D.tl(); tap(s1, $('.fn.f2', el), 0);
      return [tl, s1];
    },
    enter(el, c) { c.age = 25; c.gap = 60; $('.gp-in-age', el).value = 25; $('.gp-in-yrs', el).value = 60; c.render(); },
  });

  /* ═════════ 06 숫자의 양면 ═════════ */
  D.define('numbers', {
    build(el, c) {
      const qs = $$('.nb-q', el), inp = $('.py-h input', el);
      c.lens = (q) => {
        c.q = q; qs.forEach((b, i) => b.classList.toggle('on', i === q));
        el.dataset.lens = q < 0 ? '' : q;
        if (q === 0) gsap.fromTo($$('.nb-who .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, stagger: 0.25, delay: 0.2 });
        if (q === 1) c.pay(true);
      };
      c.pay = (anim) => {
        const h = +inp.value, P = ALG.pay(h);
        $('.py-h b', el).textContent = h;
        $('.py-row.b .py-v', el).textContent = `${fmt(P.y / 10000)}만 원`;
        gsap.to($('.py-row.b .py-bar', el), { scaleX: Math.min(1, P.ratio), duration: anim ? 0.6 : 0.15, ease: 'power2.out' });
        $('.py-out', el).innerHTML = `연봉 1억 원 일자리 하나를 잃고 같은 소득을 얻으려면, 이런 일자리가 <b class="mono">${P.need.toFixed(1)}</b>개 필요합니다. 일자리 수로는 <span class="hl">+1</span>이어도 — 숫자만으로는 읽히지 않는 <b>하향 이동</b>.`;
      };
      qs.forEach((b) => b.addEventListener('click', () => { D.sfx('key'); c.lens(c.q === +b.dataset.q ? -1 : +b.dataset.q); }));
      inp.addEventListener('input', () => c.pay(false));
      gsap.set($('.py-row.a .py-bar', el), { scaleX: 1 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.nb-card.c1', el), 0.4, { rotation: -3 });
      tap(tl, $('.nb-card.c2', el), 0.6, { rotation: 3 });
      tl.from($$('.nb-bar i', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.2, duration: 0.8, ease: 'power2.out' }, 1.0)
        .add(D.count($('.nb-big p:first-child b', el), 0, 15, 0.9, (v) => `+${Math.round(v)}%`), 1.1)
        .add(D.count($('.nb-big p:last-child b', el), 0, 0.5, 0.9, (v) => `+${v.toFixed(1)}%`), 1.3)
        .from($('.nb-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8)
        .from($('.nb-lens', el), { y: 40, opacity: 0, duration: 0.5 }, 2.1)
        .from($('.nb-pane.pn', el), { opacity: 0, duration: 0.5 }, 2.4);
      return [tl];
    },
    enter(el, c) { $('.py-h input', el).value = 40; c.pay(false); c.lens(-1); },
  });

  /* ═════════ 07 시간차의 골짜기 ═════════ */
  D.define('valley', {
    build(el, c) {
      const svg = $('.va-svg', el), X0 = 96, X1 = 1090, Y = (v) => 300 - v * 0.0262, X = (t) => X0 + (t / 10) * (X1 - X0);
      for (const v of [10000, 5000, 0, -5000, -9200]) {
        S(svg, 'path', { class: v ? 'va-grid' : 'va-zero', d: `M${X0} ${Y(v)}H${X1}` });
        S(svg, 'text', { class: 'va-yl', x: X0 - 12, y: Y(v) + 7, 'text-anchor': 'end' }).textContent = v ? man(v).replace('+', '+') : '0';
      }
      for (let t = 0; t <= 10; t += 2) S(svg, 'text', { class: 'va-xl', x: X(t), y: 590, 'text-anchor': 'middle' }).textContent = t + '년';
      const fill = S(svg, 'path', { class: 'va-fill' });
      const pm = S(svg, 'path', { class: 'va-made', pathLength: 1 }), pl = S(svg, 'path', { class: 'va-lost', pathLength: 1 }), pn = S(svg, 'path', { class: 'va-net', pathLength: 1 });
      const dot = S(svg, 'circle', { class: 'va-dot', r: 9 }), dotT = S(svg, 'text', { class: 'va-dt', 'text-anchor': 'middle' });
      const lm = S(svg, 'text', { class: 'va-lb m' }), ll = S(svg, 'text', { class: 'va-lb l' }), ln = S(svg, 'text', { class: 'va-lb n' });
      lm.textContent = '새로 생긴 일자리(누적)'; ll.textContent = '사라진 일자리(누적)'; ln.textContent = '순변화';
      c.render = () => {
        const V = ALG.valley({ L: c.L, tG: c.g }), P = V.pts;
        const d = (f) => P.map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)} ${Y(f(p)).toFixed(1)}`).join('');
        pm.setAttribute('d', d((p) => p.made)); pl.setAttribute('d', d((p) => -p.lost)); pn.setAttribute('d', d((p) => p.net));
        fill.setAttribute('d', `M${X(0)} ${Y(0)}` + P.map((p) => `L${X(p.t).toFixed(1)} ${Y(Math.min(0, p.net)).toFixed(1)}`).join('') + `L${X(10)} ${Y(0)}Z`);
        const end = P[P.length - 1];
        lm.setAttribute('x', X1 - 8); lm.setAttribute('y', Y(end.made) - 14); lm.setAttribute('text-anchor', 'end');
        ll.setAttribute('x', X1 - 8); ll.setAttribute('y', Y(-end.lost) + 34); ll.setAttribute('text-anchor', 'end');
        ln.setAttribute('x', X1 - 8); ln.setAttribute('y', Y(end.net) - 14); ln.setAttribute('text-anchor', 'end');
        const deep = V.min < -1;
        dot.setAttribute('cx', X(V.tMin)); dot.setAttribute('cy', Y(V.min)); dot.style.opacity = deep ? 1 : 0;
        dotT.setAttribute('x', X(V.tMin)); dotT.setAttribute('y', Y(V.min) + 40); dotT.textContent = deep ? man(V.min) + ' (시연용 가정)' : '';
        $('.va-g', el).textContent = c.g;
        $('.va-r.r1 b', el).textContent = `${man(V.final)} 개`;
        $('.va-r.r2 b', el).textContent = deep ? `${man(V.min)} 개 · ${V.tMin.toFixed(1)}년째` : '없음';
        $('.va-r.r3 b', el).textContent = deep ? `약 ${V.neg.toFixed(1)}년` : '0년';
        el.classList.toggle('flat', !deep);
      };
      const inp = $('.va-in', el), chips = $$('.va-loss .chip', el);
      inp.addEventListener('input', () => { c.g = +inp.value; c.render(); });
      chips.forEach((b) => b.addEventListener('click', () => { chips.forEach((x) => x.classList.toggle('on', x === b)); c.L = +b.dataset.l; D.sfx('key'); c.render(); }));
      c.L = 8500; c.g = 4; c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.va-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.va-grid,.va-zero,.va-yl,.va-xl', el), { opacity: 0, duration: 0.4, stagger: 0.02 }, 0.4);
      pen(tl, pl, 0.8, { duration: 0.9 }); pen(tl, pm, 1.2, { duration: 1.2 }); pen(tl, pn, 1.6, { duration: 1.3 });
      tl.from(fill, { opacity: 0, duration: 0.6 }, 2.6)
        .from([dot, dotT, lm, ll, ln], { opacity: 0, duration: 0.4 }, 2.8)
        .from($('.va-side', el), { x: 60, opacity: 0, duration: 0.6 }, 1.0)
        .from($('.va-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0)
        .from($('.va-src', el), { opacity: 0, duration: 0.4 }, 3.2);
      return [tl];
    },
    enter(el, c) { c.L = 8500; c.g = 4; $('.va-in', el).value = 4; $$('.va-loss .chip', el).forEach((x, i) => x.classList.toggle('on', !i)); c.render(); },
  });

  /* ═════════ 08 이번에는 다르다 ═════════ */
  const WORKS = [{ n: '마차 몰기', s: '마부', x: 0.07 }, { n: '부품 조립', s: '조립공', x: 0.24 }, { n: '글쓰기', x: 0.47 }, { n: '코드 짜기', x: 0.61 }, { n: '법률 문서 분석', x: 0.76 }, { n: '재무 보고서 작성', x: 0.91 }];
  const REACH = [[0, 0.155], [0.155, 0.335], [0.37, 1]];
  D.define('brain', {
    build(el, c) {
      const svg = $('.br-svg', el), box = $('.br-cards', el), bts = $$('.br-t', el);
      const grad = S(svg, 'path', { class: 'br-line', d: 'M0 280H1680' });
      c.bands = REACH.map(([a, b], i) => S(svg, 'rect', { class: 'br-reach r' + i, x: a * 1680, y: 10, width: (b - a) * 1680, height: 262, rx: 10 }));
      c.cards = WORKS.map((w) => { const d = document.createElement('div'); d.className = 'br-c'; d.style.left = w.x * 1680 - 110 + 'px'; d.innerHTML = `<b>${w.n}</b>${w.s ? `<small>${w.s}</small>` : '<small>두뇌 · 사고</small>'}`; box.appendChild(d); return d; });
      c.sel = (t, user) => {
        if (user && c.dcs) c.dcs.forEach((d) => d.kill());
        c.t = t; bts.forEach((b, i) => b.classList.toggle('on', i === t));
        c.bands.forEach((r, i) => { gsap.to(r, { opacity: i === t ? 1 : i < t && t < 2 ? 0.35 : 0, duration: 0.4 }); });
        if (t >= 0) gsap.fromTo(c.bands[t], { scaleX: 0 }, { scaleX: 1, svgOrigin: `${REACH[t][0] * 1680} 0`, duration: 0.6, ease: 'power3.out' });
        c.cards.forEach((d, i) => d.classList.toggle('hit', t >= 0 && WORKS[i].x >= REACH[t][0] && WORKS[i].x <= REACH[t][1]));
        el.classList.toggle('ai', t === 2);
      };
      bts.forEach((b) => b.addEventListener('click', () => { D.sfx('key'); c.sel(+b.dataset.t, true); }));
      void grad;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.br-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(bts, { y: 40, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform' }, 0.4)
        .from(c.cards, { y: 40, opacity: 0, stagger: 0.08, duration: 0.45, ease: 'back.out(2)' }, 0.6)
        .from($$('.br-ax', el), { opacity: 0, duration: 0.4 }, 0.9)
        .from($('.br-say', el), { opacity: 0, y: 20, duration: 0.5 }, 1.2);
      hl(tl, $('.br-say .hl', el), 1.6);
      const s1 = D.tl();
      tap(s1, $('.br-news', el), 0, { rotation: 5 });
      s1.add(D.count($('.br-n', el), 0, 55000, 1.4), 0.3)
        .from($('.br-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.2);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) {
      c.sel(-1);
      c.dcs = atEnd ? [gsap.delayedCall(0.1, () => c.sel(2))] : [gsap.delayedCall(1.3, () => c.sel(0)), gsap.delayedCall(2.5, () => c.sel(1)), gsap.delayedCall(3.9, () => c.sel(2))];
    },
    leave(el, c) { if (c.dcs) c.dcs.forEach((d) => d.kill()); },
  });

  /* ═════════ 09 개발자의 책상 ═════════ */
  D.define('code', {
    build(el, c) {
      const svg = $('.cd-crowd svg', el), heads = [];
      for (let i = 0; i < 100; i++) {
        const x = 30 + (i % 10) * 51, y = 34 + Math.floor(i / 10) * 38, g = S(svg, 'g', { class: 'cd-h' + (i < 85 ? ' on' : '') });
        S(g, 'circle', { cx: x, cy: y - 6, r: 8 }); S(g, 'path', { d: `M${x - 13} ${y + 18}C${x - 13} ${y + 4} ${x + 13} ${y + 4} ${x + 13} ${y + 18}Z` });
        heads.push(g);
      }
      const lines = $('.cd-lines', el), AI = [2, 3, 7, 11, 12, 16];
      const r = ALG.rng(24);
      for (let i = 0; i < 20; i++) {
        const d = document.createElement('div'); d.className = 'cd-l' + (AI.includes(i) ? ' ai' : '');
        const ind = [0, 1, 1, 2, 2, 1, 0, 1, 2, 2, 1, 0, 1, 1, 2, 1, 0, 1, 1, 0][i];
        d.innerHTML = `<span class="mono">${String(i + 1).padStart(2, '0')}</span><i style="margin-left:${ind * 36}px;width:${120 + r() * 240}px"></i><u></u>`;
        lines.appendChild(d);
      }
      c.loop = $$('.cd-loop li', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(heads, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%', stagger: { each: 0.008, from: 'random' }, duration: 0.25 }, 0.4)
        .add(D.count($('.cd-85', el), 0, 85, 1.0, (v) => Math.round(v) + '%'), 1.0)
        .from($('.cd-crowd p', el), { opacity: 0, duration: 0.5 }, 1.0)
        .from($$('.cd-l i', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.04, duration: 0.3 }, 0.6)
        .from($$('.cd-l.ai u', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.1, duration: 0.35 }, 1.6)
        .add(D.count($('.cd-30', el), 0, 30, 0.8, (v) => Math.round(v) + '%'), 1.7)
        .from($('.cd-page p', el), { opacity: 0, duration: 0.5 }, 1.7);
      hl(tl, $('.cd-crowd .hl', el), 1.6);
      const s1 = D.tl();
      tap(s1, $('.cd-tool.t1', el), 0, { rotation: -3 });
      s1.from(c.loop, { x: 30, opacity: 0, stagger: 0.12, duration: 0.3 }, 0.3);
      tap(s1, $('.cd-tool.t2', el), 0.6, { rotation: 3 });
      hl(s1, $('.cd-tool.t2 .hl', el), 1.0);
      const s2 = D.tl();
      s2.from($('.cd-vibe', el), { y: 40, opacity: 0, duration: 0.5 }, 0);
      hl(s2, $('.cd-vibe .hl', el), 0.4, { duration: 0.9 });
      return [tl, s1, s2];
    },
    live(el, c) {
      let k = 0;
      const id = setInterval(() => { c.loop.forEach((li, i) => li.classList.toggle('on', i === k % 4)); k++; }, 750);
      return () => { clearInterval(id); c.loop.forEach((li) => li.classList.remove('on')); };
    },
  });

  /* ═════════ 10 집중과 분산 · 두 개의 문 ═════════ */
  D.define('split', {
    build(el, c) {
      const svg = $('.sp-svg', el), P = ALG.crowd();
      S(svg, 'path', { class: 'sp-door', d: 'M600 40V400M660 40V400M590 40H670' });
      S(svg, 'text', { class: 'sp-gl', x: 300, y: 456, 'text-anchor': 'middle' }).textContent = '지원자';
      S(svg, 'text', { class: 'sp-gl', x: 900, y: 456, 'text-anchor': 'middle' }).textContent = '문을 통과';
      c.fig = P.map((p) => {
        const g = S(svg, 'g', { class: 'sp-p' + (p.prog ? ' prog' : '') });
        S(g, 'circle', { class: 'hd', cx: 0, cy: -16, r: 9 });
        S(g, 'path', { class: 'bd', d: 'M-13 18C-13 0 13 0 13 18Z' });
        if (p.deg) S(g, 'path', { class: 'cap', d: 'M-14 -26L0 -33L14 -26L0 -20Z' });
        S(g, 'rect', { class: 'sk-bg', x: 17, y: -24, width: 6, height: 42 });
        S(g, 'rect', { class: 'sk', x: 17, y: 18 - 42 * p.sk, width: 6, height: 42 * p.sk });
        return { g, p };
      });
      const home = (i) => [44 + (i % 8) * 66, 70 + Math.floor(i / 8) * 62];
      c.gate = (g, anim = true) => {
        c.g = g; $$('.sp-sw .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.g === g));
        el.classList.toggle('pf', g === 'pf');
        let k = 0, nd = 0;
        c.fig.forEach((f, i) => {
          const ok = ALG.pass(f.p, g); let x, y;
          if (ok) { x = 730 + (k % 6) * 62; y = 70 + Math.floor(k / 6) * 62; k++; if (!f.p.deg) nd++; } else [x, y] = home(i);
          f.g.classList.toggle('in', ok);
          gsap.to(f.g, { x, y, duration: anim ? 0.9 : 0, delay: anim ? (ok ? 0.03 * k : 0) : 0, ease: 'power2.inOut' });
        });
        $('.sp-read', el).innerHTML = `48명 중 <b class="mono">${k}</b>명 통과 · 그중 석사 없이 들어온 사람 <b class="mono">${nd}</b>명`;
      };
      c.fig.forEach((f, i) => { const [x, y] = home(i); gsap.set(f.g, { x, y }); });
      $$('.sp-sw .chip', el).forEach((b) => b.addEventListener('click', () => { if (b.dataset.g !== c.g) { D.sfx('key'); c.gate(b.dataset.g); } }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sp-stat', el), { x: -60, opacity: 0, duration: 0.6 }, 0.1)
        .add(D.count($('.sp-stat b', el), 0, 14, 1.0, (v) => (v < 12 ? Math.round(v) + '%' : '12~' + Math.round(v) + '%')), 0.3)
        .from($('.sp-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.6)
        .from($$('.sp-ask,.sp-sw', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from(c.fig.map((f) => f.g), { opacity: 0, duration: 0.3, stagger: 0.012 }, 0.9)
        .from($$('.sp-door,.sp-gl', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($$('.sp-txt,.sp-read,.sp-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      return [tl];
    },
    enter(el, c) {
      c.fig.forEach((f, i) => { gsap.killTweensOf(f.g, "x,y"); gsap.set(f.g, { x: 44 + (i % 8) * 66, y: 70 + Math.floor(i / 8) * 62 }); f.g.classList.remove('in'); });
      $('.sp-read', el).textContent = ''; c.g = null; $$('.sp-sw .chip', el).forEach((b) => b.classList.remove('on')); el.classList.remove('pf');
      c.dc = gsap.delayedCall(1.9, () => c.gate('deg'));
    },
    leave(el, c) { if (c.dc) c.dc.kill(); },
  });

  /* ═════════ 11 일을 조각내면 ═════════ */
  const PXH = 42;
  D.define('tasks', {
    build(el, c) {
      const box = $('.tk-tiles', el), track = $('.tk-track', el), knob = $('.tk-knob', el), fill = $('.tk-fill', el), jobs = $$('.tk-jobs .chip', el);
      const TW = 1180, Y0 = 2023, Y1 = 2035;
      c.mk = (j) => {
        c.j = j; jobs.forEach((b, i) => b.classList.toggle('on', i === j));
        box.innerHTML = '';
        c.tiles = ALG.JOBS[j].t.map((t) => {
          const d = document.createElement('div'); d.className = 'tk-t' + (t.q ? ' q' : '');
          d.style.width = t.h * PXH - 8 + 'px';
          d.innerHTML = `<b>${t.n}</b><span class="mono">${t.h}h${t.q ? '' : ' · ' + t.y}</span>${t.q ? '<i class="mono">?</i>' : ''}`;
          box.appendChild(d); return d;
        });
      };
      c.set = (y, anim) => {
        y = Math.round(D.clamp(y, Y0, Y1));
        const f = (y - Y0) / (Y1 - Y0);
        gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f });
        if (y === c.y && !anim) return;
        c.y = y;
        const W = ALG.work(c.j, y), st = ALG.stage(y);
        $('.tk-year b', el).textContent = y;
        $('.tk-stage', el).textContent = ['', '1단계 · 개별 업무가 자동화되기 시작', '2단계 · 직업 전환과 이직이 급증', '3단계 · 한 사람의 레버리지가 커진다'][st];
        let hx = 0, ax = 0;
        ALG.JOBS[c.j].t.forEach((t, i) => {
          const d = c.tiles[i], a = W.auto[i], w = t.h * PXH;
          d.classList.toggle('ai', a);
          gsap.to(d, { x: a ? ax : hx, y: a ? 210 : 0, duration: anim === false ? 0 : 0.55, ease: 'power3.inOut' });
          if (a) ax += w; else hx += w;
        });
        $('.tk-lab.h b', el).textContent = W.human;
        $('.tk-h', el).textContent = `${W.human}시간 / ${W.total}`;
        $('.tk-n', el).textContent = `${W.n} / ${W.m}`;
        $('.tk-lv', el).textContent = `×${W.lv.toFixed(1)}`;
        el.classList.toggle('only-q', W.n === W.m);
      };
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.user = true; c.set(Y0 + ((e.clientX - r.left) / r.width) * (Y1 - Y0), true); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; });
      track.addEventListener('pointercancel', () => { drag = false; });
      jobs.forEach((b) => b.addEventListener('click', () => { if (+b.dataset.j === c.j) return; D.sfx('key'); const y = c.y; c.mk(+b.dataset.j); c.y = null; c.set(Y0, false); c.set(y, true); }));
      c.mk(0); c.set(Y0, false);
      const o = { y: Y0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.tk-jobs', el), { x: 60, opacity: 0, duration: 0.5 }, 0.3)
        .from($$('.tk-year,.tk-track', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.4)
        .from($$('.tk-lab', el), { opacity: 0, duration: 0.4 }, 0.6)
        .from(box, { opacity: 0, y: 30, duration: 0.5 }, 0.7)
        .from($('.tk-meter', el), { opacity: 0, y: 20, duration: 0.5 }, 0.9)
        .fromTo(o, { y: Y0 }, { y: 2031, duration: 3.6, ease: 'power1.inOut', onUpdate() { if (!c.user) c.set(o.y, true); } }, 1.4)
        .from($('.tk-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 4.8)
        .from($('.tk-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.user = false; c.mk(0); c.y = null; c.set(atEnd ? 2031 : 2023, false); },
  });

  /* ═════════ 12 같은 AI, 다른 질문 ═════════ */
  const ASK = ['① 타겟 분석: 연령대별 반응을 비교해 주 타겟을 정하고,', '② 비용 배분: 채널별 효율에 맞춰 예산을 나누고,', '③ 성과 예측: 예상 설치 수와 설치당 비용을 계산하고,', '④ 리스크 검토: 한 채널이 무너질 때의 손실과 대비책을 따져 줘.'];
  D.define('ask', {
    build(el, c) {
      const bs = $$('.ak-b', el), lines = $('.ak-lines', el), out = $('.ak-out', el);
      c.on = [0, 0, 0, 0];
      const bars = (b) => `<ul class="ak-bars">${b.map((v, i) => `<li><span>${ALG.CH[i]}</span><i style="width:${(v / 1000) * 100 * 2.4}%"></i><b class="mono">${fmt(v)}만</b></li>`).join('')}</ul>`;
      c.render = (changed) => {
        const R = ALG.plan(c.on);
        bs.forEach((b, i) => b.classList.toggle('on', !!c.on[i]));
        lines.innerHTML = c.on.map((v, i) => (v ? `<li>${ASK[i]}</li>` : '')).join('');
        let h = '';
        if (!R.n) h += `<section class="gen"><p>네, 앱 마케팅 예산 계획입니다. 일반적으로 여러 채널에 고르게 나누는 것을 권합니다.</p>${bars(R.b)}<p>성과를 꾸준히 지켜보며 조정하세요.</p></section>`;
        if (R.target) h += `<section data-s="0"><h4>① 주 타겟 · ${ALG.SEG[R.target.seg].n}</h4><p>채널 반응 지수 합 — ${ALG.SEG.map((g, j) => `${g.n} <b class="mono">${R.target.sums[j]}</b>`).join(' · ')}</p></section>`;
        if (R.n && !c.on[1]) h += `<section class="gen"><h4>예산</h4>${bars(R.b)}<p>채널마다 똑같이 나눴습니다.</p></section>`;
        if (c.on[1]) h += `<section data-s="1"><h4>② 비용 배분${R.target ? ` · ${ALG.SEG[R.target.seg].n}에 맞춤` : ''}</h4>${bars(R.b)}</section>`;
        if (R.pred) h += `<section data-s="2"><h4>③ 성과 예측</h4><p>예상 설치 약 <b class="mono">${fmt(R.pred.installs)}</b>건 · 설치당 약 <b class="mono">${fmt(R.pred.cpi)}</b>원</p></section>`;
        if (R.risk) {
          const k = R.risk;
          h += `<section data-s="3"><h4>④ 리스크 검토</h4><p>${ALG.CH[k.top]}에 <b class="mono">${Math.round(k.share * 100)}%</b> — 이 채널 반응이 30% 떨어지면 설치 <b class="mono">−${(k.drop * 100).toFixed(1)}%</b>.`;
          h += k.cap ? ` 한 채널 상한을 30%로 두면 평소엔 <b class="mono">−${(k.cost * 100).toFixed(1)}%</b>, 같은 충격엔 <b class="mono">−${(k.capDrop * 100).toFixed(1)}%</b>로 줄어듭니다.</p></section>` : ' 한 채널에 크게 몰려 있지 않습니다.</p></section>';
        }
        out.innerHTML = h;
        $('.ak-score b', el).textContent = R.n;
        el.classList.toggle('full', R.n === 4);
        if (changed !== undefined) { const s = $(`section[data-s="${changed}"]`, out); if (s) gsap.from(s, { opacity: 0, x: 30, duration: 0.45, ease: 'power3.out' }); }
      };
      bs.forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.b; c.on[i] = 1 - c.on[i]; D.sfx('key'); c.render(c.on[i] ? i : undefined); }));
      c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ak-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.ak-fast', el), 0.4, { rotation: 4 });
      hl(tl, $('.ak-fast .hl', el), 0.9);
      tl.from($('.ak-q', el), { x: -60, opacity: 0, duration: 0.6 }, 0.6)
        .add(D.typed($('.ak-base', el), { dur: 0.9, text: '“앱 마케팅 예산을 수립해줘.”' }), 1.0)
        .from($('.ak-doc', el), { x: 60, opacity: 0, duration: 0.6 }, 1.4)
        .from(bs, { y: 30, opacity: 0, stagger: 0.08, duration: 0.4, clearProps: 'transform' }, 1.6)
        .from($('.ak-src', el), { opacity: 0, duration: 0.4 }, 2.0);
      const s1 = D.tl();
      s1.from($('.ak-foot', el), { opacity: 0, y: 16, duration: 0.5 }, 0);
      hl(s1, $('.ak-foot .hl', el), 0.4, { duration: 0.9 });
      return [tl, s1];
    },
    enter(el, c) { c.on = [0, 0, 0, 0]; c.render(); },
  });

  /* ═════════ 13 밑바닥 경험 ═════════ */
  D.define('ladder', {
    build(el, c) {
      const svg = $('.ld2-svg', el), inp = $('.ld2-ctl input', el), X = (y) => 70 + ((y - 2025) / 20) * 760, Y = (v) => 350 - v * 0.38;
      for (const v of [0, 250, 500, 750]) { S(svg, 'path', { class: 'l2-grid', d: `M70 ${Y(v)}H830` }); S(svg, 'text', { class: 'l2-yl', x: 60, y: Y(v) + 7, 'text-anchor': 'end' }).textContent = v; }
      for (let y = 2025; y <= 2045; y += 5) S(svg, 'text', { class: 'l2-xl', x: X(y), y: 392, 'text-anchor': 'middle' }).textContent = y;
      S(svg, 'text', { class: 'l2-cap', x: 76, y: 22 }).textContent = '‘좋은 질문을 던지는’ 숙련자 수';
      const base = S(svg, 'path', { class: 'l2-base', d: `M70 ${Y(750)}H830` });
      const area = S(svg, 'path', { class: 'l2-area' }), line = S(svg, 'path', { class: 'l2-line', pathLength: 1 });
      const lag = S(svg, 'path', { class: 'l2-lag', d: `M${X(2025)} ${Y(0)}V${Y(780)}M${X(2032)} ${Y(0)}V${Y(780)}` });
      const lagT = S(svg, 'text', { class: 'l2-lt', x: (X(2025) + X(2032)) / 2, y: Y(40), 'text-anchor': 'middle' }); lagT.textContent = '7년';
      c.render = () => {
        const p = +inp.value / 100, L = ALG.ladder(p), P = L.series;
        line.setAttribute('d', P.map((q, i) => `${i ? 'L' : 'M'}${X(q.y).toFixed(1)} ${Y(q.s).toFixed(1)}`).join(''));
        area.setAttribute('d', `M${X(2025)} ${Y(0)}` + P.map((q) => `L${X(q.y).toFixed(1)} ${Y(q.s).toFixed(1)}`).join('') + `L${X(2045)} ${Y(0)}Z`);
        $('.ld2-ctl b', el).textContent = Math.round(p * 100);
        $('.ld2-read', el).innerHTML = p ? `올해부터 신입 <b class="mono">${fmt(L.saved)}</b>명분을 아끼면 — 숙련자는 <b class="mono">${L.first}</b>년부터 줄기 시작해 2045년 <b class="mono">${fmt(L.last)}</b>명, <span class="hl">지금의 ${Math.round(L.ratio * 100)}%</span>.`
          : `신입을 계속 뽑으면 숙련자는 <b class="mono">${fmt(L.base)}</b>명 안팎을 유지합니다. 손잡이를 밀어 보세요.`;
        el.classList.toggle('cut', p > 0);
      };
      inp.addEventListener('input', c.render);
      void base;
      inp.value = 0; c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ld2-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.ld2-q.q1', el), 0.5, { rotation: -3 });
      tap(tl, $('.ld2-q.q2', el), 0.75, { rotation: 3 });
      hl(tl, $$('.ld2-q .hl', el), 1.1, { stagger: 0.25 });
      tl.from($('.ld2-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.0, ease: 'power3.inOut' }, 0.9);
      const s1 = D.tl();
      s1.from($('.ld2-sim', el), { x: 80, opacity: 0, duration: 0.6 }, 0);
      pen(s1, line, 0.4, { duration: 1.0 });
      s1.from([lag, lagT], { opacity: 0, duration: 0.4 }, 0.9)
        .fromTo(inp, { value: 0 }, { value: 70, duration: 1.6, ease: 'power2.inOut', onUpdate: c.render }, 1.4)
        .from($('.ld2-foot', el), { opacity: 0, y: 16, duration: 0.5 }, 2.6);
      hl(s1, $('.ld2-foot .hl', el), 3.0);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { $('.ld2-ctl input', el).value = atEnd ? 70 : 0; c.render(); },
  });

  /* ═════════ 14 골든타임 ═════════ */
  D.define('golden', {
    build(el, c) {
      const svg = $('.gd-svg', el), team = $('.gd-team', el), X = (y) => ((y - 2023) / 13) * 1680, bts = $$('.gd-s', el);
      [[2023, 2026], [2026, 2029], [2029, 2036]].forEach(([a, b], i) => S(svg, 'rect', { class: 'gd-b b' + i, x: X(a) + 3, y: 60, width: X(b) - X(a) - 6, height: 44, rx: 6 }));
      for (let y = 2023; y <= 2036; y++) { S(svg, 'path', { class: 'gd-tk', d: `M${X(y)} 104V${y % 5 ? 114 : 122}` }); if (y < 2036) S(svg, 'text', { class: 'gd-yr' + (y === 2030 ? ' k' : ''), x: X(y + 0.5), y: 146, 'text-anchor': 'middle' }).textContent = "'" + String(y).slice(2); }
      const now = new Date(), ny = now.getFullYear() + now.getMonth() / 12, st = ALG.stage(now.getFullYear());
      const tx = X(D.clamp(ny, 2023, 2036));
      const today = S(svg, 'g', { class: 'gd-today' });
      S(today, 'path', { d: `M${tx} 54V110M${tx - 11} 40L${tx} 54L${tx + 11} 40` });
      S(today, 'text', { x: tx, y: 30, 'text-anchor': 'middle' }).textContent = `오늘 · ${now.getFullYear()}년 ${now.getMonth() + 1}월${st >= 1 && st <= 3 ? ` · ${st}단계` : ''}`;
      c.st = st;
      // 개념도: 사람(점) 8명과 팀의 성과 막대
      c.ppl = Array.from({ length: 8 }, (_, i) => { const g = S(team, 'g', { class: 'gd-p' }); S(g, 'circle', { cx: 0, cy: -20, r: 12 }); S(g, 'path', { d: 'M-18 22C-18 -2 18 -2 18 22Z' }); gsap.set(g, { x: 80 + i * 82, y: 120 }); return g; });
      const arrows = S(team, 'g', { class: 'gd-arr' });
      [1, 4, 6].forEach((i) => S(arrows, 'path', { d: `M${80 + i * 82} 70C${100 + i * 82} 20 ${150 + i * 82} 20 ${170 + i * 82} 50M${156 + i * 82} 38L${172 + i * 82} 52L${152 + i * 82} 56` }));
      const merge = S(team, 'g', { class: 'gd-mg' });
      S(merge, 'path', { d: 'M80 166Q160 214 244 166' });
      S(team, 'text', { class: 'gd-ol', x: 800, y: 40 }).textContent = '팀이 내는 성과';
      S(team, 'rect', { class: 'gd-bar0', x: 800, y: 60, width: 860, height: 60, rx: 6 });
      const bar = S(team, 'rect', { class: 'gd-bar', x: 800, y: 60, width: 300, height: 60, rx: 6 });
      const cap = S(team, 'text', { class: 'gd-cap', x: 800, y: 172 });
      const CAPS = ['신규 채용을 줄이고, 여러 역할을 하나로 합친다', '사람들이 다른 직업으로 옮겨 간다', '사람 수는 줄지만, 한 사람이 내는 성과가 커진다'];
      c.sel = (s, anim = true) => {
        c.s = s; bts.forEach((b, i) => b.classList.toggle('on', i === s));
        const d = anim ? 0.6 : 0;
        c.ppl.forEach((g, i) => gsap.to(g, { opacity: s === 0 ? (i < 6 ? 1 : 0.15) : s === 1 ? (i < 6 ? 1 : 0.15) : i < 3 ? 1 : 0.15, duration: d }));
        gsap.to(arrows, { opacity: s === 1 ? 1 : 0, duration: d }); gsap.to(merge, { opacity: s === 0 ? 1 : 0, duration: d });
        gsap.to(bar, { attr: { width: [300, 380, 820][s] }, duration: anim ? 0.9 : 0, ease: 'power3.out' });
        cap.textContent = CAPS[s];
      };
      bts.forEach((b) => b.addEventListener('click', () => { D.sfx('key'); c.sel(+b.dataset.s); }));
      c.sel(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.gd-b', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.25, duration: 0.6, ease: 'power2.out' }, 0.4)
        .from($$('.gd-tk,.gd-yr', el), { opacity: 0, duration: 0.3, stagger: 0.02 }, 0.6)
        .from(bts, { y: 40, opacity: 0, stagger: 0.15, duration: 0.5, clearProps: 'transform' }, 0.9)
        .from(today, { y: -40, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 1.7)
        .from(team, { opacity: 0, duration: 0.5 }, 1.6)
        .from($('.gd-foot', el), { opacity: 0, y: 16, duration: 0.5 }, 2.2)
        .from($('.gd-src', el), { opacity: 0, duration: 0.4 }, 2.4);
      hl(tl, $('.gd-foot .hl', el), 2.6);
      return [tl];
    },
    enter(el, c) {
      c.sel(0, false);
      const target = c.st >= 1 && c.st <= 3 ? c.st - 1 : 1;
      c.dc = gsap.delayedCall(2.4, () => c.sel(target));
    },
    leave(el, c) { if (c.dc) c.dc.kill(); },
  });

  /* ═════════ 15 러다이트 다시 읽기 ═════════ */
  D.define('law', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tap(tl, $('.lw-ludd', el), 0.1, { rotation: -4 });
      hl(tl, $('.lw-ludd .hl', el), 0.6);
      tl.from($$('.lw-k', el), { x: 50, opacity: 0, stagger: 0.3, duration: 0.5 }, 0.6)
        .from($('.lw-k.k3', el), { y: -30, duration: 0.5, ease: 'bounce.out' }, 1.4)
        .from($('.lw-not', el), { opacity: 0, y: 20, duration: 0.5 }, 1.8);
      hl(tl, $('.lw-not .hl', el), 2.2, { duration: 0.9 });
      tl.from($('.lw-print', el), { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.2, ease: 'power3.inOut' }, 1.2);
      const s1 = D.tl();
      tap(s1, $('.lw-law.made', el), 0, { rotation: -3 });
      s1.call(() => D.sfx('thud'), null, 0.3);
      tap(s1, $('.lw-law.none', el), 0.5, { rotation: 2 });
      const s2 = D.tl();
      s2.from($('.lw-q', el), { opacity: 0, duration: 0.3 }, 0)
        .fromTo($('.lw-old', el), { '--st': '0%' }, { '--st': '100%', duration: 0.6, ease: 'power2.inOut' }, 0.4)
        .from($('.lw-new', el), { opacity: 0, x: -30, duration: 0.6 }, 0.9)
        .from($('.lw-q small', el), { opacity: 0, duration: 0.5 }, 1.4);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '챗GPT에게 물어보면 0.5초 안에 답이 나오는 세상에서, 그 답을 외우고 있다는 것은 더 이상 경쟁 우위가 아닙니다. 다만 좋은 질문도 그냥 나오지 않습니다 — 충분히 깊은 도메인 지식이 먼저 필요합니다.',
        'AI 시대에 가장 값비싼 인간의 기술은 ‘정보를 찾는 것’이 아니라 ‘어떤 정보를 찾아야 하는지를 아는 것’, 즉 문제를 정의하고 올바른 질문을 구조화하는 능력입니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 2.0 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.en-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      tap(s1, $$('.recap .note', el), 0, { stagger: 0.18 });
      s1.from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
