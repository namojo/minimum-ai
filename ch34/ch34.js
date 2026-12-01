/* 34장 「연구 노트」 — 오픈소스 AI의 두 얼굴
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

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch34_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 04 풀어 주면 누가 고칠까 — 시연용 모형.
     사내 개발자 IN명은 주마다 P_IN 확률로 한 곳을 고친다(두 방식에서 똑같은 난수열).
     풀어 주면 바깥 개발자가 로지스틱으로 모여들고(상한 K), 각자 주마다 P_OUT 확률로 한 곳을 고친다. */
  ALG.FLY = { IN: 12, P_IN: 0.2, P_OUT: 0.05, K: 340, R: 0.13, WEEKS: 52 };
  ALG.makeFly = (seed, open) => {
    const F = ALG.FLY, rIn = ALG.rng(seed), rOut = ALG.rng(seed * 7 + 3);
    const M = { open, wk: 0, out: [], fixIn: 0, fixOut: 0, hist: [0] };
    M.devs = () => F.IN + M.out.length;
    M.fixes = () => M.fixIn + M.fixOut;
    M.week = () => {
      const ev = [];
      for (let i = 0; i < F.IN; i++) if (rIn() < F.P_IN) ev.push(-1 - i);   // 음수 = 사내 개발자
      if (M.open) {
        const O = M.out.length, want = 2 + F.R * O * (1 - O / F.K) + (rOut() - 0.5) * 2;
        const join = Math.max(0, Math.min(F.K - O, Math.round(want)));
        for (let k = 0; k < join; k++) M.out.push({ a: rOut() * Math.PI * 2, r: rOut(), wk: M.wk + 1 });
        M.out.forEach((d, j) => { if (d.wk <= M.wk && rOut() < F.P_OUT) ev.push(j); });   // 이번 주에 막 온 사람은 아직 고치지 않는다
      }
      M.wk++;
      ev.forEach((e) => { if (e < 0) M.fixIn++; else M.fixOut++; });
      M.hist.push(M.fixes());
      return ev;
    };
    return M;
  };

  /* 05 미스트랄: 점 하나 = 파라미터 1억 개 */
  ALG.pile = (n, cols, x0, yBottom, gap) => Array.from({ length: n }, (_, i) => [x0 + (i % cols) * gap, yBottom - Math.floor(i / cols) * gap]);

  /* 08 각축전: 카드 → 모델 (근거는 모두 이 장 본문) */
  ALG.MODELS = { llama: '라마', mistral: '미스트랄', qwen: '쿠웬', glm: 'GLM' };
  ALG.CARDS = [
    { t: '별도의 한국어 학습 없이도 제대로 응답하는 한국어 서비스', s: '한국어', k: 'qwen', why: '쿠웬은 한국어를 포함한 다국어 능력이 매우 뛰어나다고 했습니다.' },
    { t: '“유럽의 데이터는 유럽 안에서 처리되어야 한다”', s: '유럽 안에서', k: 'mistral', why: 'EU의 AI 규제 흐름과 박자를 맞춘 것은 미스트랄입니다.' },
    { t: '복잡한 논리 구조를 파악하는 추론', s: '논리 추론', k: 'glm', why: 'GLM은 ‘추론의 정석’, 복잡한 논리 구조를 파악하는 데 탁월하다고 했습니다.' },
    { t: 'MoE 아키텍처로 효율을 끌어올린 가성비', s: 'MoE 가성비', k: 'llama', why: '2025년 라마 4 시리즈가 MoE로 효율성을 극대화했습니다.' },
    { t: '오디오와 비디오까지 이해하는 멀티모달 오픈소스', s: '오디오·비디오', k: 'qwen', why: '언어·코딩·수학에 오디오와 비디오까지 — 팔방미인 쿠웬입니다.' },
    { t: '70억 개 파라미터로 300억 개짜리 모델들을 누른 첫 모델', s: '70억 vs 300억', k: 'mistral', why: '2023년 9월 미스트랄의 첫 모델 이야기입니다.' },
    { t: '칭화대의 기술력을 바탕으로 탄생', s: '칭화대', k: 'glm', why: '칭화대 스타트업으로 시작한 지푸 AI의 GLM입니다.' },
    { t: '수만 권의 판례를 학습시킨 대형 로펌의 사건 분석 AI', s: '로펌 판례', k: 'llama', why: '미국의 한 대형 로펌은 라마를 기반으로 시스템을 구축했습니다.' },
  ];
  ALG.drop = (st, i, k) => { if (st[i]) return null; const ok = ALG.CARDS[i].k === k; if (ok) st[i] = k; return ok; };
  ALG.score = (st) => st.filter(Boolean).length;

  /* 09 담장: 문서를 밖(외부 클라우드)·안(사내 서버)에 보내면 센다 */
  ALG.DOCS = {
    law: [{ t: '사건 기록 요약', s: 1 }, { t: '의뢰인 진술서', s: 1 }, { t: '판례 비교 분석', s: 1 }, { t: '상대측 증거 목록', s: 1 }, { t: '계약서 검토', s: 1 }, { t: '공개된 판결문 검색', s: 0 }],
    bank: [{ t: '고객 계좌 거래 내역', s: 1 }, { t: '대출 심사 서류', s: 1 }, { t: '신용 정보 조회', s: 1 }, { t: '상담 녹취 요약', s: 1 }, { t: '내부 감사 보고서', s: 1 }, { t: '공개 금리 공시 정리', s: 0 }],
  };
  ALG.wallStats = (docs, where) => ({
    ai: where.filter((w) => w !== 'none').length,
    out: where.filter((w, i) => w === 'out' && docs[i].s).length,
    left: where.filter((w) => w === 'none').length,
  });

  /* 11 시장: 2024년 150억 달러에서 매년 r씩 */
  ALG.series = (r, base = 150, y0 = 2024, y1 = 2032) => {
    const out = []; let v = base;
    for (let y = y0; y <= y1; y++) { out.push({ y, v, prev: y === y0 ? 0 : v / (1 + r) }); v *= 1 + r; }
    return out;
  };
  ALG.cross = (r, line = 1000) => { const s = ALG.series(r).find((p) => p.v > line); return s ? s.y : null; };

  /* 13 동전: 각도 → 보이는 면 */
  ALG.face = (deg) => { const a = ((deg % 360) + 360) % 360; return a < 90 || a >= 270 ? 'f' : 'k'; };
  ALG.snap = (deg) => Math.round(deg / 180) * 180;

  /* 15 레시피 상자: 1 공개 · 0 비공개 · 2 제한 · 'na' 해당 없음 · '?' 책에 없음 */
  ALG.BOX = [['조리법', '코드'], ['완성된 소스', '모델 가중치'], ['재료의 출처', '학습 데이터'], ['가게에서 팔기', '상업적 사용']];
  ALG.RECIPE = {
    linux: [1, 'na', 'na', 1],
    llama: [1, 1, 0, 2],
    ds: [1, 1, '?', 1],
  };
  ALG.openCount = (k) => ALG.RECIPE[k].filter((v) => v === 1).length;
  D.ch34 = ALG;
  if (typeof document === 'undefined' || !document.querySelector) return;   // node 검증용

  /* ═════════ 01 표지 — 공책에서 레시피 쪽이 퍼져 나간다 ═════════ */
  const BOOK = [1400, 815], TABLES = [[1000, 560], [1090, 470], [1200, 520], [1330, 470], [1460, 520], [1600, 470], [1720, 520], [1800, 600], [1060, 640], [1760, 690]];
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-fly', el);
      c.pages = Array.from({ length: 14 }, () => {
        const g = S(svg, 'g', { class: 'cv-pg' });
        S(g, 'path', { d: 'M-26 -32H18L26 -24V32H-26Z' }); S(g, 'path', { class: 'ln', d: 'M-16 -16H14M-16 -4H14M-16 8H6' });
        gsap.set(g, { opacity: 0, x: BOOK[0], y: BOOK[1] });
        return g;
      });
      c.zone = S(svg, 'ellipse', { class: 'cv-zone', cx: BOOK[0], cy: BOOK[1] - 10, rx: 230, ry: 90 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-ill', el), { y: 40, opacity: 0, duration: 1.2, ease: 'power3.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.6 }), 0.4);
      pen(tl, $('.cv-ring path', el), 1.8, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.2)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.0)
        .from([$('.cv-hand', el), $('.cv-count', el)], { opacity: 0, y: 14, stagger: 0.1, duration: 0.5 }, 2.6);
      tap(tl, $('.cv-note', el), 2.9);
      return [tl];
    },
    enter(el, c) { c.n = 0; $('.cv-count b', el).textContent = '0'; },
    live(el, c) {
      let k = 0, last = 0, idle = performance.now();
      const cnt = $('.cv-count b', el), tws = [];
      const fly = () => {
        const g = c.pages[k++ % c.pages.length], [tx, ty] = TABLES[(Math.random() * TABLES.length) | 0];
        const sx = BOOK[0] + (Math.random() - 0.5) * 220, sy = BOOK[1] - 20;
        tws.push(gsap.timeline()
          .set(g, { x: sx, y: sy, rotation: (Math.random() - 0.5) * 40, scale: 0.6, opacity: 0 })
          .to(g, { opacity: 1, scale: 1, duration: 0.2 })
          .to(g, { x: tx, y: ty, rotation: (Math.random() - 0.5) * 70, duration: 1.4, ease: 'power1.inOut' }, 0)
          .to(g, { y: `-=${60 + Math.random() * 60}`, duration: 0.7, ease: 'sine.out', yoyo: true, repeat: 1 }, 0)
          .to(g, { opacity: 0, scale: 0.7, duration: 0.3 }, 1.25));
        if (tws.length > 40) tws.splice(0, 20);
        c.n = (c.n || 0) + 1; cnt.textContent = c.n; D.sfx('flip');
      };
      const tick = () => {
        const now = performance.now(), p = D.pointer;
        const over = now - p.moved < 150 && ((p.x - BOOK[0]) / 260) ** 2 + ((p.y - BOOK[1] + 10) / 110) ** 2 < 1;
        c.zone.classList.toggle('on', over);
        if (over && now - last > 160) { last = now; idle = now; fly(); }
        else if (!over && now - idle > 2600 && now - last > 2600) { last = now; fly(); }
      };
      const wait = gsap.delayedCall(3.4, () => gsap.ticker.add(tick));
      return () => { wait.kill(); gsap.ticker.remove(tick); tws.forEach((t) => t.kill()); gsap.set(c.pages, { opacity: 0 }); };
    },
  });

  /* ═════════ 02 공짜 점심 ═════════ */
  D.define('lunch', {
    build(el) {
      const tag = $('.lu-tray .tag', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lu-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.lu-por.p1 > *', el), { x: -60, opacity: 0, stagger: 0.08, duration: 0.7, clearProps: 'transform' }, 0.3)
        .from($$('.lu-tray .tr, .lu-tray .pl', el), { scale: 0.6, opacity: 0, transformOrigin: '320px 280px', stagger: 0.1, duration: 0.6, ease: 'back.out(1.8)' }, 0.5)
        .from($('.lu-tray .bk', el), { y: -60, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 0.8)
        .from(tag, { rotation: -30, opacity: 0, svgOrigin: '452 112', duration: 0.6, ease: 'back.out(2.4)' }, 1.0);
      tap(tl, $('.lu-bub.b1', el), 1.2, { rotation: -4 });
      tl.from($('.lu-cap', el), { opacity: 0, y: 20, duration: 0.5 }, 1.5);
      const s1 = D.tl();
      s1.to(tag, { rotation: 70, svgOrigin: '452 112', duration: 0.35, ease: 'power2.in' }, 0)
        .to(tag, { y: 420, opacity: 0, duration: 0.7, ease: 'power2.in' }, 0.3)
        .call(() => D.sfx('thud'), null, 0.5)
        .from($$('.lu-por.p2 > *', el), { x: 80, opacity: 0, stagger: 0.08, duration: 0.7, clearProps: 'transform' }, 0.4);
      s1.from($('.lu-tray .lm', el), { opacity: 0, y: 20, duration: 0.45, ease: 'back.out(2)' }, 0.7);      tap(s1, $('.lu-bub.b2', el), 0.8, { rotation: 4 });
      hl(s1, $('.lu-bub.b2 .hl', el), 1.2);
      s1.from($('.lu-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.0);
      return [tl, s1];
    },
  });

  /* ═════════ 03 메타의 본질 ═════════ */
  D.define('sneer', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sn-lead', el), { x: -40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.sn-q', el), { y: 40, opacity: 0, duration: 0.8 }, 0.4)
        .from($('.sn-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.3);
      const s1 = D.tl();
      pen(s1, $('.sn-strike path', el), 0, { duration: 0.6 });
      s1.to($('.sn-q', el), { opacity: 0.5, duration: 0.4 }, 0.4)
        .from($('.sn-ill', el), { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3);
      tap(s1, $('.sn-core', el), 0.6, { rotation: -3 });
      hl(s1, $$('.sn-core .hl', el), 1.0, { stagger: 0.25 });
      const s2 = D.tl();
      s2.from($('.sn-think', el), { scale: 0.7, opacity: 0, transformOrigin: '20% 100%', duration: 0.55, ease: 'back.out(2)' }, 0);
      hl(s2, $('.sn-think .hl', el), 0.5, { duration: 0.9 });
      return [tl, s1, s2];
    },
  });

  /* ═════════ 04 풀어 주면 누가 고칠까 ═════════ */
  D.define('fly', {
    build(el, c) {
      const svg = $('.fl-svg', el), F = ALG.FLY, CX = 450, CY = 300;
      const msg = $('.fl-msg', el), runB = $('[data-act=run]', el);
      const lc = $('.fl-chart .lc', el), lo = $('.fl-chart .lo', el), tc = $('.fl-chart .tc', el), to = $('.fl-chart .to', el);
      c.crowd = S(svg, 'g', { class: 'fl-crowd' });
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 + 0.3, rr = 210 + ((i * 37) % 70); S(c.crowd, 'circle', { cx: CX + Math.cos(a) * rr * 1.42, cy: CY + Math.sin(a) * rr * 0.92, r: 7 }); }
      c.wall = S(svg, 'circle', { class: 'fl-wall', cx: CX, cy: CY, r: 150 });
      S(svg, 'text', { class: 'fl-wt', x: CX, y: CY - 160, 'text-anchor': 'middle' }).textContent = '메타 안';
      c.outG = S(svg, 'g', { class: 'fl-out' });
      c.inDots = Array.from({ length: F.IN }, (_, i) => { const a = (i / F.IN) * Math.PI * 2; return S(svg, 'circle', { class: 'fl-d in', cx: CX + Math.cos(a) * 108, cy: CY + Math.sin(a) * 108, r: 9 }); });
      c.core = S(svg, 'circle', { class: 'fl-core', cx: CX, cy: CY, r: 62 });
      S(svg, 'text', { class: 'fl-ct', x: CX, y: CY + 4, 'text-anchor': 'middle' }).textContent = '라마';
      c.ctN = S(svg, 'text', { class: 'fl-cn', x: CX, y: CY + 34, 'text-anchor': 'middle' });
      c.sparks = Array.from({ length: 36 }, () => S(svg, 'circle', { class: 'fl-sp', r: 5, cx: -20, cy: -20 }));
      c.sk = 0;
      const pos = (d) => { const rr = 190 + d.r * 100; return [CX + Math.cos(d.a) * rr * 1.42, CY + Math.sin(d.a) * rr * 0.92]; };
      c.reset = () => {
        if (c.dc) c.dc.kill(); c.dc = null; c.run = false; runB.textContent = '▶ 1년 돌려 보기';
        c.sim = { closed: ALG.makeFly(34, false), open: ALG.makeFly(34, true) };
        c.outG.innerHTML = ''; c.outDots = [];
        gsap.set(c.sparks, { opacity: 0 });
        c.draw();
        msg.innerHTML = c.mode === 'open' ? '<b>풀어 주기</b> — 누구나 라마를 가져다 쓰고 고칠 수 있습니다. ▶을 눌러 1년을 돌려 보세요.' : '<b>닫아 두기</b> — 사내 개발자 12명만 고칩니다. 바깥의 개발자는 들어올 수 없습니다.';
      };
      c.draw = () => {
        const M = c.sim[c.mode];
        el.classList.toggle('closed', c.mode === 'closed');
        $('.fl-wk', el).textContent = M.wk; $('.fl-dev', el).textContent = fmt(M.devs()); $('.fl-fix', el).textContent = fmt(M.fixes());
        c.ctN.textContent = `고친 곳 ${fmt(M.fixes())}`;
        // 바깥 개발자 점(풀어 주기 화면에서만)
        const show = c.mode === 'open' ? c.sim.open.out : [];
        while (c.outDots.length < show.length) { const d = show[c.outDots.length], [x, y] = pos(d), e = S(c.outG, 'circle', { class: 'fl-d', cx: x, cy: y, r: 7 }); gsap.from(e, { attr: { r: 0 }, duration: 0.35, ease: 'back.out(3)' }); c.outDots.push(e); }
        while (c.outDots.length > show.length) c.outDots.pop().remove();
        // 그래프: 두 방식을 함께
        const hc = c.sim.closed.hist, ho = c.sim.open.hist, ymax = Math.max(120, ...ho) * 1.08;
        const X = (w) => 60 + (w / F.WEEKS) * 630, Y = (v) => 200 - (v / ymax) * 186;
        const path = (h) => h.map((v, w) => `${w ? 'L' : 'M'}${X(w).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
        lc.setAttribute('d', path(hc)); lo.setAttribute('d', path(ho));
        const n = hc.length - 1;
        tc.setAttribute('x', X(n) + 8); tc.setAttribute('y', Y(hc[n]) + 6); tc.textContent = n ? `닫아 두기 ${hc[n]}` : '';
        to.setAttribute('x', X(n) + 8); to.setAttribute('y', Y(ho[n]) - 6); to.textContent = n ? `풀어 주기 ${ho[n]}` : '';
      };
      c.spark = (ev) => {
        const M = c.sim[c.mode], CXY = [CX, CY];
        ev.slice(0, 10).forEach((e, i) => {
          let x, y;
          if (e < 0) { const k = -1 - e, a = (k / F.IN) * Math.PI * 2; x = CX + Math.cos(a) * 108; y = CY + Math.sin(a) * 108; }
          else { const d = M.out[e]; if (!d) return; [x, y] = pos(d); }
          const s = c.sparks[c.sk++ % c.sparks.length];
          gsap.fromTo(s, { attr: { cx: x, cy: y }, opacity: 1 }, { attr: { cx: CXY[0], cy: CXY[1] }, duration: 0.42, delay: i * 0.02, ease: 'power2.in', onComplete() { gsap.set(s, { opacity: 0 }); } });
        });
        if (ev.length) gsap.fromTo(c.core, { attr: { r: 70 } }, { attr: { r: 62 }, duration: 0.3, ease: 'power2.out' });
      };
      c.weekOnce = () => {
        const ec = c.sim.closed.week(), eo = c.sim.open.week();
        c.spark(c.mode === 'open' ? eo : ec);
        if (c.sim.open.wk % 4 === 0) D.sfx('tick');
        c.draw();
        if (c.sim.open.wk >= F.WEEKS) { c.stop(); c.summary(); return; }
        c.dc = gsap.delayedCall(0.11, c.weekOnce);
      };
      c.stop = () => { if (c.dc) c.dc.kill(); c.dc = null; c.run = false; runB.textContent = c.sim.open.wk >= F.WEEKS ? '▶ 다시 돌려 보기' : '▶ 이어서 돌리기'; };
      c.summary = () => {
        const Cl = c.sim.closed, O = c.sim.open, x = O.fixes() / Math.max(1, Cl.fixes());
        D.sfx('bell');
        msg.innerHTML = `1년 뒤 — 닫아 두면 <b>${Cl.fixes()}</b>곳, 풀어 주면 <b>${fmt(O.fixes())}</b>곳(약 <b>${x.toFixed(1)}</b>배). 풀어 준 쪽에서 고친 곳의 <span class="hl">${Math.round((O.fixOut / O.fixes()) * 100)}%는 메타 바깥 개발자</span>의 손입니다.`;
        gsap.fromTo($('.fl-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.8 });
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.ft'), b = e.target.closest('.fl-btns [data-act]');
        if (t) {
          c.mode = t.dataset.m; $$('.ft', el).forEach((x) => x.classList.toggle('on', x === t)); D.sfx('flip');
          c.draw();
          if (!c.run && c.sim.open.wk === 0) c.reset();
        } else if (b && b.dataset.act === 'reset') { c.reset(); D.sfx('flip'); }
        else if (b) {
          if (c.run) { c.stop(); return; }
          if (c.sim.open.wk >= F.WEEKS) c.reset();
          c.run = true; runB.textContent = '❚❚ 멈춤';
          msg.innerHTML = c.mode === 'open' ? '쓸 만한 모델이 공짜로 풀리자 바깥 개발자들이 모여들고, 저마다 조금씩 고칩니다…' : '사내 개발자 12명이 꾸준히 고칩니다. 오른쪽 그래프에는 두 방식이 함께 그려집니다.';
          c.weekOnce();
        }
      });
      c.mode = 'open'; c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.wall, { attr: { r: 0 }, duration: 0.6, ease: 'back.out(1.6)' }, 0.3)
        .from(c.core, { attr: { r: 0 }, duration: 0.5, ease: 'back.out(2.4)' }, 0.4)
        .from(c.inDots, { attr: { r: 0 }, stagger: 0.04, duration: 0.3, ease: 'back.out(3)' }, 0.6)
        .from($$('.fl-crowd circle', el), { attr: { r: 0 }, stagger: 0.01, duration: 0.25 }, 0.8)
        .from($$('.fl-panel > *', el), { x: 50, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.5)
        .from($('.fl-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      const s1 = D.tl(); tap(s1, $('.fl-l4', el), 0, { rotation: 3 }); hl(s1, $('.fl-l4 .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) { c.mode = 'open'; $$('.ft', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'open')); c.reset(); },
    leave(el, c) { c.stop(); },
  });

  /* ═════════ 05 미스트랄 ═════════ */
  D.define('mistral', {
    build(el, c) {
      const svg = $('.ms-svg', el);
      const big = ALG.pile(300, 20, 50, 470, 22), small = ALG.pile(70, 10, 640, 470, 22);
      c.big = big.map(([x, y]) => S(svg, 'circle', { class: 'ms-d', cx: x, cy: y, r: 8 }));
      c.small = small.map(([x, y]) => S(svg, 'circle', { class: 'ms-d m', cx: x, cy: y, r: 8 }));
      S(svg, 'path', { class: 'ms-base', d: 'M20 494H880' });
      const t1 = S(svg, 'text', { class: 'ms-lb', x: 259, y: 540, 'text-anchor': 'middle' }); t1.textContent = '당시의 다른 모델들';
      const n1 = S(svg, 'text', { class: 'ms-n', x: 259, y: 586, 'text-anchor': 'middle' });
      const t2 = S(svg, 'text', { class: 'ms-lb', x: 739, y: 540, 'text-anchor': 'middle' }); t2.textContent = '미스트랄의 첫 모델';
      const n2 = S(svg, 'text', { class: 'ms-n m', x: 739, y: 586, 'text-anchor': 'middle' });
      const ring = S(svg, 'path', { class: 'ms-ring', pathLength: 1, d: 'M760 290C870 300 900 380 880 440S760 520 680 512 600 470 610 400 670 296 790 300' });
      const win = S(svg, 'text', { class: 'ms-win', x: 740, y: 260, 'text-anchor': 'middle' }); win.textContent = '성능에서 가볍게 눌러 버리다';
      const o = { a: 0, b: 0 };
      const upd = () => { n1.textContent = `${Math.round(o.a)}억 개`; n2.textContent = `${Math.round(o.b)}억 개`; };
      upd();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ms-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ms-sea', el), { opacity: 0, x: -30, duration: 0.6 }, 0.4)
        .from($$('.ms-who > *', el), { x: -40, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.6)
        .from($('.ms-date', el), { scale: 0.6, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 1.1)
        .from(c.big, { attr: { r: 0 }, stagger: { each: 0.004, from: 'random' }, duration: 0.25, ease: 'back.out(3)' }, 0.6)
        .from(c.small, { attr: { r: 0 }, stagger: { each: 0.012, from: 'random' }, duration: 0.25, ease: 'back.out(3)' }, 1.0)
        .to(o, { a: 300, b: 70, duration: 1.4, ease: 'power2.out', onUpdate: upd }, 0.6)
        .from([t1, t2, $('.ms-key', el)], { opacity: 0, duration: 0.4, stagger: 0.1 }, 1.0)
        .from($('.ms-src', el), { opacity: 0, duration: 0.5 }, 1.6);
      gsap.set([win], { opacity: 0 });
      const s1 = D.tl();
      pen(s1, ring, 0, { duration: 0.7 });
      s1.to(c.big, { opacity: 0.35, duration: 0.5 }, 0.2)
        .to(win, { opacity: 1, duration: 0.4 }, 0.6)
        .call(() => D.sfx('bell'), null, 0.6)
        .from($('.ms-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.9);
      return [tl, s1];
    },
  });

  /* ═════════ 06 AI 주권 ═════════ */
  D.define('home', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.hm-ill', el), { opacity: 0, y: 50, duration: 1.0, ease: 'power3.out' }, 0.3);
      tap(tl, $('.hm-c.c0', el), 0.9, { rotation: 3 }); hl(tl, $$('.hm-c.c0 .hl', el), 1.3, { stagger: 0.2 });
      tap(tl, $('.hm-c.c1', el), 1.5, { rotation: -3 }); hl(tl, $('.hm-c.c1 .hl', el), 1.9);
      tl.from($('.hm-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.1);
      const s1 = D.tl();
      pen(s1, $('.hm-stamp path', el), 0, { duration: 0.8 });
      s1.from($$('.hm-stamp small, .hm-stamp b', el), { scale: 0.6, opacity: 0, stagger: 0.1, duration: 0.45, ease: 'back.out(2.4)' }, 0.4)
        .call(() => D.sfx('thud'), null, 0.5);
      return [tl, s1];
    },
  });

  /* ═════════ 07 Qwen과 GLM ═════════ */
  D.define('east', {
    build(el, c) {
      const orb = $('.ea-orbit', el), tree = $('.ea-tree', el);
      S(orb, 'ellipse', { class: 'ea-el', cx: 280, cy: 180, rx: 240, ry: 130 });
      const core = S(orb, 'g', { class: 'ea-core' });
      S(core, 'circle', { cx: 280, cy: 180, r: 52 }); S(core, 'text', { x: 280, y: 189, 'text-anchor': 'middle' }).textContent = 'Qwen';
      c.chips = ['언어', '코딩', '수학', '오디오', '비디오'].map((t, i) => {
        const g = S(orb, 'g', { class: 'ea-chip' + (i > 2 ? ' mm' : '') });
        const w = 30 + t.length * 26;
        S(g, 'rect', { x: -w / 2, y: -24, width: w, height: 48, rx: 24 }); S(g, 'text', { x: 0, y: 9, 'text-anchor': 'middle' }).textContent = t;
        return { g, a: (i / 5) * Math.PI * 2 - Math.PI / 2 };
      });
      c.place = (ph) => c.chips.forEach((ch) => { const a = ch.a + ph; ch.g.setAttribute('transform', `translate(${(280 + Math.cos(a) * 240).toFixed(1)} ${(180 + Math.sin(a) * 130).toFixed(1)})`); });
      c.place(0);
      const N = [[60, 60], [60, 150], [60, 240], [210, 105], [210, 210], [360, 150], [500, 150]];
      const E = [[0, 3], [1, 3], [1, 4], [2, 4], [3, 5], [4, 5], [5, 6]];
      const eds = E.map(([a, b]) => S(tree, 'path', { class: 'ea-e', pathLength: 1, d: `M${N[a][0]} ${N[a][1]}C${(N[a][0] + N[b][0]) / 2} ${N[a][1]} ${(N[a][0] + N[b][0]) / 2} ${N[b][1]} ${N[b][0]} ${N[b][1]}` }));
      const nds = N.map(([x, y], i) => S(tree, 'circle', { class: 'ea-n' + (i === 6 ? ' end' : i < 3 ? ' in' : ''), cx: x, cy: y, r: i === 6 ? 22 : 15 }));
      [['전제', 60, 290], ['결론', 500, 196]].forEach(([t, x, y]) => { S(tree, 'text', { class: 'ea-tt', x, y, 'text-anchor': 'middle' }).textContent = t; });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ea-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ea-card.qw', el), { x: -80, rotation: -3, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.3)
        .from($('.ea-card.glm', el), { x: 80, rotation: 3, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.5)
        .from(c.chips.map((ch) => ch.g), { opacity: 0, stagger: 0.1, duration: 0.3 }, 1.0)
        .from(nds, { attr: { r: 0 }, stagger: 0.08, duration: 0.3, ease: 'back.out(3)' }, 1.0);
      pen(tl, eds, 1.2, { stagger: 0.1, duration: 0.45 });
      hl(tl, $$('.ea-tag .hl', el), 1.4, { stagger: 0.3 });
      tl.from($('.ea-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8);
      tap(tl, $('.ea-foot', el), 1.9, { rotation: -4 });
      const s1 = D.tl();
      hl(s1, $$('.ea-ko .hl', el), 0, { stagger: 0.3, duration: 0.7 });
      hl(s1, $('.ea-foot .hl', el), 0.6);
      gsap.set($$('.ea-ko .hl, .ea-foot .hl', el), { '--hl': '0%' });
      return [tl, s1];
    },
    live(el, c) {
      let ph = 0, last = performance.now();
      const tick = () => { const now = performance.now(); ph += Math.min(0.05, (now - last) / 1000) * 0.35; last = now; c.place(ph); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 08 각축전 — 카드를 모델에 끌어다 놓기 ═════════ */
  D.define('match', {
    build(el, c) {
      const deck = $('.mc-deck', el), bins = $$('.mc-bin', el), scoreB = $('.mc-score b', el), msg = $('.mc-msg', el);
      const SLOT = (i) => [620 + (i % 4) * 306, 158 + Math.floor(i / 4) * 150];
      c.cards = ALG.CARDS.map((cd, i) => {
        const e = document.createElement('div'); e.className = 'mc-card'; e.innerHTML = `<i class="mono">${String(i + 1).padStart(2, '0')}</i><p>${cd.t}</p>`;
        deck.appendChild(e); return e;
      });
      c.order = ALG.CARDS.map((_, i) => i);
      const home = (i, anim) => { const [x, y] = SLOT(c.order.indexOf(i)); gsap.to(c.cards[i], { x, y, rotation: ((i * 7) % 5) - 2, scale: 1, duration: anim ? 0.45 : 0, ease: 'back.out(1.6)' }); };
      const render = () => {
        scoreB.textContent = ALG.score(c.st);
        bins.forEach((b) => { $('.got', b).innerHTML = c.st.map((k, i) => (k === b.dataset.k ? `<span>${ALG.CARDS[i].s}</span>` : '')).join(''); });
      };
      c.reset = () => {
        c.st = ALG.CARDS.map(() => null); c.sel = null;
        const r = ALG.rng(Math.floor(Math.random() * 1e6));
        c.order = ALG.CARDS.map((_, i) => i).sort(() => r() - 0.5);
        c.cards.forEach((e, i) => { e.classList.remove('done', 'sel', 'bad'); gsap.set(e, { autoAlpha: 1 }); home(i, false); });
        bins.forEach((b) => b.classList.remove('hot', 'ok', 'no'));
        msg.innerHTML = '위의 카드를 끌어 알맞은 모델에 놓으세요. 카드를 누른 뒤 모델을 눌러도 됩니다.';
        render();
      };
      const binAt = (cx, cy) => bins.find((b) => { const r = b.getBoundingClientRect(); return cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom; });
      const tryDrop = (i, b) => {
        const k = b.dataset.k, ok = ALG.drop(c.st, i, k), e = c.cards[i];
        if (ok === null) return;
        b.classList.remove('ok', 'no'); void b.offsetWidth; b.classList.add(ok ? 'ok' : 'no');
        if (ok) {
          e.classList.add('done'); e.classList.remove('sel');
          const br = b.offsetLeft, bt = b.parentNode.offsetTop + b.offsetTop;
          gsap.to(e, { x: br + 60, y: bt + 40, scale: 0.3, autoAlpha: 0, duration: 0.4, ease: 'power2.in', onComplete: render });
          D.sfx('bell');
          const n = ALG.score(c.st);
          msg.innerHTML = n === 8 ? '<b>8 / 8</b> — 저마다의 장점을 모두 찾았습니다. 미국·유럽·아시아의 오픈소스가 <span class="hl">치열한 각축전</span>을 벌이는 이유입니다.' : `<b>맞음.</b> ${ALG.CARDS[i].why}`;
          if (n === 8) gsap.fromTo($('.mc-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.8 });
        } else {
          e.classList.add('bad'); D.sfx('thud');
          gsap.fromTo(e, { rotation: -6 }, { rotation: 0, duration: 0.5, ease: 'elastic.out(1.2,0.3)' });
          home(i, true); setTimeout(() => e.classList.remove('bad'), 700);
          msg.innerHTML = `<b>${ALG.MODELS[k]}</b>는 아닙니다. 힌트 — ${ALG.CARDS[i].why.replace(/(라마|미스트랄|쿠웬|GLM)[^ ]*/g, '○○')}`;
        }
      };
      c.cards.forEach((e, i) => {
        let drag = false, moved = false, sx = 0, sy = 0, ox = 0, oy = 0;
        e.addEventListener('pointerdown', (ev) => {
          if (c.st[i]) return;
          drag = true; moved = false; e.setPointerCapture(ev.pointerId);
          const p = D.toStage(ev); sx = p.x; sy = p.y; ox = gsap.getProperty(e, 'x'); oy = gsap.getProperty(e, 'y');
          e.classList.add('lift');
        });
        e.addEventListener('pointermove', (ev) => {
          if (!drag) return;
          const p = D.toStage(ev), dx = p.x - sx, dy = p.y - sy;
          if (Math.hypot(dx, dy) > 6) moved = true;
          if (moved) gsap.set(e, { x: ox + dx, y: oy + dy, rotation: 0 });
          const b = binAt(ev.clientX, ev.clientY); bins.forEach((x) => x.classList.toggle('hot', x === b && moved));
        });
        const up = (ev) => {
          if (!drag) return; drag = false; e.classList.remove('lift'); bins.forEach((x) => x.classList.remove('hot'));
          if (!moved) { c.sel = c.sel === i ? null : i; c.cards.forEach((x, j) => x.classList.toggle('sel', j === c.sel)); D.sfx('key'); return; }
          const b = binAt(ev.clientX, ev.clientY);
          if (b) tryDrop(i, b); else home(i, true);
        };
        e.addEventListener('pointerup', up); e.addEventListener('pointercancel', () => { drag = false; e.classList.remove('lift'); home(i, true); });
      });
      bins.forEach((b) => b.addEventListener('click', () => { if (c.sel !== null && !c.st[c.sel]) { const i = c.sel; c.sel = null; c.cards.forEach((x) => x.classList.remove('sel')); tryDrop(i, b); } }));
      $('[data-act=reset]', el).addEventListener('click', () => { c.reset(); D.sfx('flip'); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(bins, { y: 80, opacity: 0, stagger: 0.1, duration: 0.55, ease: 'back.out(1.6)', clearProps: 'transform,opacity' }, 0.3)
        .from(deck, { opacity: 0, y: -30, duration: 0.6 }, 0.6)
        .from($$('.mc-side > *', el), { opacity: 0, y: 20, stagger: 0.08, duration: 0.45 }, 0.9)
        .from([$('.mc-hand', el), $('.mc-src', el)], { opacity: 0, duration: 0.5 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 09 담장 안에서 — 지능 자립 ═════════ */
  const WALL = { x: 30, y: 30, w: 690, h: 540 }, CLOUD = { x: 940, y: 210 }, SRV = { x: 607, y: 300 };
  D.define('wall', {
    build(el, c) {
      const svg = $('.wl-svg', el), docsBox = $('.wl-docs', el), story = $('.wl-story', el), msg = $('.wl-msg', el), instB = $('[data-act=install]', el);
      S(svg, 'rect', { class: 'wl-yard', x: WALL.x, y: WALL.y, width: WALL.w, height: WALL.h, rx: 18 });
      c.wallP = S(svg, 'rect', { class: 'wl-w', x: WALL.x, y: WALL.y, width: WALL.w, height: WALL.h, rx: 18 });
      c.wName = S(svg, 'text', { class: 'wl-wn', x: WALL.x + 24, y: WALL.y + 44 });
      c.gate = S(svg, 'circle', { class: 'wl-gate', cx: WALL.x + WALL.w, cy: 250, r: 20 });
      S(svg, 'path', { class: 'wl-road', d: `M${WALL.x + WALL.w} 250C800 250 820 ${CLOUD.y + 20} ${CLOUD.x - 120} ${CLOUD.y + 20}` });
      const cl = S(svg, 'g', { class: 'wl-cloud' });
      S(cl, 'path', { d: `M${CLOUD.x - 130} ${CLOUD.y + 60}C${CLOUD.x - 190} ${CLOUD.y + 60} ${CLOUD.x - 190} ${CLOUD.y - 20} ${CLOUD.x - 130} ${CLOUD.y - 20}C${CLOUD.x - 130} ${CLOUD.y - 90} ${CLOUD.x - 30} ${CLOUD.y - 100} ${CLOUD.x - 10} ${CLOUD.y - 50}C${CLOUD.x + 20} ${CLOUD.y - 110} ${CLOUD.x + 140} ${CLOUD.y - 80} ${CLOUD.x + 120} ${CLOUD.y - 10}C${CLOUD.x + 190} ${CLOUD.y - 10} ${CLOUD.x + 190} ${CLOUD.y + 60} ${CLOUD.x + 120} ${CLOUD.y + 60}Z` });
      S(cl, 'text', { x: CLOUD.x - 5, y: CLOUD.y + 14, 'text-anchor': 'middle' }).textContent = '외부 클라우드 AI';
      S(svg, 'text', { class: 'wl-cs', x: CLOUD.x - 5, y: CLOUD.y + 100, 'text-anchor': 'middle' }).textContent = '여기에 놓으면 담장 밖으로';
      c.srv = S(svg, 'g', { class: 'wl-srv' });
      S(c.srv, 'rect', { class: 'slot', x: SRV.x - 90, y: SRV.y - 150, width: 180, height: 300, rx: 10 });
      const box = S(c.srv, 'g', { class: 'box' });
      S(box, 'rect', { x: SRV.x - 70, y: SRV.y - 120, width: 140, height: 220, rx: 6 });
      [0, 1, 2, 3].forEach((k) => { S(box, 'path', { d: `M${SRV.x - 52} ${SRV.y - 90 + k * 50}H${SRV.x + 30}` }); S(box, 'circle', { cx: SRV.x + 46, cy: SRV.y - 90 + k * 50, r: 6 }); });
      c.srvT = S(c.srv, 'text', { class: 'st', x: SRV.x, y: SRV.y + 190, 'text-anchor': 'middle' });
      c.srvT2 = S(c.srv, 'text', { class: 'st2', x: SRV.x, y: SRV.y + 218, 'text-anchor': 'middle' });
      c.flash = S(svg, 'circle', { class: 'wl-flash', cx: WALL.x + WALL.w, cy: 250, r: 30 });
      const STORY = {
        law: '미국의 한 대형 로펌은 <b>라마</b>를 기반으로 수만 권의 판례를 학습시켜 <span class="hl">사건 분석 전용 AI</span>를 구축했습니다. 보안 때문에 외부 클라우드를 쓸 수 없었던 이들에게 오픈소스 AI는 유일한 탈출구였습니다.',
        bank: '한국의 금융권은 고객의 민감한 금융정보를 보호하기 위해 <span class="hl">외부 유출 없는 온프레미스 AI</span>를 선호합니다. 그래서 <b>쿠웬</b>이나 <b>라마</b> 같은 오픈소스 모델을 기반으로 여러 AI 서비스가 국내에서 만들어졌습니다.',
      };
      const SLOT = (i) => [58 + (i % 2) * 226, 96 + Math.floor(i / 2) * 150];
      const render = () => {
        const s = ALG.wallStats(c.docs, c.where);
        $('.r-ai', el).textContent = s.ai; $('.r-out', el).textContent = s.out; $('.r-left', el).textContent = s.left;
        $('.wl-read .bad', el).classList.toggle('on', s.out > 0);
        return s;
      };
      c.setCase = (k) => {
        c.kase = k; c.docs = ALG.DOCS[k]; c.where = c.docs.map(() => 'none'); c.installed = false;
        $$('.wt', el).forEach((b) => b.classList.toggle('on', b.dataset.c === k));
        story.innerHTML = STORY[k]; gsap.fromTo($$('.wl-story .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.2 });
        c.wName.textContent = k === 'law' ? '로펌의 담장' : '은행의 담장';
        el.classList.remove('installed'); instB.disabled = false;
        c.srvT.textContent = '빈 서버실'; c.srvT2.textContent = '외부 클라우드를 못 쓴다면?';
        docsBox.innerHTML = '';
        c.cards = c.docs.map((d, i) => {
          const e = document.createElement('div'); e.className = 'wl-doc' + (d.s ? ' s' : '');
          e.innerHTML = `<b>${d.t}</b><span>${d.s ? '민감 정보' : '공개 자료'}</span><i class="tg"></i>`;
          docsBox.appendChild(e); const [x, y] = SLOT(i); gsap.set(e, { x, y, rotation: ((i * 5) % 4) - 1.5 });
          return e;
        });
        bindCards();
        msg.innerHTML = '문서를 끌어 <b>외부 클라우드 AI</b>에 맡겨 보세요. 아직 담장 안에는 쓸 만한 AI가 없습니다.';
        render();
      };
      const inZone = (p, z) => (z === 'cloud' ? Math.hypot((p.x - CLOUD.x) / 220, (p.y - CLOUD.y) / 140) < 1 : c.installed && Math.abs(p.x - SRV.x) < 110 && Math.abs(p.y - SRV.y) < 170);
      const local = (ev) => { const p = D.toStage(ev); return { x: p.x - 80, y: p.y - 330 }; };   // .wl 의 무대 위치
      const send = (i, zone) => {
        const e = c.cards[i], d = c.docs[i], [hx, hy] = SLOT(i);
        c.where[i] = zone === 'cloud' ? 'out' : 'in';
        e.classList.add('busy');
        const tl = gsap.timeline({ onComplete() { e.classList.remove('busy'); } });
        if (zone === 'cloud') {
          tl.to(e, { x: WALL.x + WALL.w - 110, y: 200, rotation: 0, scale: 0.8, duration: 0.35, ease: 'power2.in' })
            .call(() => { if (d.s) { c.flash.classList.add('on'); D.sfx('thud'); gsap.fromTo(c.flash, { attr: { r: 20 }, opacity: 1 }, { attr: { r: 90 }, opacity: 0, duration: 0.7 }); } else D.sfx('tick'); })
            .to(e, { x: CLOUD.x - 110, y: CLOUD.y - 40, scale: 0.5, duration: 0.45, ease: 'power1.inOut' })
            .to(e, { x: hx, y: hy, scale: 1, rotation: 0, duration: 0.6, ease: 'power2.inOut', delay: 0.25 });
        } else {
          tl.to(e, { x: SRV.x - 110, y: SRV.y - 60, scale: 0.6, rotation: 0, duration: 0.4, ease: 'power2.in' })
            .call(() => D.sfx('tick'))
            .to(e, { x: hx, y: hy, scale: 1, duration: 0.55, ease: 'power2.inOut', delay: 0.25 });
        }
        e.classList.add(zone === 'cloud' ? 'out' : 'in');
        $('.tg', e).textContent = zone === 'cloud' ? '담장 밖에서 처리됨' : '담장 안에서 처리됨';
        const s = render();
        if (zone === 'cloud') msg.innerHTML = d.s ? `<b>${d.t}</b>가 담장을 넘었습니다. 민감 정보가 <span class="hl">회사 밖 서버</span>로 나갔습니다.` : `<b>${d.t}</b>는 공개 자료라 밖에서 처리해도 괜찮습니다.`;
        else msg.innerHTML = s.left ? `<b>${d.t}</b> — 담장 안에서 처리했습니다. 밖으로 나간 것은 없습니다.` : `모든 문서를 AI로 처리했습니다. 담장 밖으로 나간 민감 문서 <b>${s.out}</b>건.`;
        if (!c.installed && s.out >= 2) msg.innerHTML += ' 이대로 괜찮을까요? <b>사내 서버에 오픈소스 모델</b>을 들여 보세요.';
        const hlE = $('.wl-msg .hl', el); if (hlE) gsap.fromTo(hlE, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 });
      };
      const bindCards = () => c.cards.forEach((e, i) => {
        let drag = false, sx = 0, sy = 0, ox = 0, oy = 0;
        e.addEventListener('pointerdown', (ev) => { if (c.where[i] !== 'none' || e.classList.contains('busy')) return; drag = true; e.setPointerCapture(ev.pointerId); const p = local(ev); sx = p.x; sy = p.y; ox = gsap.getProperty(e, 'x'); oy = gsap.getProperty(e, 'y'); e.classList.add('lift'); });
        e.addEventListener('pointermove', (ev) => {
          if (!drag) return; const p = local(ev);
          gsap.set(e, { x: ox + p.x - sx, y: oy + p.y - sy, rotation: 0 });
          el.classList.toggle('hot-cloud', inZone(p, 'cloud')); el.classList.toggle('hot-srv', inZone(p, 'srv'));
        });
        const up = (ev) => {
          if (!drag) return; drag = false; e.classList.remove('lift'); el.classList.remove('hot-cloud', 'hot-srv');
          const p = local(ev);
          if (inZone(p, 'cloud')) send(i, 'cloud'); else if (inZone(p, 'srv')) send(i, 'srv');
          else { const [hx, hy] = SLOT(i); gsap.to(e, { x: hx, y: hy, duration: 0.4, ease: 'back.out(1.6)' }); }
        };
        e.addEventListener('pointerup', up); e.addEventListener('pointercancel', () => { drag = false; e.classList.remove('lift'); });
      });
      c.install = () => {
        if (c.installed) return; c.installed = true; instB.disabled = true; el.classList.add('installed');
        c.srvT.textContent = '사내 서버 · 오픈소스 모델'; c.srvT2.textContent = c.kase === 'law' ? '라마 기반 사건 분석 AI' : '쿠웬·라마 기반 AI 서비스';
        gsap.fromTo($('.wl-srv .box', el), { scale: 0.3, opacity: 0, svgOrigin: `${SRV.x} ${SRV.y}` }, { scale: 1, opacity: 1, duration: 0.6, ease: 'back.out(2)' });
        D.sfx('bell');
        msg.innerHTML = '담장 안에 AI가 생겼습니다. 이제 남은 문서를 <b>사내 서버</b>에 끌어다 놓아 보세요 — <span class="hl">지능의 외주가 아니라 지능 자립</span>.';
        gsap.fromTo($('.wl-msg .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.wt'), b = e.target.closest('.wl-btns [data-act]');
        if (t) { c.setCase(t.dataset.c); D.sfx('flip'); }
        else if (b && b.dataset.act === 'install') c.install();
        else if (b) { c.setCase(c.kase); D.sfx('flip'); }
      });
      c.setCase('law');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from([$('.wl-yard', el), c.wallP], { opacity: 0, scale: 0.96, transformOrigin: '375px 300px', duration: 0.6 }, 0.3)
        .from($('.wl-cloud', el), { opacity: 0, x: 60, duration: 0.6 }, 0.5)
        .from($('.wl-road', el), { opacity: 0, duration: 0.5 }, 0.7)
        .from(docsBox, { opacity: 0, y: 30, duration: 0.5 }, 0.7)
        .from($$('.wl-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.5)
        .from($('.wl-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      return [tl];
    },
    enter(el, c) { c.setCase('law'); },
  });

  /* ═════════ 10 버티컬 AI ═════════ */
  D.define('vertical', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.vt-ill', el), { opacity: 0, y: 60, duration: 1.0, ease: 'power3.out' }, 0.2)
        .from($$('.vt-tags span', el), { scale: 0, opacity: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2.6)' }, 0.8)
        .from($('.vt-desc', el), { opacity: 0, x: 40, duration: 0.6 }, 1.0)
        .from($('.vt-q .old', el), { opacity: 0, y: 20, duration: 0.5 }, 1.4);
      hl(tl, $('.vt-desc .hl', el), 1.5);
      const s1 = D.tl();
      pen(s1, $('.vt-q .old path', el), 0, { duration: 0.55 });
      s1.to($('.vt-q .old', el), { opacity: 0.45, duration: 0.4 }, 0.4)
        .from($('.vt-q .new', el), { y: 40, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 0.5)
        .call(() => D.sfx('bell'), null, 0.8);
      return [tl, s1];
    },
  });

  /* ═════════ 11 130조의 영토 ═════════ */
  D.define('market', {
    build(el, c) {
      const svg = $('.mk-svg', el), knob = $('.mk-knob', el), fill = $('.mk-fill', el), track = $('.mk-track', el), TW = 520;
      const X0 = 110, BW = 78, GAP = 108, YB = 540, HH = 470;
      S(svg, 'path', { class: 'mk-ax', d: `M60 ${YB}H1080` });
      c.line = S(svg, 'path', { class: 'mk-line' });
      c.lineT = S(svg, 'text', { class: 'mk-lt', x: 64 });
      c.bars = ALG.series(0.35).map((p, i) => {
        const x = X0 + i * GAP, g = S(svg, 'g', { class: 'mk-b' });
        const prev = S(g, 'rect', { class: 'pv', x, width: BW }), add = S(g, 'rect', { class: 'ad', x, width: BW });
        const v = S(g, 'text', { class: 'mk-v', x: x + BW / 2, 'text-anchor': 'middle' });
        const yr = S(svg, 'text', { class: 'mk-yr', x: x + BW / 2, y: YB + 34, 'text-anchor': 'middle' }); yr.textContent = p.y;
        return { g, prev, add, v, yr, x };
      });
      S(svg, 'text', { class: 'mk-u', x: X0 + BW / 2, y: YB + 64, 'text-anchor': 'middle' }).textContent = '약 20조 원';
      c.u32 = S(svg, 'text', { class: 'mk-u', x: X0 + 8 * GAP + BW / 2, y: YB + 64, 'text-anchor': 'middle' });
      c.r = 0.35; c.shown = 9;
      c.draw = () => {
        const s = ALG.series(c.r), vmax = s[8].v, ymax = Math.max(1150, vmax * 1.12), Y = (v) => YB - (v / ymax) * HH;
        s.forEach((p, i) => {
          const b = c.bars[i], on = i < c.shown;
          b.g.style.opacity = on ? 1 : 0; b.yr.classList.toggle('dim', !on);
          b.prev.setAttribute('y', Y(p.prev)); b.prev.setAttribute('height', YB - Y(p.prev));
          const top = Y(p.v); b.add.setAttribute('y', top); b.add.setAttribute('height', Math.max(0, Y(p.prev || 0) - top));
          if (i === 0) { b.add.setAttribute('class', 'ad base'); }
          b.v.setAttribute('y', top - 12); b.v.textContent = fmt(p.v);
          b.yr.classList.toggle('x', p.y === ALG.cross(c.r));
        });
        const ly = Y(1000); c.line.setAttribute('d', `M60 ${ly}H1080`); c.lineT.setAttribute('y', ly - 12); c.lineT.textContent = '1,000억 달러 · 약 130조 원';
        const cr = ALG.cross(c.r);
        $('.mk-out', el).textContent = fmt(s[8].v); $('.mk-y', el).textContent = cr ? cr + '년' : '2032년까지 못 넘음';
        $('.mk-rl b', el).textContent = Math.round(c.r * 100) + '%';
        c.u32.textContent = `${(s[8].v / s[0].v).toFixed(1)}배`;
        const f = (c.r - 0.1) / 0.4; gsap.set(knob, { x: f * TW }); gsap.set(fill, { scaleX: f });
      };
      gsap.set($('.mk-bk', el), { x: ((0.35 - 0.1) / 0.4) * TW });
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.stopPlay(); c.shown = 9; c.r = Math.round(D.clamp(0.1 + ((e.clientX - r.left) / r.width) * 0.4, 0.1, 0.5) * 100) / 100; c.draw(); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); D.sfx('tick'); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; });
      track.addEventListener('pointercancel', () => { drag = false; });
      c.stopPlay = () => { if (c.pl) c.pl.kill(); c.pl = null; };
      c.play = () => {
        c.stopPlay(); c.shown = 1; c.draw();
        const go = () => {
          if (c.shown >= 9) { c.pl = null; D.sfx('bell'); return; }
          c.shown++; c.draw(); D.sfx('tick');
          const b = c.bars[c.shown - 1];
          gsap.fromTo(b.add, { scaleY: 0, transformOrigin: '50% 100%' }, { scaleY: 1, duration: 0.35, ease: 'back.out(2)' });
          c.pl = gsap.delayedCall(0.3, go);
        };
        c.pl = gsap.delayedCall(0.3, go);
      };
      $('[data-act=play]', el).addEventListener('click', () => c.play());
      c.draw();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.mk-ax', el), { opacity: 0, duration: 0.4 }, 0.3)
        .from($$('.mk-ctl > *, .mk-read > *', el), { x: 40, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.4)
        .call(() => {
          if (D.ctx[D.cur].el !== el) return;
          if (tl.time() > 1.5) { c.stopPlay(); c.shown = 9; c.draw(); } else c.play();   // 끝으로 건너뛰면 막대를 모두 보인다
        }, null, 0.4);
      tap(tl, $('.mk-book', el), 1.0, { rotation: 2 });
      hl(tl, $$('.mk-book .hl', el), 1.4, { stagger: 0.25 });
      tl.from([$('.mk-hand', el), $('.mk-src', el)], { opacity: 0, duration: 0.5, stagger: 0.1 }, 2.2);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.r = 0.35; c.shown = atEnd ? 9 : 1; c.draw(); },
    leave(el, c) { c.stopPlay(); c.shown = 9; },
  });

  /* ═════════ 12 공유된 지능 ═════════ */
  D.define('hub', {
    build(el, c) {
      const cv = $('.hb-field canvas', el), r = ALG.rng(202);
      c.ctx = cv.getContext('2d');
      c.dots = [];
      for (let i = 0; i < 2000; i++) { const col = i % 50, row = Math.floor(i / 50); c.dots.push({ x: 10 + col * 19.6 + (r() - 0.5) * 6, y: 10 + row * 12.8 + (r() - 0.5) * 3, o: r(), f: 0 }); }
      c.ord = c.dots.map((_, i) => i).sort((a, b) => c.dots[a].o - c.dots[b].o);
      c.k = 2000;
      c.paint = () => {
        const g = c.ctx, ink = D.color('ink'), red = D.color('red');
        g.clearRect(0, 0, 1000, 560);
        for (let j = 0; j < c.k; j++) {
          const d = c.dots[c.ord[j]];
          g.globalAlpha = d.f > 0 ? 1 : 0.55; g.fillStyle = d.f > 0 ? red : ink;
          g.beginPath(); g.arc(d.x, d.y, d.f > 0 ? 4 + d.f * 3 : 3.6, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      };
      const cnt = $('.hb-cnt b', el), o = { k: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.hb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .fromTo(o, { k: 0 }, { k: 2000, duration: 2.4, ease: 'power1.inOut', onUpdate() { c.k = Math.round(o.k); c.paint(); cnt.textContent = fmt(c.k * 1000); }, onComplete() { cnt.textContent = '2,000,000+'; } }, 0.3)
        .from([$('.hb-cnt', el), $('.hb-key', el)], { opacity: 0, duration: 0.4 }, 0.3)
        .from($('.hb-eh', el), { opacity: 0, x: 40, duration: 0.5 }, 0.8)
        .from($$('.hb-l', el), { x: 60, opacity: 0, stagger: 0.15, duration: 0.5, ease: 'back.out(1.6)' }, 1.0)
        .from($('.hb-hf', el), { opacity: 0, y: 20, duration: 0.5 }, 1.8)
        .from($('.hb-src', el), { opacity: 0, duration: 0.5 }, 2.2);
      hl(tl, $('.hb-hf .hl', el), 2.2);
      return [tl];
    },
    enter(el, c, { atEnd }) { if (atEnd) { c.k = 2000; c.paint(); $('.hb-cnt b', el).textContent = '2,000,000+'; } },
    live(el, c) {
      let last = performance.now();
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (c.k < 2000) return;
        for (let n = 0; n < 3; n++) if (Math.random() < 0.5) c.dots[(Math.random() * 2000) | 0].f = 1;
        c.dots.forEach((d) => { if (d.f > 0) d.f = Math.max(0, d.f - dt * 1.6); });
        c.paint();
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.dots.forEach((d) => { d.f = 0; }); };
    },
  });

  /* ═════════ 13 두 얼굴 — 끌어서 뒤집는 동전 ═════════ */
  D.define('faces', {
    build(el, c) {
      c.coins = $$('.coin', el).map((co) => {
        const cn = $('.cn', co), C = { co, cn, a: 0 };
        let drag = false, x0 = 0, a0 = 0, moved = false;
        const set = (a) => { C.a = a; gsap.set(cn, { rotationY: a }); co.classList.toggle('back', ALG.face(a) === 'k'); };
        C.set = set;
        co.addEventListener('pointerdown', (e) => { drag = true; moved = false; co.setPointerCapture(e.pointerId); x0 = D.toStage(e).x; a0 = C.a; gsap.killTweensOf(cn); });
        co.addEventListener('pointermove', (e) => { if (!drag) return; const dx = D.toStage(e).x - x0; if (Math.abs(dx) > 4) moved = true; if (moved) set(a0 + dx * 0.7); });
        const up = () => {
          if (!drag) return; drag = false;
          const target = moved ? ALG.snap(C.a) : C.a + 180, o = { a: C.a };
          const was = ALG.face(a0);
          gsap.to(o, { a: target, duration: moved ? 0.45 : 0.7, ease: moved ? 'back.out(1.6)' : 'power2.inOut', onUpdate() { set(o.a); }, onComplete() { if (ALG.face(target) !== was) D.sfx('flip'); c.seen(); } });
        };
        co.addEventListener('pointerup', up); co.addEventListener('pointercancel', up);
        return C;
      });
      c.seen = () => { const n = c.coins.filter((C) => ALG.face(C.a) === 'k').length; el.classList.toggle('any-back', n > 0); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.coins.map((C) => C.co), { y: 120, opacity: 0, stagger: 0.15, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.3)
        .from($('.fc-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.1);
      const s1 = D.tl();
      tap(s1, $('.fc-river', el), 0, { rotation: 2 });
      hl(s1, $$('.fc-river .hl', el), 0.4, { stagger: 0.3 });
      s1.from($('.fc-air', el), { opacity: 0, y: 30, duration: 0.7 }, 0.9).to($('.fc-hand', el), { opacity: 0, duration: 0.3 }, 0);
      return [tl, s1];
    },
    enter(el, c) { c.coins.forEach((C) => { gsap.killTweensOf(C.cn); C.set(0); }); el.classList.remove('any-back'); },
    live(el, c) {
      // 아무도 안 만지면 첫 동전을 한 번 살짝 흔들어 힌트를 준다
      const t = gsap.delayedCall(2.6, () => { const C = c.coins[0]; if (C.a !== 0) return; const o = { a: 0 }; gsap.to(o, { a: 28, duration: 0.35, yoyo: true, repeat: 1, ease: 'sine.inOut', onUpdate() { C.set(o.a); } }); });
      return () => t.kill();
    },
  });

  /* ═════════ 14 리눅스 ═════════ */
  D.define('linux', {
    build(el, c) {
      const svg = $('.lx-grid svg', el), cells = [];
      for (let i = 0; i < 100; i++) { const x = (i % 10) * 52, y = Math.floor(i / 10) * 52; const g = S(svg, 'g', { class: 'lx-c' }); S(g, 'rect', { x: x + 4, y: y + 4, width: 44, height: 44, rx: 4 }); S(g, 'path', { d: `M${x + 12} ${y + 18}H${x + 40}M${x + 12} ${y + 34}H${x + 40}` }); cells.push(g); }
      const r = ALG.rng(1991), ord = cells.map((_, i) => i).sort(() => r() - 0.5).slice(0, 90);
      c.on = ord.map((i) => cells[i]);
      const pct = $('.lx-pct b', el), o = { k: 0 };
      const tl = D.tl(); kick(tl, el);
      tap(tl, $('.lx-def', el), 0.2, { rotation: -2 });
      tl.from($$('.lx-free span', el), { scale: 0, stagger: 0.12, duration: 0.35, ease: 'back.out(3)' }, 0.6)
        .from($('.lx-por', el), { opacity: 0, scale: 0.85, duration: 0.7, ease: 'back.out(1.6)' }, 0.3)
        .from([$('.lx-name', el), $('.lx-en', el)], { x: -40, opacity: 0, stagger: 0.1, duration: 0.6 }, 0.5)
        .from([$('.lx-who', el), $('.lx-hist', el)], { y: 30, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.9)
        .from(cells, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%', stagger: { each: 0.006, from: 'random' }, duration: 0.25 }, 0.8)
        .fromTo(o, { k: 0 }, { k: 90, duration: 1.6, ease: 'power1.inOut', onUpdate() { const k = Math.round(o.k); c.on.forEach((g, i) => g.classList.toggle('on', i < k)); pct.textContent = k; } }, 1.5)
        .from($('.lx-pct', el), { opacity: 0, x: 30, duration: 0.5 }, 1.4)
        .from($$('.lx-uses span', el), { opacity: 0, x: 30, stagger: 0.15, duration: 0.5 }, 2.6)
        .from($('.lx-src', el), { opacity: 0, duration: 0.5 }, 2.8);
      hl(tl, $('.lx-hist .hl', el), 1.6);
      return [tl];
    },
    enter(el, c, { atEnd }) { if (atEnd) { c.on.forEach((g) => g.classList.add('on')); $('.lx-pct b', el).textContent = 90; } },
  });

  /* ═════════ 15 레시피 상자 — 오픈 가중치 ═════════ */
  D.define('recipe', {
    build(el, c) {
      const svg = $('.rc-svg', el), CW = 250, GAPX = 280, Y0 = 160, H = 270;
      const ICON = [
        (g, x) => { S(g, 'path', { class: 'ic', d: `M${x + 70} ${Y0 + 70}H${x + 170}L${x + 186} ${Y0 + 86}V${Y0 + 200}H${x + 70}Z` }); [0, 1, 2, 3].forEach((k) => S(g, 'path', { class: 'ic t', d: `M${x + 88} ${Y0 + 104 + k * 24}H${x + 166 - (k % 2) * 30}` })); },
        (g, x) => { S(g, 'path', { class: 'ic', d: `M${x + 86} ${Y0 + 96}H${x + 166}V${Y0 + 206}C${x + 166} ${Y0 + 216} ${x + 158} ${Y0 + 222} ${x + 148} ${Y0 + 222}H${x + 104}C${x + 94} ${Y0 + 222} ${x + 86} ${Y0 + 216} ${x + 86} ${Y0 + 206}Z` }); S(g, 'path', { class: 'ic f', d: `M${x + 86} ${Y0 + 150}H${x + 166}V${Y0 + 206}C${x + 166} ${Y0 + 216} ${x + 158} ${Y0 + 222} ${x + 148} ${Y0 + 222}H${x + 104}C${x + 94} ${Y0 + 222} ${x + 86} ${Y0 + 216} ${x + 86} ${Y0 + 206}Z` }); S(g, 'rect', { class: 'ic', x: x + 80, y: Y0 + 74, width: 92, height: 22, rx: 4 }); },
        (g, x) => { S(g, 'path', { class: 'ic', d: `M${x + 66} ${Y0 + 130}H${x + 190}L${x + 176} ${Y0 + 216}H${x + 80}Z` }); S(g, 'path', { class: 'ic f2', d: `M${x + 96} ${Y0 + 130}C${x + 86} ${Y0 + 96} ${x + 110} ${Y0 + 80} ${x + 120} ${Y0 + 110}M${x + 140} ${Y0 + 130}C${x + 140} ${Y0 + 90} ${x + 170} ${Y0 + 86} ${x + 166} ${Y0 + 116}` }); S(g, 'circle', { class: 'ic f', cx: x + 128, cy: Y0 + 120, r: 14 }); },
        (g, x) => { S(g, 'path', { class: 'ic', d: `M${x + 64} ${Y0 + 120}H${x + 192}L${x + 180} ${Y0 + 90}H${x + 76}Z` }); S(g, 'path', { class: 'ic', d: `M${x + 74} ${Y0 + 120}V${Y0 + 214}H${x + 182}V${Y0 + 120}` }); S(g, 'rect', { class: 'ic f', x: x + 108, y: Y0 + 156, width: 40, height: 58 }); },
      ];
      c.cells = ALG.BOX.map(([nm, sub], i) => {
        const x = 20 + i * GAPX, g = S(svg, 'g', { class: 'rc-c' });
        S(g, 'text', { class: 'nm', x: x + CW / 2, y: 40, 'text-anchor': 'middle' }).textContent = nm;
        S(g, 'text', { class: 'sb', x: x + CW / 2, y: 72, 'text-anchor': 'middle' }).textContent = sub;
        S(g, 'rect', { class: 'bx', x, y: Y0, width: CW, height: H, rx: 8 });
        const inner = S(g, 'g', { class: 'in' }); ICON[i](inner, x);
        const lid = S(g, 'g', { class: 'lid' });
        S(lid, 'rect', { x: x - 6, y: Y0 - 22, width: CW + 12, height: 30, rx: 6 });
        const lock = S(g, 'g', { class: 'lock' });
        S(lock, 'rect', { x: x + CW / 2 - 26, y: Y0 + 120, width: 52, height: 44, rx: 6 }); S(lock, 'path', { d: `M${x + CW / 2 - 15} ${Y0 + 120}V${Y0 + 104}a15 15 0 0 1 30 0V${Y0 + 120}` });
        const q = S(g, 'text', { class: 'q', x: x + CW / 2, y: Y0 + 178, 'text-anchor': 'middle' }); q.textContent = '?';
        const st = S(g, 'text', { class: 'st', x: x + CW / 2, y: Y0 + H + 44, 'text-anchor': 'middle' });
        return { g, lid, lock, q, st, x };
      });
      const VER = {
        linux: ['전통적인 소프트웨어 오픈소스', '누구나 자유롭게 사용·수정·배포', '소스 코드를 누구에게나 공개합니다. 학습시킨 가중치나 학습 데이터가 없는, 코드로 된 소프트웨어라 두 칸은 해당이 없습니다.'],
        llama: ['‘진정한 오픈소스’가 아니라', '‘오픈 가중치’ 모델', '코드와 모델 가중치는 공개하지만, 학습에 사용된 데이터는 공개하지 않습니다. 상업적 사용에도 제한을 두는 별도의 라이선스를 적용합니다.'],
        ds: ['MIT 라이선스', '가장 개방적인 라이선스', '거의 아무런 제한 없이 상업적 사용까지 허용합니다. 학습 데이터를 공개했는지는 이 책에서 다루지 않아 ‘?’로 남겼습니다.'],
      };
      const LABEL = { 1: '공개', 0: '비공개', 2: '제한 있음', na: '해당 없음', '?': '책에 없음' };
      c.set = (k, anim = true) => {
        c.k = k; $$('.rt', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        ALG.RECIPE[k].forEach((v, i) => {
          const cl = c.cells[i], ang = v === 1 ? -5 : v === 2 ? -3 : 0;
          gsap.to(cl.lid, { rotation: ang, y: v === 1 ? -44 : v === 2 ? -16 : 0, svgOrigin: `${cl.x - 6} ${Y0 - 7}`, duration: anim ? 0.55 : 0, ease: v === 1 ? 'back.out(1.4)' : 'power2.out', delay: anim ? i * 0.08 : 0 });
          cl.g.setAttribute('class', 'rc-c v' + String(v).replace('?', 'q'));
          cl.st.textContent = LABEL[v];
        });
        const [a, b, p] = VER[k];
        $('.rc-vk', el).textContent = a; $('.rc-vb', el).textContent = b; $('.rc-vp', el).textContent = p;
        if (anim) gsap.fromTo($('.rc-verdict', el), { rotation: 3, scale: 0.94 }, { rotation: 0, scale: 1, duration: 0.45, ease: 'back.out(2)' });
      };
      el.addEventListener('click', (e) => { const t = e.target.closest('.rt'); if (t) { c.set(t.dataset.k); D.sfx('flip'); } });
      c.set('llama', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rc-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.rt', el), { y: 40, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.3)
        .from(c.cells.map((x) => x.g), { y: 60, opacity: 0, stagger: 0.1, duration: 0.55, ease: 'back.out(1.6)' }, 0.5)
        .from($('.rc-verdict', el), { x: 60, opacity: 0, duration: 0.6 }, 0.9)
        .from($('.rc-src', el), { opacity: 0, duration: 0.5 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.set('llama', false); },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '빌리는 쪽의 이유도 분명합니다. 오픈소스는 직접 서버를 구축하고 배포해야 해서, 기술적 자산이 부족한 중소기업이나 개인에게는 여전히 높은 문턱이니까요.',
        '미스트랄이 기업들에게 던진 메시지와 같습니다. “당신만의 지능을 직접 소유하라.” 보안 때문에 외부 클라우드를 쓸 수 없던 로펌과 금융권이 택한 길이기도 합니다.',
      ];
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[+b.dataset.v], dur: 1.8 });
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
