/* 5장 — 토큰과 파라미터의 비밀 · 슬라이드별 움직임과 조작 */
(() => {
  const D = Deck, { $, $$ } = D;
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.6 }, 0);
  const penLen = (p) => { const L = p.getTotalLength(); gsap.set(p, { strokeDasharray: L + 2 }); return L + 2; };

  /* ════════ 순수 로직(노드에서도 검증) ════════ */
  const enc = new TextEncoder();
  /** 조각 → 번호(시연용). 바이트·ASCII 한 글자는 0~255, 사전 조각은 256 이상 */
  const hid = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return 256 + (h % 49000); };
  const mkV = (list) => ({ set: new Set(list), max: Math.max(...list.map((s) => s.length)) });
  const EN_WORDS = ['Hello', 'hello', 'Hi', 'Token', 'token', 'ization', 'Chat', 'PT', 'the', 'The', 'and', 'is', 'I', 'ate', 'lunch', 'with', 'my', 'friend', 'today',
    'love', 'you', 'AI', 'cat', 'dog', 'name', 'world', 'good', 'very', 'was', 'it', 'this', 'that', 'what', 'how', 'are', 'do', 'we', 'in', 'on', 'of', 'to', 'for', 'book', 'day'];
  /** 영어로 학습된 AI의 가상 사전: 영어 낱말은 넉넉하고, 우리말 조각은 몇 개뿐(책의 예 ‘먹 · 었 · 습니다’는 들어 있다) */
  const VEN = mkV([...EN_WORDS, '안녕', '하세요', '먹', '었', '습니다', '이', '다', '는', '을', '를', '요', '가', '은', '하', '고', '에', '의']);
  /** 우리말에 최적화된 AI의 가상 사전(사전에 없는 한글은 한 글자 = 토큰 하나) */
  const VKO = mkV([...VEN.set, '오늘', '친구', '와', '점심', '먹었습니다', '내', '이름', '하늘', '이야', '이름이', '뭐', '였', '지', '날씨', '어때', '메뉴', '추천', '해', '줘',
    '주말', '하면', '좋을까', '반가워요', '무엇을', '도와', '드릴까요', '창밖을', '볼', '수는', '없지만', '산책하기', '좋은', '날이면', '좋겠네요', '따뜻한', '국밥', '한', '그릇',
    '어때요', '가까운', '공원을', '천천히', '걸어', '보세요', '님이라고', '하셨죠', '죄송해요', '기억나지', '않아요', '다시', '알려', '주시겠어요', '아직', '알려', '주지', '않으셨어요',
    '토큰', '파라', '미터', '비밀', '과', '고양이', '뭐', '하지']);
  /** 가장 긴 조각부터 사전에서 찾는 단순화한 토크나이저. 사전에 없는 글자는 ASCII면 한 글자, 그 밖은 UTF-8 바이트(또는 syl=true면 한글 한 글자) */
  function tokenize(text, V, syl) {
    const out = [], n = text.length;
    let i = 0;
    while (i < n) {
      const ch = text[i];
      if (/\s/.test(ch)) { i++; continue; }
      let hit = 0;
      for (let L = Math.min(V.max, n - i); L >= 1; L--) { const p = text.substr(i, L); if (!/\s/.test(p) && V.set.has(p)) { hit = L; break; } }
      if (hit) { const p = text.substr(i, hit); out.push({ t: p, k: 'v', id: hid(p), s: i, e: i + hit }); i += hit; continue; }
      const code = ch.charCodeAt(0);
      if (code < 128) out.push({ t: ch, k: 'c', id: code, s: i, e: i + 1 });
      else if (syl && code >= 0xac00 && code <= 0xd7a3) out.push({ t: ch, k: 'c', id: hid(ch), s: i, e: i + 1 });
      else { const by = enc.encode(ch); by.forEach((b, j) => out.push({ t: b.toString(16).toUpperCase().padStart(2, '0'), k: 'b', id: b, s: i, e: i + 1, bi: j, bn: by.length })); }
      i++;
    }
    return out;
  }

  /** BPE: 낱말들을 한 글자씩 쪼갠 뒤, 가장 자주 나란히 나오는 짝을 하나로 합친다(동률이면 먼저 나온 짝). 두 번 이상 나오는 짝이 없으면 멈춘다 */
  const bpeInit = (corpus) => corpus.split(' ').filter(Boolean).map((w) => [...w]);
  function bpeStep(words) {
    const cnt = new Map(), order = [];
    words.forEach((w) => { for (let i = 0; i < w.length - 1; i++) { const k = w[i] + '\u0000' + w[i + 1]; if (!cnt.has(k)) { cnt.set(k, 0); order.push(k); } cnt.set(k, cnt.get(k) + 1); } });
    let best = null, bc = 1;
    order.forEach((k) => { if (cnt.get(k) > bc) { bc = cnt.get(k); best = k; } });
    if (!best) return null;
    const [a, b] = best.split('\u0000');
    const out = words.map((w) => { const r = []; for (let i = 0; i < w.length; i++) { if (i < w.length - 1 && w[i] === a && w[i + 1] === b) { r.push(a + b); i++; } else r.push(w[i]); } return r; });
    return { a, b, count: bc, words: out };
  }
  const BPE_CORPUS = {
    en: 'the cat and the hat is in the hall this is the path and that is the end',
    ko: '먹었습니다 갔습니다 했습니다 왔습니다 갔어요 했어요 왔어요',
  };

  /** 연결 위의 숫자: 한 문장에 함께 나온 두 단어의 숫자는 커지고, 하나만 나오면 조금 작아진다 */
  const LK_NODES = ['고양이', '털', '야옹', '수력 발전'];
  const LK_EDGES = [[0, 1], [0, 2], [0, 3], [1, 2]];
  const LK_INIT = [0.34, 0.31, 0.37, 0.28];
  const LK_SENT = ['고양이 털이 소파에 잔뜩 묻었다', '고양이가 야옹 하고 운다', '털이 복슬복슬한 고양이가 야옹거린다', '댐에서 수력 발전으로 전기를 만든다',
    '수력 발전은 물의 힘을 이용한다', '고양이를 빗질하니 털이 한 움큼 빠졌다', '창밖에서 야옹 소리가 들렸다', '아침에 고양이가 밥을 달라고 야옹 했다'];
  const lkHas = (s) => LK_NODES.map((w) => s.includes(w));
  function lkRead(W, s) {
    const h = lkHas(s);
    LK_EDGES.forEach(([a, b], i) => {
      if (h[a] && h[b]) W[i] += 0.12 * (1 - W[i]);
      else if (h[a] || h[b]) W[i] -= 0.04 * W[i];
    });
    return h;
  }

  /** 나사(파라미터)로 소리 맞추기: 목표 소리 = 40개 사인파의 합. 나사 N개 = 앞쪽 N개 사인파의 세기 */
  const KN_H = 40, KN_S = 256;
  const KN_T = Array.from({ length: KN_H }, (_, i) => { const k = i + 1; return 0.62 * (2 / (Math.PI * k)) * (k % 2 ? 1 : -1); });
  const KN_SIN = Array.from({ length: KN_H }, (_, i) => Float64Array.from({ length: KN_S }, (_, j) => Math.sin(2 * Math.PI * (i + 1) * j / KN_S)));
  const knEval = (c, j) => { let v = 0; for (let k = 0; k < c.length; k++) v += c[k] * KN_SIN[k][j]; return v; };
  const KN_TS = Float64Array.from({ length: KN_S }, (_, j) => knEval(KN_T, j));
  const KN_TRMS = Math.sqrt(KN_TS.reduce((a, v) => a + v * v, 0) / KN_S);
  /** 잡음 = 목표와의 차이(RMS)를 목표 소리 크기에 대한 %로 */
  function knNoise(c) { let e = 0; for (let j = 0; j < KN_S; j++) { const d = KN_TS[j] - knEval(c, j); e += d * d; } return Math.sqrt(e / KN_S) / KN_TRMS * 100; }
  /** 경사 하강법 한 걸음: 평균제곱오차의 기울기를 따라 나사를 조금씩 돌린다 */
  function knStep(c, lr = 0.12) {
    const r = new Float64Array(KN_S);
    for (let j = 0; j < KN_S; j++) r[j] = KN_TS[j] - knEval(c, j);
    for (let k = 0; k < c.length; k++) { let g = 0; for (let j = 0; j < KN_S; j++) g += r[j] * KN_SIN[k][j]; c[k] += lr * 2 * g / KN_S; }
    return c;
  }

  D.ch05 = { tokenize, VEN, VKO, hid, bpeInit, bpeStep, BPE_CORPUS, LK_EDGES, LK_INIT, LK_SENT, lkRead, KN_T, knNoise, knStep };

  /* ════════ 공용: 토큰 타일 ════════ */
  const tileHTML = (t, num = true) => `<div class="tk k-${t.k}"><div class="in"><span class="f">${esc(t.t)}</span>${num ? `<span class="n mono">${t.id}</span>` : ''}</div></div>`;

  /* ───────── 01 표지 ───────── */
  D.define('cover', {
    build(el, c) {
      const sub = $('.cover-sub', el);
      sub.innerHTML = tokenize('토큰과 파라미터의 비밀', VKO, true).map((t) => tileHTML(t)).join('');
      c.tiles = $$('.in', sub);
      const ring = $('.ch-mark path', el), L = penLen(ring);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cover-ill', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .add(D.typed($('.cover-title', el), { dur: 1.9 }), 0.4)
        .from(ring, { strokeDashoffset: L, duration: 0.9, ease: 'power2.inOut' }, 0.8)
        .from($('.ch-mark span', el), { scale: 0, duration: 0.5, ease: 'back.out(2.4)' }, 1.3)
        .from($$('.tk', sub), { y: -60, autoAlpha: 0, rotation: () => gsap.utils.random(-12, 12), stagger: 0.08, duration: 0.5, ease: 'back.out(1.8)' }, 2.2)
        .from($('.cover-sub-cap', el), { opacity: 0 }, 2.8)
        .from($('.cover-note', el), { y: 60, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, 2.9);
      return [tl];
    },
    enter(el, c) { gsap.set(c.tiles, { rotationX: 0 }); },
    live(el, c) {
      const img = $('.cover-ill', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const tick = () => { qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02); };
      gsap.ticker.add(tick);
      let on = false, id;
      const flip = () => { on = !on; gsap.to(c.tiles, { rotationX: on ? 180 : 0, stagger: 0.07, duration: 0.55, ease: 'back.out(1.4)' }); id = setTimeout(flip, on ? 1800 : 4200); };
      id = setTimeout(flip, 4600);
      return () => { gsap.ticker.remove(tick); clearTimeout(id); gsap.set(c.tiles, { rotationX: 0 }); };
    },
  });

  /* ───────── 02 정확한 단위 ───────── */
  D.define('recipe', {
    build(el) {
      const strike = $('.rc-old path', el), L = penLen(strike), num = $('.rc-b', el);
      num.innerHTML = '<b>200</b><span>그램</span>';
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rc-old .hand', el), { x: -40, opacity: 0, duration: 0.6 }, 0.2)
        .from(strike, { strokeDashoffset: L, duration: 0.45, ease: 'power2.in' }, 0.9)
        .to($('.rc-old .hand', el), { opacity: 0.45, duration: 0.3 }, 1.3)
        .from($('.rc-a', el), { y: 50, opacity: 0 }, 1.3)
        .from($('.rc-or', el), { opacity: 0 }, 1.6)
        .from(num, { y: 50, opacity: 0 }, 1.7)
        .add(D.count($('b', num), 0, 200, 1.1, (v) => String(Math.round(v))), 1.7)
        .from($('.rc-ill', el), { x: 120, opacity: 0, duration: 1 }, 0.3)
        .from($('.rc-lead', el), { y: 30, opacity: 0 }, 2.3)
        .fromTo($('.rc-lead .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, ease: 'power2.inOut' }, 2.7);
      const s1 = D.tl()
        .from($$('.rc-q', el), { y: 140, autoAlpha: 0, rotation: (i) => (i ? 5 : -5), stagger: 0.18, duration: 0.6, ease: 'back.out(1.5)' }, 0)
        .from($$('.rc-ans', el), { scale: 0, transformOrigin: '0% 50%', stagger: 0.18, duration: 0.45, ease: 'back.out(2.4)' }, 0.5);
      return [tl, s1];
    },
  });

  /* ───────── 03 밥솥 광고 ───────── */
  D.define('ad', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ad-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.ad-ill', el), { scale: 0.85, opacity: 0, duration: 0.9, ease: 'back.out(1.4)' }, 0.3)
        .from($('.ad-1', el), { x: -120, rotation: -8, opacity: 0, ease: 'back.out(1.4)' }, 0.7)
        .from($('.ad-2', el), { x: 120, rotation: 8, opacity: 0, ease: 'back.out(1.4)' }, 1.0)
        .from($('.ad-hand', el), { opacity: 0, y: 20 }, 1.6);
      const s1 = D.tl()
        .fromTo($('.k1', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.5, ease: 'power2.inOut' }, 0)
        .fromTo($('.k2', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, ease: 'power2.inOut' }, 0.4)
        .to($('.ad-1', el), { opacity: 0.4, duration: 0.4 }, 0)
        .from($('.ad-foot', el), { y: 40, opacity: 0 }, 0.8);
      return [tl, s1];
    },
  });

  /* ───────── 04 조각과 번호 ───────── */
  D.define('pieces', {
    build(el) {
      const toks = tokenize('안녕하세요', VEN, false), tiles = $$('.pt', el), bits = $$('.pc-bits span', el);
      tiles.forEach((t, i) => { $('.b', t).textContent = toks[i].id; });
      bits.forEach((b, i) => { b.textContent = toks[i].id.toString(2).padStart(16, '0').replace(/(.{4})(?=.)/g, '$1 '); });
      const word = $('.pc-word', el), g1 = $('.g1', el), g2 = $('.g2', el), knife = $('.pc-knife', el), kp = $('path', knife), KL = penLen(kp);
      gsap.set(knife, { x: word.offsetLeft + g2.offsetLeft - 20 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pc-title', el), { y: 40, opacity: 0 }, 0.1)
        .from([g1, g2], { y: 80, opacity: 0, stagger: 0.15, duration: 0.7, ease: 'back.out(1.6)' }, 0.4);
      const s1 = D.tl()
        .fromTo(knife, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.01 }, 0)
        .from(kp, { strokeDashoffset: KL, duration: 0.35, ease: 'power2.in' }, 0)
        .to(knife, { autoAlpha: 0, duration: 0.25 }, 0.6)
        .to(g1, { x: -46, rotation: -3, '--bo': 1, duration: 0.5, ease: 'back.out(2)' }, 0.4)
        .to(g2, { x: 46, rotation: 2, '--bo': 1, duration: 0.5, ease: 'back.out(2)' }, 0.4)
        .from($('.l1', el), { x: -30, autoAlpha: 0 }, 0.6);
      const s2 = D.tl()
        .from(tiles, { y: -230, autoAlpha: 0, stagger: 0.12, duration: 0.6, ease: 'power3.out' }, 0)
        .to($$('.pt .f', el), { rotationX: -90, duration: 0.25, ease: 'power2.in', stagger: 0.12 }, 0.7)
        .from($$('.pt .b', el), { rotationX: 90, duration: 0.35, ease: 'back.out(2)', stagger: 0.12 }, 0.95)
        .from($('.l2', el), { x: -30, autoAlpha: 0 }, 0.8);
      const s3 = D.tl()
        .from(bits, { autoAlpha: 0, y: -60, stagger: 0.12, duration: 0.5 }, 0)
        .from($('.l3', el), { x: -30, autoAlpha: 0 }, 0.3)
        .from($('.pc-ill', el), { x: 140, autoAlpha: 0, duration: 0.8 }, 0.4)
        .from($('.pc-def', el), { y: 80, autoAlpha: 0, rotation: 3, ease: 'back.out(1.4)' }, 0.8)
        .fromTo($('.pc-def .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }, 1.3);
      return [tl, s1, s2, s3];
    },
    live(el) {
      const bits = $$('.pc-bits span', el), t0 = performance.now();
      const tick = () => { const t = (performance.now() - t0) / 1000; bits.forEach((b, i) => { b.style.translate = `0 ${Math.sin(t * 1.6 + i) * 3}px`; }); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ───────── 05 토큰 썰기 ───────── */
  D.define('slicer', {
    build(el, c) {
      const chips = $('.sl-chips', el), textEl = $('.sl-text', el), tilesEl = $('.sl-tiles', el), knife = $('.sl-knife', el), kp = $('path', knife), board = $('.sl-board', el);
      const nc = $('.nc', el), nt = $('.nt', el), msg = $('.sl-msg', el), input = $('input', el), form = $('.sl-form', el);
      const PRE = ['Hello', 'Tokenization', 'ChatGPT', '먹었습니다', '안녕하세요', '고양이'];
      chips.innerHTML = PRE.map((p) => `<button class="chip" data-t="${p}">${p}</button>`).join('');
      const KL = penLen(kp);
      const S = (c.S = { text: '', toks: [], phase: 'text' });
      c.anims = []; c.tm = null;
      const btn = (a) => $(`[data-act=${a}]`, el);
      const sync = () => { btn('cut').disabled = S.phase !== 'text'; btn('num').disabled = S.phase === 'num'; btn('join').disabled = S.phase === 'text'; };
      const killAll = () => { c.anims.forEach((a) => a.kill()); c.anims = []; clearTimeout(c.tm); };
      const finish = () => { c.anims.forEach((a) => a.progress(1)); c.anims = []; };
      const explain = () => {
        const tx = S.text, ts = S.toks, n = ts.length, nb = new Set(ts.filter((t) => t.k === 'b').map((t) => t.s)).size;
        const parts = ts.map((t) => (t.k === 'b' ? '▪' : esc(t.t))).join(' · ');
        if (tx === 'Tokenization') return '생소한 단어 ‘Tokenization’은 <b>Token · ization</b> 두 조각으로. (책의 예)';
        if (tx === 'ChatGPT') return '처음 보는 단어도 아는 조각으로 나눠 처리합니다: <b>Chat · G · PT</b>. (책의 예)';
        if (tx === '먹었습니다') return '낱말 하나가 <b>먹 · 었 · 습니다</b> 세 조각으로. 같은 내용에 영어보다 토큰을 더 씁니다. (책의 예)';
        if (n === 1) return `‘${esc(tx)}’ → 자주 쓰이는 말이라 <b>통째로 토큰 하나</b>.`;
        if (nb) return `사전에 없는 글자 <b>${nb}개</b>가 바이트 조각으로 잘게 쪼개졌습니다(한글 한 글자 = 3바이트). 모두 <b>${n}조각</b>.`;
        return `<b>${parts}</b> — 모두 ${n}조각.`;
      };
      const flipDelta = (tile, t, chs) => {
        const k = D.scale, a = chs[t.s].getBoundingClientRect(), b = chs[t.e - 1].getBoundingClientRect(), r = tile.getBoundingClientRect();
        const sx = t.bi !== undefined ? a.left + a.width * (t.bi + 0.5) / t.bn : (a.left + b.right) / 2;
        return { x: (sx - (r.left + r.width / 2)) / k, y: ((a.top + a.bottom) / 2 - (r.top + r.bottom) / 2) / k };
      };
      c.load = (text, auto) => {
        killAll();
        S.text = text; S.toks = tokenize(text, VEN, false); S.phase = 'text';
        let h = ''; for (let i = 0; i < text.length; i++) h += /\s/.test(text[i]) ? '<span class="ch sp">&nbsp;</span>' : `<span class="ch">${esc(text[i])}</span>`;
        textEl.innerHTML = h;
        textEl.style.fontSize = '150px';
        const w = textEl.scrollWidth; if (w > 1480) textEl.style.fontSize = Math.floor(150 * 1480 / w) + 'px';
        const n = S.toks.length;
        tilesEl.style.fontSize = (n <= 3 ? 110 : n <= 6 ? 90 : n <= 10 ? 74 : n <= 18 ? 54 : 40) + 'px';
        tilesEl.innerHTML = S.toks.map((t) => tileHTML(t)).join('');
        gsap.set($$('.tk', tilesEl), { autoAlpha: 0, x: 0, y: 0, scale: 1 });
        gsap.set(textEl, { autoAlpha: 1 }); gsap.set(knife, { autoAlpha: 0 });
        nc.textContent = text.replace(/\s/g, '').length; nt.textContent = '?';
        msg.innerHTML = '‘썰기’를 누르면 토큰 조각으로 썰립니다.';
        $$('.chip', chips).forEach((b) => b.classList.toggle('on', b.dataset.t === text));
        sync();
        if (auto) c.tm = setTimeout(c.cut, 300);
      };
      c.cut = () => {
        if (S.phase !== 'text') return;
        finish(); S.phase = 'cut'; sync();
        const k = D.scale, br = board.getBoundingClientRect(), chs = $$('.ch', textEl), tr = textEl.getBoundingClientRect();
        const cuts = [];
        S.toks.forEach((t, i) => {
          if (!i) return;
          const r = chs[t.s].getBoundingClientRect();
          if (t.bi) cuts.push((r.left - br.left + r.width * t.bi / t.bn) / k);
          else if (S.toks[i - 1].e === t.s) cuts.push((r.left - br.left) / k);
        });
        gsap.set(knife, { y: (tr.top - br.top) / k + (tr.height / k - 260) / 2 });
        const tl = gsap.timeline(), d = Math.min(0.24, 1.6 / Math.max(1, cuts.length));
        cuts.forEach((x, j) => {
          tl.set(knife, { x: x - 20, autoAlpha: 1 }, j * d)
            .fromTo(kp, { strokeDashoffset: KL }, { strokeDashoffset: 0, duration: d * 0.8, ease: 'power2.in', immediateRender: false }, j * d)
            .call(() => D.sfx('tick'), null, j * d + d * 0.7);
        });
        tl.set(knife, { autoAlpha: 0 }, cuts.length * d + 0.05);
        const at = cuts.length * d + 0.1, tiles = $$('.tk', tilesEl), st = Math.min(0.07, 0.9 / tiles.length);
        tiles.forEach((tile, i) => {
          const dl = flipDelta(tile, S.toks[i], chs);
          tl.fromTo(tile, { x: dl.x, y: dl.y, autoAlpha: 0, scale: 0.7 }, { x: 0, y: 0, autoAlpha: 1, scale: 1, duration: 0.6, ease: 'back.out(1.5)', immediateRender: false }, at + i * st);
        });
        tl.to(textEl, { autoAlpha: 0, duration: 0.25 }, at)
          .call(() => { nt.textContent = S.toks.length; msg.innerHTML = explain(); D.sfx('flip'); }, null, at + 0.3);
        c.anims.push(tl);
      };
      c.num = () => {
        if (S.phase === 'num') return;
        let delay = 0;
        if (S.phase === 'text') { c.cut(); const a = c.anims[c.anims.length - 1]; delay = a ? a.duration() : 0; }
        S.phase = 'num'; sync();
        const ins = $$('.in', tilesEl);
        const tl = gsap.timeline({ delay });
        tl.to(ins, { rotationX: 180, duration: 0.5, stagger: Math.min(0.06, 0.9 / ins.length), ease: 'back.out(1.4)' })
          .call(() => { msg.innerHTML = '조각마다 고유한 번호. 기계가 받아 보는 것은 결국 이 숫자들입니다. <small>번호는 이 시연의 가상 사전 기준</small>'; }, null, 0.2);
        c.anims.push(tl);
      };
      c.join = () => {
        if (S.phase === 'text') return;
        finish();
        const wasNum = S.phase === 'num'; S.phase = 'text'; sync();
        const tl = gsap.timeline(), tiles = $$('.tk', tilesEl), chs = $$('.ch', textEl), st = Math.min(0.05, 0.6 / tiles.length);
        if (wasNum) tl.to($$('.in', tilesEl), { rotationX: 0, duration: 0.4, stagger: st });
        const at = tl.duration();
        tiles.forEach((tile, i) => { const dl = flipDelta(tile, S.toks[i], chs); tl.to(tile, { x: dl.x, y: dl.y, scale: 0.7, autoAlpha: 0, duration: 0.5, ease: 'power3.in' }, at + i * st); });
        tl.to(textEl, { autoAlpha: 1, duration: 0.3 }, at + 0.35 + tiles.length * st)
          .call(() => { nt.textContent = '?'; msg.innerHTML = '번호를 다시 글자로 바꿔 이어 붙였습니다. 한 번 더 썰어 보세요.'; });
        c.anims.push(tl);
      };
      chips.addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) c.load(b.dataset.t, true); });
      form.addEventListener('submit', (e) => { e.preventDefault(); const v = input.value.trim(); if (v) { c.load(v, true); input.value = ''; input.blur(); } });
      el.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) c[b.dataset.act](); });
      c.load('Tokenization', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sl-title', el), { y: 40, opacity: 0 }, 0.1)
        .from($('.sl-bar', el), { y: 30, opacity: 0 }, 0.3)
        .from(board, { scaleY: 0, transformOrigin: '50% 0%', duration: 0.6, ease: 'power3.out' }, 0.4)
        .from([$('.sl-ctl', el), $('.sl-legend', el), $('.sl-foot', el)], { y: 30, opacity: 0, stagger: 0.1 }, 0.7);
      return [tl];
    },
    enter(el, c) { c.load('Tokenization', false); c.tm = setTimeout(c.cut, 1300); },
    leave(el, c) { c.anims.forEach((a) => a.kill()); c.anims = []; clearTimeout(c.tm); $('input', el).blur(); },
  });

  /* ───────── 06 토큰의 경제학 ───────── */
  D.define('cost', {
    build(el, c) {
      const SENT = { en: 'I ate lunch with my friend today', ko: '오늘 친구와 점심을 먹었습니다' };
      const rows = { en: $('.cs-row[data-l=en]', el), ko: $('.cs-row[data-l=ko]', el) }, out = $('.cs-out', el), MAX = 26;
      c.n = { en: 0, ko: 0 };
      const paint = (l, toks, anim) => {
        const r = rows[l], box = $('.cs-tiles', r), nEl = $('.cs-m b', r), bar = $('.bar i', r);
        box.innerHTML = toks.map((t) => tileHTML(t, false)).join('');
        if (anim) {
          gsap.from($$('.tk', box), { scale: 0.3, autoAlpha: 0, stagger: Math.min(0.04, 0.8 / toks.length), duration: 0.35, ease: 'back.out(2)' });
          D.count(nEl, c.n[l], toks.length, 0.7, fmt);
        } else nEl.textContent = toks.length;
        gsap.to(bar, { scaleX: toks.length / MAX, duration: anim ? 0.8 : 0, ease: 'power3.out' });
        c.n[l] = toks.length;
      };
      c.set = (mode, anim = true) => {
        c.mode = mode;
        $$('.cs-tog .tg', el).forEach((b) => b.classList.toggle('on', b.dataset.v === mode));
        const en = tokenize(SENT.en, VEN, false), ko = mode === 'en' ? tokenize(SENT.ko, VEN, false) : tokenize(SENT.ko, VKO, true);
        if (!anim || !c.painted) paint('en', en, anim);
        paint('ko', ko, anim); c.painted = true;
        out.innerHTML = mode === 'en'
          ? `같은 뜻인데 한국어 문장은 <b>${ko.length}토큰</b> — 영어의 약 <b>${(ko.length / en.length).toFixed(1)}배</b>. 토큰이 늘면 전력 소비도 그만큼 늘어납니다. <small>단순 계산</small>`
          : `우리말 사전을 가진 AI라면 같은 문장이 <b>${ko.length}토큰</b>. ‘적은 토큰으로 한국어를 정확히 이해하는 AI’ — <b>K-파운데이션 모델</b>이 필요한 이유입니다.`;
      };
      $('.cs-tog', el).addEventListener('click', (e) => { const b = e.target.closest('.tg'); if (b && b.dataset.v !== c.mode) { c.set(b.dataset.v); D.sfx('flip'); } });
      c.set('en', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cs-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($$('.cs-facts p', el), { x: -40, opacity: 0, stagger: 0.15 }, 0.4)
        .from($('.cs-tog', el), { y: 30, opacity: 0 }, 0.6)
        .from($$('.cs-row', el), { x: 200, opacity: 0, stagger: 0.18, duration: 0.7 }, 0.6)
        .from([out, $('.cs-foot', el)], { opacity: 0, stagger: 0.1 }, 1.2);
      return [tl, D.tl()];
    },
    enter(el, c, o) { c.painted = false; c.set(o.atEnd ? 'ko' : 'en', false); },
    step(n, c) { c.set(n === 1 ? 'ko' : 'en'); },
  });

  /* ───────── 07 컨텍스트 윈도우 ───────── */
  D.define('window', {
    build(el, c) {
      const cv = $('canvas', el), ctx = cv.getContext('2d'), cap = $('.wd-cap', el);
      const COLS = 122, N = 9766, P = 8, CS = 6.4, S0 = 64, CW = cv.width, CH = cv.height;
      c.o = { t: 0 };
      c.draw = () => {
        const t = c.o.t, s = Math.pow(S0, 1 - t), f = (s - 1) / (S0 - 1);
        const ox = 12 + (CW / 2 - (CS / 2) * S0 - 12) * f, oy = 6 + (CH / 2 - (CS / 2) * S0 - 6) * f, pp = P * s, cw = CS * s;
        const ink = D.color('ink'), sky = D.rgba('sky', 0.85), red = D.color('red'), card = D.color('card'), soft = D.rgba('ink', 0.35);
        ctx.clearRect(0, 0, CW, CH);
        const c0 = Math.max(0, Math.floor(-ox / pp)), c1 = Math.min(COLS - 1, Math.ceil((CW - ox) / pp)), r0 = Math.max(0, Math.floor(-oy / pp)), r1 = Math.min(80, Math.ceil((CH - oy) / pp));
        const page = cw > 26;
        for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) {
          const i = r * COLS + q; if (i >= N) continue;
          const x = ox + q * pp, y = oy + r * pp;
          if (page) {
            ctx.fillStyle = card; ctx.fillRect(x, y, cw, cw * 1.0);
            ctx.strokeStyle = i ? ink : red; ctx.lineWidth = Math.max(1.5, s * 0.12); ctx.strokeRect(x, y, cw, cw);
            ctx.fillStyle = soft;
            for (let j = 0; j < 9; j++) ctx.fillRect(x + cw * 0.12, y + cw * (0.14 + j * 0.085), cw * 0.76 * (j % 4 === 3 ? 0.55 : 1), Math.max(1, cw * 0.022));
          } else { ctx.fillStyle = i ? sky : red; ctx.fillRect(x, y, cw, cw); }
        }
        if (t > 0.55) {
          const a = Math.min(1, (t - 0.55) / 0.35), cx = ox + cw / 2, cy = oy + cw / 2;
          ctx.strokeStyle = red; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 10 + 16 * a, 0, Math.PI * 2 * a); ctx.stroke();
          ctx.fillStyle = card; ctx.fillRect(cx + 26, cy + 18, 196 * a, 34);
          if (a >= 1) { ctx.fillStyle = red; ctx.font = '700 22px "Pretendard Variable", sans-serif'; ctx.fillText('← GPT-2의 창', cx + 34, cy + 43); }
        }
        cap.innerHTML = t < 0.5 ? '칸 하나 = GPT-2의 창 하나 · <b>1,024</b> 토큰' : '1,000만 ÷ 1,024 ≈ 칸 <b>9,766</b>개 <small>· 단순 계산</small>';
      };
      const n2 = $('.y2 .n', el);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.wd-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.wd-lead', el), { y: 30, opacity: 0 }, 0.4)
        .from($('.y1', el), { x: -60, opacity: 0 }, 0.6)
        .from($('.wd-view', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'power3.inOut' }, 0.3);
      const s1 = D.tl()
        .to(c.o, { t: 1, duration: 2.6, ease: 'power2.inOut', onUpdate: c.draw }, 0)
        .from($('.y2', el), { x: -60, autoAlpha: 0 }, 0.4)
        .add(D.count(n2, 1024, 10000000, 2.2, (v) => (v >= 10000 ? `${fmt(v / 10000)}만` : fmt(v)), 'power2.inOut'), 0.4);
      const s2 = D.tl().from($$('.wd-tags span', el), { y: 50, autoAlpha: 0, rotation: () => gsap.utils.random(-6, 6), stagger: 0.14, ease: 'back.out(1.6)' });
      return [tl, s1, s2];
    },
    enter(el, c, o) { c.o.t = o.atEnd ? 1 : 0; c.draw(); },
  });

  /* ───────── 08 밀려나는 대화 ───────── */
  const CHAT = [
    { q: '내 이름은 하늘이야.', a: '반가워요! 무엇을 도와드릴까요?', name: true },
    { q: '오늘 날씨 어때?', a: '창밖을 볼 수는 없지만, 산책하기 좋은 날이면 좋겠네요.' },
    { q: '점심 메뉴 추천해 줘.', a: '따뜻한 국밥 한 그릇 어때요?' },
    { q: '주말에 뭐 하지?', a: '가까운 공원을 천천히 걸어 보세요.' },
    { q: '내 이름이 뭐였지?', recall: true },
  ];
  const RECALL = { yes: '하늘 님이라고 하셨죠.', no: '죄송해요, 기억나지 않아요. 다시 알려 주시겠어요?', none: '아직 이름을 알려 주지 않으셨어요.' };
  D.define('chat', {
    build(el, c) {
      const log = $('.ch-log', el), frame = $('.ch-frame', el), panel = $('.ch-panel', el), msgs = $('.ch-msgs', el), cnt = $('.ch-count b', el), capEl = $('.ch-count .cap', el);
      msgs.innerHTML = CHAT.map((m, i) => `<button class="cm" data-i="${i}">${m.q}</button>`).join('');
      const S = (c.S = { T: 0, cap: 40, name: -1, busy: false, shown: 0 });
      const bubble = (who, text) => {
        const toks = tokenize(text, VKO, true), base = S.T;
        let h = '', p = 0;
        toks.forEach((t, j) => { h += esc(text.slice(p, t.s)); h += `<span class="t pend" data-g="${base + j}">${esc(text.slice(t.s, t.e))}</span>`; p = t.e; });
        h += esc(text.slice(p));
        const b = document.createElement('div'); b.className = 'cb ' + who; b.innerHTML = h;
        log.appendChild(b);
        gsap.from(b, { y: 30, opacity: 0, duration: 0.3 });
        S.T += toks.length;
        return { b, toks, base, spans: $$('.t', b) };
      };
      const upd = () => {
        const lo = Math.max(0, S.shown - S.cap), k = D.scale;
        $$('.t', log).forEach((sp) => sp.classList.toggle('out', +sp.dataset.g < lo));
        $$('.cb', log).forEach((b) => b.classList.toggle('gone', !$$('.t:not(.out)', b).length && !!$$('.t', b).length));
        cnt.textContent = Math.min(S.shown, S.cap);
        const first = $(`.t[data-g="${lo}"]`, log), pr = panel.getBoundingClientRect();
        let top = 8;
        if (first && S.shown) top = Math.max(8, (first.getBoundingClientRect().top - pr.top) / k - 14);
        gsap.to(frame, { top, duration: 0.3, ease: 'power2.out' });
      };
      const reveal = (tl, sp, at) => tl.call(() => { sp.classList.remove('pend'); S.shown = +sp.dataset.g + 1; upd(); }, null, at);
      c.say = (i) => {
        if (S.busy) return;
        S.busy = true; msgs.classList.add('busy');
        const hint = $('.ch-hint', log); if (hint) hint.remove();
        const m = CHAT[i], me = bubble('me', m.q);
        if (m.name) S.name = me.base + me.toks.findIndex((t) => t.t === '하늘');
        const ans = m.recall ? (S.name < 0 ? RECALL.none : S.name >= S.T - S.cap ? RECALL.yes : RECALL.no) : m.a;
        const tl = gsap.timeline({ onComplete() { S.busy = false; msgs.classList.remove('busy'); } });
        me.spans.forEach((sp, j) => reveal(tl, sp, j * 0.05));
        const at = me.spans.length * 0.05 + 0.5;
        tl.call(() => {
          const ai = bubble('ai', ans);
          if (m.recall) ai.b.classList.add(ans === RECALL.yes ? 'ok' : 'miss');
          const t2 = gsap.timeline();
          ai.spans.forEach((sp, j) => reveal(t2, sp, j * 0.09));
          tl.add(t2, '>');
          c.sub = t2;
        }, null, at);
        tl.to({}, { duration: 0.1 }, at + 0.05);
        c.tw = tl; D.sfx('flip');
      };
      c.setCap = (n) => { S.cap = n; capEl.textContent = n; $$('.ch-size .tg', el).forEach((b) => b.classList.toggle('on', +b.dataset.n === n)); upd(); };
      c.reset = () => {
        if (c.tw) c.tw.kill(); if (c.sub) c.sub.kill();
        Object.assign(S, { T: 0, name: -1, busy: false, shown: 0 }); msgs.classList.remove('busy');
        log.innerHTML = '<p class="ch-hint">오른쪽에서 말을 골라 보세요.<br><b>먼저 이름을 알려 주고</b>, 몇 마디 나눈 뒤<br>이름을 다시 물어보세요.</p>';
        gsap.set(frame, { top: 8 }); cnt.textContent = 0;
      };
      msgs.addEventListener('click', (e) => { const b = e.target.closest('.cm'); if (b) c.say(+b.dataset.i); });
      $('.ch-size', el).addEventListener('click', (e) => { const b = e.target.closest('.tg'); if (b) c.setCap(+b.dataset.n); });
      $('[data-act=reset]', el).addEventListener('click', () => c.reset());
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ch-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.ch-lead', el), { y: 30, opacity: 0 }, 0.4)
        .from([$('.ch-size', el), $('.ch-count', el)], { y: 30, opacity: 0, stagger: 0.1 }, 0.6)
        .from(panel, { y: 80, opacity: 0, duration: 0.7 }, 0.3)
        .from($('.ch-side', el), { x: 80, opacity: 0 }, 0.6)
        .from($('.ch-foot', el), { opacity: 0 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.reset(); c.setCap(40); },
    leave(el, c) { if (c.tw) c.tw.kill(); if (c.sub) c.sub.kill(); c.S.busy = false; },
  });

  /* ───────── 09 연결 위의 숫자 ───────── */
  D.define('link', {
    build(el, c) {
      const svg = $('.lk-svg', el), sent = $('.lk-sent span', el), nEl = $('.lk-count b', el);
      const POS = [[960, 620], [1480, 470], [1520, 820], [450, 770]], R = [96, 70, 74, 92];
      let h = '';
      LK_EDGES.forEach(([a, b], i) => { h += `<path class="e" data-i="${i}" d="M${POS[a][0]} ${POS[a][1]} L${POS[b][0]} ${POS[b][1]}"/>`; });
      LK_EDGES.forEach(([a, b], i) => { const x = (POS[a][0] + POS[b][0]) / 2, y = (POS[a][1] + POS[b][1]) / 2; h += `<g class="lb" data-i="${i}" transform="translate(${x} ${y})"><rect x="-62" y="-28" width="124" height="56" rx="28"/><text y="12">0.00</text></g>`; });
      LK_NODES.forEach((w, i) => { h += `<g class="nd" data-i="${i}" transform="translate(${POS[i][0]} ${POS[i][1]})"><g class="nb"><circle r="${R[i]}"/><text y="${i === 3 ? 13 : 15}" class="${i === 3 ? 'sm' : ''}">${w}</text></g></g>`; });
      svg.innerHTML = h;
      const edges = $$('.e', svg), labs = $$('.lb text', svg), lbg = $$('.lb', svg), nodes = $$('.nb', svg);
      c.W = [...LK_INIT]; c.n = 0;
      const paint = (dur = 0.5, hit) => {
        edges.forEach((e, i) => {
          const w = c.W[i], on = hit && hit[LK_EDGES[i][0]] && hit[LK_EDGES[i][1]];
          gsap.to(e, { attr: { 'stroke-width': 3 + w * 22 }, opacity: 0.25 + w * 0.75, duration: dur });
          e.classList.toggle('hot', !!on);
          labs[i].textContent = w.toFixed(2);
          lbg[i].classList.toggle('hot', !!on);
        });
      };
      c.reset = () => { cancelAnimationFrame(c.raf); c.W = [...LK_INIT]; c.n = 0; c.last = -1; nEl.textContent = '0'; sent.textContent = '아직 아무것도 읽지 않았습니다'; paint(0); nodes.forEach((n) => n.classList.remove('hot')); };
      const showSent = (s, hit) => {
        let t = esc(s); LK_NODES.forEach((w) => { t = t.split(w).join(`<b class="hl">${w}</b>`); });
        sent.innerHTML = t;
        nodes.forEach((n, i) => { n.classList.toggle('hot', hit[i]); if (hit[i]) gsap.fromTo(n, { scale: 1.18 }, { scale: 1, duration: 0.5, ease: 'back.out(3)', transformOrigin: '50% 50%' }); });
      };
      const pick = () => { let i; do { i = (Math.random() * LK_SENT.length) | 0; } while (i === c.last); c.last = i; return LK_SENT[i]; };
      c.read = (n) => {
        cancelAnimationFrame(c.raf);
        if (n === 1) { const s = pick(), hit = lkRead(c.W, s); c.n++; nEl.textContent = fmt(c.n); showSent(s, hit); paint(0.5, hit); D.sfx('tick'); return; }
        let left = n;
        const loop = () => {
          let s, hit;
          for (let k = 0; k < 6 && left > 0; k++, left--) { s = pick(); hit = lkRead(c.W, s); c.n++; }
          nEl.textContent = fmt(c.n); showSent(s, hit); paint(0.12, hit);
          if (left > 0) c.raf = requestAnimationFrame(loop);
        };
        loop();
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.lk-btns .btn'); if (b) (b.dataset.n ? c.read(+b.dataset.n) : c.reset()); });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lk-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.lk-lead', el), { y: 30, opacity: 0 }, 0.4)
        .fromTo($('.lk-lead .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 }, 0.9)
        .from(nodes, { scale: 0, transformOrigin: '50% 50%', stagger: 0.12, duration: 0.5, ease: 'back.out(2.4)' }, 0.5)
        .from(edges, { opacity: 0, duration: 0.5, stagger: 0.1 }, 1.0)
        .from(lbg, { opacity: 0, stagger: 0.1, duration: 0.3 }, 1.3)
        .from($('.lk-read', el), { x: 80, opacity: 0 }, 0.8)
        .from($('.lk-foot', el), { opacity: 0 }, 1.4);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { cancelAnimationFrame(c.raf); },
  });

  /* ───────── 10 나사 10개와 1,750억 개 ───────── */
  D.define('knobs', {
    build(el, c) {
      const tgP = $('.kn-wave .tg', el), outP = $('.kn-wave .out', el), row = $('.kn-row', el), noise = $('.kn-noise b', el);
      const W = 1140, H = 330, PER = 2, NP = 360;
      const path = (fn) => { let d = ''; for (let i = 0; i <= NP; i++) { const x = (i / NP) * W, j = Math.round((i / NP) * PER * KN_S) % KN_S; d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${(H / 2 - fn(j) * 200).toFixed(1)}`; } return d; };
      tgP.setAttribute('d', path((j) => KN_TS[j]));
      c.N = 10; c.C = new Float64Array(10);
      const rot = (v) => D.clamp(v / 0.45, -1, 1) * 150;
      const draw = () => {
        outP.setAttribute('d', path((j) => knEval(c.C, j)));
        $$('.knob svg', row).forEach((s, k) => { s.style.transform = `rotate(${rot(c.C[k])}deg)`; });
        noise.textContent = Math.round(knNoise(c.C)) + '%';
      };
      c.build = (N) => {
        c.stop(); c.N = N; c.C = new Float64Array(N);
        $$('.kn-n .tg', el).forEach((b) => b.classList.toggle('on', +b.dataset.n === N));
        row.className = 'kn-row n' + N;
        row.innerHTML = Array.from({ length: N }, (_, k) => `<div class="knob" data-k="${k}"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="42"/><path d="M50 50V14"/></svg>${N <= 10 ? `<i class="mono">${k + 1}</i>` : ''}</div>`).join('');
        gsap.from($$('.knob', row), { scale: 0, stagger: Math.min(0.04, 0.6 / N), duration: 0.35, ease: 'back.out(2)' });
        draw();
      };
      c.stop = () => { cancelAnimationFrame(c.raf); c.fitting = false; };
      c.fit = () => {
        c.stop(); c.fitting = true; let it = 0;
        const loop = () => { knStep(c.C); draw(); it++; if (it < 70 && c.fitting) c.raf = requestAnimationFrame(loop); else c.fitting = false; };
        loop();
      };
      let drag = null;
      row.addEventListener('pointerdown', (e) => { const kb = e.target.closest('.knob'); if (!kb) return; c.stop(); drag = { k: +kb.dataset.k, y: D.toStage(e).y, v: c.C[+kb.dataset.k] }; row.setPointerCapture(e.pointerId); kb.classList.add('on'); });
      row.addEventListener('pointermove', (e) => { if (!drag) return; c.C[drag.k] = D.clamp(drag.v - (D.toStage(e).y - drag.y) * 0.004, -0.45, 0.45); draw(); });
      const up = () => { if (drag) { $$('.knob.on', row).forEach((k) => k.classList.remove('on')); drag = null; } };
      row.addEventListener('pointerup', up); row.addEventListener('pointercancel', up);
      $('.kn-n', el).addEventListener('click', (e) => { const b = e.target.closest('.tg'); if (b) c.build(+b.dataset.n); });
      el.addEventListener('click', (e) => { const b = e.target.closest('.kn-btns [data-act]'); if (!b) return; if (b.dataset.act === 'fit') c.fit(); else { c.stop(); c.C.fill(0); draw(); } });
      c.build(10);
      const tl = D.tl(); kick(tl, el);
      const tgL = penLen(tgP);
      tl.from($('.kn-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.kn-ill', el), { x: 100, opacity: 0, duration: 0.9 }, 0.2)
        .from(tgP, { strokeDashoffset: tgL, duration: 1.4, ease: 'power2.inOut' }, 0.4)
        .from([$('.kn-side', el), row], { y: 40, opacity: 0, stagger: 0.12 }, 0.7)
        .from([$('.kn-legend', el), $('.kn-foot', el)], { opacity: 0, stagger: 0.1 }, 1.2);
      return [tl];
    },
    enter(el, c) { c.build(10); },
    leave(el, c) { c.stop(); },
  });

  /* ───────── 11 커지는 그릇 ───────── */
  const MODELS = [1.17, 15, 1750];
  D.define('scale', {
    build(el, c) {
      const cv = $('canvas', el), ctx = cv.getContext('2d'), big = $('.sc-big .n', el), unit = $('.sc-big small', el), ys = $$('.sc-y', el);
      c.v = { v: MODELS[0] };
      const label = (v) => (v < 10 ? `${Math.floor(v)}억 ${fmt((v % 1) * 10000)}만` : `${fmt(v)}억`);
      c.draw = () => {
        const v = c.v.v, ink = D.color('ink'), red = D.color('red'), sky = D.color('sky') || ink, hair = D.rgba('ink', 0.18);
        ctx.clearRect(0, 0, cv.width, cv.height);
        for (let i = 0; i < 1750; i++) {
          const x = 10 + (i % 50) * 20, y = 10 + Math.floor(i / 50) * 20;
          const col = i < 1.17 ? red : i < 15 ? ink : sky;
          if (i + 1 <= v) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill(); }
          else {
            ctx.strokeStyle = hair; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 6.2, 0, Math.PI * 2); ctx.stroke();
            if (i < v) { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (v - i)); ctx.fill(); }
          }
        }
        big.textContent = label(v);
      };
      c.set = (k, now) => {
        c.k = k;
        ys.forEach((b, i) => { b.classList.toggle('on', i === k); b.classList.toggle('past', i < k); });
        unit.textContent = ['개 · GPT-1', '개 · GPT-2', '개 · GPT-3'][k];
        if (c.tw) c.tw.kill();
        if (now) { c.v.v = MODELS[k]; c.draw(); return; }
        c.tw = gsap.to(c.v, { v: MODELS[k], duration: k === 2 && c.v.v < 100 ? 2.4 : 0.9, ease: 'power2.inOut', onUpdate: c.draw });
        D.sfx('tick');
      };
      $('.sc-list', el).addEventListener('click', (e) => { const b = e.target.closest('.sc-y'); if (b) c.set(+b.dataset.k); });
      c.set(0, true);
      const tl = D.tl(); kick(tl, el);
      tl.from(ys, { x: -80, opacity: 0, stagger: 0.12, clearProps: 'transform,opacity' }, 0.2)
        .from($('.sc-big', el), { y: 40, opacity: 0 }, 0.6)
        .from($('.sc-grid', el), { opacity: 0, duration: 0.8 }, 0.3);
      const s3 = D.tl()
        .from($('.sc-limit', el), { y: 160, autoAlpha: 0, rotation: 3, duration: 0.7, ease: 'back.out(1.3)' }, 0)
        .fromTo($('.sc-limit .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }, 0.6)
        .from($('.sc-shift s', el), { '--st': 0, duration: 0.4 }, 1.0)
        .from($('.sc-shift b', el), { x: -30, opacity: 0 }, 1.3);
      return [tl, D.tl(), D.tl(), s3];
    },
    enter(el, c, o) { c.set(o.atEnd ? 2 : 0, true); },
    step(n, c, fwd) { if (n <= 2 && (fwd || n < 2)) c.set(n); },
    leave(el, c) { if (c.tw) c.tw.kill(); },
  });

  /* ───────── 12 종합병원 방식(MoE) ───────── */
  D.define('moe', {
    build(el, c) {
      const svg = $('.mo-svg', el), chips = $('.mo-chips', el), act = $('.mo-meter .act', el), pctP = $('.mo-pct', el), bar = $('.mo-meter .bar i', el), dense = $('.mo-dense', el);
      const BX = 880, BY = 290, BW = 136, BH = 118, GX = 20, GY = 46, GATE = [838, 520];
      const ASK = [['수학 문제', 7], ['요리 레시피', 11], ['영어 번역', 14], ['코드 작성', 9], ['역사 질문', 16]];
      chips.innerHTML = ASK.map(([t], i) => `<button class="mc" data-i="${i}">${t}</button>`).join('');
      const blk = (b) => ({ x: BX + (b % 6) * (BW + GX), y: BY + Math.floor(b / 6) * (BH + GY) });
      let h = '<g class="paths"></g>';
      for (let b = 0; b < 18; b++) {
        const { x, y } = blk(b), n = b < 5 ? 38 : 37;
        h += `<g class="bk" data-b="${b}"><rect x="${x}" y="${y}" width="${BW}" height="${BH}" rx="10"/>`;
        for (let i = 0; i < n; i++) h += `<circle cx="${x + 20 + (i % 7) * 16}" cy="${y + 19 + Math.floor(i / 7) * 16}" r="5.2"/>`;
        h += '</g>';
      }
      svg.innerHTML = h;
      const paths = $('.paths', svg), bks = $$('.bk', svg);
      const route = (b) => { const { x, y } = blk(b), cy = y - GY / 2; return `M${GATE[0]} ${GATE[1]} H860 V${cy} H${x + BW / 2} V${y}`; };
      c.timers = [];
      c.pick = (i) => {
        c.dense = false; dense.classList.remove('on');
        $$('.mc', chips).forEach((m, j) => m.classList.toggle('on', j === i));
        const b = ASK[i][1];
        bks.forEach((g, j) => g.classList.toggle('on', j === b));
        paths.innerHTML = `<path d="${route(b)}"/>`;
        const p = $('path', paths), L = penLen(p);
        gsap.fromTo(p, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' });
        gsap.fromTo($$('circle', bks[b]), { scale: 0.2, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.4, stagger: 0.008, delay: 0.45, ease: 'back.out(3)' });
        act.textContent = '370억'; pctP.innerHTML = '딥시크: 토큰마다 <b class="mono">약 5%</b>만 동원';
        gsap.to(bar, { scaleX: 37 / 671, duration: 0.6, delay: 0.4 });
        D.sfx('tick');
      };
      c.all = () => {
        c.dense = true; dense.classList.add('on');
        $$('.mc', chips).forEach((m) => m.classList.remove('on'));
        paths.innerHTML = Array.from({ length: 18 }, (_, b) => `<path d="${route(b)}"/>`).join('');
        $$('path', paths).forEach((p) => { const L = penLen(p); gsap.fromTo(p, { strokeDashoffset: L }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }); });
        bks.forEach((g) => g.classList.add('on'));
        gsap.fromTo($$('circle', svg), { scale: 0.2, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.3, stagger: 0.0012, delay: 0.4 });
        act.textContent = '6,710억'; pctP.innerHTML = '밀집 모델: 매번 <b>전부</b> 동원';
        gsap.to(bar, { scaleX: 1, duration: 0.8, delay: 0.3 });
        D.sfx('thud');
      };
      chips.addEventListener('click', (e) => { const m = e.target.closest('.mc'); if (m) c.pick(+m.dataset.i); });
      dense.addEventListener('click', () => c.all());
      const tl = D.tl(); kick(tl, el);
      tl.from($('.mo-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.mo-ask', el), { x: -60, opacity: 0 }, 0.3)
        .from($('.mo-ill', el), { y: 80, opacity: 0, duration: 0.9 }, 0.4)
        .from(bks, { scale: 0.5, opacity: 0, transformOrigin: '50% 50%', stagger: { each: 0.03, from: 'start' }, duration: 0.4, ease: 'back.out(1.8)' }, 0.4)
        .from($('.mo-gate', el), { scale: 0, duration: 0.5, ease: 'back.out(2)' }, 0.8)
        .from([$('.mo-meter', el), $('.mo-cap', el)], { y: 30, opacity: 0, stagger: 0.1 }, 1.0);
      const s1 = D.tl().from($('.mo-note', el), { y: 160, autoAlpha: 0, rotation: -3, duration: 0.7, ease: 'back.out(1.3)' });
      return [tl, s1];
    },
    enter(el, c) {
      $$('.mo-svg .bk', el).forEach((g) => g.classList.remove('on')); $('.mo-svg .paths', el).innerHTML = '';
      $$('.mc', el).forEach((m) => m.classList.remove('on')); $('.mo-dense', el).classList.remove('on');
      gsap.set($('.mo-meter .bar i', el), { scaleX: 37 / 671 });
      clearTimeout(c.tm); c.tm = setTimeout(() => c.pick(0), 1500);
    },
    leave(el, c) { clearTimeout(c.tm); },
  });

  /* ───────── 13 좋은 재료 ───────── */
  D.define('bowl', {
    build(el) {
      const q = $('.bw-q', el), ws = $$('.w', q), ill = $('.bw-ill', el);
      // 문장 속 낱말(그릇·재료·단위)이 토큰 조각처럼 떨어져 나와 그릇에 담긴다. 위치는 레이아웃 값으로 미리 계산
      const T = [[860, 560], [960, 535], [1060, 560]];
      const tl = D.tl(); kick(tl, el);
      tl.from(q, { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from(ws, { scale: 0.4, rotation: () => gsap.utils.random(-14, 14), stagger: 0.2, duration: 0.5, ease: 'back.out(2.4)' }, 0.6)
        .from(ill, { y: 120, opacity: 0, duration: 1, ease: 'power3.out' }, 0.3);
      const s1 = D.tl();
      ws.forEach((w, i) => {
        const cx = q.offsetLeft + w.offsetLeft + w.offsetWidth / 2, cy = q.offsetTop + w.offsetTop + w.offsetHeight / 2;
        const dx = T[i][0] - cx, dy = T[i][1] - cy, at = i * 0.28;
        s1.to(w, { y: -46, rotation: (i - 1) * 12, duration: 0.25, ease: 'power2.out' }, at)
          .to(w, { x: dx, y: dy, rotation: (i - 1) * 40, duration: 0.55, ease: 'power2.in' }, at + 0.25)
          .to(w, { y: dy + 70, scale: 0.35, autoAlpha: 0, duration: 0.22, ease: 'power1.in' }, at + 0.8)
          .fromTo(ill, { scaleY: 1 }, { scaleY: 0.965, transformOrigin: '50% 100%', duration: 0.12, yoyo: true, repeat: 1, ease: 'power1.out', immediateRender: false }, at + 0.82);
      });
      s1.to(q, { opacity: 0.35, duration: 0.4 }, 1.3)
        .from($('.bw-say', el), { y: 50, autoAlpha: 0, duration: 0.7 }, 1.4);
      return [tl, s1];
    },
  });

  /* ───────── 14 1일 1AI · BPE ───────── */
  D.define('bpe', {
    build(el, c) {
      const board = $('.bp-board', el), logEl = $('.bp-log', el), nEl = $('.bp-n b', el), n0 = $('.bp-n small', el);
      const count = (ws) => ws.reduce((a, w) => a + w.length, 0);
      const render = (fresh) => {
        board.innerHTML = c.words.map((w) => `<span class="bw">${w.map((s) => `<i class="u${s.length > 1 ? ' m' : ''}${fresh && s === fresh ? ' new' : ''}">${esc(s)}</i>`).join('')}</span>`).join('');
        nEl.textContent = count(c.words);
        if (fresh) gsap.fromTo($$('.u.new', board), { scaleX: 0.4, scaleY: 1.3 }, { scaleX: 1, scaleY: 1, duration: 0.45, ease: 'back.out(2.5)', stagger: 0.03 });
      };
      c.load = (k) => {
        c.stop(); c.k = k; c.words = bpeInit(BPE_CORPUS[k]); c.step = 0;
        $$('.bp-tog .tg', el).forEach((b) => b.classList.toggle('on', b.dataset.c === k));
        logEl.innerHTML = ''; n0.textContent = `처음 ${count(c.words)}개`;
        board.classList.toggle('ko', k === 'ko');
        render();
        $('[data-act=one]', el).disabled = false; $('[data-act=all]', el).disabled = false;
      };
      c.one = () => {
        const r = bpeStep(c.words);
        if (!r) {
          $('[data-act=one]', el).disabled = true; $('[data-act=all]', el).disabled = true;
          const li = document.createElement('li'); li.className = 'end'; li.textContent = '두 번 이상 나오는 짝이 없어 멈춤'; logEl.appendChild(li);
          return false;
        }
        c.words = r.words; c.step++;
        const li = document.createElement('li');
        li.innerHTML = `<span>${esc(r.a)} + ${esc(r.b)}</span><b>${esc(r.a + r.b)}</b><small>${r.count}회</small>`;
        logEl.appendChild(li); gsap.from(li, { x: 40, opacity: 0, duration: 0.3 });
        render(r.a + r.b); D.sfx('key');
        return true;
      };
      c.stop = () => { if (c.dc) { c.dc.kill(); c.dc = null; } };
      c.all = () => { c.stop(); const loop = () => { c.dc = c.one() ? gsap.delayedCall(0.55, loop) : null; }; loop(); };
      el.addEventListener('click', (e) => {
        const t = e.target.closest('.bp-tog .tg'), b = e.target.closest('.bp-btns [data-act]');
        if (t) c.load(t.dataset.c);
        else if (b) ({ one: () => { c.stop(); c.one(); }, all: c.all, reset: () => c.load(c.k) })[b.dataset.act]();
      });
      c.load('en');
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bp-title', el), { y: 50, opacity: 0 }, 0.1)
        .from($('.bp-hist', el), { x: -40, opacity: 0 }, 0.4)
        .fromTo($('.bp-hist .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.6 }, 0.8)
        .from([$('.bp-tog', el), board], { y: 40, opacity: 0, stagger: 0.12 }, 0.5)
        .from($('.bp-side', el), { x: 80, opacity: 0 }, 0.7)
        .from($('.bp-foot', el), { opacity: 0 }, 1.1);
      return [tl];
    },
    enter(el, c) { c.load('en'); },
    leave(el, c) { c.stop(); },
  });

  /* ───────── 15 당신의 답 ───────── */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        y: '절반은 맞습니다. 나사가 많을수록 세상을 정밀하게 표현하지만, 그만큼 학습과 추론 비용도 커집니다. 그래서 필요한 전문가만 부르는 MoE가 나왔죠.',
        n: '책의 결론과 같습니다. 아무리 큰 그릇이 있어도 좋은 재료를 정확한 레시피와 단위로 손질해 담지 않으면 맛있는 요리가 될 수 없습니다.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 70, opacity: 0, duration: 0.9 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.15, duration: 0.8, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl()
        .from($$('.recap .note', el), { y: 360, autoAlpha: 0, rotation: () => gsap.utils.random(-8, 8), stagger: 0.14, duration: 0.7, ease: 'back.out(1.2)' }, 0)
        .from($('.next-note', el), { x: 1900, duration: 0.9, ease: 'power4.out' }, 0.5);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
