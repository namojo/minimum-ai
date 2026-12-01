/* 10장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch10_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const mat = (r, rows, cols, s = 1) => Array.from({ length: rows }, () => Array.from({ length: cols }, () => gauss(r) * s));
  const mv = (M, v) => M.map((row) => row.reduce((s, m, k) => s + m * v[k], 0));

  /* 개념 9개(시연용). 숨은 특징 7개 [동물, 털, 붉은빛, 둥긂, 부엌, 소리, 길거리]로 단순화했다.
     사진·글·소리는 같은 개념을 서로 다른 방식(서로 다른 행렬 A·B·C)으로 숫자화한 것이라, 처음에는 좌표가 맞지 않는다. */
  ALG.CON = [
    { id: 'apple', w: '사과', cap: '빨갛고 둥근 사과', z: [0, 0, 1, 1, 0.4, 0, 0] },
    { id: 'dog', w: '강아지', cap: '잔디밭에서 뛰어노는 골든 리트리버', z: [1, 1, 0.3, 0, 0, 0.5, 0.3] },
    { id: 'onion', w: '양파', cap: '잘라놓은 양파', z: [0, 0, 0.1, 1, 1, 0, 0] },
    { id: 'pan', w: '후라이팬', cap: '기름에 달궈진 후라이팬', z: [0, 0, 0, 0.5, 1, 0.6, 0] },
    { id: 'shoes', w: '아기 신발', cap: '한 번도 신지 않은 아기 신발', z: [0, 0.4, 0, 0, 0, 0, 0.5] },
    { id: 'light', w: '신호등', cap: '빨간불이 켜진 신호등', z: [0, 0, 1, 0.4, 0, 0, 1] },
    { id: 'frog', w: '개구리', cap: '울고 있는 개구리', z: [1, 0, 0, 0.3, 0, 1, 0] },
    { id: 'car', w: '자동차', cap: '경적을 울리는 자동차', z: [0, 0, 0.3, 0, 0, 1, 1] },
    { id: 'fox', w: '사막여우', cap: '사막여우', z: [1, 1, 1, 0.3, 0, 0, 0], held: true },
  ];
  ALG.TRAIN = ALG.CON.filter((c) => !c.held).map((c) => ALG.CON.indexOf(c));
  /* 소리 3개(시연용): 개구리 울음, 자동차 경적, 기름이 지글거리는 소리 */
  ALG.SND = [{ id: 'frog', w: '개구리 울음' }, { id: 'car', w: '자동차 경적' }, { id: 'pan', w: '기름 지글지글' }];
  ALG.RAW = 10;

  /** 학습할 모델 하나: 이미지·텍스트·오디오 인코더(각각 10개 숫자 → 2차원 좌표로 가는 선형 변환) */
  ALG.makeModel = (seed = 13) => {
    const r = ALG.rng(seed), K = 7, R = ALG.RAW;
    const A = mat(r, R, K), B = mat(r, R, K), C = mat(r, R, K);
    const noisy = (M, z) => mv(M, z).map((v) => v + gauss(r) * 0.03);
    const raw = { img: ALG.CON.map((c) => noisy(A, c.z)), txt: ALG.CON.map((c) => noisy(B, c.z)) };
    raw.snd = ALG.SND.map((s) => noisy(C, ALG.CON.find((c) => c.id === s.id).z));
    const M = { raw, step: 0, loss: [], W: { img: mat(r, 2, R, 0.35), txt: mat(r, 2, R, 0.35), snd: mat(r, 2, R, 0.35) } };
    const adam = {};
    for (const k of ['img', 'txt', 'snd']) adam[k] = { m: mat(() => 0.5, 2, R, 0), v: mat(() => 0.5, 2, R, 0), t: 0 };
    M.enc = (kind, i) => mv(M.W[kind], raw[kind][i]);
    M.encRaw = (kind, x) => mv(M.W[kind], x);
    const upd = (k, G, lr) => {
      const a = adam[k]; a.t++;
      for (let i = 0; i < 2; i++) for (let j = 0; j < R; j++) {
        const g = G[i][j];
        a.m[i][j] = 0.9 * a.m[i][j] + 0.1 * g; a.v[i][j] = 0.999 * a.v[i][j] + 0.001 * g * g;
        const mh = a.m[i][j] / (1 - 0.9 ** a.t), vh = a.v[i][j] / (1 - 0.999 ** a.t);
        M.W[k][i][j] -= (lr * mh) / (Math.sqrt(vh) + 1e-8);
      }
    };
    const TAU = 0.6, LAM = 0.004;
    /** 대조 학습 한 걸음(CLIP 방식): 올바른 쌍은 가깝게, 엉뚱한 쌍은 멀게.
        점수 s_ij = −(사진 i 와 글 j 사이 거리)² / τ, 사진→글·글→사진 양방향 소프트맥스 교차 엔트로피 */
    M.stepClip = (lr = 0.03) => {
      const T = ALG.TRAIN, N = T.length;
      const U = T.map((i) => M.enc('img', i)), V = T.map((i) => M.enc('txt', i));
      const S = U.map((u) => V.map((v) => -((u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2) / TAU));
      const soft = (row) => { const m = Math.max(...row), e = row.map((x) => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
      const P = S.map(soft), Q = S[0].map((_, j) => soft(S.map((row) => row[j])));
      let loss = 0;
      const gS = S.map((row, i) => row.map((_, j) => (P[i][j] - (i === j)) / N + (Q[j][i] - (i === j)) / N));
      for (let i = 0; i < N; i++) loss -= (Math.log(P[i][i] + 1e-12) + Math.log(Q[i][i] + 1e-12)) / (2 * N);
      const gU = U.map(() => [0, 0]), gV = V.map(() => [0, 0]);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let d = 0; d < 2; d++) {
        const diff = U[i][d] - V[j][d], g = gS[i][j] * (-2 * diff / TAU);
        gU[i][d] += g; gV[j][d] -= g;
      }
      const GW = (kind, gE) => M.W[kind].map((row, d) => row.map((w, k) => gE.reduce((s, g, n) => s + g[d] * raw[kind][T[n]][k], 0) + 2 * LAM * w));
      upd('img', GW('img', gU), lr); upd('txt', GW('txt', gV), lr);
      M.step++; M.loss.push(loss);
      return loss;
    };
    /** 오디오 인코더 한 걸음: 소리 i 를 글 좌표(고정) 중 제 짝 쪽으로 끌어당긴다 */
    M.stepSnd = (lr = 0.03) => {
      const T = ALG.TRAIN, V = T.map((i) => M.enc('txt', i));
      const G = M.W.snd.map((row) => row.map((w) => 2 * LAM * w));
      ALG.SND.forEach((s, n) => {
        const u = M.enc('snd', n), tgt = T.indexOf(ALG.CON.findIndex((c) => c.id === s.id));
        const sc = V.map((v) => -((u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2) / TAU), m = Math.max(...sc);
        const e = sc.map((x) => Math.exp(x - m)), sum = e.reduce((a, b) => a + b, 0), p = e.map((x) => x / sum);
        const gu = [0, 0];
        V.forEach((v, j) => { for (let d = 0; d < 2; d++) gu[d] += (p[j] - (j === tgt)) * (-2 * (u[d] - v[d]) / TAU); });
        for (let d = 0; d < 2; d++) for (let k = 0; k < R; k++) G[d][k] += gu[d] * raw.snd[n][k] / ALG.SND.length;
      });
      upd('snd', G, lr);
    };
    /** 사진마다 가장 가까운 글이 제 짝인지 — 맞힌 개수 */
    M.matched = () => {
      const T = ALG.TRAIN, V = T.map((i) => M.enc('txt', i));
      return T.filter((i, n) => { const u = M.enc('img', i), d = V.map((v) => (u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2); return d.indexOf(Math.min(...d)) === n; }).length;
    };
    /** 사진(또는 소리) 하나를 글 후보 전부와 비교: 유사도(−거리²)를 소프트맥스 확률로 */
    M.rank = (kind, i, cands = ALG.CON.map((_, k) => k)) => {
      const u = M.enc(kind, i), d = cands.map((k) => { const v = M.enc('txt', k); return -((u[0] - v[0]) ** 2 + (u[1] - v[1]) ** 2) / TAU; });
      const m = Math.max(...d), e = d.map((x) => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0);
      return cands.map((k, n) => ({ k, p: e[n] / s, dist: Math.sqrt(-d[n] * TAU) })).sort((a, b) => b.p - a.p);
    };
    M.train = (n = 600) => { for (let k = 0; k < n; k++) M.stepClip(); for (let k = 0; k < 400; k++) M.stepSnd(); return M; };
    return M;
  };

  /* 크로스 어텐션(시연용): 질문의 낱말(쿼리)이 무엇을 들여다보는가.
     특징 5개 [양파, 자르기, 넣을 곳, 열·기름, 묻는 말] — 값은 손으로 넣은 예시. 점수 = 소프트맥스(q·k × β) */
  ALG.Q = [
    { w: '잘라놓은', q: [0.4, 1, 0, 0, 0] },
    { w: '양파를', q: [1, 0.4, 0, 0, 0] },
    { w: '어디에', q: [0, 0, 1, 0.5, 0.2] },
    { w: '넣을까?', q: [0.2, 0, 1, 0.8, 0.3] },
  ];
  /* 질문 낱말 자신의 키(셀프 어텐션용) */
  ALG.QK = [[0.3, 1, 0, 0, 0], [1, 0.3, 0, 0, 0], [0, 0, 0.3, 0, 1], [0.4, 0.2, 0.3, 0, 1]];
  /* 사진을 4×3 칸으로 나눈 키(칸마다 무엇이 보이는지, 손으로 넣은 예시) — 칸 번호는 왼쪽 위부터 */
  ALG.PATCH = [
    [0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0.6, 0], [0, 0, 0.3, 0.2, 0],
    [1, 0.4, 0, 0, 0], [0.6, 1, 0, 0, 0], [0, 0, 1, 0.9, 0], [0, 0, 1, 0.8, 0],
    [0.3, 0.4, 0, 0, 0], [0.8, 0.8, 0, 0, 0], [0, 0, 0.3, 1, 0], [0, 0, 0.2, 0.5, 0],
  ];
  ALG.BETA = 3;
  ALG.softmax = (xs) => { const m = Math.max(...xs), e = xs.map((x) => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
  ALG.attend = (q, keys, beta = ALG.BETA) => ALG.softmax(keys.map((k) => k.reduce((s, v, i) => s + v * q[i], 0) * beta));

  /* 숫자로 본 감각: 사진은 가로×세로×3(빨강·초록·파랑), 소리는 1초에 잰 횟수, 글은 글자 수(단순 계산) */
  ALG.imgNums = (n) => n * n * 3;
  ALG.sndNums = (rate, sec = 1) => Math.round(rate * sec);
  /** 개구리 울음 비슷한 소리(시연용 합성): 낮은 음이 빠르게 떨리며 두 번 운다 */
  ALG.croak = (t) => {
    const env = (a, b) => (t > a && t < b ? Math.sin(Math.PI * (t - a) / (b - a)) : 0);
    const e = env(0.05, 0.38) + env(0.52, 0.86) * 0.85;
    const am = 0.55 + 0.45 * Math.sin(2 * Math.PI * 28 * t);
    return e * am * (Math.sin(2 * Math.PI * 190 * t) * 0.7 + Math.sin(2 * Math.PI * 380 * t + 0.6) * 0.3);
  };

  /* 거리 판단(시연용): 켜 둔 감각으로만 판단한다 */
  ALG.cross = (sense) => {
    const seen = [];
    if (sense.txt) seen.push('txt');
    if (sense.col) seen.push('col');
    if (sense.snd) seen.push('snd');
    const verdict = sense.snd ? 'dodge' : sense.col ? 'stop' : sense.txt ? 'go' : 'none';
    return { seen, verdict };
  };
  D.ch10 = ALG;

  /* ═════════ 공통 도우미 ═════════ */
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const jo = (w, a, b) => { const ch = w.charCodeAt(w.length - 1); return ch >= 0xac00 && ch <= 0xd7a3 && (ch - 0xac00) % 28 ? a : b; };
  const fmt = (v) => Math.round(v).toLocaleString('ko-KR');
  const IMG = { apple: 'ob_apple', dog: 'ob_dog', onion: 'ob_onion', pan: 'ob_pan', shoes: 'shoes', light: 'ob_light', frog: 'ob_frog', car: 'ob_car', fox: 'fox' };
  const ZOOM = { shoes: 1.9, fox: 1.5 };
  const CI = (id) => ALG.CON.findIndex((c) => c.id === id);
  /** 원 안에 잘라 넣은 삽화(SVG) */
  let clipN = 0;
  const thumb = (p, id, r) => {
    const g = S(p, 'g'), cid = 'ch10c' + clipN++;
    const cp = S(S(g, 'defs'), 'clipPath', { id: cid }); S(cp, 'circle', { cx: 0, cy: 0, r: r - 3 });
    S(g, 'circle', { cx: 0, cy: 0, r });
    const z = (ZOOM[id] || 1.08) * r;
    S(g, 'image', { href: `img/${IMG[id]}.webp`, x: -z, y: -z, width: 2 * z, height: 2 * z, preserveAspectRatio: 'xMidYMid slice', 'clip-path': `url(#${cid})` });
    return g;
  };
  /** 작은 소리 물결 아이콘 경로 */
  const wavePath = (w, h, seed) => {
    const r = ALG.rng(seed); let d = `M0 ${h / 2}`;
    for (let x = 4; x <= w; x += 4) d += `L${x} ${(h / 2 + (r() - 0.5) * h * Math.sin((x / w) * Math.PI)).toFixed(1)}`;
    return d;
  };
  let audio;
  /** 소리를 직접 재생(사용자가 누를 때만) */
  const play = (fn, sec, rate) => {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const SR = audio.sampleRate, buf = audio.createBuffer(1, Math.round(SR * sec), SR), d = buf.getChannelData(0);
      const hold = rate ? SR / rate : 1;
      for (let i = 0; i < d.length; i++) { const k = rate ? Math.floor(i / hold) * hold : i; d[i] = fn(k / SR) * 0.3; }
      const src = audio.createBufferSource(); src.buffer = buf; src.connect(audio.destination); src.start();
    } catch (e) { /* 소리는 없어도 된다 */ }
  };

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.8 }), 0.4);
      pen(tl, $('.cv-ring path', el), 2.2, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.6)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.3)
        .from($('.cv-eye', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2.4)' }, 2.8)
        .from($('.cv-ear', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(2.4)' }, 3.0)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.3);
      tap(tl, $('.cv-note', el), 3.6);
      const wv = $('.waves', el);
      c.waves = [0, 1, 2].map((k) => S(wv, 'path', { d: `M${392 + k * 18} ${70 - k * 14}Q${414 + k * 26} ${94} ${392 + k * 18} ${118 + k * 14}` }));
      return [tl];
    },
    live(el, c) {
      const iris = $('.cv-eye .iris', el), img = $('.cv-print img', el), calls = [];
      const qx = gsap.quickTo(iris, 'x', { duration: 0.35, ease: 'power3' }), qy = gsap.quickTo(iris, 'y', { duration: 0.35, ease: 'power3' });
      const ix = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), iy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      const tick = () => {
        const dx = D.pointer.x - 230, dy = D.pointer.y - 684, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
        qx((dx / d) * 52 * k); qy((dy / d) * 24 * k);
        ix((D.pointer.x - 960) * -0.015); iy((D.pointer.y - 540) * -0.015);
      };
      gsap.ticker.add(tick);
      const blink = () => { gsap.fromTo(iris, { scaleY: 1 }, { scaleY: 0.08, transformOrigin: '50% 50%', duration: 0.09, yoyo: true, repeat: 1, ease: 'power1.in' }); calls.push(gsap.delayedCall(2.5 + Math.random() * 3, blink)); };
      calls.push(gsap.delayedCall(4, blink));
      const hear = (e) => {
        if (e.target.closest('.tape,a,button')) return;
        D.sfx('tick');
        c.waves.forEach((w, k) => gsap.fromTo(w, { opacity: 1, x: 0 }, { opacity: 0, x: 26, duration: 0.7, delay: k * 0.1, ease: 'power2.out' }));
        gsap.fromTo($('.cv-ear', el), { rotation: -4 }, { rotation: 0, svgOrigin: '340 90', duration: 0.5, ease: 'elastic.out(1.2,0.4)' });
      };
      el.addEventListener('pointerdown', hear);
      return () => { gsap.ticker.remove(tick); calls.forEach((d) => d.kill()); el.removeEventListener('pointerdown', hear); gsap.set(iris, { x: 0, y: 0, scaleY: 1 }); };
    },
  });

  /* ═════════ 02 가장 짧은 소설 ═════════ */
  const WORDS = [['팝니다:', 90, 120], ['아기', 470, 60], ['신발,', 220, 260], ['한 번도', 560, 300], ['신지', 120, 410], ['않았음', 480, 450]];
  D.define('story', {
    build(el, c) {
      const stage = $('.st-stage', el), set = $('.st-set', el);
      c.words = WORDS.map(([w, x, y], i) => { const s = document.createElement('span'); s.className = 'st-w'; s.textContent = w; s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.rotate = ((i % 2 ? 1 : -1) * (2 + i)) + 'deg'; set.appendChild(s); return s; });
      c.brs = $$('.br', el);
      c.mode = null;
      c.setMode = (m, anim = true) => {
        if (m === c.mode) return; c.mode = m;
        const ai = m === 'ai';
        el.classList.toggle('ai', ai);
        $$('.st-tabs .tab', el).forEach((b) => b.classList.toggle('on', b.dataset.m === m));
        const d = anim ? 1 : 0;
        gsap.killTweensOf([...c.words, ...c.brs]);
        if (ai) {
          gsap.fromTo(c.words, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.4 * d, stagger: 0.08 * d, ease: 'back.out(2.4)', delay: 0.2 * d });
          gsap.to(c.brs, { opacity: 1, duration: 0.4 * d, delay: 0.1 * d });
        } else {
          gsap.to(c.words, { opacity: 0, duration: 0.25 * d });
          gsap.to(c.brs, { opacity: 0, duration: 0.25 * d });
        }
        gsap.to($('.st-cap .t1', el), { autoAlpha: ai ? 0 : 1, duration: 0.3 * d });
        gsap.to($('.st-cap .t2', el), { autoAlpha: ai ? 1 : 0, duration: 0.3 * d, delay: ai ? 0.2 * d : 0 });
        if (anim) hl(gsap.timeline(), $(ai ? '.st-cap .t2 .hl' : '.st-cap .t1 .hl', el), 0.4);
        if (anim) D.sfx('flip');
      };
      gsap.set($('.st-cap .t2', el), { autoAlpha: 0 });
      $('.st-tabs', el).addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) c.setMode(b.dataset.m); });
      void stage;
      const tl = D.tl(); kick(tl, el);
      tl.add(D.typed($('.st-line', el), { dur: 1.6 }), 0.2)
        .from($('.st-en', el), { opacity: 0, x: -30, duration: 0.6 }, 1.6)
        .from($('.st-hem', el), { opacity: 0, y: 40, duration: 0.7 }, 1.0)
        .from($('.st-shoes', el), { opacity: 0, y: 60, duration: 1.0, ease: 'power3.out' }, 0.6)
        .from($$('.st-tabs .tab', el), { x: -40, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform,opacity' }, 1.8);
      tap(tl, $('.st-b.b1', el), 2.0); tap(tl, $('.st-b.b2', el), 2.3); tap(tl, $('.st-b.b3', el), 2.6);
      tl.from($('.st-cap', el), { opacity: 0, y: 20, duration: 0.5 }, 2.9);
      hl(tl, $('.st-cap .t1 .hl', el), 3.2);
      const s1 = D.tl().from($('.st-hand', el), { opacity: 0, y: 16, duration: 0.6 }, 0.9);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.mode = null; c.setMode(atEnd ? 'ai' : 'human', false); },
    step(n, c) { c.setMode(n >= 1 ? 'ai' : 'human'); },
    live(el) {
      const p = $('.st-wave path', el), t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000; let d = 'M0 30';
        for (let x = 0; x <= 300; x += 5) { const env = Math.sin((x / 300) * Math.PI); d += `L${x} ${(30 + env * 20 * Math.sin(x * 0.11 - t * 5) * (0.6 + 0.4 * Math.sin(x * 0.031 + t * 1.3))).toFixed(1)}`; }
        p.setAttribute('d', d);
      };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 03 모달이란 ═════════ */
  D.define('modal', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.md-word', el), { y: 60, opacity: 0, duration: 0.8 }, 0.1)
        .from($('.md-word span', el), { opacity: 0, x: 40, duration: 0.6 }, 0.7)
        .from($('.md-def', el), { opacity: 0, y: 24, duration: 0.6 }, 0.9)
        .from($('.md-hand2', el), { opacity: 0, y: 14, duration: 0.5 }, 1.1);
      hl(tl, $('.md-def .hl', el), 1.4, { duration: 0.9 });
      tap(tl, $$('.md-in', el), 1.2, { stagger: 0.14 });
      pen(tl, $$('.md-ch', el), 1.7, { stagger: 0.12 });
      tl.from($('.md-head', el), { scale: 0.3, opacity: 0, duration: 0.6, ease: 'back.out(2)' }, 2.2)
        .from($('.md-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.6);
      const s1 = D.tl();
      pen(s1, $('.md-one', el), 0, { duration: 0.6 });
      tap(s1, $('.md-out', el), 0.4); hl(s1, $('.md-out .hl', el), 0.8);
      return [tl, s1];
    },
    live(el) {
      const chs = $$('.md-ch', el), one = $('.md-one', el), g = $('.md-dots', el);
      const dots = chs.map(() => [0, 1].map(() => S(g, 'circle', { class: 'md-dot', r: 10, cx: -40, cy: -40 }))).flat();
      const od = S(g, 'circle', { class: 'md-dot', r: 13, cx: -40, cy: -40 });
      const L = chs.map((p) => p.getTotalLength()), LO = one.getTotalLength(), t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000, ready = t > 2.4 || D.ctx[D.cur].tls[0].progress() > 0.95;
        chs.forEach((p, i) => [0, 1].forEach((k) => {
          const d = dots[i * 2 + k], q = (t * 0.55 + i * 0.17 + k * 0.5) % 1, pt = p.getPointAtLength(L[i] * q);
          d.setAttribute('cx', pt.x); d.setAttribute('cy', pt.y); d.style.opacity = ready ? 1 : 0;
        }));
        const q = (t * 0.9) % 1, pt = one.getPointAtLength(LO * q);
        od.setAttribute('cx', pt.x); od.setAttribute('cy', pt.y); od.style.opacity = D.step >= 1 ? 1 : 0;
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); g.innerHTML = ''; };
    },
  });

  /* ═════════ 04 길 위의 세 감각 ═════════ */
  D.define('street', {
    build(el, c) {
      const ans = $('.sr-ans', el), sws = $$('.sw', el);
      c.s = { txt: 1, col: 1, snd: 1 };
      const SEEN = { txt: '표지판: ‘횡단보도’', col: '신호등: 빨간불', snd: '뒤에서 경적 소리' };
      const V = {
        go: ['건넌다', '건너도 되는 곳이군요 — 빨간불도, 다가오는 차도 모른 채.'],
        stop: ['멈춘다', '빨간불이니 기다립니다.'],
        dodge: ['멈추고, 비켜선다', '차가 다가오고 있습니다. 곧바로 반응합니다.'],
        none: ['알 수 없다', '아무 감각도 없으면 판단할 근거가 없습니다.'],
      };
      c.render = (flash) => {
        const r = ALG.cross(c.s);
        ['txt', 'col', 'snd'].forEach((k) => el.classList.toggle('off-' + k, !c.s[k]));
        sws.forEach((b) => b.classList.toggle('on', !!c.s[b.dataset.s]));
        const [v, why] = V[r.verdict];
        $('b', ans).textContent = v;
        $('p', ans).innerHTML = (r.seen.length ? r.seen.map((k) => SEEN[k]).join(' · ') + ' → ' : '') + why;
        ans.classList.toggle('bad', r.verdict === 'go');
        if (flash) { gsap.fromTo($('b', ans), { x: -14 }, { x: 0, duration: 0.4, ease: 'back.out(3)' }); D.sfx(r.verdict === 'go' ? 'thud' : 'key'); }
      };
      c.preset = (p, flash) => { c.s = p === 'old' ? { txt: 1, col: 0, snd: 0 } : { txt: 1, col: 1, snd: 1 }; c.render(flash); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.sw'), p = e.target.closest('.sr-pre .btn');
        if (b) { const k = b.dataset.s; c.s[k] = c.s[k] ? 0 : 1; c.render(true); }
        else if (p) c.preset(p.dataset.p, true);
      });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sr-pic', el), { opacity: 0, x: -60, duration: 0.9, ease: 'power3.out' }, 0.1)
        .from($('.sr-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.3)
        .from(sws, { x: 50, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.7)
        .from($$('.sr-pre, .sr-ans, .sr-src', el), { y: 24, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.1)
        .from($('.sr-sign b', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(3)' }, 1.0);
      const s1 = D.tl();
      s1.from($('.sr-foot', el), { y: 24, opacity: 0, duration: 0.6 }, 0.2);
      hl(s1, $('.sr-foot .hl', el), 0.6);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.preset(atEnd ? 'old' : 'human', false); },
    step(n, c) { c.preset(n >= 1 ? 'old' : 'human', true); },
  });

  /* ═════════ 05 텍스트의 감옥 ═════════ */
  D.define('prison', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.pr-ill', el), { opacity: 0, y: 50, duration: 1.1, ease: 'power3.out' }, 0.3)
        .from($('.pr-lead', el), { y: 24, opacity: 0, duration: 0.6 }, 0.8)
        .from($('.pr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      const s1 = D.tl(); tap(s1, $('.pr-card.k1', el), 0, { rotation: -6 }); hl(s1, $('.k1 .hl', el), 0.45);
      const s2 = D.tl(); tap(s2, $('.pr-card.k2', el), 0, { rotation: 6 }); hl(s2, $('.k2 .hl', el), 0.45);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 06 숫자의 바다 ═════════ */
  D.define('nums', {
    build(el, c) {
      const cv = $('.nm-view canvas', el), ctx = cv.getContext('2d'), off = document.createElement('canvas'), oc = off.getContext('2d');
      const knob = $('.nm-knob', el), fill = $('.nm-fill', el), track = $('.nm-track', el), out = $('.nm-ctl output', el);
      const cnt = $('.nm-count b', el), how = $('.nm-how', el), axis = $('.nm-axis', el);
      const apple = new Image(); apple.src = 'img/ob_apple.webp'; apple.onload = () => c.draw && c.draw();
      c.k = 'img'; c.f = { img: 1, snd: 1 };
      const nOf = (f) => Math.round(8 * 2 ** (f * 7));                       // 8 → 1,024
      const rOf = (f) => Math.round(50 * (44100 / 50) ** f);                  // 1초에 50번 → 44,100번
      c.val = () => (c.k === 'img' ? nOf(c.f.img) : rOf(c.f.snd));
      c.draw = () => {
        const k = c.k; el.classList.remove('k-txt', 'k-img', 'k-snd'); el.classList.add('k-' + k);
        $$('.nm-tabs .tab', el).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
        const f = k === 'txt' ? 0 : c.f[k];
        gsap.set(knob, { x: f * 420 }); gsap.set(fill, { scaleX: f });
        const ink = D.color('ink');
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 640, 640);
        if (k === 'img') {
          const n = nOf(f); out.textContent = `${fmt(n)} × ${fmt(n)}`;
          if (apple.complete && apple.naturalWidth) {
            if (n < 640) {
              off.width = n; off.height = n; oc.imageSmoothingEnabled = true; oc.drawImage(apple, 0, 0, n, n);
              ctx.imageSmoothingEnabled = false; ctx.drawImage(off, 0, 0, 640, 640);
            } else { ctx.imageSmoothingEnabled = true; ctx.drawImage(apple, 0, 0, 640, 640); }
          }
          if (n <= 32) { ctx.strokeStyle = D.rgba('ink', 0.22); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 1; i < n; i++) { const p = Math.round((i * 640) / n) + 0.5; ctx.moveTo(p, 0); ctx.lineTo(p, 640); ctx.moveTo(0, p); ctx.lineTo(640, p); } ctx.stroke(); }
          cnt.textContent = fmt(ALG.imgNums(n));
          how.innerHTML = `가로 ${fmt(n)} × 세로 ${fmt(n)} = 픽셀 <b>${fmt(n * n)}개</b>, 픽셀마다 빨강·초록·파랑 숫자 3개. 기계는 이 숫자들 속에서 ‘사과’를 찾아내야 합니다.`;
          axis.textContent = n < 640 ? `${n}×${n} 픽셀로 본 사과` : '원본 해상도에 가까운 사과';
        } else if (k === 'snd') {
          const rate = rOf(f), N = ALG.sndNums(rate); out.textContent = `1초에 ${fmt(rate)}번`;
          ctx.strokeStyle = D.rgba('ink', 0.25); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 320); ctx.lineTo(640, 320); ctx.stroke();
          const amp = 260;
          if (N <= 640) {
            ctx.strokeStyle = D.color('sky'); ctx.lineWidth = Math.max(1, Math.min(5, 640 / N / 2));
            ctx.beginPath(); for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * 640; ctx.moveTo(x, 320); ctx.lineTo(x, 320 - ALG.croak(i / rate) * amp); } ctx.stroke();
            ctx.fillStyle = D.color('red'); const r = Math.max(1.5, Math.min(6, 640 / N / 2.5));
            for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N) * 640; ctx.beginPath(); ctx.arc(x, 320 - ALG.croak(i / rate) * amp, r, 0, 7); ctx.fill(); }
          } else {
            ctx.strokeStyle = D.color('red'); ctx.lineWidth = 2; ctx.beginPath();
            const per = N / 640;
            for (let x = 0; x < 640; x++) {
              let lo = 1, hi = -1; const a = Math.floor(x * per), b = Math.max(a + 1, Math.floor((x + 1) * per));
              for (let i = a; i < b; i += Math.max(1, Math.floor((b - a) / 24))) { const v = ALG.croak(i / rate); lo = Math.min(lo, v); hi = Math.max(hi, v); }
              ctx.moveTo(x + 0.5, 320 - hi * amp); ctx.lineTo(x + 0.5, 320 - lo * amp + 1);
            }
            ctx.stroke();
          }
          cnt.textContent = fmt(N);
          how.innerHTML = `1초짜리 울음소리를 1초에 ${fmt(rate)}번 재면 <b>${fmt(N)}개</b>의 숫자(파형). ${rate < 2000 ? '듬성듬성 재면 소리가 뭉개집니다 — 들어 보세요.' : '촘촘히 잴수록 원래 소리에 가까워지지만, 숫자도 그만큼 늘어납니다.'}`;
          axis.textContent = '시간 → 1초 · 점 하나가 숫자 하나';
        } else {
          out.textContent = '—';
          cnt.textContent = '2';
          how.innerHTML = '‘사과’는 글자 <b>2개</b>. 컴퓨터는 글자마다 번호 하나로 저장합니다. 언어는 인간이 이미 고도로 추상화해 둔 기호 체계입니다.';
          axis.textContent = '';
        }
      };
      let drag = false;
      const at = (e) => { if (c.k === 'txt') return; const r = track.getBoundingClientRect(); c.user = true; c.f[c.k] = D.clamp((e.clientX - r.left) / r.width, 0, 1); c.draw(); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; D.sfx('tick'); });
      track.addEventListener('pointercancel', () => { drag = false; });
      $('.nm-tabs', el).addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b) return; c.user = true; c.k = b.dataset.k; D.sfx('flip'); c.draw(); });
      $('.nm-play', el).addEventListener('click', () => play(ALG.croak, 0.95, rOf(c.f.snd)));
      const o = { f: 0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nm-view', el), { opacity: 0, scale: 0.94, duration: 0.6 }, 0.1)
        .from($('.nm-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.2)
        .from($$('.nm-tabs .tab', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.5)
        .from($$('.nm-ctl, .nm-count, .nm-how', el), { x: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.7)
        .fromTo(o, { f: 0 }, { f: 1, duration: 2.6, ease: 'power2.in', onUpdate() { if (!c.user) { c.f.img = o.f; c.draw(); } } }, 0.9)
        .from($('.nm-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.0)
        .from($('.nm-src', el), { opacity: 0, duration: 0.5 }, 3.2);
      const s1 = D.tl(); tap(s1, $('.nm-primer', el), 0, { rotation: 6 }); hl(s1, $('.nm-primer .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.user = false; c.k = 'img'; c.f = { img: 0, snd: 0.35 }; c.draw(); },
  });

  /* ═════════ 07 하나의 좌표계 ═════════ */
  /** 학습한 2차원 좌표를 화면 좌표로: 모든 점이 들어가게 맞춘다 */
  const fitView = (pts, W, H, pad) => {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const s = Math.min((W - 2 * pad) / Math.max(1e-6, x1 - x0), (H - 2 * pad) / Math.max(1e-6, y1 - y0));
    return { s, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, W, H };
  };
  const toPx = (v, [x, y]) => [v.W / 2 + (x - v.cx) * v.s, v.H / 2 - (y - v.cy) * v.s];
  D.define('shared', {
    build(el, c) {
      const M = (c.M = ALG.makeModel(13).train(600));
      const svg = $('.sh-map svg', el), read = $('.sh-read', el);
      const T = ALG.TRAIN, pts = [];
      T.forEach((i) => pts.push(M.enc('txt', i), M.enc('img', i)));
      ALG.SND.forEach((_, n) => pts.push(M.enc('snd', n)));
      const MW = 780, MH = 600, v = (c.v = fitView(pts, MW, MH, 80));
      const [ox, oy] = toPx(v, [0, 0]);
      S(svg, 'path', { class: 'mp-ax', d: `M${ox} 16V${MH - 16}M16 ${oy}H${MW - 16}` });
      c.lbs = {};
      T.forEach((i) => {
        const [x, y] = toPx(v, M.enc('txt', i));
        S(svg, 'path', { class: 'mp-ax', d: `M${x - 7} ${y}h14M${x} ${y - 7}v14` });
        c.lbs[ALG.CON[i].id] = S(svg, 'text', { class: 'mp-lb', x, y: y + 34, 'text-anchor': 'middle' }); c.lbs[ALG.CON[i].id].textContent = ALG.CON[i].w;
      });
      c.layer = S(svg, 'g');
      // 입력 카드
      const mk = (row, html, cls, data) => { const b = document.createElement('button'); b.className = 'shc ' + cls; b.innerHTML = html; Object.assign(b.dataset, data); $(`.${row} .sh-cards`, el).appendChild(b); return b; };
      ['apple', 'dog', 'light', 'pan'].forEach((id) => mk('r-img', `<img src="img/${IMG[id]}.webp" alt="${ALG.CON[CI(id)].w} 사진"><small>사진</small>`, 'p', { kind: 'img', i: CI(id) }));
      ['apple', 'dog', 'light', 'pan'].forEach((id) => mk('r-txt', `<b>‘${ALG.CON[CI(id)].w}’</b><small>낱말</small>`, 'w', { kind: 'txt', i: CI(id) }));
      ALG.SND.forEach((s, n) => mk('r-snd', `<svg viewBox="0 0 110 50"><path d="${wavePath(110, 46, n + 3)}"/></svg><b>${s.w}</b>`, 's', { kind: 'snd', i: n }));
      const flyer = document.createElement('i'); flyer.className = 'sh-flyer'; el.appendChild(flyer);
      const ENC = { img: '시각 인코더', txt: '텍스트 인코더', snd: '오디오 인코더' };
      const stageXY = (r) => { const sr = $('#stage').getBoundingClientRect(); return [(r.left + r.width / 2 - sr.left) / D.scale, (r.top + r.height / 2 - sr.top) / D.scale]; };
      c.marks = []; c.tws = [];
      c.place = (kind, i) => {
        const e = M.enc(kind, i), [x, y] = toPx(v, e), g = S(c.layer, 'g');
        S(g, 'circle', { class: 'mp-dot', cx: x, cy: y, r: 7 });
        const off = { img: [-46, -40], txt: [40, -2], snd: [-40, 42] }[kind], vx = x + off[0], vy = y + off[1];
        S(g, 'line', { x1: x, y1: y, x2: vx, y2: vy, class: 'mp-trail' });
        if (kind === 'img') { const t = thumb(g, ALG.CON[i].id, 30); t.setAttribute('class', 'mp-img'); t.setAttribute('transform', `translate(${vx} ${vy})`); }
        else if (kind === 'txt') { const ch = S(g, 'g', { class: 'mp-chip' }), w = ALG.CON[i].w.length * 22 + 26; S(ch, 'rect', { x: vx, y: vy - 18, width: w, height: 36, rx: 6 }); S(ch, 'text', { x: vx + 13, y: vy + 8 }).textContent = ALG.CON[i].w; }
        else { const sg = S(g, 'g', { class: 'mp-snd', transform: `translate(${vx} ${vy})` }); S(sg, 'circle', { cx: 0, cy: 0, r: 24 }); S(sg, 'path', { d: 'M-14 0L-9 -8L-4 8L1 -12L6 10L11 -5L15 0' }); }
        const near = M.rank(kind, i, T)[0].k;
        Object.values(c.lbs).forEach((l) => l.classList.remove('hit'));
        c.lbs[ALG.CON[near].id].classList.add('hit');
        gsap.from(g, { scale: 0, svgOrigin: `${x} ${y}`, duration: 0.45, ease: 'back.out(2.6)' });
        const name = kind === 'snd' ? ALG.SND[i].w : ALG.CON[i].w;
        read.innerHTML = `${ENC[kind]} · ${name} → <b>(${e[0].toFixed(2)}, ${e[1].toFixed(2)})</b> · 가장 가까운 자리: <b>${ALG.CON[near].w}</b>`;
        c.marks.push(g);
        if (c.marks.length > 14) c.marks.shift().remove();
      };
      c.send = (btn) => {
        const kind = btn.dataset.kind, i = +btn.dataset.i;
        const [sx, sy] = stageXY(btn.getBoundingClientRect()), sv = svg.getBoundingClientRect(), e = M.enc(kind, i), [px, py] = toPx(v, e);
        const sr = $("#stage").getBoundingClientRect(), k = sv.width / MW;
        const tx = (sv.left - sr.left + px * k) / D.scale, ty = (sv.top - sr.top + py * k) / D.scale;
        btn.classList.add('go'); D.sfx('key');
        c.tws.push(gsap.fromTo(flyer, { x: sx, y: sy, opacity: 1, scale: 1 }, { x: tx, y: ty, duration: 0.7, ease: 'power2.inOut',
          onComplete() { gsap.set(flyer, { opacity: 0 }); btn.classList.remove('go'); c.place(kind, i); D.sfx('tick'); } }));
      };
      c.clear = () => { c.tws.forEach((t) => t.kill()); c.tws = []; gsap.set(flyer, { opacity: 0 }); c.marks.forEach((g) => g.remove()); c.marks = []; Object.values(c.lbs).forEach((l) => l.classList.remove('hit')); read.textContent = '카드를 눌러 좌표계로 보내 보세요'; $$('.shc', el).forEach((b) => b.classList.remove('go')); };
      el.addEventListener('click', (e) => { const b = e.target.closest('.shc'); if (b) c.send(b); else if (e.target.closest('.sh-clear')) c.clear(); });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sh-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sh-apple', el), { opacity: 0, y: 20, duration: 0.6 }, 0.4)
        .from($$('.sh-row', el), { x: -50, opacity: 0, stagger: 0.12, duration: 0.5 }, 0.6)
        .from($('.sh-map', el), { opacity: 0, scale: 0.95, duration: 0.7 }, 0.4)
        .from($$('.mp-lb', svg), { opacity: 0, stagger: 0.05, duration: 0.3 }, 1.0)
        .from($('.sh-src', el), { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.sh-apple .hl', el), 1.0, { duration: 1.0 });
      const s1 = D.tl(); tap(s1, $('.sh-def', el), 0, { rotation: -5 }); hl(s1, $('.sh-def .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) {
      c.clear();
      const img = $(`.r-img .shc[data-i="${CI('apple')}"]`, el), txt = $(`.r-txt .shc[data-i="${CI('apple')}"]`, el);
      if (atEnd) { c.place('img', CI('apple')); c.place('txt', CI('apple')); return; }
      c.demo = [gsap.delayedCall(1.9, () => c.send(img)), gsap.delayedCall(3.0, () => c.send(txt))];
    },
    leave(el, c) { (c.demo || []).forEach((d) => d.kill()); c.tws.forEach((t) => t.kill()); },
  });

  /* ═════════ 08 셀프 · 크로스 어텐션 ═════════ */
  const PNAME = ['빈 곳', '빈 곳', '피어오르는 김', '팬 손잡이', '반쪽 양파', '썬 양파와 칼', '기름 두른 후라이팬', '후라이팬', '도마', '썬 양파', '불', '가스레인지'];
  D.define('cross', {
    build(el, c) {
      const qbox = $('.cr-q', el), grid = $('.cr-grid', el), how = $('.cr-how', el), ans = $('.cr-ans b', el);
      c.qs = ALG.Q.map((q, i) => { const b = document.createElement('button'); b.className = 'qw'; b.dataset.i = i; b.innerHTML = `<u></u><span>${q.w}</span><i></i>`; qbox.appendChild(b); return b; });
      c.ps = ALG.PATCH.map(() => { const s = document.createElement('span'); s.innerHTML = '<u></u><i></i>'; grid.appendChild(s); return s; });
      const lines = S(null, 'svg', { class: 'cr-lines', viewBox: '0 0 1920 1080' }); el.appendChild(lines);
      c.mode = 'self'; c.q = 2;
      const pc = (k) => { const col = k % 4, row = (k / 4) | 0; return [120 + 3 + (col + 0.5) * 225, 450 + 3 + (row + 0.5) * 159]; };
      c.render = (flash) => {
        el.classList.toggle('m-self', c.mode === 'self');
        $$('.cr-tabs .tab', el).forEach((b) => b.classList.toggle('on', b.dataset.m === c.mode));
        c.qs.forEach((b, i) => b.classList.toggle('q', i === c.q));
        const q = ALG.Q[c.q]; lines.innerHTML = '';
        if (c.mode === 'self') {
          const w = ALG.attend(q.q, ALG.QK);
          c.qs.forEach((b, i) => { gsap.to($('u', b), { opacity: i === c.q ? 0 : w[i] * 1.6, duration: 0.3 }); $('i', b).textContent = Math.round(w[i] * 100) + '%'; });
          c.ps.forEach((p) => { gsap.set($('u', p), { opacity: 0 }); gsap.set($('i', p), { opacity: 0 }); });
          const top = w.map((x, i) => [x, i]).filter(([, i]) => i !== c.q).sort((a, b) => b[0] - a[0])[0];
          how.innerHTML = `<b>셀프 어텐션</b> — 낱말 ‘${q.w}’에서 출발해 같은 문장 안의 낱말들을 살핍니다(가장 많이 본 다른 낱말: ‘${ALG.Q[top[1]].w}’ ${Math.round(top[0] * 100)}%). 문장 안에서 단어와 단어의 관계를 분석해, <span class="hl">앞뒤 문맥</span>만으로 답을 냅니다.`;
          ans.textContent = '“양파는 보통 볶거나, 국에 넣지요.”';
        } else {
          const w = ALG.attend(q.q, ALG.PATCH);
          c.qs.forEach((b) => { gsap.to($('u', b), { opacity: 0, duration: 0.2 }); $('i', b).textContent = ''; });
          c.ps.forEach((p, k) => { gsap.to($('u', p), { opacity: Math.min(0.62, w[k] * 1.3), duration: 0.35 }); const t = $('i', p); t.textContent = Math.round(w[k] * 100) + '%'; gsap.to(t, { opacity: w[k] >= 0.05 ? 1 : 0, duration: 0.3 }); });
          const qb = c.qs[c.q], sx = qb.offsetLeft + 120 + qb.offsetWidth / 2, sy = 278 + qb.offsetHeight;
          w.map((x, k) => [x, k]).sort((a, b) => b[0] - a[0]).slice(0, 3).forEach(([x, k]) => {
            const [px, py] = pc(k), p = S(lines, 'path', { d: `M${sx} ${sy}C${sx} ${sy + 80} ${px} ${py - 110} ${px} ${py}`, 'stroke-width': (2 + x * 14).toFixed(1), pathLength: 1, 'stroke-dasharray': '1 2' });
            gsap.fromTo(p, { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.out' });
          });
          const k = w.indexOf(Math.max(...w));
          how.innerHTML = `<b>크로스 어텐션</b> — 낱말 ‘${q.w}’에서 출발해 사진의 칸들을 살핍니다(가장 많이 본 칸: ${PNAME[k]} ${Math.round(w[k] * 100)}%). 서로 다른 형태의 데이터가 <span class="hl">대화를 나누며 연결</span>됩니다.`;
          ans.textContent = '“달궈진 후라이팬에 넣고 볶으세요.”';
        }
        if (flash) { hl(gsap.timeline(), $('.cr-how .hl', el), 0.1); gsap.fromTo(ans, { x: -12 }, { x: 0, duration: 0.4, ease: 'back.out(3)' }); }
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.qw'), t = e.target.closest('.cr-tabs .tab');
        if (b) { c.q = +b.dataset.i; D.sfx('key'); c.render(true); }
        else if (t) { c.mode = t.dataset.m; D.sfx('flip'); c.render(true); }
      });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cr-title', el), { y: 40, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.qs, { y: 40, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.4)
        .from($('.cr-pic', el), { opacity: 0, y: 40, duration: 0.7 }, 0.6)
        .from($$('.cr-side > *', el), { x: 40, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.8)
        .from($('.cr-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5);
      const s1 = D.tl().fromTo($('.cr-pic', el), { scale: 1 }, { scale: 1.02, duration: 0.2, yoyo: true, repeat: 1, ease: 'power1.out' }, 0);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) { c.q = 2; c.mode = atEnd ? 'cross' : 'self'; c.render(false); },
    step(n, c) { c.mode = n >= 1 ? 'cross' : 'self'; c.q = 2; c.render(true); },
  });

  /* ═════════ 09 비즈니스 ═════════ */
  D.define('biz', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.bz-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      tap(tl, $('.z1', el), 0.5, { rotation: -6, y: 60 }); hl(tl, $$('.z1 .hl', el), 1.0);
      tl.from($('.z1 q', el), { opacity: 0, x: -20, duration: 0.5 }, 1.2);
      const s1 = D.tl(); tap(s1, $('.z2', el), 0, { rotation: 6, y: 60 }); hl(s1, $('.z2 .hl', el), 0.5);
      const s2 = D.tl(); tap(s2, $('.z3', el), 0, { rotation: -6, y: 60 }); hl(s2, $('.z3 .hl', el), 0.5);
      return [tl, s1, s2];
    },
  });

  /* ═════════ 10 체화된 지능 ═════════ */
  D.define('robot', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rb-pre', el), { x: -40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.rb-title', el), { y: 80, opacity: 0, duration: 0.9, ease: 'power4.out' }, 0.3)
        .from($('.rb-ill', el), { x: 120, opacity: 0, duration: 1.1, ease: 'power3.out' }, 0.3)
        .from($$('.rb-flow > *', el), { y: 20, opacity: 0, stagger: 0.12, duration: 0.4, ease: 'back.out(2)' }, 1.0)
        .from($('.rb-txt', el), { opacity: 0, y: 20, duration: 0.6 }, 1.8)
        .from($('.rb-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 2.2);
      hl(tl, $('.rb-pre .hl', el), 0.7);
      return [tl];
    },
    live(el) {
      const tw = gsap.to($('.rb-ill', el), { y: -10, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1.4 });
      return () => { tw.kill(); gsap.set($('.rb-ill', el), { y: 0 }); };
    },
  });

  /* ═════════ 11 CLIP ═════════ */
  const splitCap = (s) => { if (s.length <= 9) return [s]; const sp = [...s].map((ch, i) => (ch === ' ' ? i : -1)).filter((i) => i > 0); const k = sp.reduce((b, i) => (Math.abs(i - s.length / 2) < Math.abs(b - s.length / 2) ? i : b), sp[0]); return [s.slice(0, k), s.slice(k + 1)]; };
  D.define('clip', {
    build(el, c) {
      const handP = $('.cl-hand', el), svg = $('.cl-map svg', el), lossP = $('.cl-loss .ln', el), stepB = $('.cl-step', el), okB = $('.cl-ok', el), runB = $('[data-act=run]', el);
      const T = ALG.TRAIN, W = 960, H = 760;
      const gl = S(svg, 'g'), gi = S(svg, 'g'), gc = S(svg, 'g');
      c.items = T.map((i) => {
        const id = ALG.CON[i].id, link = S(gl, 'line', { class: 'cp-link' });
        const img = thumb(gi, id, 34); img.setAttribute('class', 'cp-img');
        const cap = S(gc, 'g', { class: 'cp-cap' }), lines = splitCap(ALG.CON[i].cap), w = Math.max(...lines.map((l) => l.length)) * 18 + 24, h = lines.length * 24 + 16;
        S(cap, 'rect', { x: -w / 2, y: -h / 2, width: w, height: h, rx: 6 });
        lines.forEach((l, k) => { S(cap, 'text', { x: 0, y: -h / 2 + 28 + k * 24, 'text-anchor': 'middle' }).textContent = l; });
        return { i, link, img, cap, w };
      });
      c.reset = () => {
        c.run = false; runB.textContent = '▶ 학습'; runB.classList.remove('on');
        c.M = ALG.makeModel(13); c.view = null; c.done = false;
        c.draw(true);
        lossP.setAttribute('d', '');
      };
      c.draw = (snap) => {
        const M = c.M, P = [];
        c.items.forEach((it) => { it.u = M.enc('img', it.i); it.v = M.enc('txt', it.i); P.push(it.u, it.v); });
        // 보기 좋게 돌려 놓기: 점들이 가장 넓게 퍼진 방향을 지도의 대각선에 맞춘다(회전·확대는 거리 관계를 바꾸지 않는다)
        const mx0 = P.reduce((s, p) => s + p[0], 0) / P.length, my0 = P.reduce((s, p) => s + p[1], 0) / P.length;
        let sxx = 0, syy = 0, sxy = 0; P.forEach(([x, y]) => { sxx += (x - mx0) ** 2; syy += (y - my0) ** 2; sxy += (x - mx0) * (y - my0); });
        const alpha = 0.5 * Math.atan2(2 * sxy, sxx - syy), phi = -Math.atan2(H - 220, W - 420);
        let th = phi - alpha;
        if (c.view && !snap) { let d = th - c.view.th; d = ((d + Math.PI / 2) % Math.PI + Math.PI) % Math.PI - Math.PI / 2; th = c.view.th + d * 0.12; }
        const rot = (p) => { const x = p[0] - mx0, y = p[1] - my0; return [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)]; };
        const RP = P.map(rot), tv = fitView(RP, W - 260, H, 100);
        tv.W = W - 260;
        if (!c.view || snap) c.view = { ...tv, th };
        else { const a = 0.12; c.view = { W: tv.W, H, th, s: c.view.s + (tv.s - c.view.s) * a, cx: c.view.cx + (tv.cx - c.view.cx) * a, cy: c.view.cy + (tv.cy - c.view.cy) * a }; }
        const V = c.items.map((it) => it.v);
        let ok = 0;
        c.items.forEach((it, n) => {
          const [ax, ay] = toPx(c.view, rot(it.u)), [bx, by] = toPx(c.view, rot(it.v));
          const d = V.map((v) => (it.u[0] - v[0]) ** 2 + (it.u[1] - v[1]) ** 2), hit = d.indexOf(Math.min(...d)) === n;
          ok += hit;
          it.link.setAttribute('x1', ax); it.link.setAttribute('y1', ay); it.link.setAttribute('x2', bx); it.link.setAttribute('y2', by);
          it.img.setAttribute('transform', `translate(${ax.toFixed(1)} ${ay.toFixed(1)})`);
          it.cap.setAttribute('transform', `translate(${(bx + 44 + it.w / 2).toFixed(1)} ${by.toFixed(1)})`);
          [it.link, it.img, it.cap].forEach((e) => e.classList.toggle('ok', hit));
        });
        okB.textContent = ok; stepB.textContent = fmt(M.step);
        const say = M.step === 0 ? '처음엔 사진은 사진끼리, 설명은 설명끼리 따로 논다' : ok === c.items.length ? '짝끼리 같은 자리로 — 같은 의미 공간!' : '짝을 찾아가는 중…';
        if (say !== c.say) { c.say = say; handP.textContent = say; }
        const L = M.loss, n = L.length, mx = Math.max(1, ...L.slice(0, 3)), d = [];
        for (let k = 0; k < n; k += Math.max(1, Math.ceil(n / 200))) d.push(`${d.length ? 'L' : 'M'}${(40 + (k / 300) * 516).toFixed(1)} ${(96 - Math.min(1, L[k] / mx) * 84).toFixed(1)}`);
        lossP.setAttribute('d', d.join(''));
        return ok;
      };
      c.tick = () => {
        if (!c.run) { c.draw(false); return; }
        c.fr = (c.fr || 0) + 1; const st = c.M.step;
        const per = st < 60 ? (c.fr % 4 ? 0 : 1) : st < 150 ? 1 : 3;
        for (let k = 0; k < per; k++) c.M.stepClip();
        const ok = c.draw(false);
        if (c.M.step >= 300) { c.run = false; c.done = true; runB.textContent = '▶ 학습'; runB.classList.remove('on'); D.sfx('bell'); void ok; }
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.cl-btns [data-act]'); if (!b) return;
        if (b.dataset.act === 'reset') { c.reset(); D.sfx('flip'); return; }
        if (c.done) c.reset();
        c.run = !c.run; runB.textContent = c.run ? '❚❚ 멈춤' : '▶ 학습'; runB.classList.toggle('on', c.run);
      });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cl-map', el), { opacity: 0, scale: 0.95, duration: 0.7 }, 0.1)
        .from(c.items.map((it) => it.img), { opacity: 0, duration: 0.4, stagger: 0.05 }, 0.5)
        .from(c.items.map((it) => it.cap), { opacity: 0, duration: 0.4, stagger: 0.05 }, 0.7)
        .from($('.cl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.2)
        .from($$('.cl-side > :not(.cl-title)', el), { x: 40, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.5);
      hl(tl, $('.cl-how .hl', el), 1.3, { duration: 0.9 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { c.run = false; },
    live(el, c) { const t = () => c.tick(); gsap.ticker.add(t); return () => gsap.ticker.remove(t); },
  });

  /* ═════════ 12 제로샷 ═════════ */
  const ZORDER = ['fox', 'apple', 'light', 'car', 'pan', 'onion', 'shoes', 'frog', 'dog'];
  D.define('zero', {
    build(el, c) {
      const svg = $('.zr-svg', el), box = $('.zr-cands', el), msg = $(".zr-msg", el), CX = 612, CY = 560, Y0 = 146, DY = 72;
      const put = (o) => { o.d.style.top = o.y + 'px'; o.ln.setAttribute('d', `M${CX} ${CY}C${CX + 170} ${CY} ${960 - 170} ${o.y + 30} 960 ${o.y + 30}`); };
      c.cs = ZORDER.map((id, k) => {
        const d = document.createElement('div'); d.className = 'zc' + (id === 'fox' ? ' fox' : '');
        d.innerHTML = `<u></u><b>‘${ALG.CON[CI(id)].cap}’</b><i>0%</i>`; box.appendChild(d);
        const ln = S(svg, 'path', { class: 'zr-ln', pathLength: 1, 'stroke-dasharray': '1 2' });
        const o = { id, k: CI(id), d, ln, p: 0, y: Y0 + k * DY }; put(o); return o;
      });
      c.seed = 13;
      c.show = (anim) => {
        const M = ALG.makeModel(c.seed).train(600), r = M.rank('img', CI('fox'));
        const P = {}, R = {}; r.forEach((x, n) => { P[x.k] = x.p; R[x.k] = n; });
        const win = r[0].k, du = anim ? 1 : 0;
        c.cs.forEach((o) => {
          const p = P[o.k];
          o.d.classList.toggle('win', o.k === win); o.ln.classList.toggle('win', o.k === win);
          gsap.to(o.ln, { attr: { 'stroke-width': 2 + p * 14 }, opacity: 0.22 + p * 0.78, duration: 0.6 * du });
          gsap.to(o, { y: Y0 + R[o.k] * DY, duration: 0.7 * du, ease: 'power3.inOut', delay: 0.25 * du, onUpdate: () => put(o) });
          gsap.to($('u', o.d), { width: (p * 100).toFixed(1) + '%', duration: 0.8 * du });
          const t = { v: o.p }; o.p = p;
          gsap.to(t, { v: p, duration: 0.8 * du, onUpdate() { $('i', o.d).textContent = (t.v * 100 < 1 && t.v > 0.0005 ? '<1' : Math.round(t.v * 100)) + '%'; } });
          if (!anim) put(Object.assign(o, { y: Y0 + R[o.k] * DY }));
        });
        const w = ALG.CON[win];
        msg.innerHTML = w.id === 'fox'
          ? `<b>정답!</b> 처음 보는 사진인데, 아홉 설명 중 ‘사막여우’와 가장 가깝습니다(${Math.round(r[0].p * 100)}%). <span class="mono">출발점 #${c.seed}</span>`
          : `<b>이번엔 틀렸습니다.</b> ‘${w.cap}’${jo(w.cap, '과', '와')} 헷갈렸네요(${Math.round(r[0].p * 100)}%). 2차원으로 줄인 작은 시연이라 생기는 일입니다. <span class="mono">출발점 #${c.seed}</span>`;
        if (anim) D.sfx(w.id === 'fox' ? 'bell' : 'thud');
      };
      $('[data-act=again]', el).addEventListener('click', () => { c.seed++; c.show(true); });
      c.show(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.zr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.zr-fox', el), { scale: 0.6, rotation: -10, opacity: 0, duration: 0.7, ease: 'back.out(1.8)' }, 0.3)
        .from(c.cs.map((o) => o.ln), { strokeDashoffset: 1.02, duration: 0.5, stagger: 0.06 }, 0.8)
        .from(c.cs.map((o) => o.d), { x: 40, opacity: 0, duration: 0.4, stagger: 0.06, ease: 'back.out(2)' }, 0.9)
        .from($('.zr-head', el), { opacity: 0, duration: 0.4 }, 0.8)
        .from($('.zr-ctl', el), { opacity: 0, y: 20, duration: 0.5 }, 1.6)
        .from($('.zr-txt', el), { opacity: 0, y: 20, duration: 0.5 }, 1.8)
        .from($('.zr-src', el), { opacity: 0, duration: 0.5 }, 2.0);
      hl(tl, $('.zr-txt .hl', el), 2.1);
      const s1 = D.tl(); tap(s1, $('.zr-note', el), 0, { rotation: 6 }); hl(s1, $('.zr-note .hl', el), 0.45);
      return [tl, s1];
    },
    enter(el, c) { c.seed = 13; c.cs.forEach((o) => { o.p = 0; }); c.show(true); },
  });

  /* ═════════ 13 인코더와 디코더 ═════════ */
  D.define('codec', {
    build(el, c) {
      const svg = $('.cd-svg', el), msg = $('.cd-msg', el);
      c.ars = [[310, 380], [820, 860], [1060, 1100], [1540, 1610]].map(([a, b]) => S(svg, 'path', { class: 'cd-ar', d: `M${a} 555H${b - 6}M${b - 20} 543L${b - 6} 555L${b - 20} 567`, pathLength: 1 }));
      $$('.cd-vec i', el).forEach((b, k) => { b.style.height = [62, 120, 44, 150, 90, 70, 110][k] + 'px'; });
      const MSG = {
        both: '7장에서 소개한 트랜스포머 구조는 원래 인코더와 디코더를 <b>모두</b> 가지고 있었습니다. 그런데 이후의 연구에서 흥미로운 분화가 일어납니다.',
        enc: '구글의 <b>BERT</b>는 인코더만 사용해 <span class="hl">문장의 의미를 깊이 이해</span>하는 데 특화되었습니다.',
        dec: '오픈AI의 <b>GPT</b>는 디코더만 사용해 <span class="hl">텍스트를 생성</span>하는 데 집중했습니다.',
      };
      c.set = (v, anim) => {
        c.v = v;
        $$('.cd-tabs .tab', el).forEach((b) => b.classList.toggle('on', b.dataset.v === v));
        $('.cd-box.enc', el).classList.toggle('dim', v === 'dec'); $('.cd-box.dec', el).classList.toggle('dim', v === 'enc');
        $('.cd-box.enc', el).classList.toggle('hot', v === 'enc'); $('.cd-box.dec', el).classList.toggle('hot', v === 'dec');
        msg.innerHTML = MSG[v];
        if (anim) { const h = $('.cd-msg .hl', el); if (h) hl(gsap.timeline(), h, 0.1); gsap.from(msg, { opacity: 0, y: 10, duration: 0.35 }); D.sfx('flip'); }
      };
      $('.cd-tabs', el).addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) c.set(b.dataset.v, true); });
      c.set('both', false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cd-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.n-in', el), { x: -40, opacity: 0, duration: 0.5 }, 0.4);
      pen(tl, c.ars[0], 0.7, { duration: 0.4 });
      tap(tl, $('.cd-box.enc', el), 0.9); hl(tl, $('.enc .hl', el), 1.3);
      pen(tl, c.ars[1], 1.4, { duration: 0.4 });
      tl.from($$('.cd-vec i', el), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.05, duration: 0.4, ease: 'back.out(2)' }, 1.5)
        .from($('.cd-vec span', el), { opacity: 0, duration: 0.3 }, 1.7);
      pen(tl, c.ars[2], 1.9, { duration: 0.4 });
      tap(tl, $('.cd-box.dec', el), 2.1); hl(tl, $('.dec .hl', el), 2.5);
      pen(tl, c.ars[3], 2.6, { duration: 0.4 });
      tl.from($('.n-out', el), { x: 40, opacity: 0, duration: 0.5 }, 2.8)
        .from($$('.cd-tabs .tab', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 3.0)
        .from(msg, { opacity: 0, duration: 0.5 }, 3.2);
      return [tl, D.tl(), D.tl()];
    },
    enter(el, c, { atEnd }) { c.set(atEnd ? 'dec' : 'both', false); },
    step(n, c) { c.set(['both', 'enc', 'dec'][n], true); },
    live(el, c) {
      const svg = $('.cd-svg', el), dot = S(svg, 'circle', { class: 'cd-dot', r: 10, cx: -40, cy: 555 }), t0 = performance.now();
      const tick = () => {
        const t = ((performance.now() - t0) / 1000) % 3.2, on = D.ctx[D.cur].tls[0].progress() > 0.95;
        let x0 = 310, x1 = 1610;
        if (c.v === 'enc') x1 = 1060; else if (c.v === 'dec') x0 = 820;
        const q = t / 3.2, x = x0 + (x1 - x0) * q;
        dot.setAttribute('cx', x); dot.style.opacity = on && !((x > 380 && x < 820) || (x > 1100 && x < 1540)) ? 1 : 0;
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); dot.remove(); };
    },
  });

  /* ═════════ 14 유엔 총회 ═════════ */
  D.define('un', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.un-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.un-print img', el), { scale: 1.12, duration: 2, ease: 'power2.out' }, 0.1);
      tap(tl, $$('.un-e', el), 0.8, { stagger: 0.15 });
      pen(tl, $$('.un-l', el), 1.2, { stagger: 0.12 });
      pen(tl, $('.un-c path', el), 1.6, { duration: 0.9 });
      tl.from($('.un-c b', el), { scale: 0.5, opacity: 0, duration: 0.45, ease: 'back.out(2.4)' }, 2.0);
      tap(tl, $('.un-q', el), 2.3, { rotation: -5 }); hl(tl, $('.un-q .hl', el), 2.7);
      tl.from($('.un-txt', el), { opacity: 0, y: 20, duration: 0.5 }, 2.5);
      return [tl];
    },
    live(el) {
      const ls = $$('.un-l', el), g = $('.un-dots', el), L = ls.map((p) => p.getTotalLength());
      const ds = ls.map(() => S(g, 'circle', { class: 'un-dot', r: 10, cx: -40, cy: -40 })), t0 = performance.now();
      const tick = () => {
        const t = (performance.now() - t0) / 1000, on = D.ctx[D.cur].tls[0].progress() > 0.95;
        ls.forEach((p, i) => { const q = (t * 0.6 + i * 0.33) % 1, pt = p.getPointAtLength(L[i] * q); ds[i].setAttribute('cx', pt.x); ds[i].setAttribute('cy', pt.y); ds[i].style.opacity = on ? 1 : 0; });
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); g.innerHTML = ''; };
    },
  });

  /* ═════════ 15 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        a: '검색과 발견의 혁명. 단어 대신 사진을 찍어 검색하면, AI가 사진 속 ‘분위기’와 ‘스타일’을 텍스트 맥락과 결합해 제안합니다.',
        b: '고객 경험의 다차원적 분석. 목소리의 미세한 떨림과 파손된 제품 상태를 함께 읽어, 실망감을 실시간으로 파악하고 공감된 대응을 합니다.',
        c: '비정형 데이터의 자산화. 도면·마모 영상·손글씨 영수증을 AI가 분석해 교체할 부품을 정확한 제조사에 발주합니다. 검수가 지능화됩니다.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.6 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i - 1) * 6, opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
      const s1 = D.tl();
      s1.from($('.chain-lead', el), { opacity: 0, y: 20, duration: 0.5 }, 0);
      tap(s1, $$('.recap .note', el), 0.2, { stagger: 0.18 });
      s1.from($$('.recap .lk', el), { scale: 0, opacity: 0, stagger: 0.18, duration: 0.35, ease: 'back.out(3)' }, 0.55)
        .from($('.next-note', el), { x: 1900, duration: 0.8, ease: 'power4.out' }, 0.9);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
  });
})();
