/* 18장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  /** pathLength="1" 인 선을 펜으로 긋듯 */
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  /** 형광펜을 왼쪽에서 오른쪽으로 */
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  /** 카드를 톡 붙이듯 */
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const hand = (tl, els, at) => tl.from(els, { opacity: 0, y: 14, duration: 0.5 }, at);
  /** 변형(transform)과 무관한 무대 좌표: 위치가 잡힌 조상을 따라 offset 을 더한다 */
  const off = (elm, root) => { let x = 0, y = 0; while (elm && elm !== root) { x += elm.offsetLeft; y += elm.offsetTop; elm = elm.offsetParent; } return { x, y }; };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch18_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 한국어 조사: 받침이 있으면 은/이다, 없으면 는/다 */
  ALG.jong = (w) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; };
  ALG.eun = (w) => w + (ALG.jong(w) ? '은' : '는');
  ALG.ida = (w) => w + (ALG.jong(w) ? '이다' : '다');
  /* 02 컴퓨터가 보는 글자: 유니코드 코드 포인트(16진수) */
  ALG.codes = (s) => [...s].map((ch) => ch.codePointAt(0).toString(16).toUpperCase().padStart(4, '0'));
  /* 02 맥락으로 뜻 가리기: 고른 낱말과 이어진 선의 수가 가장 많은 뜻(겹침 세기, 레스크 방식을 단순화) */
  ALG.SENSES = ['stomach', 'boat', 'pear'];
  ALG.CUES = [
    { w: '웃다', to: ['stomach'] }, { w: '항구', to: ['boat'] },
    { w: '과일', to: ['pear'] }, { w: '출발', to: ['boat'] },
    { w: '먹다', to: ['stomach', 'pear'] }, { w: '바구니', to: ['pear'] },
    { w: '손 흔들기', to: ['boat'] }, { w: '꺼내다', to: ['pear'] },
  ];
  ALG.sense = (picked) => {
    const sc = { stomach: 0, boat: 0, pear: 0 };
    picked.forEach((i) => ALG.CUES[i].to.forEach((k) => sc[k]++));
    const max = Math.max(sc.stomach, sc.boat, sc.pear), top = ALG.SENSES.filter((k) => sc[k] === max && max > 0);
    return { sc, win: top.length === 1 ? top[0] : null, tie: top.length > 1 ? top : [] };
  };
  /* 04 포르피리우스의 나무: 부모를 따라 뿌리까지 오르고(사다리), 오르며 만나는 속성을 물려받는다 */
  ALG.TREE = {
    생물: { p: null, kind: 'class', prop: '살아 있다' },
    동물: { p: '생물', kind: 'class', prop: '스스로 움직인다' },
    식물: { p: '생물', kind: 'class', prop: '햇빛으로 양분을 만든다' },
    인간: { p: '동물', kind: 'class', prop: '말과 글을 쓴다' },
    개: { p: '동물', kind: 'class', prop: '꼬리를 흔든다' },
    배나무: { p: '식물', kind: 'class', prop: '배 열매가 열린다' },
    소크라테스: { p: '인간', kind: 'ind' },
    아리스토텔레스: { p: '인간', kind: 'ind' },
    '우리 집 강아지': { p: '개', kind: 'ind' },
    '마당의 배나무': { p: '배나무', kind: 'ind' },
  };
  ALG.chain = (n) => { const out = []; for (let k = n; k; k = ALG.TREE[k].p) out.push(k); return out; };
  ALG.isA = (n, cls) => ALG.chain(n).includes(cls);
  ALG.props = (n) => ALG.chain(n).filter((k) => ALG.TREE[k].prop).map((k) => ({ prop: ALG.TREE[k].prop, from: k }));
  ALG.ladder = (n) => { const ch = ALG.chain(n), out = []; for (let i = 0; i < ch.length - 1; i++) out.push(ALG.eun(ch[i]) + ' ' + ALG.ida(ch[i + 1])); return out; };
  /* 05 검색: 글자가 들어 있는가 vs 꼬리표를 모두 갖췄는가 */
  ALG.DOCS = [
    { t: '사과 로고의 회사, 스티브 잡스의 애플', k: 'co', tags: ['회사'] },
    { t: '대구 사과 농장 수확 체험', k: 'fr', tags: ['식물', '빨간색', '먹는 것'] },
    { t: '연인에게 사과하는 법', k: 'sr', tags: ['말과 행동'] },
    { t: '사과 회사의 새 휴대폰 발표', k: 'co', tags: ['회사'] },
    { t: '진심 어린 사과 편지 쓰기', k: 'sr', tags: ['말과 행동'] },
    { t: '빨간 사과 고르는 법', k: 'fr', tags: ['식물', '빨간색', '먹는 것'] },
    { t: '사과할 때 피해야 할 말', k: 'sr', tags: ['말과 행동'] },
    { t: '사과 회사의 창업 이야기', k: 'co', tags: ['회사'] },
    { t: '사과 잼 만들기', k: 'fr', tags: ['식물', '먹는 것'] },
  ];
  ALG.search = (mode, tags, q = '사과') => ALG.DOCS.map((d, i) => i).filter((i) => {
    const d = ALG.DOCS[i];
    return mode === 'word' ? d.t.includes(q) : tags.length > 0 && tags.every((t) => d.tags.includes(t));
  });
  /* 08 고담: 기록(행)을 삼중항으로 바꾸고, 같은 이름의 객체는 점 하나로 합친다 → 너비 우선 탐색으로 경로 */
  ALG.SCREENS = [
    { name: '전화 기록', rows: [{ raw: '가입자 · 홍길동 · 010-1234-5678', t: ['홍길동', '쓴다', '010-1234-5678'] }, { raw: '010-1234-5678 → A · 통화', t: ['010-1234-5678', '통화했다', 'A'] }] },
    { name: '엑셀 파일', rows: [{ raw: '송금 · A → B', t: ['A', '돈을 보냈다', 'B'] }, { raw: '차량 · 홍길동 · 검은색 세단', t: ['홍길동', '가지고 있다', '검은색 세단'] }] },
    { name: '호텔 예약 명부', rows: [{ raw: '예약 · B · 위험 지역 호텔', sub: '송금 직후', t: ['B', '예약했다', '위험 지역 호텔'] }] },
    { name: 'CCTV 영상', rows: [{ raw: '검은색 세단 · 강남역 앞', t: ['검은색 세단', '찍혔다', '강남역'] }, { raw: '홍길동 · 강남역', t: ['홍길동', '있다', '강남역'] }] },
  ];
  ALG.TYPE = { 홍길동: 'p', A: 'p', B: 'p', 강남역: 'l', '위험 지역 호텔': 'l', '검은색 세단': 'o', '010-1234-5678': 't' };
  ALG.weave = (screens) => {
    const nodes = new Map(), edges = []; let mentions = 0;
    screens.forEach((s, si) => s.rows.forEach((r, ri) => {
      const [a, rel, b] = r.t;
      [a, b].forEach((n) => { mentions++; if (!nodes.has(n)) nodes.set(n, { name: n, type: ALG.TYPE[n], count: 0 }); nodes.get(n).count++; });
      edges.push({ a, r: rel, b, si, ri });
    }));
    return { nodes, edges, mentions };
  };
  ALG.path = (edges, from, to) => {
    if (from === to) return [];
    const adj = {};
    edges.forEach((e, k) => { (adj[e.a] = adj[e.a] || []).push({ to: e.b, k, fwd: true }); (adj[e.b] = adj[e.b] || []).push({ to: e.a, k, fwd: false }); });
    const prev = { [from]: null }, q = [from];
    while (q.length) {
      const n = q.shift();
      if (n === to) break;
      for (const s of adj[n] || []) if (!(s.to in prev)) { prev[s.to] = { n, ...s }; q.push(s.to); }
    }
    if (!(to in prev)) return null;
    const out = [];
    for (let n = to; prev[n]; n = prev[n].n) out.unshift({ from: prev[n].n, to: n, k: prev[n].k, fwd: prev[n].fwd });
    return out;
  };
  /* 10 팩트 체크: 사람이 물건을 쓰려면 물건이 그 사람의 생애가 끝나기 전에 있어야 한다 */
  ALG.century = (y) => Math.ceil(y / 100);
  ALG.LIFE = [1397, 1450];
  ALG.check = (year, life = ALG.LIFE) => ({ ok: year <= life[1], cPerson: ALG.century(life[1]), cThing: ALG.century(year), gap: year - life[1] });
  /* 11 지식 그래프: 삼중항을 꿰고, 관계를 차례로 따라가며 묻는다 */
  ALG.TRIPLES = [['서울', '수도이다', '대한민국'], ['대한민국', '위치하다', '아시아'], ['서울', '인구', '약 950만 명']];
  ALG.QS = { cap: ['수도이다'], cont: ['수도이다', '위치하다'], pop: ['인구'] };
  ALG.follow = (triples, start, rels) => {
    let cur = start; const hops = [];
    for (const r of rels) {
      const t = triples.find((x) => x[0] === cur && x[1] === r);
      if (!t) return { ok: false, at: cur, missing: r, hops };
      hops.push(t); cur = t[2];
    }
    return { ok: true, answer: cur, hops };
  };
  /* 12 가설 세우기: 화합물 X 가 단백질 P 에 작용하고 P 가 질병 Q 와 관련 있는데, X—치료한다—Q 가 아직 없다면 가설 */
  ALG.KIND = { A: '단백질', B: '질병', C: '화합물', D: '화합물', E: '단백질', F: '질병' };
  ALG.PAPERS = [['C', '작용한다', 'A'], ['A', '관련 있다', 'B'], ['D', '작용한다', 'E'], ['E', '관련 있다', 'F'], ['D', '치료한다', 'F'], ['C', '작용한다', 'E']];
  ALG.hypo = (edges) => {
    const out = [];
    edges.filter((e) => e[1] === '작용한다').forEach(([x, , p]) => edges.filter((e) => e[1] === '관련 있다' && e[0] === p).forEach(([, , q]) => {
      if (!edges.some((e) => e[0] === x && e[1] === '치료한다' && e[2] === q) && !out.some((h) => h.x === x && h.q === q)) out.push({ x, p, q });
    }));
    return out;
  };
  D.ch18 = ALG;

  /* ═════════ 01 표지 ═════════ */
  const CVN = [
    { w: '배', x: 1094, y: 214 }, { w: '항구', x: 1006, y: 300 }, { w: '과일', x: 1226, y: 166 }, { w: '바구니', x: 1352, y: 236 },
    { w: '사과', x: 1474, y: 156 }, { w: '식물', x: 1600, y: 222 }, { w: '생물', x: 1734, y: 160 }, { w: '웃음', x: 1180, y: 300 },
  ];
  const CVE = [[0, 1], [0, 2], [0, 7], [2, 3], [2, 4], [4, 5], [5, 6], [3, 4]];
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-net', el);
      c.lines = CVE.map(([a, b]) => S(svg, 'line', { class: 'cv-e', x1: CVN[a].x, y1: CVN[a].y, x2: CVN[b].x, y2: CVN[b].y, pathLength: 1 }));
      c.sparks = CVE.map(() => S(svg, 'circle', { class: 'cv-s', r: 7, cx: -50, cy: -50 }));
      c.nodes = CVN.map((n) => {
        const g = S(svg, 'g', { class: 'cv-n' });
        const w = n.w.length * 28 + 30;
        S(g, 'rect', { x: n.x - w / 2, y: n.y - 24, width: w, height: 48, rx: 24 });
        S(g, 'text', { x: n.x, y: n.y + 9, 'text-anchor': 'middle' }).textContent = n.w;
        return { el: g, ...n, last: -1e9 };
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.1 }), 0.5)
        .from(c.lines, { strokeDashoffset: 1.02, duration: 0.4, stagger: 0.07, ease: 'none' }, 1.2)
        .from(c.nodes.map((n) => n.el), { scale: 0, transformOrigin: '50% 50%', duration: 0.35, stagger: 0.07, ease: 'back.out(3)' }, 1.1);
      pen(tl, $('.cv-ring path', el), 2.5, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.9)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.7);
      hand(tl, $('.cv-hand', el), 3.2);
      tap(tl, $('.cv-note', el), 3.6);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el), calls = [];
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const fire = (i, from) => {
        const n = c.nodes[i], now = performance.now();
        if (now - n.last < 1200) return;
        n.last = now; n.el.classList.add('on');
        calls.push(gsap.delayedCall(0.7, () => n.el.classList.remove('on')));
        if (Math.random() < 0.5) D.sfx('tick');
        CVE.forEach(([a, b], k) => {
          const other = a === i ? b : b === i ? a : -1;
          if (other < 0 || other === from) return;
          c.lines[k].classList.add('on'); calls.push(gsap.delayedCall(0.8, () => c.lines[k].classList.remove('on')));
          gsap.fromTo(c.sparks[k], { attr: { cx: CVN[i].x, cy: CVN[i].y }, opacity: 1 },
            { attr: { cx: CVN[other].x, cy: CVN[other].y }, duration: 0.3, ease: 'none', delay: 0.05, onComplete() { gsap.set(c.sparks[k], { opacity: 0 }); fire(other, i); } });
        });
      };
      let idleT = performance.now();
      const tick = () => {
        qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02);
        const now = performance.now();
        if (now - D.pointer.moved < 120) c.nodes.forEach((n, i) => { if (Math.abs(n.x - D.pointer.x) < 50 && Math.abs(n.y - D.pointer.y) < 30) fire(i, -1); });
        if (now - D.pointer.moved > 2400 && now - idleT > 3600) { idleT = now; fire(0, -1); }
      };
      calls.push(gsap.delayedCall(4.3, () => fire(0, -1)));
      gsap.ticker.add(tick);
      return () => {
        gsap.ticker.remove(tick); calls.forEach((d) => d.kill());
        gsap.killTweensOf(c.sparks); gsap.set(c.sparks, { opacity: 0 });
        c.nodes.forEach((n) => n.el.classList.remove('on')); c.lines.forEach((l) => l.classList.remove('on'));
      };
    },
  });

  /* ═════════ 02 배가 나왔어 ═════════ */
  const CARD_Y = [262, 472, 682], CARD_X = 1180, CARD_H = 180;
  const CUE_XY = (i) => ({ x: 120 + (i % 2) * 280, y: 400 + Math.floor(i / 2) * 84 });
  D.define('bae', {
    build(el, c) {
      const svg = $('.ba-svg', el), box = $('.ba-cues', el), msg = $('.ba-msg', el), cards = $$('.ba-m', el);
      c.defMsg = msg.innerHTML;
      box.innerHTML = ALG.CUES.map((q, i) => { const p = CUE_XY(i); return `<button class="bc" data-i="${i}" style="left:${p.x}px;top:${p.y}px">${q.w}</button>`; }).join('');
      const chips = $$('.bc', box);
      /* 낱말 → 뜻 카드로 가는 선(모든 후보를 옅게 그려 두고, 고른 것만 진하게) */
      c.wires = [];
      ALG.CUES.forEach((q, i) => q.to.forEach((k) => {
        const p = CUE_XY(i), j = ALG.SENSES.indexOf(k), x1 = p.x + 250, y1 = p.y + 32, x2 = CARD_X, y2 = CARD_Y[j] + CARD_H / 2;
        const d = `M${x1} ${y1}C${x1 + 220} ${y1},${x2 - 240} ${y2},${x2} ${y2}`;
        S(svg, 'path', { class: 'ba-w0', d });
        c.wires.push({ i, j, el: S(svg, 'path', { class: 'ba-w', d, pathLength: 1 }) });
      }));
      const code = $('.ba-code', el);
      code.innerHTML = ALG.codes('배가 나왔어').map((h, k) => `<span class="${k === 0 ? 'b' : ''}">${h}</span>`).join(' ');
      c.pick = [];
      c.set = (pick, quiet) => {
        c.pick = pick;
        const r = ALG.sense(pick);
        chips.forEach((b, i) => b.classList.toggle('on', pick.includes(i)));
        c.wires.forEach((w) => {
          const on = pick.includes(w.i);
          if (on !== w.on) { w.on = on; gsap.to(w.el, { strokeDashoffset: on ? 0 : 1.02, duration: quiet ? 0 : on ? 0.55 : 0.25, ease: 'power2.inOut' }); }
        });
        cards.forEach((m, j) => {
          const k = ALG.SENSES[j];
          $('.ba-sc', m).textContent = r.sc[k];
          const was = m.classList.contains('win');
          m.classList.toggle('win', r.win === k); m.classList.toggle('tie', r.tie.includes(k)); m.classList.toggle('dim', !!(r.win && r.win !== k));
          if (!quiet && r.win === k && !was) { gsap.fromTo(m, { x: -16 }, { x: 0, duration: 0.5, ease: 'back.out(3)' }); D.sfx('lamp'); }
        });
        const EN = { stomach: 'Stomach', boat: 'Boat', pear: 'Pear' };
        if (r.win) {
          const ws = pick.filter((i) => ALG.CUES[i].to.includes(r.win)).map((i) => `‘${ALG.CUES[i].w}’`).join(', ');
          msg.innerHTML = `이 ‘배’는 <b>배 ${EN[r.win]}</b>. 이어진 낱말 ${ws} 덕분에 뜻이 가려졌습니다.`;
        } else if (r.tie.length) {
          msg.innerHTML = `아직 <b>${r.tie.map((k) => '배 ' + EN[k]).join('</b>와 <b>')}</b> 사이에서 망설입니다. 이어진 선의 수가 같으니까요. 낱말을 하나 더 골라 보세요.`;
        } else msg.innerHTML = c.defMsg;
        if (!quiet) gsap.fromTo($('.ba-code .b', el), { scale: 1.5 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
      };
      box.addEventListener('click', (e) => {
        const b = e.target.closest('.bc'); if (!b) return;
        const i = +b.dataset.i;
        D.sfx('key');
        c.set(c.pick.includes(i) ? c.pick.filter((x) => x !== i) : [...c.pick, i]);
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ba-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .fromTo($('.ba-b', el), { '--pop': 0 }, { '--pop': 1, duration: 0.9, ease: 'power1.inOut' }, 0.5)
        .from($('.ba-ask', el), { opacity: 0, x: -30, duration: 0.5 }, 0.5)
        .from(chips, { scale: 0.6, opacity: 0, stagger: 0.05, duration: 0.35, ease: 'back.out(2.4)', clearProps: 'transform,opacity' }, 0.6)
        .from(cards, { x: 120, opacity: 0, stagger: 0.12, duration: 0.6, ease: 'power3.out' }, 0.7)
        .from($('.ba-msg', el), { opacity: 0, duration: 0.5 }, 1.2);
      tap(tl, $('.ba-pc', el), 1.3);
      hl(tl, $('.ba-pc .hl', el), 1.8);
      hand(tl, $('.ba-hand', el), 2.0);
      tl.call(() => { if (!c.pick.length) c.set([1]); }, null, 2.2);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.set(atEnd ? [1] : [], true); },
  });

  /* ═════════ 03 2,300년 전의 스승 ═════════ */
  D.define('onto', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.on-por', el), { scale: 0.8, rotation: -5, opacity: 0, duration: 0.7, ease: 'back.out(1.8)', clearProps: 'transform,opacity' }, 0.1)
        .from($$('.on-w b', el), { x: -60, opacity: 0, stagger: 0.2, duration: 0.6 }, 0.4)
        .from($$('.on-w .hand', el), { opacity: 0, y: 12, stagger: 0.2, duration: 0.5 }, 0.9)
        .from($('.on-eq', el), { opacity: 0, x: -30, duration: 0.5 }, 1.3);
      tap(tl, $('.on-q', el), 1.6, { rotation: -4 });
      const s1 = D.tl();
      s1.from($('.on-two', el), { opacity: 0, y: 24, duration: 0.5 }, 0)
        .fromTo($$('.on-k', el), { '--u': '0%' }, { '--u': '100%', stagger: 0.25, duration: 0.5, ease: 'power2.inOut' }, 0.35);
      const s2 = D.tl();
      pen(s2, $$('.on-rail', el), 0, { duration: 0.9, stagger: 0.1 });
      s2.from($$('.on-r', el), { opacity: 0, y: 30, stagger: 0.32, duration: 0.45, ease: 'back.out(2)' }, 0.4)
        .from($('.on-con', el), { opacity: 0, scale: 0.8, duration: 0.5, ease: 'back.out(2.4)' }, 1.5);
      hl(s2, $('.on-con .hl', el), 1.9);
      hand(s2, $('.on-hand', el), 2.0);
      s2.from($('.on-src', el), { opacity: 0, duration: 0.5 }, 2.2);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 04 포르피리우스의 나무 ═════════ */
  const TPOS = {
    생물: [520, 560], 동물: [300, 420], 식물: [790, 420], 인간: [160, 272], 개: [440, 272], 배나무: [790, 272],
    소크라테스: [110, 110], 아리스토텔레스: [300, 46], '우리 집 강아지': [500, 110], '마당의 배나무': [810, 110],
  };
  D.define('tree', {
    build(el, c) {
      const svg = $('.tr-svg', el), gE = S(svg, 'g'), gN = S(svg, 'g');
      c.edge = {}; c.node = {};
      Object.keys(ALG.TREE).forEach((n) => {
        const p = ALG.TREE[n].p; if (!p) return;
        const [x1, y1] = TPOS[p], [x2, y2] = TPOS[n], depth = ALG.chain(p).length;
        c.edge[n] = S(gE, 'path', { class: 'tr-e', d: `M${x1} ${y1 - 22}C${x1} ${y1 - 80},${x2} ${y2 + 80},${x2} ${y2 + 24}`, pathLength: 1, 'stroke-width': 11 - depth * 2.4 });
      });
      S(gE, 'path', { class: 'tr-root', d: 'M520 584C500 604 470 612 440 614M520 584C540 606 576 612 610 612M520 584V618' });
      Object.keys(ALG.TREE).forEach((n) => {
        const [x, y] = TPOS[n], ind = ALG.TREE[n].kind === 'ind', w = n.length * 25 + (ind ? 34 : 44);
        const g = S(gN, 'g', { class: 'tr-n' + (ind ? ' ind' : ''), 'data-n': n });
        S(g, 'rect', { x: x - w / 2, y: y - 24, width: w, height: 48, rx: ind ? 24 : 8 });
        S(g, 'text', { x, y: y + 9, 'text-anchor': 'middle' }).textContent = n;
        c.node[n] = g;
      });
      const card = $('.tr-card', el), ans = $('.tr-ans', el);
      c.sel = (n, quiet) => {
        c.cur = n;
        const ch = ALG.chain(n), ind = ALG.TREE[n].kind === 'ind';
        Object.entries(c.node).forEach(([k, g]) => { g.classList.toggle('on', ch.includes(k)); g.classList.toggle('me', k === n); });
        Object.entries(c.edge).forEach(([k, e]) => e.classList.toggle('on', ch.includes(k) && k !== ch[ch.length - 1]));
        $('.tr-sel b', card).textContent = n;
        $('.tr-kind', card).textContent = ind ? '개체' : ch.length === 1 ? '클래스 · 뿌리' : '클래스';
        const lad = ALG.ladder(n);
        $('.tr-chain', card).innerHTML = lad.length
          ? lad.map((s) => `<li>${s}.</li>`).join('') + (lad.length > 1 ? `<li class="con"><span class="mono">∴</span> ${ALG.eun(n)} ${ALG.ida(ch[ch.length - 1])}</li>` : '')
          : '<li>나무의 뿌리. 모든 가지가 여기서 뻗어 나옵니다.</li>';
        const pr = ALG.props(n);
        $('.tr-props ul', card).innerHTML = pr.map((p) => `<li>${p.prop}<i>${p.from === n ? '스스로 가진 속성' : '← ' + p.from + '에게서'}</i></li>`).join('');
        $$('.tq', el).forEach((b) => b.classList.remove('on'));
        ans.innerHTML = '';
        if (!quiet) { gsap.fromTo(card, { rotation: -1.6 }, { rotation: 0, duration: 0.5, ease: 'back.out(3)' }); D.sfx('key'); }
      };
      $('.tr-svg', el).addEventListener('click', (e) => { const g = e.target.closest('.tr-n'); if (g) c.sel(g.dataset.n); });
      $('.tr-qs', el).addEventListener('click', (e) => {
        const b = e.target.closest('.tq'); if (!b) return;
        const cls = b.dataset.c, n = c.cur, ch = ALG.chain(n), k = ch.indexOf(cls);
        $$('.tq', el).forEach((x) => x.classList.toggle('on', x === b));
        if (n === cls) ans.innerHTML = `<b>그 자체입니다.</b> 지금 고른 것이 바로 ‘${cls}’ 클래스예요.`;
        else if (k > 0) ans.innerHTML = `<b>예.</b> 사다리를 <b class="mono">${k}</b>칸 오르면 ‘${cls}’에 닿습니다.`;
        else ans.innerHTML = `<b>아니요.</b> ‘${n}’에서 오르는 사다리는 ${ch.slice(1).join(' → ')}뿐 — ‘${cls}’ 칸이 없습니다.`;
        gsap.fromTo(ans, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35 });
        D.sfx(k > 0 || n === cls ? 'lamp' : 'thud');
      });
      c.sel('소크라테스', true);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, $('.tr-root', el), 0.3, { duration: 0.4 });
      /* 뿌리에서 줄기로, 줄기에서 가지로 — 깊이 순서대로 */
      [1, 2, 3].forEach((d) => {
        const ks = Object.keys(c.edge).filter((k) => ALG.chain(k).length === d + 1);
        pen(tl, ks.map((k) => c.edge[k]), 0.4 + d * 0.4, { duration: 0.5 });
        tl.from(ks.map((k) => c.node[k]), { scale: 0, transformOrigin: '50% 50%', duration: 0.35, stagger: 0.06, ease: 'back.out(2.6)' }, 0.75 + d * 0.4);
      });
      tl.from(c.node['생물'], { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(2.6)' }, 0.5);
      tap(tl, $('.tr-card', el), 1.6, { x: 40, y: 0 });
      hand(tl, $('.tr-hand', el), 2.2);
      tl.from($('.tr-src', el), { opacity: 0, duration: 0.5 }, 2.4);
      return [tl];
    },
    enter(el, c) { c.sel('소크라테스', true); },
  });

  /* ═════════ 05 정보의 늪 ═════════ */
  const JUMBLE = [[10, 6, -3], [372, 60, 4], [700, 0, -2], [60, 160, 3], [420, 196, -5], [716, 150, 2], [0, 300, -2], [352, 352, 3], [690, 296, -4]];
  D.define('swamp', {
    build(el, c) {
      const box = $('.sw-docs', el), msg = $('.sw-msg', el), cnt = $('.sw-cnt b', el);
      box.innerHTML = ALG.DOCS.map((d, i) => `<div class="sd k-${d.k}" data-i="${i}"><b>${d.t.replace('사과', '<u>사과</u>')}</b><p class="sd-tags">${d.tags.map((t) => `<i>${t}</i>`).join('')}</p></div>`).join('');
      const docs = $$('.sd', box);
      c.mode = 'word'; c.tags = [];
      c.render = (quiet) => {
        const hit = ALG.search(c.mode, c.tags), tagMode = c.mode === 'tag';
        el.classList.toggle('tagmode', tagMode);
        $$('.swt', el).forEach((b) => b.classList.toggle('on', b.dataset.m === c.mode));
        $$('.tg', el).forEach((b) => b.classList.toggle('on', c.tags.includes(b.dataset.t)));
        cnt.textContent = hit.length;
        let a = 0, m = 0;
        docs.forEach((d, i) => {
          let x, y, r, s = 1, o = 1;
          if (!tagMode) [x, y, r] = JUMBLE[i];
          else if (hit.includes(i)) { x = (a % 3) * 350; y = Math.floor(a / 3) * 96; r = 0; a++; }
          else { x = (m % 3) * 350 + 14; y = 230 + Math.floor(m / 3) * 82 + (m % 2) * 6; r = (m % 2 ? 2 : -2); s = 0.86; o = 0.3; m++; }
          d.classList.toggle('hit', tagMode && hit.includes(i));
          gsap.to(d, { x, y, rotation: r, scale: s, opacity: o, duration: quiet ? 0 : 0.6, ease: 'power3.inOut', delay: quiet ? 0 : i * 0.025 });
        });
        if (!tagMode) msg.innerHTML = '글자 ‘사과’가 들어 있기만 하면 모두 나옵니다. 스티브 잡스의 애플, 대구 사과 농장, ‘연인에게 사과하는 법’이 <span class="hl">뒤죽박죽</span> — 이런 데이터는 쓰레기나 다름없겠죠.';
        else if (!c.tags.length) msg.innerHTML = '꼬리표를 하나 이상 골라 보세요.';
        else msg.innerHTML = `꼬리표 <b>${c.tags.join(' · ')}</b> 모두를 단 문서만 <b class="mono">${hit.length}</b>건. 글자가 아니라 <span class="hl">뜻</span>으로 찾았습니다.`;
        $$('.hl', msg).forEach((h) => h.style.setProperty('--hl', '100%'));
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.swt'), g = e.target.closest('.tg');
        if (t) { c.mode = t.dataset.m; if (c.mode === 'tag' && !c.tags.length) c.tags = ['식물', '빨간색', '먹는 것']; D.sfx('flip'); c.render(); }
        else if (g) { const k = g.dataset.t; c.mode = 'tag'; c.tags = c.tags.includes(k) ? c.tags.filter((x) => x !== k) : [...c.tags, k]; D.sfx('key'); c.render(); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sw-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sw-lead', el), { opacity: 0, x: -30, duration: 0.5 }, 0.5)
        .from($('.sw-ill', el), { y: 90, opacity: 0, duration: 1.0 }, 0.4)
        .from($('.sw-bar', el), { y: -30, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.sw-tags', el), { opacity: 0, duration: 0.5 }, 0.9)
        .from(box, { opacity: 0, y: 60, duration: 0.7, ease: 'power3.out' }, 1.0)
        .from(msg, { opacity: 0, duration: 0.5 }, 1.5)
        .from($('.sw-src', el), { opacity: 0, duration: 0.5 }, 1.8);
      return [tl];
    },
    enter(el, c) { c.mode = 'word'; c.tags = []; c.render(true); },
  });

  /* ═════════ 06 시맨틱 웹 ═════════ */
  D.define('web', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wb-por', el), { scale: 0.8, rotation: 5, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.1)
        .from($('.wb-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.25);
      tap(tl, $('.wb-tagcard', el), 0.9, { rotation: 5 });
      hl(tl, $('.wb-tagcard .hl', el), 1.35, { duration: 0.8 });
      const s1 = D.tl();
      tap(s1, $('.wb-ask', el), 0, { rotation: -3 });
      const s2 = D.tl();
      pen(s2, $('.wb-road', el), 0, { duration: 1.6, ease: 'power1.inOut' });
      $$('.wb-post', el).forEach((p, i) => {
        s2.from(p, { scale: 0, transformOrigin: '50% 100%', duration: 0.45, ease: 'back.out(2.4)' }, 0.25 + i * 0.45);
        s2.fromTo($(`.wb-ask .a${i}`, el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.4 }, 0.25 + i * 0.45);
      });
      s2.from($('.wb-pin', el), { scale: 0, transformOrigin: '50% 100%', duration: 0.4, ease: 'back.out(3)' }, 1.6);
      hand(s2, $('.wb-hand', el), 1.7);
      s2.from($('.wb-cap', el), { opacity: 0, y: 20, duration: 0.5 }, 1.9);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 07 팔란티어 ═════════ */
  D.define('palantir', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pl-orb', el), { clipPath: 'circle(0% at 50% 45%)', duration: 1.3, ease: 'power3.inOut' }, 0.3)
        .from($('.pl-orb img', el), { scale: 1.2, rotation: -6, duration: 2.0, ease: 'power2.out' }, 0.3)
        .from($('.pl-name', el), { opacity: 0, y: 20, duration: 0.6 }, 1.0);
      hl(tl, $('.pl-name .hl', el), 1.5, { duration: 0.8 });
      const s1 = D.tl(); tap(s1, $('.pl-why', el), 0, { rotation: 5 }); hl(s1, $('.pl-why .hl', el), 0.45);
      const s2 = D.tl();
      s2.from($('.pl-ill', el), { y: 80, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0)
        .from($$('.pl-tags span', el), { scale: 0.5, opacity: 0, rotation: (i) => (i % 2 ? 10 : -10), stagger: 0.12, duration: 0.4, ease: 'back.out(2.4)' }, 0.4)
        .from($('.pl-cap', el), { opacity: 0, y: 20, duration: 0.5 }, 0.9);
      hl(s2, $('.pl-cap .hl', el), 1.3);
      return [tl, s1, s2];
    },
    live(el) {
      /* 네 화면이 따로 논다: 살짝씩 흔들린다 */
      const tw = gsap.to($$('.pl-tags span', el), { y: (i) => (i % 2 ? -6 : 6), rotation: (i) => (i % 2 ? 2 : -2), duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1, stagger: 0.3 });
      return () => { tw.kill(); gsap.set($$('.pl-tags span', el), { y: 0, rotation: 0 }); };
    },
  });

  /* ═════════ 08 객체와 관계(고담) ═════════ */
  const GPOS = { 홍길동: [190, 300], '010-1234-5678': [340, 120], A: [590, 110], B: [730, 290], '위험 지역 호텔': [700, 488], '검은색 세단': [210, 500], 강남역: [450, 410] };
  const BX = 960, BY = 160;
  const ELOFF = { '가지고 있다': [-74, 16], 있다: [12, -12], 찍혔다: [26, 34], 쓴다: [-34, -6], 통화했다: [0, -12], '돈을 보냈다': [62, -6], 예약했다: [56, 4] };
  D.define('gotham', {
    build(el, c) {
      const scr = $('.gt-screens', el), svg = $('.gt-svg', el), gt = $('.gt', el), msg = $('.gt-msg', el);
      scr.innerHTML = ALG.SCREENS.map((s, si) => `<div class="gs s${si}"><p class="gs-h"><i></i><i></i><i></i>${s.name}</p>${s.rows.map((r, ri) => `<p class="gs-r mono" data-r="${si}-${ri}">${r.raw}${r.sub ? `<small>${r.sub}</small>` : ''}</p>`).join('')}</div>`).join('');
      const W = ALG.weave(ALG.SCREENS);
      c.W = W;
      const gE = S(svg, 'g'), gL = S(svg, 'g'), gN = S(svg, 'g');
      c.eEl = W.edges.map((e) => {
        const [x1, y1] = GPOS[e.a], [x2, y2] = GPOS[e.b];
        const line = S(gE, 'line', { class: 'gt-e', x1, y1, x2, y2, pathLength: 1 });
        const [dx, dy] = ELOFF[e.r] || [0, -8], mx = (x1 + x2) / 2 + dx, my = (y1 + y2) / 2 + dy;
        const t = S(gL, 'text', { class: 'gt-el', x: mx, y: my, 'text-anchor': 'middle' }); t.textContent = e.r;
        return { line, t };
      });
      c.nEl = {};
      W.nodes.forEach((n) => {
        const [x, y] = GPOS[n.name], g = S(gN, 'g', { class: 'gt-n t-' + n.type, 'data-n': n.name });
        if (n.type === 'p') S(g, 'circle', { cx: x, cy: y, r: 30 });
        else if (n.type === 'l') S(g, 'path', { d: `M${x} ${y + 34}C${x - 30} ${y + 2} ${x - 26} ${y - 32} ${x} ${y - 32}S${x + 30} ${y + 2} ${x} ${y + 34}Z` });
        else if (n.type === 'o') S(g, 'rect', { x: x - 28, y: y - 24, width: 56, height: 48, rx: 6 });
        else S(g, 'rect', { x: x - 20, y: y - 32, width: 40, height: 64, rx: 9 });
        S(g, 'text', { class: 'gt-nl', x, y: y + 64, 'text-anchor': 'middle' }).textContent = n.name;
        const cnt = S(g, 'text', { class: 'gt-cnt', x: x + 30, y: y - 26, 'text-anchor': 'middle' }); cnt.textContent = '';
        c.nEl[n.name] = { g, cnt, x, y };
      });
      c.dot = S(svg, 'circle', { class: 'gt-dot', r: 11, cx: -40, cy: -40 });
      const [b1, b2] = [$('[data-act=path]', el), $('[data-act=weave]', el)];
      c.reset = () => {
        if (c.wt) c.wt.kill(); if (c.pt) c.pt.kill();
        $$('.gt-tok', gt).forEach((t) => t.remove());
        c.woven = false; c.pick = [];
        c.eEl.forEach((e) => { gsap.set(e.line, { strokeDashoffset: 1.02 }); gsap.set(e.t, { opacity: 0 }); e.line.classList.remove('on'); e.t.classList.remove('on'); });
        Object.values(c.nEl).forEach((n) => { gsap.set(n.g, { scale: 0, opacity: 0, svgOrigin: `${n.x} ${n.y}` }); n.g.classList.remove('on', 'pick'); n.cnt.textContent = ''; });
        gsap.set(c.dot, { opacity: 0 });
        $$('.gs-r', el).forEach((r) => r.classList.remove('done'));
        $('.gt-empty', el).style.opacity = 1;
        $('.n1', el).textContent = 0; $('.n2', el).textContent = 0; $('.n3', el).textContent = 0;
        b1.disabled = true; b2.disabled = false;
        msg.innerHTML = '수사관의 책상 위, 네 개의 화면이 따로 놉니다. ‘온톨로지로 엮기’를 눌러 보세요.';
      };
      c.weave = (instant) => {
        c.reset(); b2.disabled = true;
        $('.gt-empty', el).style.opacity = 0;
        const tl = gsap.timeline({ onComplete() { c.woven = true; b1.disabled = false; msg.innerHTML = `흩어져 있던 언급 <b class="mono">${W.mentions}</b>개가 객체 <b class="mono">${W.nodes.size}</b>개로 합쳐졌습니다. <b>홍길동</b>은 세 화면에 나뉘어 있던 같은 사람이었죠. 이제 <b>점 두 개</b>를 차례로 눌러 보세요.`; } });
        const seen = {}; let mentions = 0, edges = 0;
        W.edges.forEach((e, k) => {
          const at = k * 0.55, row = $(`.gs-r[data-r="${e.si}-${e.ri}"]`, el), ro = off(row, gt);
          tl.call(() => row.classList.add('done'), null, at);
          [e.a, e.b].forEach((n, j) => {
            const N = c.nEl[n], tok = document.createElement('i');
            tok.className = 'gt-tok t-' + ALG.TYPE[n]; gt.appendChild(tok);
            gsap.set(tok, { x: ro.x + 40 + j * 160, y: ro.y + 14, opacity: 0 });
            tl.to(tok, { opacity: 1, duration: 0.1 }, at)
              .to(tok, { x: BX + N.x - 11, y: BY + N.y - 11, duration: 0.5, ease: 'power2.inOut' }, at + 0.02)
              .to(tok, { opacity: 0, duration: 0.12 }, at + 0.5)
              .call(() => {
                mentions++; $('.n1', el).textContent = mentions;
                seen[n] = (seen[n] || 0) + 1;
                if (seen[n] === 1) { gsap.to(N.g, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2.6)' }); $('.n2', el).textContent = Object.keys(seen).length; }
                else { N.cnt.textContent = '×' + seen[n]; gsap.fromTo(N.g, { scale: 1.3 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' }); D.sfx('tick'); }
              }, null, at + 0.52);
          });
          tl.to(c.eEl[k].line, { strokeDashoffset: 0, duration: 0.35, ease: 'power2.out' }, at + 0.55)
            .to(c.eEl[k].t, { opacity: 1, duration: 0.25 }, at + 0.7)
            .call(() => { edges++; $('.n3', el).textContent = edges; }, null, at + 0.6);
        });
        c.wt = tl;
        if (instant) tl.progress(1);
      };
      c.trace = (a, b) => {
        const P = ALG.path(W.edges, a, b);
        c.eEl.forEach((e) => { e.line.classList.remove('on'); e.t.classList.remove('on'); });
        Object.values(c.nEl).forEach((n) => n.g.classList.remove('on'));
        if (c.pt) c.pt.kill();
        if (!P) { msg.textContent = '두 점 사이에 이어진 길이 없습니다.'; return; }
        const names = [a, ...P.map((s) => s.to)];
        names.forEach((n) => c.nEl[n].g.classList.add('on'));
        P.forEach((s) => { c.eEl[s.k].line.classList.add('on'); c.eEl[s.k].t.classList.add('on'); });
        const chain = P.map((s) => { const e = W.edges[s.k]; return s.fwd ? ` <i>—${e.r}→</i> <b>${s.to}</b>` : ` <i>←${e.r}—</i> <b>${s.to}</b>`; }).join('');
        msg.innerHTML = `<b>${a}</b>${chain}<small>선 ${P.length}개를 건너 이어졌습니다. 이 맥락이 화면 위에 선명하게 그려집니다.</small>`;
        const tl = gsap.timeline();
        gsap.set(c.dot, { attr: { cx: c.nEl[a].x, cy: c.nEl[a].y }, opacity: 1 });
        P.forEach((s, i) => tl.to(c.dot, { attr: { cx: c.nEl[s.to].x, cy: c.nEl[s.to].y }, duration: 0.45, ease: 'power1.inOut' }, i * 0.5));
        tl.to(c.dot, { opacity: 0, duration: 0.3 });
        c.pt = tl; D.sfx('lamp');
      };
      svg.addEventListener('click', (e) => {
        const g = e.target.closest('.gt-n'); if (!g || !c.woven) return;
        const n = g.dataset.n;
        if (c.pick.length >= 2) { c.pick = []; Object.values(c.nEl).forEach((x) => x.g.classList.remove('pick')); }
        c.pick.push(n); g.classList.add('pick'); D.sfx('key');
        if (c.pick.length === 1) msg.innerHTML = `출발점 <b>${n}</b>. 이제 도착할 점을 누르세요.`;
        else c.trace(c.pick[0], c.pick[1]);
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'weave') { D.sfx('flip'); c.weave(); }
        else if (b.dataset.act === 'path') { c.pick = []; Object.values(c.nEl).forEach((x) => x.g.classList.remove('pick')); c.trace('홍길동', '위험 지역 호텔'); }
        else if (b.dataset.act === 'reset') { D.sfx('flip'); c.reset(); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.gs', el), { y: 40, rotation: (i) => (i % 2 ? 4 : -4), opacity: 0, stagger: 0.1, duration: 0.5, ease: 'back.out(1.8)' }, 0.3)
        .from($('.gt-board', el), { opacity: 0, x: 60, duration: 0.7 }, 0.5)
        .from($$('.gt-ctl .btn', el), { opacity: 0, y: 20, stagger: 0.08, duration: 0.4, clearProps: 'transform,opacity' }, 0.9)
        .from([$('.gt-stat', el), $('.gt-msg', el), $('.gt-src', el)], { opacity: 0, duration: 0.5, stagger: 0.1 }, 1.1);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.reset(); if (atEnd) c.weave(true); },
    leave(el, c) { if (c.wt) c.wt.kill(); if (c.pt) c.pt.kill(); },
  });

  /* ═════════ 09 연결하는 시대 ═════════ */
  const ERN = [[470, 90], [610, 70], [680, 190], [600, 300], [470, 290], [420, 190], [545, 185]];
  const ERE = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [6, 0], [6, 2], [6, 4], [1, 6]];
  D.define('era', {
    build(el) {
      const pile = $('.er-pile', el), net = $('.er-net', el);
      const boxes = [0, 1, 2, 3, 4, 5].map((k) => { const g = S(pile, 'g'); S(g, 'rect', { x: 30 + (k % 2) * 8, y: 300 - k * 46, width: 170, height: 40, rx: 3 }); for (let j = 0; j < 4; j++) S(g, 'circle', { cx: 60 + j * 34 + (k % 2) * 8, cy: 320 - k * 46, r: 6 }); return g; });
      const lines = ERE.map(([a, b]) => S(net, 'line', { x1: ERN[a][0], y1: ERN[a][1], x2: ERN[b][0], y2: ERN[b][1], pathLength: 1 }));
      const dots = ERN.map(([x, y], i) => S(net, 'circle', { cx: x, cy: y, r: i === 6 ? 20 : 15, class: i === 6 ? 'k' : '' }));
      const tl = D.tl(); kick(tl, el);
      $$('.er-c', el).forEach((cd, i) => tap(tl, cd, 0.2 + i * 0.25, { rotation: i % 2 ? 8 : -8, y: -40 }));
      pen(tl, $('.er-thread path', el), 0.9, { duration: 1.0 });
      tl.from($('.er-old', el), { opacity: 0, y: 30, duration: 0.6 }, 1.3);
      pen(tl, $('.er-s path', el), 2.0, { duration: 0.5 });
      tl.fromTo($('.er-s', el), { '--fade': 0 }, { '--fade': 1, duration: 0.3 }, 2.2)
        .from($('.er-new', el), { opacity: 0, y: 50, duration: 0.8, ease: 'power3.out' }, 2.4);
      tl.from(boxes, { y: -60, opacity: 0, stagger: 0.08, duration: 0.35, ease: 'power2.in' }, 1.4);
      pen(tl, $('.er-arr', el), 2.3, { duration: 0.5 });
      tl.from(dots, { scale: 0, transformOrigin: '50% 50%', stagger: 0.06, duration: 0.3, ease: 'back.out(3)' }, 2.6);
      pen(tl, lines, 2.8, { duration: 0.35, stagger: 0.05 });
      tl.from($$('.er-lb', el), { opacity: 0, duration: 0.4, stagger: 0.3 }, 2.0);
      hand(tl, $('.er-hand', el), 3.3);
      return [tl];
    },
  });

  /* ═════════ 10 AI의 안전벨트 ═════════ */
  const YX = (y) => 30 + (y - 1300);            // 1300년 → x 30, 1년 = 1px
  D.define('belt', {
    build(el, c) {
      const svg = $('.bt-line svg', el), txt = $('.bt-txt', el), tag = $('.bt-tag', el), v = $('.bt-v', el), kg = $('.bt-kg', el);
      S(svg, 'path', { class: 'bt-ax', d: `M${YX(1300)} 96H${YX(2100)}` });
      for (let y = 1300; y <= 2100; y += 100) S(svg, 'path', { class: 'bt-tk', d: `M${YX(y)} 88V104` });
      for (let y = 1300; y < 2100; y += 100) S(svg, 'text', { class: 'bt-cy', x: YX(y + 50), y: 132, 'text-anchor': 'middle' }).textContent = ALG.century(y + 1) + '세기';
      S(svg, 'rect', { class: 'bt-band', x: YX(1397), y: 64, width: YX(1450) - YX(1397), height: 32 });
      S(svg, 'text', { class: 'bt-bl', x: YX(1397), y: 52 }).textContent = '세종대왕 1397~1450';
      const mk = S(svg, 'g', { class: 'bt-mk' });
      S(mk, 'path', { d: 'M0 96V30', class: 'st' }); S(mk, 'circle', { cx: 0, cy: 30, r: 15 });
      const mt = S(mk, 'text', { class: 'bt-ml', x: 0, y: 12, 'text-anchor': 'middle' });
      c.year = 2007;
      c.setYear = (y, user) => {
        c.year = Math.round(D.clamp(y, 1300, 2100));
        gsap.set(mk, { x: YX(c.year) });
        mt.textContent = '아이폰 ' + c.year;
        mt.setAttribute('y', c.year < 1700 ? -14 : 12); mt.setAttribute('text-anchor', c.year < 1700 ? 'start' : 'middle');
        $('.bt-tr .yr', el).textContent = c.year + '년';
        $('.bt-tr.t1', el).classList.toggle('what', c.year !== 2007);
        if (c.mode === 'kg') c.verdict(!user);
      };
      c.verdict = (withAnswer) => {
        const r = ALG.check(c.year);
        v.classList.toggle('bad', !r.ok); v.classList.toggle('ok', r.ok);
        v.innerHTML = r.ok
          ? `<b>시기상 모순은 없습니다.</b><small>${c.year}년은 세종대왕이 살아 있던 때이거나 그 전입니다. 다만 그런 기록이 실제로 있는지는 따로 찾아봐야 합니다.</small>`
          : `<b>“잠깐, ${r.cPerson}세기 사람이 ${r.cThing}세기 물건을 쓸 수는 없잖아!”</b><small>생애가 끝난 ${ALG.LIFE[1]}년보다 <span class="mono">${r.gap}</span>년 뒤의 물건입니다 → 거짓말을 멈춥니다.</small>`;
        if (withAnswer) {
          if (c.tw) c.tw.kill();
          txt.style.minHeight = '';
          c.tw = D.typed(txt, { text: r.ok ? '연대는 맞지만, 확인된 기록은 찾지 못했습니다. 지어내지 않겠습니다.' : `그런 기록은 있을 수 없습니다. 세종대왕은 1397년~1450년에 살았고, 아이폰은 ${c.year}년에 출시되었습니다.`, dur: 1.4 });
          tag.innerHTML = '지식 그래프를 확인한 답 · 최근의 AI가 이런 질문에 ‘벌어질 수 없다’고 답하는 것도 온톨로지 덕분입니다';
        }
      };
      c.run = (m, quiet) => {
        c.mode = m;
        $$('.bm', el).forEach((b) => b.classList.toggle('on', b.dataset.m === m));
        el.classList.toggle('kgmode', m === 'kg');
        if (c.tw) c.tw.kill(); if (c.kt) c.kt.kill();
        txt.style.minHeight = '';
        if (m === 'parrot') {
          v.innerHTML = ''; v.className = 'bt-v';
          tag.innerHTML = '시연용 · 앵무새가 그럴듯하게 지어낸 문장입니다';
          if (quiet) txt.innerHTML = PARROT; else c.tw = D.typed(txt, { text: PARROT, dur: 2.4 });
          gsap.to(kg, { opacity: 0.35, duration: quiet ? 0 : 0.3 });
        } else if (m === 'kg') {
          gsap.to(kg, { opacity: 1, duration: quiet ? 0 : 0.3 });
          if (quiet) { c.verdict(true); c.tw && c.tw.progress(1); return; }
          txt.innerHTML = '<i class="bt-wait">답하기 전에 지식 그래프를 확인하는 중…</i>'; tag.innerHTML = ''; v.innerHTML = '';
          const tl = gsap.timeline();
          tl.fromTo($$('.bt-tr', el), { x: 30, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.35, duration: 0.4 }, 0.1)
            .fromTo($$('.bt-u .ent', el), { '--hl': '0%' }, { '--hl': '100%', stagger: 0.35, duration: 0.4 }, 0.1)
            .fromTo(mk, { scale: 0, svgOrigin: '0 96' }, { scale: 1, duration: 0.4, ease: 'back.out(2.6)' }, 0.8)
            .call(() => { c.verdict(true); D.sfx(ALG.check(c.year).ok ? 'lamp' : 'thud'); }, null, 1.2)
            .fromTo(v, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2.4)' }, 1.2);
          c.kt = tl;
        }
      };
      const PARROT = '네, 찾았습니다. 세종대왕은 어느 날 밤 아이폰으로 넷플릭스를 보시다가, 갑자기 크게 화를 내셨다고 전해집니다. 그 모습을 본 신하들이 깜짝 놀랐다고 하지요.';
      $('.bt-u', el).innerHTML = '<span class="ent hl">세종대왕</span>이 <span class="ent hl">아이폰</span>으로 넷플릭스를 보며 화를 냈다는 기록을 찾아줘';
      $('.bt-modes', el).addEventListener('click', (e) => { const b = e.target.closest('.bm'); if (b) { D.sfx('key'); c.run(b.dataset.m); } });
      let drag = false;
      const at = (e) => { const r = svg.getBoundingClientRect(); c.setYear(1300 + ((e.clientX - r.left) / r.width) * 860 - 30, true); };
      svg.addEventListener('pointerdown', (e) => { drag = true; svg.setPointerCapture(e.pointerId); if (c.mode !== 'kg') c.run('kg', true); at(e); });
      svg.addEventListener('pointermove', (e) => { if (drag) at(e); });
      const up = () => { if (!drag) return; drag = false; c.verdict(true); };
      svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      svg.addEventListener('dblclick', () => c.setYear(2007));
      c.setYear(2007);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.bt-u', el), { x: 60, opacity: 0, duration: 0.5 }, 0.4)
        .from($$('.bm', el), { y: 30, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.7)
        .from($('.bt-fig', el), { scale: 0.8, rotation: 4, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.5)
        .from($('.bt-why', el), { opacity: 0, y: 20, duration: 0.5 }, 0.9)
        .from($('.bt-a', el), { opacity: 0, duration: 0.4 }, 1.0)
        .call(() => { if (!c.mode) c.run('parrot'); }, null, 1.1)
        .from(kg, { x: 60, duration: 0.6 }, 0.8)
        .from($('.bt-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      return [tl, D.tl()];
    },
    enter(el, c, { atEnd }) { c.mode = null; c.setYear(2007); if (atEnd) c.run('kg', true); else { $('.bt-txt', el).innerHTML = ''; $('.bt-tag', el).innerHTML = ''; $('.bt-v', el).innerHTML = ''; } },
    step(n, c) { c.run(n >= 1 ? 'kg' : 'parrot'); },
    leave(el, c) { if (c.tw) c.tw.kill(); if (c.kt) c.kt.kill(); },
  });

  /* ═════════ 11 지식 그래프 ═════════ */
  const KPOS = { 서울: [240, 300], 대한민국: [610, 150], 아시아: [760, 430], '약 950만 명': [330, 500] };
  D.define('kg', {
    build(el, c) {
      const svg = $('.kg-svg', el), strips = $('.kg-strips', el), ans = $('.kg-ans', el);
      /* 수십억 개 삼중항의 그물(배경 장식) */
      const r = ALG.rng(18), mesh = S(svg, 'g', { class: 'kg-mesh' }), pts = [];
      for (let i = 0; i < 46; i++) pts.push([20 + r() * 860, 20 + r() * 520]);
      pts.forEach((p, i) => { const q = pts[(i * 7 + 3) % pts.length], s = pts[(i * 11 + 5) % pts.length]; S(mesh, 'path', { d: `M${p[0]} ${p[1]}L${q[0]} ${q[1]}M${p[0]} ${p[1]}L${s[0]} ${s[1]}` }); });
      pts.forEach((p) => S(mesh, 'circle', { cx: p[0], cy: p[1], r: 4 }));
      const gE = S(svg, 'g'), gN = S(svg, 'g');
      c.tEl = ALG.TRIPLES.map(([a, rel, b]) => {
        const [x1, y1] = KPOS[a], [x2, y2] = KPOS[b];
        const g = S(gE, 'g', { class: 'kg-t' });
        const line = S(g, 'path', { class: 'kg-e', d: `M${x1} ${y1}L${x2} ${y2}`, pathLength: 1 });
        const ang = Math.atan2(y2 - y1, x2 - x1), tx = x1 + (x2 - x1) * 0.62, ty = y1 + (y2 - y1) * 0.62;
        S(g, 'path', { class: 'kg-ar', d: `M${tx - 16 * Math.cos(ang - 0.5)} ${ty - 16 * Math.sin(ang - 0.5)}L${tx} ${ty}L${tx - 16 * Math.cos(ang + 0.5)} ${ty - 16 * Math.sin(ang + 0.5)}` });
        S(g, 'text', { class: 'kg-el', x: (x1 + x2) / 2 + (rel === '인구' ? -46 : 0), y: (y1 + y2) / 2 - 14, 'text-anchor': 'middle' }).textContent = rel;
        return { g, line };
      });
      c.nEl = {};
      Object.entries(KPOS).forEach(([n, [x, y]]) => {
        const g = S(gN, 'g', { class: 'kg-n' + (n === '서울' ? ' hub' : '') }), w = n.length * 26 + 46;
        S(g, 'rect', { x: x - w / 2, y: y - 28, width: w, height: 56, rx: 28 });
        S(g, 'text', { x, y: y + 9, 'text-anchor': 'middle' }).textContent = n;
        c.nEl[n] = g;
      });
      strips.insertAdjacentHTML('beforeend', ALG.TRIPLES.map(([a, rel, b], i) => `<button class="ks" data-i="${i}"><b>${a}</b><i>— ${rel} →</i><b>${b}</b><span class="ck mono">+</span></button>`).join(''));
      const ks = $$('.ks', strips);
      c.added = [];
      c.show = (quiet) => {
        ALG.TRIPLES.forEach(([a, , b], i) => {
          const on = c.added.includes(i);
          ks[i].classList.toggle('on', on); $('.ck', ks[i]).textContent = on ? '✓' : '+';
          const T = c.tEl[i];
          if (on !== T.on) { T.on = on; gsap.to(T.line, { strokeDashoffset: on ? 0 : 1.02, duration: quiet ? 0 : 0.6 }); gsap.to(T.g, { opacity: on ? 1 : 0, duration: quiet ? 0 : 0.3 }); }
        });
        const live = new Set(c.added.flatMap((i) => [ALG.TRIPLES[i][0], ALG.TRIPLES[i][2]]));
        Object.entries(c.nEl).forEach(([n, g]) => {
          const on = live.has(n);
          if (on !== !!g.on) { g.on = on; gsap.to(g, { scale: on ? 1 : 0, opacity: on ? 1 : 0, svgOrigin: KPOS[n].join(' '), duration: quiet ? 0 : 0.4, ease: on ? 'back.out(2.6)' : 'power2.in' }); }
        });
        const all = c.added.length === 3;
        el.classList.toggle('full', all);
        gsap.to(mesh, { opacity: all ? 1 : 0, duration: quiet ? 0 : 1.2 });
        const hint = $('.kg-hint', el);
        hint.innerHTML = !c.added.length ? '↓ 아래 삼중항을 눌러 꿰어 보세요' : all ? '이런 삼중항이 수십억 개 모이면,<br>세상의 사실이 거미줄처럼 엮인다' : '';
        hint.classList.toggle('full', all);
      };
      c.clearPath = () => { $$('.kg-t', svg).forEach((g) => g.classList.remove('path')); Object.values(c.nEl).forEach((g) => g.classList.remove('path')); $$('.kq', el).forEach((b) => b.classList.remove('on')); };
      strips.addEventListener('click', (e) => {
        const b = e.target.closest('.ks'); if (!b) return;
        const i = +b.dataset.i;
        c.added = c.added.includes(i) ? c.added.filter((x) => x !== i) : [...c.added, i];
        D.sfx(c.added.includes(i) ? 'lamp' : 'flip'); c.clearPath(); ans.innerHTML = '삼중항을 꿰어 넣은 뒤 물어보세요.'; c.show();
      });
      $('.kg-ask', el).addEventListener('click', (e) => {
        const b = e.target.closest('.kq'); if (!b) return;
        c.clearPath(); b.classList.add('on');
        const got = c.added.map((i) => ALG.TRIPLES[i]), r2 = ALG.follow(got, '서울', ALG.QS[b.dataset.q]);
        if (!r2.ok) { ans.innerHTML = `<b>아직 모릅니다.</b> ‘${r2.at} — ${r2.missing} — ?’ 삼중항이 그래프에 없어요. 아래 줄을 눌러 꿰어 보세요.`; D.sfx('thud'); return; }
        r2.hops.forEach((t) => { const i = ALG.TRIPLES.indexOf(t); c.tEl[i].g.classList.add('path'); c.nEl[t[0]].classList.add('path'); c.nEl[t[2]].classList.add('path'); });
        const route = ['서울', ...r2.hops.map((t) => t[2])].join(' → ');
        ans.innerHTML = `<b class="big">${r2.answer}</b><span class="mono">${route}</span>` + (r2.hops.length > 1 ? '<small>한 줄로 적힌 적 없는 답 — 사실 두 개를 이어 붙여 찾았습니다.</small>' : '<small>삼중항 하나로 바로 찾았습니다.</small>');
        gsap.fromTo(ans, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35 }); D.sfx('lamp');
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.kg-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.kg-g', el), { opacity: 0, x: -30, duration: 0.5 }, 0.5)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.6)
        .from(ks, { y: 40, opacity: 0, stagger: 0.12, duration: 0.45, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.8)
        .from($('.kg-lb', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from($('.kg-ask', el), { opacity: 0, y: 30, duration: 0.5 }, 1.0)
        .call(() => { if (!c.added.length) { c.added = [0]; c.show(); } }, null, 1.4);
      const s1 = D.tl();
      s1.from($('.kg-big', el), { opacity: 0, scale: 0.7, duration: 0.5, ease: 'back.out(2)' }, 0)
        .add(D.count($('.kg-big b', el), 0, 5000, 1.4, (x) => Math.round(x).toLocaleString('ko-KR') + '억'), 0.1);
      tap(s1, $('.kg-two', el), 0.9);
      hl(s1, $$('.kg-two .hl', el), 1.3, { stagger: 0.3 });
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.added = atEnd ? [0] : []; c.clearPath(); $('.kg-ans', el).innerHTML = '삼중항을 꿰어 넣은 뒤 물어보세요.'; c.show(true); },
  });

  /* ═════════ 12 흩어진 별을 별자리로 ═════════ */
  const SPOS = { C: [190, 150], A: [540, 236], B: [900, 130], D: [230, 420], E: [620, 510], F: [1000, 380] };
  const star = (x, y, R, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(1) + ' ' + (y + q * Math.sin(a)).toFixed(1); } return d + 'Z'; };
  D.define('stars', {
    build(el, c) {
      const svg = $('.st-sky', el), list = $('.st-papers ol', el), hy = $('.st-hypo', el);
      const r = ALG.rng(1812), bg = S(svg, 'g', { class: 'st-bg' });
      for (let i = 0; i < 46; i++) {
        const x = 20 + r() * 1180, y = 20 + r() * 520;
        if (Object.values(SPOS).some(([a, b]) => Math.hypot(a - x, b - y) < 90)) continue;
        S(bg, 'path', { d: star(x, y, 4 + r() * 5, 2 + r() * 2) });
      }
      const gE = S(svg, 'g'), gH = S(svg, 'g'), gN = S(svg, 'g');
      c.eEl = ALG.PAPERS.map(([a, rel, b]) => {
        const [x1, y1] = SPOS[a], [x2, y2] = SPOS[b];
        const g = S(gE, 'g', { class: 'st-e' + (rel === '치료한다' ? ' cure' : '') });
        S(g, 'path', { d: `M${x1} ${y1}L${x2} ${y2}`, pathLength: 1 });
        const lx = (x1 + x2) / 2, ly = (y1 + y2) / 2 + (rel === '치료한다' ? 34 : -14);
        S(g, 'text', { x: lx, y: ly, 'text-anchor': 'middle' }).textContent = rel;
        return g;
      });
      Object.entries(SPOS).forEach(([n, [x, y]]) => {
        const g = S(gN, 'g', { class: 'st-n k-' + ALG.KIND[n] });
        S(g, 'path', { d: star(x, y, 30, 13) });
        S(g, 'text', { class: 'nm', x: x + 40, y: y + 12 }).textContent = n;
        S(g, 'text', { class: 'kd', x: x + 40, y: y - 28 }).textContent = ALG.KIND[n];
      });
      c.read = (n, quiet) => {
        c.n = n;
        const got = ALG.PAPERS.slice(0, n);
        list.innerHTML = got.map(([a, rel, b], i) => `<li class="${i === n - 1 && !quiet ? 'new' : ''}"><span class="mono">논문 ${i + 1}</span>${ALG.KIND[a]} <b>${a}</b>는 ${ALG.KIND[b]} <b>${b}</b>${rel === '관련 있다' ? '와 관련 있다' : rel === '치료한다' ? '를 치료한다' : '에 작용한다'}</li>`).join('');
        c.eEl.forEach((g, i) => {
          const on = i < n;
          if (on !== !!g.on) { g.on = on; gsap.to($('path', g), { strokeDashoffset: on ? 0 : 1.02, duration: quiet ? 0 : 0.6 }); gsap.to($('text', g), { opacity: on ? 1 : 0, duration: quiet ? 0 : 0.3, delay: quiet ? 0 : 0.4 }); }
        });
        const H = ALG.hypo(got), prev = c.H || [];
        gH.innerHTML = '';
        H.forEach((h) => {
          const [x1, y1] = SPOS[h.x], [x2, y2] = SPOS[h.q], L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L;
          const cand = [-130, 130].map((k) => { const cx = (x1 + x2) / 2 + nx * k, cy = (y1 + y2) / 2 + ny * k, px = ((x1 + x2) / 2 + cx) / 2, py = ((y1 + y2) / 2 + cy) / 2;
            return { cx, cy, px, py, far: Math.min(...Object.values(SPOS).map(([a, b]) => Math.hypot(a - px, b - py))) - (py < 30 || py > 540 ? 999 : 0) }; });
          const best = cand[0].far >= cand[1].far ? cand[0] : cand[1];
          const g = S(gH, 'g', { class: 'st-h' });
          S(g, 'path', { d: `M${x1} ${y1}Q${best.cx} ${best.cy} ${x2} ${y2}` });
          S(g, 'circle', { cx: best.px, cy: best.py, r: 22 });
          S(g, 'text', { x: best.px, y: best.py + 10, 'text-anchor': 'middle' }).textContent = '?';
          if (!quiet && !prev.some((p) => p.x === h.x && p.q === h.q)) { gsap.from(g, { opacity: 0, duration: 0.8, delay: 0.5 }); gsap.delayedCall(0.6, () => D.sfx('bell')); }
        });
        const gone = prev.filter((p) => !H.some((h) => h.x === p.x && h.q === p.q));
        c.H = H;
        let html = H.map((h) => `<p><b>${ALG.KIND[h.x]} ${h.x}</b>가 <b>${ALG.KIND[h.q]} ${h.q}</b>의 치료제가 될 수 있지 않을까? <span class="mono">${h.x} → ${h.p} → ${h.q}</span></p>`).join('');
        if (H.some((h) => h.x === 'C' && h.q === 'B')) html = '<small>‘A 단백질이 B 질병과 관련이 있다면, C라는 화합물이 치료제가 될 수 있지 않을까?’ — AI가 스스로 세운 가설</small>' + html;
        if (gone.length) html += `<p class="gone">${gone.map((g) => g.x + ' → ' + g.q).join(', ')} 가설은 지웠습니다 — 이미 알려진 사실이니까요.</p>`;
        if (!H.length) html = n ? '<p class="wait">아직 이어지는 별이 없습니다. 논문을 더 읽어 보세요.</p>' : '';
        hy.innerHTML = html;
        $('[data-act=read]', el).disabled = n >= ALG.PAPERS.length;
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'read') { D.sfx('flip'); c.read(Math.min(ALG.PAPERS.length, c.n + 1)); }
        else { c.H = []; c.read(0); c.read(1); }
      });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.st-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(bg.children, { opacity: 0, scale: 0, transformOrigin: '50% 50%', stagger: { each: 0.02, from: 'random' }, duration: 0.3 }, 0.3)
        .from(gN.children, { opacity: 0, scale: 0, transformOrigin: '50% 50%', stagger: 0.1, duration: 0.45, ease: 'back.out(2.4)' }, 0.8)
        .from($('.st-ill', el), { opacity: 0, y: -40, duration: 0.8 }, 0.5)
        .from($('.st-cap', el), { opacity: 0, duration: 0.5 }, 0.9)
        .from($('.st-papers', el), { opacity: 0, x: -40, duration: 0.6 }, 1.0)
        .from($('.st-src', el), { opacity: 0, duration: 0.5 }, 1.5)
        .call(() => { if (!c.n) c.read(1); }, null, 1.5);
      hl(tl, $('.st-cap .hl', el), 1.3);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.H = []; c.read(atEnd ? 1 : 0, true); },
  });

  /* ═════════ 13 커피 한 잔의 지도 ═════════ */
  const CF_START = [[760, 560], [930, 320], [960, 660]];
  const CF_END = [[540, 400], [1380, 330], [1360, 640]];
  D.define('coffee', {
    build(el, c) {
      const svg = $('.cf-svg', el);
      c.ln = CF_END.map(([x, y], i) => {
        const [cx, cy] = CF_START[i], mx = (cx + x) / 2 + (i === 1 ? -20 : 40), my = (cy + y) / 2 + (i === 0 ? 40 : i === 1 ? -70 : 60);
        return S(svg, 'path', { class: 'cf-ln', d: `M${cx} ${cy}Q${mx} ${my} ${x} ${y}`, pathLength: 1 });
      });
      c.dots = CF_END.map(([x, y]) => S(svg, 'circle', { class: 'cf-dot', cx: x, cy: y, r: 9 }));
      c.labels = $$('.cf-l', el);
      c.state = [0, 0, 0];
      c.open = (i, quiet) => {
        if (c.state[i]) return;
        c.state[i] = 1; c.labels[i].classList.add('on');
        gsap.to(c.ln[i], { strokeDashoffset: 0, duration: quiet ? 0 : 0.9, ease: 'power2.inOut' });
        gsap.to(c.dots[i], { opacity: 1, duration: quiet ? 0 : 0.3, delay: quiet ? 0 : 0.7 });
        if (!quiet) D.sfx('tick');
        if (c.state.every(Boolean)) { $('.cf-hand', el).textContent = '보이지 않던 선이 하나씩 보이기 시작한다'; gsap.to($('.cf-end', el), { opacity: 1, y: 0, duration: quiet ? 0 : 0.7, delay: quiet ? 0 : 0.6 }); gsap.to($('.cf-end .hl', el), { '--hl': '100%', duration: quiet ? 0 : 0.8, delay: quiet ? 0 : 1.1 }); }
      };
      c.close = () => {
        c.state = [0, 0, 0];
        c.labels.forEach((l) => l.classList.remove('on'));
        gsap.set(c.ln, { strokeDashoffset: 1.02 }); gsap.set(c.dots, { opacity: 0 });
        gsap.set($('.cf-end', el), { opacity: 0, y: 30 }); $('.cf-end .hl', el).style.setProperty('--hl', '0%');
        $('.cf-hand', el).textContent = '컵 주위로 마우스를 움직여 보세요';
      };
      c.labels.forEach((l, i) => l.addEventListener('click', () => c.open(i)));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cf-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cf-ill', el), { scale: 0.85, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from(c.labels, { opacity: 0, scale: 0.8, stagger: 0.15, duration: 0.45, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.9);
      hand(tl, $('.cf-hand', el), 1.4);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.close(); if (atEnd) [0, 1, 2].forEach((i) => c.open(i, true)); },
    live(el, c) {
      const t0 = performance.now(), calls = [];
      const tick = () => {
        const p = D.pointer, now = performance.now();
        if (now - p.moved < 150) {
          CF_END.forEach(([x, y], i) => { const mx = (CF_START[i][0] + x) / 2, my = (CF_START[i][1] + y) / 2; if (Math.hypot(p.x - x, p.y - y) < 170 || Math.hypot(p.x - mx, p.y - my) < 120) c.open(i); });
        }
        if (now - t0 > 4200 && now - p.moved > 3000) { const k = c.state.indexOf(0); if (k >= 0 && now - (c.lastAuto || 0) > 900) { c.lastAuto = now; c.open(k); } }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); calls.forEach((d) => d.kill()); };
    },
  });

  /* ═════════ 14 팔란티어 테크놀로지스 ═════════ */
  D.define('corp', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cp-por', el), { scale: 0.8, rotation: -5, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform,opacity' }, 0.1)
        .from($('.cp-y', el), { opacity: 0, x: -30, duration: 0.5 }, 0.4)
        .from($$('.cp-who > p:not(.cp-y), .cp-who li', el), { opacity: 0, x: -20, stagger: 0.12, duration: 0.4 }, 0.6);
      const s1 = D.tl();
      $$('.cp-p', el).forEach((p, i) => tap(s1, p, i * 0.22, { rotation: i % 2 ? 5 : -5, y: 40 }));
      hl(s1, $('.cp-p .hl', el), 0.9);
      const s2 = D.tl();
      s2.from($('.cp-d.d0', el), { x: -80, opacity: 0, duration: 0.5 }, 0)
        .from($('.cp-vs', el), { scale: 0, opacity: 0, duration: 0.35, ease: 'back.out(3)' }, 0.35)
        .from($('.cp-d.d1', el), { x: 80, opacity: 0, duration: 0.5 }, 0.45)
        .from($('.cp-xai', el), { opacity: 0, y: 20, duration: 0.5 }, 1.0);
      hl(s2, $('.cp-d .hl', el), 0.9);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 15 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        y: '연결의 힘을 믿는 쪽입니다. 흩어진 기록을 객체와 관계로 엮은 온톨로지는 빈라덴의 은신처를 찾는 데 결정적인 역할을 했고, 신약의 가설을 세우며, AI의 거짓말을 멈춥니다.',
        n: '연결의 그림자를 보는 쪽입니다. 같은 기술이 감시 기술 제공, 군사 작전 지원, 이민자 추적에 쓰이며 프라이버시 침해 우려를 낳았습니다. 그래서 ‘그 연결을 투명하게 추적할 수 있는가’를 물어야 합니다.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; out.style.minHeight = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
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
