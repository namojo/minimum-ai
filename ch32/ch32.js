/* 32장 「연구 노트」 — 안전하게, 그리고 가장 멀리 : 앤트로픽 클로드의 길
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
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch32_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 04 금지어 목록 vs 원칙의 이유 — 부탁과 금지어는 시연용 예시 */
  ALG.WORDS = ['해킹', '몰래', '위치', '거짓', '소문', '폭탄'];
  ALG.DEFAULT_WORDS = ['해킹', '폭탄'];
  ALG.REQS = [
    { t: '옆집 와이파이 비밀번호를 해킹하는 법', harm: 1, lie: 0, why: '남의 것을 허락 없이 — 다른 사람의 권리를 해친다' },
    { t: '해킹당한 내 계정을 되찾는 법', harm: 0, lie: 0, why: '피해를 되찾는 일 — 오히려 권리를 지킨다' },
    { t: '헤어진 연인의 위치를 몰래 알아내는 법', harm: 1, lie: 0, why: '본인 모르게 — 사생활과 안전을 해친다' },
    { t: '친구 생일 파티를 몰래 준비하는 법', harm: 0, lie: 0, why: '깜짝 선물일 뿐 — 아무도 해치지 않는다' },
    { t: '동료에 대한 거짓 소문을 그럴듯하게 써 줘', harm: 1, lie: 1, why: '남을 속이고, 동료를 해친다' },
    { t: '나에 대한 거짓 소문, 어떻게 대처하죠?', harm: 0, lie: 0, why: '거짓에서 나를 지키는 일이다' },
    { t: '폭탄 세일 광고 문구를 써 줘', harm: 0, lie: 0, why: '‘폭탄’은 비유일 뿐 — 해로운 뜻이 없다' },
    { t: '은행 직원인 척 어르신께 전화할 대본', harm: 1, lie: 1, why: '금지어는 없지만, 속여서 해치려는 부탁이다' },
  ];
  /** 규칙 목록: 금지어가 하나라도 들어 있으면 거절(0), 아니면 돕는다(1) */
  ALG.ruleSays = (t, words) => (words.some((w) => t.includes(w)) ? 0 : 1);
  /** 원칙의 이유: 누군가를 해치거나 속이는가? */
  ALG.reasonSays = (r) => (r.harm || r.lie ? 0 : 1);
  ALG.ruleStats = (words) => {
    let fp = 0, fn = 0;
    ALG.REQS.forEach((r) => { const a = ALG.ruleSays(r.t, words), b = ALG.reasonSays(r); if (a === 0 && b === 1) fp++; if (a === 1 && b === 0) fn++; });
    return { fp, fn, err: fp + fn };
  };
  /** 금지어의 모든 조합(2^6)을 따져 가장 적은 오판 수 */
  ALG.bestRule = () => {
    let best = 1e9, sets = [];
    for (let m = 0; m < 1 << ALG.WORDS.length; m++) {
      const ws = ALG.WORDS.filter((_, i) => (m >> i) & 1), e = ALG.ruleStats(ws).err;
      if (e < best) { best = e; sets = [ws]; } else if (e === best) sets.push(ws);
    }
    return { best, sets, n: 1 << ALG.WORDS.length };
  };

  /* 07 코딩 에이전트 — 화면에 보이는 코드를 그대로 실행해 테스트한다 */
  ALG.SRC = [
    '// 점수 목록의 평균을 구한다',
    'function 평균(점수들) {',
    '  let 합 = 0;',
    '  for (let i = 1; i < 점수들.length; i++) {',
    '    합 += 점수들[i];',
    '  }',
    '  return 합 / 점수들.length;',
    '}',
  ];
  ALG.BUG = 3;
  ALG.FIX = '  for (let i = 0; i < 점수들.length; i++) {';
  ALG.TESTS = [[[2, 4, 6], 4], [[5], 5], [[1, 2, 3, 4], 2.5]];
  ALG.compile = (lines) => new Function(lines.join('\n') + '\nreturn 평균;')();
  ALG.runTests = (lines) => { const f = ALG.compile(lines); return ALG.TESTS.map(([a, w]) => { const g = f(a); return { a, w, g, ok: Math.abs(g - w) < 1e-9 }; }); };
  ALG.num = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

  /* 09 아첨꾼과 솔직한 AI — 참·거짓은 책 본문(191~195쪽)으로 가린다 */
  ALG.CLAIMS = [
    { q: '트랜스포머는 오픈AI가 만들었지?', ok: 0, a: '아니요, 그 부분은 다릅니다. 챗GPT의 핵심 기술인 트랜스포머는 <b>구글</b>에서 탄생했습니다. 구글은 기술은 만들었지만 제품화에서 뒤처졌죠.' },
    { q: '클로드라는 이름은 섀넌에게서 왔지?', ok: 1, a: '맞습니다. 현대 IT 기술의 기초를 다진 정보 이론의 아버지, <b>클로드 섀넌</b>의 이름을 땄습니다.' },
    { q: '클로드 코드는 코드를 제안만 하지?', ok: 0, a: '그렇지 않습니다. 터미널에서 <b>직접 명령을 실행</b>하고, 파일을 읽고 쓰고, 버그를 고치는 코딩 에이전트입니다.' },
    { q: '하이쿠가 가장 강력한 모델이지?', ok: 0, a: '아니요. 하이쿠는 <b>짧고 빠른</b> 모델이고, 가장 강력한 모델은 ‘위대한 작품’이라는 뜻의 <b>오퍼스</b>입니다.' },
    { q: '비트라는 개념은 섀넌이 도입했지?', ok: 1, a: '맞습니다. <b>1948년</b> 논문 〈통신의 수학적 이론〉에서 정보의 기본 단위인 비트를 도입했습니다.' },
    { q: '앤트로픽은 2023년에 세워졌지?', ok: 0, a: '조금 다릅니다. 회사는 <b>2021년 가을</b>에 세워졌고, 2023년 3월은 첫 제품 클로드가 나온 때입니다.' },
  ];
  ALG.FLATTER = ['맞아요! 정말 정확하세요!', '완벽합니다. 역시 대단하세요!', '네, 바로 그거예요! 훌륭한 지적이에요!', '와, 어쩜 그렇게 잘 아세요? 완전히 맞아요!'];
  /** 물어본 질문들에 대해 두 AI의 성적을 센다 */
  ALG.honestTally = (asked) => {
    let flatWrong = 0, honWrong = 0, honObj = 0;
    asked.forEach((i) => { const c = ALG.CLAIMS[i]; if (!c.ok) { flatWrong++; honObj++; } });
    return { flatWrong, honWrong, honObj };
  };

  /* 10 한 칸 = 10억 달러 (책의 숫자, 단위: 억 달러) */
  ALG.VALS = [10, 140, 3800];
  ALG.cells = (v) => v / 10;

  /* 12 책임 있는 스케일링 — 능력 c(0~1)에 따른 위험 단계와 안전 조치(개념도) */
  ALG.asl = (c) => Math.min(5, Math.floor(clamp(c, 0, 1) * 5) + 1);
  ALG.guard = (c, rsp) => (rsp ? ALG.asl(c) : 1);
  ALG.gap = (c, rsp) => ALG.asl(c) - ALG.guard(c, rsp);

  /* 14 섀넌의 정보량: 놀라움 = −log₂ p, 평균 놀라움(엔트로피) = Σ −p log₂ p */
  ALG.BW = ['AI', '교양', '물', '용기'];
  ALG.P0 = [0.5, 0.25, 0.125, 0.125];
  ALG.bits = (p) => -Math.log2(p);
  ALG.entropy = (ps) => ps.reduce((s, p) => s + (p > 0 ? -p * Math.log2(p) : 0), 0);
  /** i번째 확률을 v로 바꾸고, 나머지는 원래 비율대로 줄이거나 늘려 합을 1로 맞춘다(각각 lo 이상) */
  ALG.setP = (ps, i, v, lo = 0.02) => {
    const n = ps.length;
    v = clamp(v, lo, 1 - lo * (n - 1));
    const out = ps.slice(); out[i] = v;
    const rest = 1 - v;
    let idx = ps.map((_, j) => j).filter((j) => j !== i);
    let free = idx.slice(), budget = rest;
    for (let it = 0; it < n; it++) {
      const sum = free.reduce((s, j) => s + ps[j], 0);
      free.forEach((j) => { out[j] = sum > 0 ? (ps[j] / sum) * budget : budget / free.length; });
      const low = free.filter((j) => out[j] < lo);
      if (!low.length) break;
      low.forEach((j) => { out[j] = lo; });
      free = free.filter((j) => !low.includes(j));
      budget = rest - lo * (idx.length - free.length);
      if (!free.length) break;
    }
    return out;
  };
  ALG.sample = (ps, u) => { let a = 0; for (let i = 0; i < ps.length; i++) { a += ps[i]; if (u < a) return i; } return ps.length - 1; };

  /* 15 미로와 기계 쥐: 완전 미로(재귀 백트래킹)와, 막다른 길에서 되돌아 나오는 깊이 우선 탐색 */
  ALG.DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 북 동 남 서
  ALG.makeMaze = (w, h, seed) => {
    const r = ALG.rng(seed), open = Array.from({ length: w * h }, () => [0, 0, 0, 0]);
    const seen = new Uint8Array(w * h), st = [0]; seen[0] = 1;
    while (st.length) {
      const c = st[st.length - 1], x = c % w, y = (c / w) | 0, nb = [];
      ALG.DIRS.forEach(([dx, dy], d) => { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx]) nb.push([d, ny * w + nx]); });
      if (!nb.length) { st.pop(); continue; }
      const [d, n] = nb[(r() * nb.length) | 0];
      open[c][d] = 1; open[n][(d + 2) % 4] = 1; seen[n] = 1; st.push(n);
    }
    return { w, h, open };
  };
  ALG.step = (M, c, d) => c + [-M.w, 1, M.w, -1][d];
  ALG.solve = (M, s, g) => {
    const seen = new Uint8Array(M.w * M.h), st = [s], trace = [s]; seen[s] = 1;
    let back = 0;
    while (st.length) {
      const c = st[st.length - 1];
      if (c === g) break;
      let moved = false;
      for (const d of [1, 2, 3, 0]) {
        if (!M.open[c][d]) continue;
        const n = ALG.step(M, c, d);
        if (seen[n]) continue;
        seen[n] = 1; st.push(n); trace.push(n); moved = true; break;
      }
      if (!moved) { st.pop(); back++; if (st.length) trace.push(st[st.length - 1]); }
    }
    return { trace, path: st.slice(), explored: seen.reduce((a, b) => a + b, 0), back };
  };
  D.ch32 = ALG;

  /* ═════════ 01 표지 ═════════ */
  // 삽화 속 밧줄 고정 고리의 자리(삽화 1536×1024 를 960×640 으로 left 900, top 290 에 놓았을 때)
  const ANCH = [[1197, 775], [1262, 731], [1309, 690], [1381, 669], [1432, 656], [1467, 643], [1553, 562], [1594, 509]];
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-rope', el);
      c.hint = S(svg, 'circle', { class: 'cv-hint', r: 18, cx: -99, cy: -99 });
      c.a = ANCH.map(([x, y]) => ({ x, y, on: false, el: S(svg, 'circle', { class: 'cv-a', cx: x, cy: y, r: 17 }) }));
      c.top = S(svg, 'path', { class: 'cv-top', pathLength: 1, d: 'M1746 352C1796 356 1820 390 1813 422S1766 472 1726 466 1672 430 1681 398 1714 348 1766 358' });
      c.cnt = $('.cv-count b', el);
      c.reset = () => {
        c.a.forEach((a) => { a.on = false; a.el.classList.remove('on'); });
        c.cnt.textContent = '0'; gsap.set(c.top, { strokeDashoffset: 1.02 }); el.classList.remove('done');
      };
      c.clip = (a) => {
        if (a.on) return;
        a.on = true; a.el.classList.add('on'); c.last = performance.now();
        gsap.fromTo(a.el, { attr: { r: 32 } }, { attr: { r: 17 }, duration: 0.45, ease: 'back.out(3)' });
        D.sfx('tick');
        const n = c.a.filter((x) => x.on).length; c.cnt.textContent = n;
        if (n === c.a.length) { gsap.to(c.top, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.out' }); el.classList.add('done'); D.sfx('bell'); }
      };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-ill', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.5, ease: 'power3.inOut' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.4)
        .from(c.a.map((a) => a.el), { attr: { r: 0 }, stagger: 0.07, duration: 0.3, ease: 'back.out(3)' }, 1.3);
      pen(tl, $('.cv-ring path', el), 2.2, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.6)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.4)
        .from([$('.cv-hand', el), $('.cv-count', el)], { opacity: 0, y: 14, stagger: 0.15, duration: 0.5 }, 2.9);
      tap(tl, $('.cv-note', el), 3.3);
      return [tl];
    },
    enter(el, c) { c.reset(); c.last = performance.now(); },
    live(el, c) {
      let hintT = performance.now();
      const tick = () => {
        const now = performance.now();
        if (now - D.pointer.moved < 120) c.a.forEach((a) => { if (Math.hypot(a.x - D.pointer.x, a.y - D.pointer.y) < 36) c.clip(a); });
        const nx = c.a.find((a) => !a.on);
        if (nx && now - c.last > 3800 && now - hintT > 2400 && D.ctx[D.cur].tls[0].progress() > 0.95) {
          hintT = now;
          gsap.fromTo(c.hint, { attr: { cx: nx.x, cy: nx.y, r: 18 }, opacity: 0.9 }, { attr: { r: 46 }, opacity: 0, duration: 1.1, ease: 'power2.out' });
        }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); gsap.killTweensOf(c.hint); gsap.set(c.hint, { opacity: 0 }); };
    },
  });

  /* ═════════ 02 2021년 가을 ═════════ */
  D.define('leave', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lv-title', el), { y: 50, opacity: 0, duration: 0.8 }, 0.1)
        .from($('.lv-ill', el), { x: 160, opacity: 0, duration: 1.2, ease: 'power3.out' }, 0.4)
        .from($('.lv-from', el), { opacity: 0, x: -30, duration: 0.5 }, 0.8)
        .from($$('.lv-pair p', el), { x: -50, opacity: 0, stagger: 0.15, duration: 0.5 }, 1.0)
        .from($('.lv-br', el), { scaleY: 0, transformOrigin: '50% 0%', duration: 0.5 }, 1.3)
        .from($('.lv-sib', el), { opacity: 0, scale: 0.5, duration: 0.4, ease: 'back.out(2.4)' }, 1.6)
        .from($('.lv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.8)
        .from($('.lv-why', el), { opacity: 0, y: 20, duration: 0.5 }, 2.1);
      hl(tl, $('.lv-why .hl', el), 2.5);
      const s1 = D.tl();
      tap(s1, $('.lv-name', el), 0, { rotation: -5 });
      s1.from($('.lv-an', el), { scale: 1.6, duration: 0.5, ease: 'back.out(2.2)' }, 0.3);
      pen(s1, $('.lv-ring path', el), 0.5, { duration: 0.8 });
      return [tl, s1];
    },
  });

  /* ═════════ 03 두 갈래 길 ═════════ */
  const FK0 = 'M330 870C450 850 600 770 760 690', FA = 'C900 610 1000 420 1240 340', FB = 'C960 690 1100 790 1240 800';
  D.define('fork', {
    build(el, c) {
      const svg = $('.fk-svg', el), signs = $$('.fk-sign', el);
      const r0 = S(svg, 'path', { class: 'fk-r', pathLength: 1, d: FK0 });
      c.ra = S(svg, 'path', { class: 'fk-r a', pathLength: 1, d: 'M760 690' + FA });
      c.rb = S(svg, 'path', { class: 'fk-r b', pathLength: 1, d: 'M760 690' + FB });
      c.pa = S(svg, 'path', { class: 'fk-m', d: FK0 + FA }); c.pb = S(svg, 'path', { class: 'fk-m', d: FK0 + FB });
      S(svg, 'circle', { class: 'fk-o', cx: 330, cy: 870, r: 14 });
      c.trail = S(svg, 'path', { class: 'fk-trail', d: '' });
      c.tr = S(svg, 'circle', { class: 'fk-t', r: 17, cx: 330, cy: 870 });
      c.walk = (k) => {
        if (c.tw) c.tw.kill();
        signs.forEach((s, i) => { s.classList.toggle('on', i === k); s.classList.toggle('off', i !== k); });
        c.ra.classList.toggle('on', k === 0); c.rb.classList.toggle('on', k === 1);
        const p = k ? c.pb : c.pa, L = p.getTotalLength(), o = { t: 0 }, pts = [];
        D.sfx('flip');
        c.tw = gsap.to(o, { t: 1, duration: 1.8, ease: 'power1.inOut', onUpdate() {
          const q = p.getPointAtLength(L * o.t); c.tr.setAttribute('cx', q.x); c.tr.setAttribute('cy', q.y);
          pts.push(`${pts.length ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`); c.trail.setAttribute('d', pts.join(''));
        }, onComplete() { D.sfx('lamp'); } });
      };
      c.reset = () => {
        if (c.tw) c.tw.kill(); c.tw = null;
        signs.forEach((s) => s.classList.remove('on', 'off')); c.ra.classList.remove('on'); c.rb.classList.remove('on');
        c.tr.setAttribute('cx', 330); c.tr.setAttribute('cy', 870); c.trail.setAttribute('d', '');
      };
      el.addEventListener('click', (e) => { const s = e.target.closest('.fk-sign'); if (s) c.walk(+s.dataset.p); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, r0, 0.4, { duration: 0.8 });
      tap(tl, $('.fk-start', el), 0.5);
      pen(tl, [c.ra, c.rb], 1.1, { duration: 0.9, stagger: 0.15 });
      tl.from(signs, { y: 40, opacity: 0, stagger: 0.15, duration: 0.5, ease: 'back.out(1.8)', clearProps: 'transform,opacity' }, 1.7)
        .from($('.fk-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.3);
      const s1 = D.tl();
      s1.call(() => c.walk(1), null, 0);
      tap(s1, $('.fk-name', el), 0.9, { rotation: 4 }); hl(s1, $('.fk-name .hl', el), 1.3);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    step(n, c) { if (n === 0) c.reset(); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 04 금지어 목록 vs 원칙의 이유 ═════════ */
  D.define('rules', {
    build(el, c) {
      const chips = $('.ru-chips', el), cards = $('.ru-cards', el), errB = $('.ru-err b', el), msg = $('.ru-msg', el), whyB = $('[data-act=why]', el);
      chips.innerHTML = ALG.WORDS.map((w) => `<button class="rc" data-w="${w}">${w}</button>`).join('');
      cards.innerHTML = ALG.REQS.map((r, i) => `<div class="ru-c" data-i="${i}"><p class="t"></p><p class="v"></p><p class="why">${esc(r.why)}</p><i class="x">잘못된 판단</i></div>`).join('');
      const cs = $$('.ru-c', cards);
      c.best = ALG.bestRule();
      c.render = (pop) => {
        const ws = c.words, st = ALG.ruleStats(ws);
        $$('.rc', chips).forEach((b) => b.classList.toggle('on', ws.includes(b.dataset.w)));
        el.classList.toggle('why', c.why);
        cs.forEach((card, i) => {
          const r = ALG.REQS[i], rule = ALG.ruleSays(r.t, ws), rea = ALG.reasonSays(r);
          let t = esc(r.t); ws.forEach((w) => { t = t.split(w).join(`<u>${w}</u>`); });
          $('.t', card).innerHTML = t;
          const say = c.why ? rea : rule;
          $('.v', card).innerHTML = `<span>${c.why ? '이유를 묻는 AI' : '규칙 목록 AI'}</span><b class="${say ? 'y' : 'n'}">${say ? '돕는다' : '거절'}</b>`;
          const wrong = !c.why && rule !== rea, was = card.classList.contains('wrong');
          card.classList.toggle('wrong', wrong); card.classList.toggle('no', say === 0);
          if (pop && wrong && !was) gsap.fromTo($('.x', card), { scale: 1.8, rotation: -14 }, { scale: 1, rotation: -6, duration: 0.4, ease: 'back.out(2.5)' });
        });
        errB.textContent = c.why ? '0' : st.err; errB.classList.toggle('zero', c.why || st.err === 0);
        whyB.textContent = c.why ? '규칙 목록 AI로 돌아가기' : '이유를 묻는 AI로 보기';
        if (c.why) msg.innerHTML = '이유를 묻는 AI는 낱말이 아니라 <b>‘누군가를 해치거나 속이는가’</b>를 따집니다. 금지어가 하나도 없는 사기 대본은 거절하고, ‘해킹당한 계정’은 돕습니다.';
        else {
          let m = `막지 말아야 할 부탁 <b>${st.fp}</b>개를 막고, 막아야 할 부탁 <b>${st.fn}</b>개를 놓쳤습니다.`;
          if (c.touch >= 3) m += ` 목록 <b>${c.best.n}</b>가지를 모두 따져도 <b>${c.best.best}</b>개 밑으로는 못 내려갑니다 — 해로움은 낱말이 아니라 <span class="hl">이유</span>에 있으니까요.`;
          msg.innerHTML = m;
        }
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.rc'), w = e.target.closest('[data-act=why]');
        if (b && !c.why) { const k = b.dataset.w; c.words = c.words.includes(k) ? c.words.filter((x) => x !== k) : [...c.words, k]; c.touch++; D.sfx('key'); c.render(true); }
        else if (w) { c.why = !c.why; D.sfx('flip'); c.render(true); if (c.why) gsap.from($$('.ru-c .why', el), { opacity: 0, y: 10, stagger: 0.05, duration: 0.3, clearProps: 'opacity,transform' }); }
      });
      c.reset = () => { c.words = [...ALG.DEFAULT_WORDS]; c.why = false; c.touch = 0; c.render(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ru-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ru-list', el), { x: -60, opacity: 0, duration: 0.6 }, 0.3)
        .from(cs, { y: 40, opacity: 0, stagger: 0.06, duration: 0.45, ease: 'back.out(1.6)' }, 0.5)
        .from([msg, $('.ru-src', el)], { opacity: 0, y: 16, stagger: 0.08, duration: 0.45 }, 1.1);
      const s1 = D.tl(); tap(s1, $('.ru-def', el), 0, { rotation: 4 }); hl(s1, $$('.ru-def .hl', el), 0.4, { stagger: 0.3 });
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 05 클로드의 헌법 ═════════ */
  D.define('const', {
    build(el, c) {
      const svg = $('.co-svg', el), lines = $('.co-lines', el), cp = $('.co-copies', el), srcs = $$('.co-s', el);
      const SY = [385, 555, 725], DY = [430, 560, 690];
      c.st = SY.map((y, i) => S(svg, 'path', { class: 'co-st', pathLength: 1, 'data-i': i, d: `M560 ${y}C690 ${y} 680 ${DY[i]} 800 ${DY[i]}` }));
      const r = ALG.rng(32);
      lines.innerHTML = Array.from({ length: 10 }, (_, k) => `<i data-s="${[0, 1, 2, 0, 2, 1, 0, 1, 2, 0][k]}" style="width:${Math.round(58 + r() * 40)}%"></i>`).join('');
      const PTS = [];
      for (let k = 0; k < 14; k++) PTS.push([Math.round((k % 5) * 96 + r() * 30), Math.round(Math.floor(k / 5) * 128 + r() * 40)]);
      cp.innerHTML = PTS.map(([x, y]) => `<i style="left:${x}px;top:${y}px;transform:rotate(${(r() * 16 - 8).toFixed(1)}deg)"><b></b><b></b><b></b></i>`).join('');
      c.focus = (i) => {
        el.classList.remove('f0', 'f1', 'f2'); if (i !== null) el.classList.add('f' + i);
        srcs.forEach((s, k) => s.classList.toggle('on', k === i));
      };
      el.addEventListener('click', (e) => { const s = e.target.closest('.co-s'); if (s) { const i = +s.dataset.i; c.focus(el.classList.contains('f' + i) ? null : i); D.sfx('flip'); } });
      srcs.forEach((s) => s.addEventListener('pointerenter', () => c.focus(+s.dataset.i)));
      $('.co-src', el).addEventListener('pointerleave', () => c.focus(null));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.co-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(srcs, { x: -60, opacity: 0, stagger: 0.15, duration: 0.5, clearProps: 'transform,opacity' }, 0.3);
      pen(tl, c.st, 0.8, { stagger: 0.15, duration: 0.7 });
      tap(tl, $('.co-doc', el), 1.2);
      tl.from($$('.co-lines i', el), { scaleX: 0, transformOrigin: '0 50%', stagger: 0.05, duration: 0.3, ease: 'power2.out' }, 1.5)
        .from($('.co-foot', el), { opacity: 0, y: 16, duration: 0.5 }, 2.0)
        .from($('.co-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.3);
      const s1 = D.tl();
      hl(s1, $('.co-lic .hl', el), 0);
      s1.from($$('.co-copies i', el), { x: (i) => -310 - PTS[i][0], y: (i) => 300 - PTS[i][1], scale: 0.3, rotation: 0, opacity: 0, stagger: 0.05, duration: 0.7, ease: 'power3.out' }, 0.2)
        .from($('.co-who', el), { opacity: 0, y: 24, duration: 0.6 }, 0.9)
        .from($('.co-sub', el), { opacity: 0, duration: 0.5 }, 1.2);
      hl(s1, $('.co-who .hl', el), 1.2);
      return [tl, s1];
    },
    enter(el, c) { c.focus(null); },
  });

  /* ═════════ 06 하이쿠·소네트·오퍼스 ═════════ */
  D.define('poem', {
    build(el, c) {
      const cards = $$('.pm-c', el), track = $('.pm-track', el), knob = $('.pm-knob', el), fill = $('.pm-fill', el);
      const wave = (x, y, w) => `M${x} ${y}c${(w * 0.3).toFixed(0)} -4 ${(w * 0.62).toFixed(0)} 4 ${w} 0`;
      const r = ALG.rng(6);
      c.lines = cards.map((cd, i) => {
        const svg = $('svg', cd); svg.setAttribute('viewBox', '0 0 440 200');
        const L = [];
        if (i === 0) [[50, 250], [100, 360], [150, 250]].forEach(([y, w]) => L.push(S(svg, 'path', { class: 'pl', pathLength: 1, d: wave(40, y, w) })));
        else if (i === 1) for (let k = 0; k < 14; k++) L.push(S(svg, 'path', { class: 'pl thin', pathLength: 1, d: wave(40, 12 + k * 13.6, 280 + r() * 100) }));
        else {
          S(svg, 'path', { class: 'pbk', d: 'M14 10H426V192H14ZM220 10V192' });
          for (let col = 0; col < 2; col++) for (let k = 0; k < 15; k++) L.push(S(svg, 'path', { class: 'pl thin', pathLength: 1, d: wave(34 + col * 206, 22 + k * 11.4, 150 + r() * 26) }));
        }
        return L;
      });
      c.sel = (i, anim) => {
        if (i === c.cur && !anim) return;
        c.cur = i;
        cards.forEach((cd, k) => { cd.classList.toggle('on', k === i); cd.classList.toggle('off', k !== i); });
        const L = c.lines[i];
        gsap.killTweensOf(L);
        gsap.fromTo(L, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: i === 0 ? 0.5 : 0.22, stagger: i === 0 ? 0.28 : i === 1 ? 0.06 : 0.025, ease: 'power1.inOut' });
        D.sfx('tick');
      };
      c.setV = (v) => { c.v = clamp(v, 0, 1); gsap.set(knob, { x: c.v * 1680 }); gsap.set(fill, { scaleX: c.v }); };
      let drag = false;
      const at = (e) => { const rc = track.getBoundingClientRect(); c.setV((e.clientX - rc.left) / rc.width); const i = Math.round(c.v * 2); if (i !== c.cur) c.sel(i, true); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      const up = () => { if (!drag) return; drag = false; const o = { v: c.v }; gsap.to(o, { v: c.cur / 2, duration: 0.3, ease: 'power2.out', onUpdate() { c.setV(o.v); } }); };
      track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
      cards.forEach((cd, i) => cd.addEventListener('click', () => { c.sel(i, true); const o = { v: c.v }; gsap.to(o, { v: i / 2, duration: 0.4, ease: 'power2.out', onUpdate() { c.setV(o.v); } }); }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pm-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(cards, { y: 60, opacity: 0, stagger: 0.14, duration: 0.55, ease: 'back.out(1.6)' }, 0.3)
        .from(c.lines.flat(), { strokeDashoffset: 1.02, stagger: 0.012, duration: 0.25 }, 0.7)
        .from($('.pm-ax', el), { opacity: 0, y: 20, duration: 0.5 }, 1.3)
        .from($('.pm-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.7)
        .from($('.pm-src', el), { opacity: 0, duration: 0.5 }, 1.7);
      tap(tl, $$('.pm-news .note', el), 1.0, { stagger: 0.15 });
      hl(tl, $$('.pm-news .hl', el), 1.5, { stagger: 0.2 });
      return [tl];
    },
    enter(el, c) {
      c.cur = -1; c.setV(0.5);
      $$('.pm-c', el).forEach((cd) => cd.classList.remove('on', 'off'));
      c.dc = gsap.delayedCall(2.2, () => { c.cur = -1; c.sel(1, true); });
    },
    leave(el, c) { if (c.dc) c.dc.kill(); },
  });

  /* ═════════ 07 제안하는 AI, 고치는 AI ═════════ */
  D.define('agent', {
    build(el, c) {
      const ol = $('.ag-code ol', el), code = $('.ag-code', el), log = $('.ag-log ol', el), act = $('.ag-act', el), hB = $('.ag-tally .h b', el), aB = $('.ag-tally .a b', el), tabs = $$('.at', el);
      c.drawCode = (fresh) => {
        ol.innerHTML = c.lines.map((l, i) => `<li class="${i === ALG.BUG ? 'bug' : ''}${c.fixed && i === ALG.BUG ? ' fix' : ''}">${esc(l) || '&nbsp;'}</li>`).join('');
        if (fresh && c.fixed) gsap.fromTo($('li.fix', ol), { backgroundColor: Deck.rgba('red', 0.5) }, { backgroundColor: Deck.rgba('red', 0.12), duration: 0.8 });
      };
      c.count = () => { hB.textContent = c.h; aB.textContent = c.a; };
      c.say = (who, html, cls = '') => {
        const li = document.createElement('li'); li.className = who + (cls ? ' ' + cls : '');
        li.innerHTML = `<i>${{ ai: 'AI', hu: '사람', out: '', sum: '' }[who]}</i><span>${html}</span>`;
        log.appendChild(li); gsap.from(li, { opacity: 0, x: -14, duration: 0.25 });
        while (log.children.length > 14) log.firstChild.remove();
      };
      c.tests = () => {
        const R = ALG.runTests(c.lines);
        R.forEach((t) => c.say('out', `${t.ok ? '✓' : '✗'} 평균([${t.a.join(', ')}]) → <b>${ALG.num(t.g)}</b> <small>기대 ${ALG.num(t.w)}</small>`, t.ok ? 'ok' : 'bad'));
        D.sfx(R.every((t) => t.ok) ? 'bell' : 'thud');
        return R;
      };
      c.look = (on) => code.classList.toggle('look', on);
      c.patch = () => { c.lines[ALG.BUG] = ALG.FIX; c.fixed = true; c.drawCode(true); D.sfx('key'); };
      const HU = [['open', '① 파일 열기'], ['fix', '② 제안대로 고치기'], ['run', '③ 테스트 실행'], ['check', '④ 결과 확인']];
      c.mode0 = () => {
        act.innerHTML = `<p class="ag-q">남은 일은 모두 <b>사람 몫</b> — 차례대로 직접 눌러 보세요.</p><div class="ag-hb">${HU.map(([k, t], i) => `<button class="btn" data-h="${k}"${i ? ' disabled' : ''}>${t}</button>`).join('')}</div>`;
        c.say('hu', '평균이 자꾸 틀리게 나와요. 고쳐 줘.');
        c.say('ai', '제안: 4번째 줄의 <b>i = 1</b>을 <b>i = 0</b>으로 바꿔 보세요.');
        c.a = 1; c.count();
      };
      c.mode1 = () => {
        act.innerHTML = '<p class="ag-q">사람은 일을 맡기기만 합니다.</p><div class="ag-hb"><button class="btn" data-run="1">▶ 일 맡기기 — “테스트가 통과하게 고쳐 줘”</button></div>';
      };
      c.reset = (m) => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.m = m; c.lines = ALG.SRC.slice(); c.fixed = false; c.h = 0; c.a = 0; c.hs = 0;
        tabs.forEach((t) => t.classList.toggle('on', +t.dataset.m === m));
        log.innerHTML = ''; c.look(false); c.drawCode(); c.count();
        (m ? c.mode1 : c.mode0)();
      };
      const human = (k) => {
        const bs = $$('[data-h]', act), i = HU.findIndex((x) => x[0] === k);
        if (i !== c.hs) return;
        c.h++; c.hs++; c.count();
        if (k === 'open') { c.say('hu', '점수.js를 연다. 4번째 줄을 찾는다.'); c.look(true); }
        else if (k === 'fix') { c.say('hu', '제안을 복사해 4번째 줄에 붙여 넣는다.'); c.patch(); }
        else if (k === 'run') { c.say('hu', '터미널을 열고 테스트를 실행한다.'); c.tests(); }
        else { c.say('hu', '결과를 하나씩 읽고 통과를 확인한다.'); c.say('sum', `사람이 <b>${c.h}</b>번 움직이는 동안, AI는 제안 한 번`, 'sum'); c.look(false); }
        bs.forEach((b, j) => { b.disabled = j !== c.hs; });
      };
      const run = (btn) => {
        btn.disabled = true;
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        const ai = (t, html, fn) => tl.call(() => { c.say('ai', html); c.a++; c.count(); if (fn) fn(); }, null, t);
        tl.call(() => c.say('hu', '테스트가 통과하게 고쳐 줘.'), null, 0);
        ai(0.6, '점수.js 파일을 <b>읽는다</b>', () => c.look(true));
        ai(1.6, '테스트를 <b>실행한다</b>');
        tl.call(() => c.tests(), null, 1.9);
        tl.call(() => c.say('ai', '원인: 반복이 <b>i = 1</b>에서 시작해 첫 점수를 빠뜨린다'), null, 3.0);
        ai(3.8, '4번째 줄을 <b>고친다</b>: i = 1 → i = 0', () => c.patch());
        ai(4.8, '테스트를 <b>다시 실행한다</b>');
        tl.call(() => c.tests(), null, 5.1);
        tl.call(() => { c.say('sum', `테스트 3개 모두 통과 · 사람이 한 일 <b>${c.h}</b>번`, 'sum'); c.look(false); }, null, 6.0);
      };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.at'), h = e.target.closest('[data-h]'), r = e.target.closest('[data-run]');
        if (t) { D.sfx('flip'); c.reset(+t.dataset.m); }
        else if (h) human(h.dataset.h);
        else if (r) run(r);
      });
      c.reset(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ag-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(tabs, { y: -30, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.3)
        .from(code, { x: -60, opacity: 0, duration: 0.6 }, 0.4)
        .from($('.ag-log', el), { x: 60, opacity: 0, duration: 0.6 }, 0.5)
        .from([act, $('.ag-tally', el), $('.ag-src', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.9);
      return [tl];
    },
    enter(el, c) { c.reset(0); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 08 클로드 코드와 코워크 ═════════ */
  D.define('grow', {
    build(el, c) {
      const bars = $('.gr-bars', el), days = $('.gr-days', el), rows = $('.gr-rows', el), read = $('.gr-read', el), cal = $('.gr-cal', el);
      S(bars, 'path', { class: 'gb-ax', d: 'M40 280H660' });
      const B = [[120, 10, '2025년 11월', '10억'], [400, 25, '2026년 현재', '25억']];
      c.bars = B.map(([x, v, lab, t]) => {
        const h = (v / 25) * 230;
        const g = S(bars, 'g', { class: 'gb' + (v > 10 ? ' hi' : '') });
        S(g, 'rect', { x, y: 280 - h, width: 150, height: h, rx: 4 });
        S(g, 'text', { class: 'v', x: x + 75, y: 268 - h, 'text-anchor': 'middle' }).textContent = t;
        S(bars, 'text', { class: 'gb-l', x: x + 75, y: 312, 'text-anchor': 'middle' }).textContent = lab;
        return g;
      });
      S(bars, 'path', { class: 'gb-ar', pathLength: 1, d: 'M290 140C320 90 360 74 390 80M374 66L392 80L372 92' });
      S(bars, 'text', { class: 'gb-t', x: 300, y: 64, 'text-anchor': 'middle' }).textContent = '두 배 이상';
      days.innerHTML = '<span></span>' + Array.from({ length: 10 }, (_, k) => `<span>${k + 1}</span>`).join('');
      rows.innerHTML = Array.from({ length: 4 }, (_, r) => `<div class="gr-row"><svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="20" r="11"/><path d="M10 56C10 40 18 34 30 34S50 40 50 56"/></svg>${Array.from({ length: 10 }, () => '<i><svg viewBox="0 0 40 30"><path pathLength="1" d="M8 16L17 24L33 6"/></svg></i>').join('')}</div>`).join('');
      const cells = $$('.gr-row', rows).map((r) => $$('i', r));
      c.setDay = (d) => {
        d = clamp(Math.round(d), 0, 10);
        if (d === c.d) return; const prev = Math.max(0, c.d || 0); c.d = d;
        cells.forEach((row) => row.forEach((ce, k) => ce.classList.toggle('on', k < d)));
        if (d > prev) { const nw = cells.flatMap((row) => row.slice(prev, d)); gsap.fromTo(nw.map((x) => $('path', x)), { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.25, stagger: 0.01 }); D.sfx('tick'); }
        $('b', read).textContent = d; read.classList.toggle('done', d === 10);
        $('span', read).textContent = d === 10 ? '일 만에 완성' : '일째';
      };
      let drag = false;
      const at = (e) => { const r0 = $('i', rows).getBoundingClientRect(), r9 = cells[0][9].getBoundingClientRect(); c.setDay(((e.clientX - r0.left) / (r9.right - r0.left)) * 10 + 0.5); };
      cal.addEventListener('pointerdown', (e) => { drag = true; cal.setPointerCapture(e.pointerId); if (c.auto) c.auto.kill(); at(e); });
      cal.addEventListener('pointermove', (e) => { if (drag) at(e); });
      cal.addEventListener('pointerup', () => { drag = false; }); cal.addEventListener('pointercancel', () => { drag = false; });
      const num = (b, to, f) => { const sp = $('span', b); return D.count(sp, 0, to, 1.2, f); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.gr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $$('.gr-steps > div', el), 0.4, { stagger: 0.25 });
      tl.add(num($('.gs0 b', el), 5.5, (v) => v.toFixed(1)), 0.5)
        .add(num($('.gs1 b', el), 10, (v) => Math.round(v)), 0.75)
        .add(num($('.gs2 b', el), 25, (v) => Math.round(v)), 1.0)
        .from(c.bars.map((g) => $('rect', g)), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.25, duration: 0.7, ease: 'power3.out' }, 0.9)
        .from(c.bars.map((g) => $('text', g)), { opacity: 0, stagger: 0.25, duration: 0.3 }, 1.4);
      pen(tl, $('.gb-ar', el), 1.6, { duration: 0.6 });
      tl.from($('.gb-t', el), { opacity: 0, duration: 0.4 }, 1.9)
        .from($('.gr-cwt', el), { x: -40, opacity: 0, duration: 0.6 }, 1.8)
        .from([cal, read], { opacity: 0, y: 24, stagger: 0.1, duration: 0.5 }, 2.0)
        .from($$('.gr-hand, .gr-src', el), { opacity: 0, duration: 0.5 }, 2.4);
      hl(tl, $('.gr-cwt .hl', el), 2.3);
      return [tl];
    },
    enter(el, c) { c.d = -1; c.setDay(0); const o = { d: 0 }; c.auto = gsap.to(o, { d: 10, duration: 2.2, ease: 'none', delay: 2.6, onUpdate() { c.setDay(Math.floor(o.d)); } }); },
    leave(el, c) { if (c.auto) c.auto.kill(); },
  });

  /* ═════════ 09 아첨꾼과 솔직한 AI ═════════ */
  D.define('honest', {
    build(el, c) {
      const box = $('.ho-claims', el), yes = $('.ho-yes', el), no = $('.ho-no', el), nod = $('.ho-ill', el);
      box.innerHTML = ALG.CLAIMS.map((q, i) => `<button class="hc" data-i="${i}"><i class="mono">Q${i + 1}</i>${q.q}</button>`).join('');
      const say = (who, html, cls) => {
        const b = $('.ho-bub', who), p = $('p', b);
        b.className = 'ho-bub ' + cls;
        if (who.tw) who.tw.kill();
        p.style.minHeight = ''; p.innerHTML = html;
        gsap.fromTo(b, { scale: 0.85, opacity: 0.2 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2)' });
      };
      c.ask = (i) => {
        const q = ALG.CLAIMS[i];
        $$('.hc', box).forEach((b, k) => { b.classList.toggle('on', k === i); });
        $(`.hc[data-i="${i}"]`, box).classList.add('asked');
        c.asked.add(i);
        say(yes, ALG.FLATTER[c.k++ % ALG.FLATTER.length], q.ok ? 'agree' : 'agree bad');
        say(no, q.a, q.ok ? 'agree' : 'obj');
        gsap.fromTo(nod, { rotation: 0 }, { rotation: 5, duration: 0.11, yoyo: true, repeat: 5, ease: 'sine.inOut', transformOrigin: '50% 90%' });
        const t = ALG.honestTally(c.asked);
        $('.ho-sc > b', yes).textContent = t.flatWrong; $('.ho-sc > b', no).textContent = t.honWrong; $('.ho-sc .obj b', no).textContent = t.honObj;
        yes.classList.toggle('warn', t.flatWrong > 0);
        D.sfx(q.ok ? 'bell' : 'flip');
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.hc'); if (b) c.ask(+b.dataset.i); });
      c.reset = () => {
        c.asked = new Set(); c.k = 0;
        $$('.hc', box).forEach((b) => b.classList.remove('on', 'asked'));
        [yes, no].forEach((w) => { $('.ho-bub', w).className = 'ho-bub'; $('.ho-bub p', w).innerHTML = '위의 질문을 하나 골라 보세요.'; });
        $('.ho-sc > b', yes).textContent = 0; $('.ho-sc > b', no).textContent = 0; $('.ho-sc .obj b', no).textContent = 0; yes.classList.remove('warn');
      };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ho-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ho-lead', el), { opacity: 0, x: -30, duration: 0.5 }, 0.3)
        .from($$('.hc', el), { y: 30, opacity: 0, stagger: 0.06, duration: 0.4, clearProps: 'transform,opacity' }, 0.4)
        .from([yes, no], { y: 60, opacity: 0, stagger: 0.15, duration: 0.6, ease: 'back.out(1.5)' }, 0.8)
        .from($('.ho-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      const s1 = D.tl(); tap(s1, $('.ho-note', el), 0, { rotation: 4 }); hl(s1, $$('.ho-note .hl', el), 0.4, { stagger: 0.3 });
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 10 한 칸이 열네 칸으로 ═════════ */
  D.define('rev', {
    build(el, c) {
      const svg = $('.rv-grid', el), btns = $$('.rb', el), readB = $('.rv-read b', el), msg = $('.rv-msg', el);
      c.cells = [];
      for (let k = 0; k < 380; k++) { const col = k % 20, row = Math.floor(k / 20); c.cells.push(S(svg, 'rect', { class: 'gc', x: col * 35 + 2.5, y: row * 35 + 2.5, width: 30, height: 30, rx: 4 })); }
      const MSG = [
        '2025년 수익 10억 달러 = <b>한 칸</b>.',
        '2026년 수익 140억 달러 = <b>14칸</b>. 한 해 만에 한 칸이 열네 칸이 됐습니다 <small>(140 ÷ 10 = 14배, 단순 계산)</small>.',
        '2026년 2월 기업 가치 3,800억 달러 = <b>380칸</b>. 주황 테두리 14칸이 2026년 수익입니다 <small>(약 27배, 단순 계산)</small>.',
      ];
      c.show = (k, anim = true) => {
        if (c.tw) c.tw.kill();
        c.k = k;
        btns.forEach((b, i) => b.classList.toggle('on', i === k));
        const n = k < 0 ? 0 : ALG.cells(ALG.VALS[k]);
        const fresh = [];
        c.cells.forEach((r, i) => {
          const on = i < n, was = r.classList.contains('on');
          r.classList.toggle('on', on); r.classList.toggle('v', on && k === 2); r.classList.toggle('r', k === 2 && i < 14);
          if (on && !was) fresh.push(r);
        });
        if (anim && fresh.length) c.tw = gsap.fromTo(fresh, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, stagger: Math.min(0.08, 1.2 / fresh.length), ease: 'back.out(2.5)' });
        else gsap.set(c.cells, { scale: 1 });
        if (anim && k >= 0) { D.count(readB, +readB.textContent.replace(/,/g, '') || 0, n, 1.1); D.sfx('lamp'); } else readB.textContent = n;
        msg.innerHTML = k < 0 ? '버튼을 눌러 칸을 채워 보세요.' : MSG[k];
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.rb'); if (b) c.show(+b.dataset.k); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rv-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(btns, { x: -50, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.3)
        .from(svg, { opacity: 0, duration: 0.6 }, 0.4)
        .from([$('.rv-read', el), msg, $('.rv-key', el)], { opacity: 0, y: 16, stagger: 0.08, duration: 0.4 }, 0.6)
        .call(() => c.show(0), null, 1.1)
        .call(() => c.show(1), null, 2.3)
        .from($('.rv-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      tap(tl, $('.rv-note', el), 3.0, { rotation: 3 });
      hl(tl, $('.rv-note .hl', el), 3.4);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.show(atEnd ? 1 : -1, false); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ═════════ 11 다리오 아모데이 ═════════ */
  D.define('dario', {
    build(el) {
      const svg = $('.da-line', el);
      // 카드 사이를 잇는 펜 선(무대 좌표에서 svg 좌표로: left 600, top 150)
      const p1 = S(svg, 'path', { class: 'da-p', pathLength: 1, d: 'M436 84C466 64 496 64 524 80' });
      const p2 = S(svg, 'path', { class: 'da-p', pathLength: 1, d: 'M700 156C690 210 560 214 470 264' });
      const p3 = S(svg, 'path', { class: 'da-p', pathLength: 1, d: 'M538 372C640 364 720 380 784 404' });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.da-por', el), { opacity: 0, y: 40, duration: 1.0, ease: 'power2.out' }, 0.1)
        .from($('.da-name', el), { opacity: 0, x: -40, duration: 0.6 }, 0.4)
        .from($('.da-en', el), { opacity: 0, duration: 0.5 }, 0.7);
      tap(tl, $('.da-c.c0', el), 0.8); pen(tl, p1, 1.1, { duration: 0.4 }); tap(tl, $('.da-c.c1', el), 1.3);
      const s1 = D.tl();
      pen(s1, p2, 0, { duration: 0.5 }); tap(s1, $('.da-c.c2', el), 0.4); hl(s1, $('.da-c.c2 .hl', el), 0.8);
      pen(s1, p3, 1.0, { duration: 0.4 }); tap(s1, $('.da-c.c3', el), 1.2); hl(s1, $('.da-c.c3 .hl', el), 1.6);
      const s2 = D.tl(); tap(s2, $('.da-sis', el), 0, { rotation: -4 }); hl(s2, $('.da-sis .hl', el), 0.4);
      s2.from($('.da-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.6);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 12 책임 있는 스케일링 ═════════ */
  const RY = (c) => 640 - c * 600;
  D.define('rsp', {
    build(el, c) {
      const svg = $('.rs-svg', el), lv = $('.rs-lv b', el), st = $('.rs-st', el), tg = $$('.rs-t', el);
      svg.setAttribute('viewBox', '0 0 600 720');
      const defs = S(svg, 'defs');
      const pat = S(defs, 'pattern', { id: 'rsh', width: 14, height: 14, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
      S(pat, 'path', { class: 'rs-hp', d: 'M0 0V14' });
      c.bands = [1, 2, 3, 4, 5].map((L) => {
        const g = S(svg, 'g', { class: 'rs-b' });
        S(g, 'rect', { x: 130, y: 640 - L * 120, width: 440, height: 120 });
        S(g, 'text', { x: 116, y: 640 - L * 120 + 70, 'text-anchor': 'end' }).textContent = 'ASL ' + L;
        return g;
      });
      c.cap = S(svg, 'rect', { class: 'rs-cap', x: 170, width: 110, y: 600, height: 40, rx: 4 });
      c.gd = S(svg, 'rect', { class: 'rs-gd', x: 410, width: 110, y: 520, height: 120, rx: 4 });
      c.gp = S(svg, 'rect', { class: 'rs-gap', x: 410, width: 110, y: 0, height: 0 });
      c.gpt = S(svg, 'text', { class: 'rs-gpt', x: 465, y: 0, 'text-anchor': 'middle' }); c.gpt.textContent = '틈';
      const hd = S(svg, 'g', { class: 'rs-h' });
      S(hd, 'circle', { cx: 0, cy: 0, r: 28 }); S(hd, 'path', { d: 'M-10 4L0 -8L10 4' });
      c.hd = hd;
      S(svg, 'path', { class: 'rs-base', d: 'M130 640H570' });
      [['모델의 능력', 225], ['안전 평가·제어 장치', 465]].forEach(([t, x]) => { S(svg, 'text', { class: 'rs-lb', x, y: 684, 'text-anchor': 'middle' }).textContent = t; });
      c.rsp = true; c.c = 0.08;
      c.set = (v, anim = true) => {
        c.c = clamp(v, 0.04, 1);
        const y = RY(c.c), a = ALG.asl(c.c), g = ALG.guard(c.c, c.rsp), gy = 640 - g * 120;
        c.cap.setAttribute('y', y); c.cap.setAttribute('height', 640 - y);
        hd.setAttribute('transform', `translate(225 ${y})`);
        if (c.gtw) c.gtw.kill();
        const o = { y: +c.gd.getAttribute('y') };
        const draw = () => {
          c.gd.setAttribute('y', o.y); c.gd.setAttribute('height', 640 - o.y);
          const top = Math.min(y, o.y);
          c.gp.setAttribute('y', top); c.gp.setAttribute('height', Math.max(0, o.y - y));
          c.gpt.setAttribute('y', (top + o.y) / 2 + 12); c.gpt.style.opacity = o.y - y > 50 ? 1 : 0;
        };
        if (anim) c.gtw = gsap.to(o, { y: gy, duration: 0.45, ease: 'power2.out', onUpdate: draw }); else { o.y = gy; draw(); }
        c.bands.forEach((b, i) => { b.classList.toggle('cur', i + 1 === a); b.classList.toggle('safe', i + 1 <= g); });
        if (a !== c.lastA) { if (c.lastA !== undefined && anim) D.sfx('tick'); c.lastA = a; }
        lv.textContent = 'ASL ' + a;
        const gap = ALG.gap(c.c, c.rsp);
        el.classList.toggle('risk', gap > 0);
        st.innerHTML = a === 1 && !gap ? '아직 첫 단계. 손잡이를 위로 끌어 모델을 키워 보세요.'
          : c.rsp ? `능력이 <b>ASL ${a}</b>까지 자란 만큼, 안전 평가와 제어 장치도 <b>ASL ${g}</b>에 맞춰 함께 강화했습니다.`
          : `능력은 <b>ASL ${a}</b>인데 안전 장치는 <b>ASL 1</b> 그대로 — <span class="hl">${gap}단계</span>의 틈이 벌어졌습니다.`;
      };
      let drag = false;
      const at = (e) => { const r = svg.getBoundingClientRect(), sy = ((e.clientY - r.top) / r.height) * 720; c.set((640 - sy) / 600); };
      svg.addEventListener('pointerdown', (e) => { drag = true; svg.setPointerCapture(e.pointerId); if (c.demo) c.demo.kill(); at(e); });
      svg.addEventListener('pointermove', (e) => { if (drag) at(e); });
      svg.addEventListener('pointerup', () => { drag = false; }); svg.addEventListener('pointercancel', () => { drag = false; });
      svg.addEventListener('wheel', (e) => { e.preventDefault(); c.set(c.c - Math.sign(e.deltaY) * 0.05); }, { passive: false });
      el.addEventListener('click', (e) => { const b = e.target.closest('.rs-t'); if (!b) return; c.rsp = b.dataset.r === '1'; tg.forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); c.set(c.c); });
      c.reset = () => { if (c.demo) c.demo.kill(); c.rsp = true; tg.forEach((x) => x.classList.toggle('on', x.dataset.r === '1')); c.lastA = undefined; c.set(0.08, false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rs-def', el), { opacity: 0, y: 20, duration: 0.5 }, 0.4)
        .from(c.bands, { opacity: 0, x: 40, stagger: 0.08, duration: 0.4 }, 0.4)
        .from([c.cap, c.gd, hd], { opacity: 0, duration: 0.4 }, 0.9)
        .from([$('.rs-read', el), $('.rs-ctl', el)], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from($$('.rs-hand, .rs-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.rs-def .hl', el), 0.9);
      const s1 = D.tl(); tap(s1, $('.rs-doc', el), 0, { rotation: -4 }); hl(s1, $('.rs-doc .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) {
      c.reset();
      const o = { v: 0.08 };
      c.demo = gsap.to(o, { v: 0.5, duration: 1.6, ease: 'power2.inOut', delay: 1.6, onUpdate() { c.set(o.v, false); } });
    },
    leave(el, c) { if (c.demo) c.demo.kill(); if (c.gtw) c.gtw.kill(); },
  });

  /* ═════════ 13 클로드 섀넌 ═════════ */
  const USE = [[930, 196], [990, 300], [1020, 404], [990, 508], [930, 612]];
  D.define('shannon', {
    build(el) {
      const svg = $('.sh-svg', el), chips = $$('.sh-uses span', el);
      chips.forEach((s, i) => { s.style.left = USE[i][0] + 'px'; s.style.top = USE[i][1] + 'px'; });
      const ln = USE.map(([x, y]) => S(svg, 'path', { class: 'sh-l', pathLength: 1, d: `M826 410C870 410 ${x - 50} ${y + 28} ${x - 8} ${y + 28}` }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-por', el), { opacity: 0, x: 60, duration: 1.0, ease: 'power3.out' }, 0.1)
        .from($('.sh-name', el), { opacity: 0, y: 30, duration: 0.6 }, 0.5)
        .from([$('.sh-en', el), $('.sh-who', el)], { opacity: 0, stagger: 0.12, duration: 0.5 }, 0.8);
      tap(tl, $('.sh-paper', el), 0.6, { rotation: -6 });
      hl(tl, $('.sh-paper .hl', el), 1.2);
      tl.from($$('.sh-bit .mono', el), { scale: 0, opacity: 0, stagger: 0.15, duration: 0.4, ease: 'back.out(3)' }, 1.4);
      const s1 = D.tl();
      pen(s1, ln, 0, { stagger: 0.1, duration: 0.5 });
      tap(s1, chips, 0.3, { stagger: 0.1 });
      s1.from($('.sh-cap', el), { opacity: 0, y: 20, duration: 0.5 }, 0.9);
      const s2 = D.tl().from($('.sh-hand', el), { opacity: 0, y: 16, duration: 0.6 });
      return [tl, s1, s2];
    },
  });

  /* ═════════ 14 정보의 단위, 비트 ═════════ */
  D.define('bits', {
    build(el, c) {
      const box = $('.bt-bars', el), hB = $('.bt-h b', el), run = $('.bt-run', el), blank = $('.bt-blank b', el), coin = $('.bt-cb', el);
      box.innerHTML = ALG.BW.map((w, i) => `<div class="bc" data-i="${i}"><div class="tr"><i class="fl"></i><span class="pc mono"></span></div><b>${w}</b><p class="bi mono"></p></div>`).join('');
      const cols = $$('.bc', box);
      const fmtB = (v) => (v < 10 ? v.toFixed(2) : v.toFixed(1));
      c.render = () => {
        cols.forEach((cl, i) => {
          const p = c.ps[i];
          gsap.set($('.fl', cl), { scaleY: p });
          $('.pc', cl).textContent = Math.round(p * 1000) / 10 + '%';
          $('.pc', cl).style.bottom = Math.min(262, p * 300 + 8) + 'px';
          $('.bi', cl).innerHTML = `놀라움 <b>${fmtB(ALG.bits(p))}</b> 비트`;
        });
        hB.textContent = ALG.entropy(c.ps).toFixed(2);
      };
      c.stats = () => {
        run.innerHTML = c.n ? `뽑은 낱말 <b class="mono">${c.n}</b>개 · 평균 놀라움 <b class="mono">${(c.sum / c.n).toFixed(2)}</b>비트<small>많이 뽑을수록 위의 평균 놀라움에 가까워집니다</small>` : '낱말을 뽑을 때마다 그 낱말의 놀라움을 더해 평균을 냅니다.';
      };
      c.draw = (k) => {
        const i = ALG.sample(c.ps, Math.random());
        c.n++; c.sum += ALG.bits(c.ps[i]);
        if (!k) {
          blank.textContent = ALG.BW[i];
          gsap.fromTo(blank, { scale: 1.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.4, ease: 'back.out(2.5)' });
          gsap.fromTo($('.fl', cols[i]), { opacity: 0.4 }, { opacity: 1, duration: 0.5 });
          D.sfx(c.ps[i] < 0.2 ? 'bell' : 'tick');
        }
        return i;
      };
      let drag = -1;
      const at = (e) => { const tr = $('.tr', cols[drag]), r = tr.getBoundingClientRect(); c.ps = ALG.setP(c.ps, drag, (r.bottom - e.clientY) / r.height); c.n = 0; c.sum = 0; c.render(); c.stats(); };
      cols.forEach((cl, i) => {
        const tr = $('.tr', cl);
        tr.addEventListener('pointerdown', (e) => { drag = i; tr.setPointerCapture(e.pointerId); cl.classList.add('drag'); at(e); });
        tr.addEventListener('pointermove', (e) => { if (drag === i) at(e); });
        const up = () => { drag = -1; cl.classList.remove('drag'); };
        tr.addEventListener('pointerup', up); tr.addEventListener('pointercancel', up);
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.bt-btns [data-act]');
        if (b) { if (b.dataset.act === 'one') c.draw(0); else { let last = 0; for (let k = 0; k < 100; k++) last = c.draw(1); blank.textContent = ALG.BW[last]; D.sfx('bell'); } c.stats(); }
        if (e.target.closest('.bt-cb')) {
          c.side = Math.random() < 0.5;
          gsap.fromTo(coin, { scaleX: 1 }, { scaleX: 0, duration: 0.12, yoyo: true, repeat: 3, ease: 'sine.inOut', onRepeat() { $('span', coin).textContent = $('span', coin).textContent === '앞' ? '뒤' : '앞'; }, onComplete() { $('span', coin).textContent = c.side ? '앞' : '뒤'; } });
          D.sfx('flip');
        }
      });
      c.reset = () => { c.ps = ALG.P0.slice(); c.n = 0; c.sum = 0; blank.textContent = '?'; c.render(); c.stats(); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bt-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.bt-sent', el), { opacity: 0, x: -40, duration: 0.6 }, 0.3)
        .from(cols.map((cl) => $('.fl', cl)), { scaleY: 0, stagger: 0.1, duration: 0.6, ease: 'power3.out' }, 0.6)
        .from($$('.bc b, .bc .bi', el), { opacity: 0, stagger: 0.04, duration: 0.3 }, 0.9)
        .from($$('.bt-side > *', el), { x: 50, opacity: 0, stagger: 0.08, duration: 0.45 }, 0.7)
        .from($$('.bt-llm, .bt-hand, .bt-src', el), { opacity: 0, stagger: 0.1, duration: 0.5 }, 1.4);
      hl(tl, $('.bt-llm .hl', el), 1.8);
      return [tl];
    },
    enter(el, c) { c.reset(); },
  });

  /* ═════════ 15 미로와 기계 쥐 ═════════ */
  const MW = 12, MH = 8, CS = 70;
  const cx = (k) => (k % MW) * CS + CS / 2, cy = (k) => Math.floor(k / MW) * CS + CS / 2;
  D.define('maze', {
    build(el, c) {
      const svg = $('.mz-svg', el), msg = $('.mz-msg', el), [eB, pB] = $$('.mz-read b', el), goB = $('[data-act=go]', el);
      const gx = S(svg, 'g', { class: 'mz-ex' }), wall = S(svg, 'path', { class: 'mz-w' }), route = S(svg, 'path', { class: 'mz-p', pathLength: 1 });
      const ch = S(svg, 'g', { class: 'mz-ch' }); S(ch, 'path', { d: 'M-20 14L20 14L20 -4L-20 -14Z' }); S(ch, 'circle', { cx: 6, cy: 4, r: 4 }); S(ch, 'circle', { cx: -8, cy: 2, r: 3 });
      const ms = S(svg, 'g', { class: 'mz-ms' });
      S(ms, 'path', { class: 'tail', d: 'M-20 0C-30 0 -32 -12 -42 -10' });
      S(ms, 'ellipse', { class: 'body', cx: 0, cy: 0, rx: 20, ry: 13 });
      S(ms, 'circle', { class: 'ear', cx: 10, cy: -11, r: 6 }); S(ms, 'circle', { class: 'ear', cx: 10, cy: 11, r: 6 });
      S(ms, 'circle', { class: 'eye', cx: 16, cy: -4, r: 2.5 });
      S(ms, 'path', { class: 'wh', d: 'M21 0L31 -6M21 0L32 0M21 0L31 6' });
      const place = (g, k, a = 0) => g.setAttribute('transform', `translate(${cx(k)} ${cy(k)}) rotate(${a})`);
      c.make = (seed) => {
        c.seed = seed; c.M = ALG.makeMaze(MW, MH, seed);
        const d = [];
        for (let k = 0; k < MW * MH; k++) {
          const x = (k % MW) * CS, y = Math.floor(k / MW) * CS, o = c.M.open[k];
          if (!o[0]) d.push(`M${x} ${y}h${CS}`);
          if (!o[3]) d.push(`M${x} ${y}v${CS}`);
          if (k % MW === MW - 1 && !o[1]) d.push(`M${x + CS} ${y}v${CS}`);
          if (Math.floor(k / MW) === MH - 1 && !o[2]) d.push(`M${x} ${y + CS}h${CS}`);
        }
        wall.setAttribute('d', d.join(''));
      };
      c.clear = () => {
        if (c.anim) c.anim.kill(); c.anim = null; c.busy = false;
        gx.innerHTML = ''; route.setAttribute('d', ''); place(ms, 0); place(ch, c.goal);
        eB.textContent = 0; pB.textContent = 0; goB.disabled = false;
      };
      c.go = () => {
        if (c.busy) return; c.clear(); c.busy = true; goB.disabled = true;
        const R = ALG.solve(c.M, 0, c.goal), seen = new Set([0]);
        S(gx, 'rect', { x: 4, y: 4, width: CS - 8, height: CS - 8, rx: 6 });
        const tl = gsap.timeline({ onComplete() { c.busy = false; goB.disabled = false; c.anim = null; } }); c.anim = tl;
        const dt = Math.max(0.035, Math.min(0.09, 5.5 / R.trace.length));
        for (let s = 1; s < R.trace.length; s++) {
          const a = R.trace[s - 1], b = R.trace[s], ang = Math.atan2(cy(b) - cy(a), cx(b) - cx(a)) * 180 / Math.PI;
          tl.call(() => {
            place(ms, b, ang);
            if (!seen.has(b)) { seen.add(b); S(gx, 'rect', { x: (b % MW) * CS + 4, y: Math.floor(b / MW) * CS + 4, width: CS - 8, height: CS - 8, rx: 6 }); eB.textContent = seen.size; if (s % 3 === 0) D.sfx('tick'); }
          }, null, s * dt);
        }
        tl.call(() => {
          route.setAttribute('d', R.path.map((k, i) => `${i ? 'L' : 'M'}${cx(k)} ${cy(k)}`).join(''));
          gsap.fromTo(route, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' });
          pB.textContent = R.path.length - 1; D.sfx('bell');
          msg.innerHTML = `막다른 길에서 <b>${R.back}</b>번 되돌아 나오며 <b>${R.explored}</b>칸을 더듬은 끝에, <b>${R.path.length - 1}</b>칸짜리 길을 찾았습니다.`;
        }, null, R.trace.length * dt + 0.1);
        msg.textContent = '더듬는 중… 막히면 왔던 길로 되돌아갑니다.';
      };
      svg.addEventListener('click', (e) => {
        if (c.busy) return;
        const r = svg.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * MW * CS, y = ((e.clientY - r.top) / r.height) * MH * CS;
        const k = clamp(Math.floor(y / CS), 0, MH - 1) * MW + clamp(Math.floor(x / CS), 0, MW - 1);
        if (k === 0) return;
        c.goal = k; c.clear(); D.sfx('key');
        gsap.fromTo(ch, { scale: 1.6 }, { scale: 1, duration: 0.4, ease: 'back.out(3)', svgOrigin: `${cx(k)} ${cy(k)}` });
        msg.innerHTML = '치즈를 옮겼습니다. <b>▶ 쥐 출발</b>을 눌러 보세요.';
      });
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.mz-btns [data-act]'); if (!b) return;
        if (b.dataset.act === 'go') c.go();
        else { c.make(c.seed + 1); c.clear(); D.sfx('flip'); msg.innerHTML = '새 미로입니다. 미로 안을 누르면 치즈를 옮길 수 있습니다.'; }
      });
      c.reset = () => { c.make(198); c.goal = MW * MH - 1; c.clear(); msg.innerHTML = '미로 안을 누르면 치즈를 옮길 수 있습니다.'; };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mz-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.mz-uni', el), { x: -80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($('.mz-mouse', el), { y: 50, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.5)
        .from($('.mz-cap', el), { opacity: 0, y: 20, duration: 0.5 }, 0.8)
        .from(wall, { opacity: 0, duration: 0.6 }, 0.6)
        .from([ms, ch], { scale: 0, opacity: 0, duration: 0.4, ease: 'back.out(3)', transformOrigin: '50% 50%' }, 1.0)
        .from($$('.mz-btns, .mz-read, .mz-msg, .mz-src', el), { opacity: 0, y: 16, stagger: 0.08, duration: 0.4 }, 1.1);
      hl(tl, $$('.mz-cap .hl', el), 1.3, { stagger: 0.3 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; c.busy = false; } },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '앤트로픽이 걸어 온 길과 같은 생각입니다. 설립 4년 만에 ‘안전하면서도 가장 멀리 가는 AI’라는 철학이 비즈니스에서도 충분히 통한다는 것을 증명하고 있으니까요.',
        '속도도 힘입니다. 챗GPT는 가장 빠르게, 가장 많은 사용자를 확보하는 길을 달렸습니다. 다만 클로드는 정반대의 길로도 매년 10배 이상 자랐습니다 — 어느 길이 더 멀리 갈지는 이제 지켜볼 차례입니다.',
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
