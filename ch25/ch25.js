/* 25장 「연구 노트」 — 배우 없는 영화, 작가 없는 웹툰
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch25_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ALG.gauss = (r) => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  /* ── 03 동의와 보상: 열쇠 두 개가 모두 꽂혀야 열린다 ── */
  ALG.replica = ({ real, consent, pay }) => (!real ? 'none' : consent && pay ? 'ok' : !consent && !pay ? 'neither' : !consent ? 'noconsent' : 'nopay');

  /* ── 05 캐스팅 보드(시연용 상대값: 항목별 제작비 몫, 신인이 설 자리 수) ── */
  ALG.CAST = [
    { k: 'lead', name: '주연', cost: 20, seats: 0, actor: true },
    { k: 'sup', name: '조연', cost: 15, seats: 4, actor: true },
    { k: 'extra', name: '엑스트라', cost: 15, seats: 12, actor: true },
    { k: 'vfx', name: '특수효과', cost: 30, seats: 0 },
    { k: 'loc', name: '해외 로케이션 촬영', cost: 20, seats: 0 },
  ];
  ALG.AI_COST = 0.2; // 시연용 가정: AI로 바꾸면 그 항목의 비용이 5분의 1
  ALG.castEval = (ai) => {
    let cost = 0, seats = 0, all = 0;
    for (const c of ALG.CAST) {
      cost += c.cost * (ai[c.k] ? ALG.AI_COST : 1);
      if (!ai[c.k]) seats += c.seats;
      all += c.seats;
    }
    const allAI = ALG.CAST.filter((c) => c.actor).every((c) => ai[c.k]);
    return { cost: Math.round(cost * 10) / 10, seats, all, allAI, leadAI: !!ai.lead };
  };

  /* ── 06 넷플릭스 가이드라인 심사대: 다섯 원칙(책) × 요청 카드(시연용) ── */
  ALG.RULES = [
    '보호 대상 작품의 무단 복제 및 제3자의 예술 양식 침해를 방지할 것',
    'AI 도구가 데이터를 수집하거나 재사용하지 않도록 보장할 것',
    '내부 플랫폼을 통해 데이터 보호와 보안 조치를 계약에 포함할 것',
    'AI로 생성한 자료는 일시적으로만 사용하도록 제한할 것',
    '노조에 가입한 배우들의 명시적 동의 없이 연기를 대체하는 것을 금지할 것',
  ];
  ALG.CASES = [
    { t: '건물이 무너지는 장면의 시각효과를 AI 도구로 빠르게 처리한다', f: {} },
    { t: '다른 화가의 화풍을 그대로 흉내 낸 배경 그림을 AI로 뽑는다', f: { copy: 1 } },
    { t: '촬영 원본을 외부 AI 도구 회사가 다시 학습용으로 가져가도 된다는 조건으로 쓴다', f: { reuse: 1 } },
    { t: '보안 조항 없는 외부 서비스에 미공개 대본을 올려 요약시킨다', f: { insecure: 1 } },
    { t: '회의용으로 AI가 만든 시안 이미지를 최종 화면에 그대로 계속 쓴다', f: { keep: 1 } },
    { t: '노조 배우의 동의 없이, 그 배우의 연기를 AI 연기로 바꿔 넣는다', f: { replace: 1 } },
    { t: '배우 본인이 명시적으로 동의한 장면에서 AI로 나이를 젊어 보이게 보정한다', f: { replace: 1, consent: 1 } },
  ];
  ALG.judge = (f) => {
    const hit = [];
    if (f.copy) hit.push(0);
    if (f.reuse) hit.push(1);
    if (f.insecure) hit.push(2);
    if (f.keep) hit.push(3);
    if (f.replace && !f.consent) hit.push(4);
    return hit; // 비어 있으면 통과
  };

  /* ── 09 무결점주의의 산수: 한 편마다 p 의 확률로 캐릭터가 설정에서 벗어난다면 ── */
  ALG.flawless = (p, n) => Math.exp(n * Math.log1p(-p)); // n 편 모두 무사할 확률
  ALG.expected = (p, n) => p * n;                         // 벗어난 영상 수의 기댓값

  /* ── 10 웹툰 달력: 6개월 ≈ 26주(단순 계산) → 2주 ── */
  ALG.WEEKS_6M = 26;
  ALG.WEEKS_AI = 2;

  /* ── 11 3D → 2D: 상자로 만든 시연용 캐릭터를 돌려, 보이는 면만 평면 두 톤으로 칠한다 ── */
  // [중심 x,y,z, 크기 x,y,z, 재질] (y 가 위, +z 가 캐릭터의 앞)
  ALG.BOXES = [
    [0, 0.32, 0, 0.62, 0.64, 0.34, 'leg'],
    [0, 1.0, 0, 0.78, 0.76, 0.42, 'body'],
    [-0.52, 1.02, 0, 0.22, 0.7, 0.24, 'body'],
    [0.52, 1.02, 0, 0.22, 0.7, 0.24, 'body'],
    [0, 1.02, -0.32, 0.54, 0.56, 0.2, 'bag'],
    [0, 1.66, 0, 0.56, 0.54, 0.54, 'skin'],
    [0, 1.66, 0.32, 0.1, 0.12, 0.1, 'skin'],
    [0, 1.97, -0.02, 0.64, 0.12, 0.62, 'cap'],
    [0, 1.92, 0.38, 0.5, 0.06, 0.24, 'cap'],
  ];
  ALG.LIGHT = (() => { const v = [-0.45, 0.7, 0.55], n = Math.hypot(...v); return v.map((x) => x / n); })();
  ALG.rot = ([x, y, z], yaw, pitch) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x1 = cy * x + sy * z, z1 = -sy * x + cy * z;           // y 축으로 yaw
    return [x1, cp * y - sp * z1, sp * y + cp * z1];             // x 축으로 pitch
  };
  const FACES = [[[1, 0, 0], [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]], [[-1, 0, 0], [[-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, -1, -1]]],
    [[0, 1, 0], [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]], [[0, -1, 0], [[-1, -1, 1], [-1, -1, -1], [1, -1, -1], [1, -1, 1]]],
    [[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]]];
  ALG.FACES = FACES;
  /** 정사영(orthographic). 카메라는 +z 쪽에서 −z 방향을 본다. 반환: 먼 면부터 가까운 면 순서(화가 알고리즘) */
  ALG.render3d = (yaw, pitch, boxes = ALG.BOXES) => {
    const out = [];
    for (const [cx, cy, cz, sx, sy, sz, mat] of boxes) {
      for (const [n, corners] of FACES) {
        const nr = ALG.rot(n, yaw, pitch);
        if (nr[2] <= 1e-6) continue;                              // 뒤를 향한 면은 그리지 않는다
        const pts = corners.map(([a, b, c]) => ALG.rot([cx + (a * sx) / 2, cy + (b * sy) / 2 - 1.05, cz + (c * sz) / 2], yaw, pitch));
        const z = pts.reduce((s, p) => s + p[2], 0) / 4;
        const lam = nr[0] * ALG.LIGHT[0] + nr[1] * ALG.LIGHT[1] + nr[2] * ALG.LIGHT[2];
        out.push({ pts: pts.map((p) => [p[0], -p[1]]), z, mat, lit: lam > 0.2 });
      }
    }
    return out.sort((a, b) => a.z - b.z);
  };

  /* ── 12 사다리(시연용 모델): 해마다 신인 X 명이 첫 배역을 얻고, D1 년 뒤 q1 이 조연급, 다시 D2 년 뒤 q2 가 주연급이 된다.
         AI 가 조연·엑스트라 배역의 a 만큼을 맡으면 두 계단이 모두 (1 − a) 로 좁아진다. 주연급은 해마다 r 만큼 은퇴. ── */
  ALG.LAD = { X: 100, q1: 0.3, q2: 0.3, D1: 5, D2: 5, r: 0.07, Y: 30 };
  ALG.ladder = (a, P = ALG.LAD) => {
    const base = (P.X * P.q1 * P.q2) / P.r, A = (y) => (y >= 0 ? a : 0);
    let top = base; const out = [top];
    for (let y = 0; y < P.Y; y++) {
      const inflow = P.X * (1 - A(y - P.D1 - P.D2)) * P.q1 * (1 - A(y - P.D2)) * P.q2;
      top = top * (1 - P.r) + inflow; out.push(top);
    }
    return { base, top: out, steady: base * (1 - a) * (1 - a) };
  };
  /** 한 사람이 사다리를 오른다: 아래 두 계단은 각각 a 의 확률로 AI 가 차지해 비어 있다. 반환: 오른 계단 수(0·1·2) */
  ALG.climb = (a, r) => (r() < a ? 0 : r() < a ? 1 : 2);

  /* ── 14·15 확산 모델: 시연용 그림 4장(24×24, 잉크 +1 / 종이 −1)과 '이상적인 노이즈 제거기' ── */
  const N = 24;
  ALG.N = N;
  const disc = (u, v, cx, cy, r) => (u - cx) ** 2 + (v - cy) ** 2 < r * r;
  const tri = (u, v, [ax, ay], [bx, by], [cx, cy]) => {
    const s = (px, py, qx, qy, rx, ry) => (px - rx) * (qy - ry) - (qx - rx) * (py - ry);
    const d1 = s(u, v, ax, ay, bx, by), d2 = s(u, v, bx, by, cx, cy), d3 = s(u, v, cx, cy, ax, ay);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  };
  ALG.SHAPES = {
    dong: (u, v) => disc(u, v, 0, 0, 8.6) && !disc(u, v, -3.3, -2.2, 1.7) && !disc(u, v, 3.3, -2.2, 1.7) && !(disc(u, v, 0, 1, 5.2) && !disc(u, v, 0, 1, 3.6) && v > 2.4),
    robot: (u, v) => {
      const head = Math.abs(u) < 7.2 && v > -5.5 && v < 4.5, ant = Math.abs(u) < 1.1 && v > -9.5 && v <= -5.5, bulb = disc(u, v, 0, -9.8, 1.9);
      const legs = (Math.abs(u - 3.6) < 1.4 || Math.abs(u + 3.6) < 1.4) && v >= 4.5 && v < 10;
      const eyes = (Math.abs(u - 3.2) < 1.7 || Math.abs(u + 3.2) < 1.7) && Math.abs(v + 1.6) < 1.5, mouth = Math.abs(u) < 3.8 && Math.abs(v - 2.2) < 0.75;
      return (head && !eyes && !mouth) || ant || bulb || legs;
    },
    cat: (u, v) => {
      const face = disc(u, v, 0, 2.2, 7.6), ears = tri(u, v, [-7.4, 0.4], [-6.2, -9.2], [-1, -4.4]) || tri(u, v, [7.4, 0.4], [6.2, -9.2], [1, -4.4]);
      const eyes = disc(u, v, -3, 1.2, 1.5) || disc(u, v, 3, 1.2, 1.5), nose = disc(u, v, 0, 4.6, 1);
      return (face || ears) && !eyes && !nose;
    },
    ghost: (u, v) => {
      const top = disc(u, v, 0, -2, 7.6) && v < -2, body = Math.abs(u) < 7.6 && v >= -2 && v < 7.4 + 1.6 * Math.cos(u * 1.25);
      const eyes = disc(u, v, -2.9, -2.6, 1.6) || disc(u, v, 2.9, -2.6, 1.6);
      return (top || body) && !eyes;
    },
  };
  ALG.KEYS = ['dong', 'robot', 'cat', 'ghost'];
  ALG.NAMES = { dong: '동글이', robot: '네모 로봇', cat: '고양이', ghost: '유령' };
  ALG.sprite = (k, dx = 0, dy = 0) => {
    const a = new Float32Array(N * N), f = ALG.SHAPES[k];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) a[y * N + x] = f(x + 0.5 - N / 2 - dx, y + 0.5 - N / 2 - dy) ? 1 : -1;
    return a;
  };
  ALG.T = 40;
  /** 코사인 일정: t=0 은 깨끗한 그림, t=T 는 거의 노이즈뿐 */
  ALG.abar = (t) => {
    const s = 0.008, g = (u) => Math.cos(((u + s) / (1 + s)) * Math.PI / 2) ** 2;
    return Math.max(1e-4, Math.min(0.9999, g(t / ALG.T) / g(0)));
  };
  ALG.noise = (r, n = N * N) => { const e = new Float32Array(n); for (let i = 0; i < n; i++) e[i] = ALG.gauss(r); return e; };
  /** 앞으로(노이즈 더하기): x_t = √ᾱ·x0 + √(1−ᾱ)·ε */
  ALG.noisy = (x0, eps, t) => { const a = ALG.abar(t), sa = Math.sqrt(a), sb = Math.sqrt(1 - a); return x0.map((v, i) => sa * v + sb * eps[i]); };
  /** 학습 그림 각각이 지금의 흐린 그림을 만들었을 로그 가능도 */
  ALG.logw = (xt, cands, t) => {
    const a = ALG.abar(t), sa = Math.sqrt(a), den = 2 * (1 - a);
    return cands.map((c) => { let s = 0; for (let i = 0; i < c.length; i++) { const d = xt[i] - sa * c[i]; s += d * d; } return -s / den; });
  };
  ALG.softmax = (L) => { const m = Math.max(...L), e = L.map((v) => Math.exp(v - m)), z = e.reduce((a, b) => a + b, 0); return e.map((v) => v / z); };
  /** 영상 만들기(결정적 DDIM). shifts: 프레임마다 인물이 움직인 칸 [[dx,dy],…].
      joint=true 이면 프레임끼리 서로 참고해(어텐션) 모든 프레임이 같은 인물을 고르고, false 면 프레임마다 따로 고른다. */
  ALG.makeVideo = (seed, shifts, joint) => {
    const cands = shifts.map(([dx, dy]) => ALG.KEYS.map((k) => ALG.sprite(k, dx, dy)));
    const r = ALG.rng(seed);
    const V = { t: ALG.T, cands, joint, x: shifts.map(() => ALG.noise(r)), w: shifts.map(() => ALG.KEYS.map(() => 1 / ALG.KEYS.length)) };
    V.step = () => {
      if (V.t <= 0) return false;
      const t = V.t, a = ALG.abar(t), an = t - 1 > 0 ? ALG.abar(t - 1) : 1;
      const L = V.x.map((xf, f) => ALG.logw(xf, cands[f], t));
      let W;
      if (V.joint) { const w = ALG.softmax(ALG.KEYS.map((_, i) => L.reduce((s, l) => s + l[i], 0))); W = L.map(() => w); }
      else W = L.map(ALG.softmax);
      const sa = Math.sqrt(a), sb = Math.sqrt(1 - a), sna = Math.sqrt(an), snb = Math.sqrt(1 - an);
      V.x = V.x.map((xf, f) => {
        const x0 = new Float32Array(N * N);
        cands[f].forEach((c, i) => { const wi = W[f][i]; if (wi < 1e-12) return; for (let j = 0; j < x0.length; j++) x0[j] += wi * c[j]; });
        const out = new Float32Array(N * N);
        for (let j = 0; j < out.length; j++) { const e = (xf[j] - sa * x0[j]) / sb; out[j] = sna * x0[j] + snb * e; }
        return out;
      });
      V.w = W; V.t--; return true;
    };
    V.run = () => { while (V.step()); return V; };
    V.pick = () => V.w.map((w) => w.indexOf(Math.max(...w)));
    return V;
  };
  ALG.SHIFTS = [[-3, 1], [-1, 0], [1, 1], [3, 0]];
  D.ch25 = ALG;
  if (!D.tl) return; // node 검증에서는 여기까지

  /* ═════════ 공통 도우미 ═════════ */
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const hexRgb = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
  const tokRgb = (name) => D.color(name + '-rgb').split(/\s+/).map(Number);
  const pal = () => ({ pap: hexRgb(D.color('card')), ink: tokRgb('ink') });
  /** 24×24 값(−1 종이 … +1 잉크)을 캔버스에 찍는다 */
  const drawPx = (cv, arr, P = pal()) => {
    const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const t = Math.max(0, Math.min(1, (arr[i] + 1) / 2)), k = i * 4;
      img.data[k] = P.pap[0] + (P.ink[0] - P.pap[0]) * t; img.data[k + 1] = P.pap[1] + (P.ink[1] - P.pap[1]) * t; img.data[k + 2] = P.pap[2] + (P.ink[2] - P.pap[2]) * t; img.data[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  };
  const SPR = ALG.KEYS.map((k) => ALG.sprite(k));
  const pct = (v) => (v >= 0.995 ? '100%' : v < 0.005 ? '0%' : Math.round(v * 100) + '%');

  /* 손그림 얼굴: 매개변수로 그린다(시연용 가상 인물). 반환한 set(p) 로 다시 그린다 */
  const FACE_A = { hw: 62, hh: 82, jaw: 0.55, ey: -8, ex: 26, er: 6, nose: 22, mw: 22, mc: 10, hair: 0.25, brow: 0 };
  const FACE_B = { hw: 70, hh: 74, jaw: 0.8, ey: -2, ex: 30, er: 8, nose: 14, mw: 28, mc: 4, hair: 0.55, brow: 6 };
  const makeFace = (par, x, y, s, mesh, q0 = FACE_A) => {
    const g = S(par, 'g', { transform: `translate(${x} ${y}) scale(${s})` });
    const hair = S(g, 'path', { class: 'sy-hair' }), head = S(g, 'path', { class: 'sy-o' });
    const ms = mesh ? S(g, 'path', { class: 'sy-mesh' }) : null;
    const el = S(g, 'circle', { class: 'fm-d' }), er = S(g, 'circle', { class: 'fm-d' }), br = S(g, 'path', { class: 'sy-l' }), no = S(g, 'path', { class: 'sy-l' }), mo = S(g, 'path', { class: 'sy-l' });
    const set = (q) => {
      const { hw, hh, jaw, ey, ex, er: r, nose, mw, mc, hair: hr, brow } = q, my = ey + nose + 26;
      head.setAttribute('d', `M${-hw} 0C${-hw} ${-hh * 1.32} ${hw} ${-hh * 1.32} ${hw} 0C${hw} ${hh * 0.62} ${hw * jaw} ${hh} 0 ${hh}C${-hw * jaw} ${hh} ${-hw} ${hh * 0.62} ${-hw} 0Z`);
      hair.setAttribute('d', `M${-hw - 6} ${-hh * 0.05}C${-hw - 10} ${-hh * 1.36} ${hw + 10} ${-hh * 1.36} ${hw + 6} ${-hh * 0.05}C${hw * 0.7} ${-hh * (0.62 + hr * 0.4)} ${-hw * 0.2} ${-hh * (0.86 + hr * 0.3)} ${-hw - 6} ${-hh * 0.05}Z`);
      el.setAttribute('cx', -ex); el.setAttribute('cy', ey); el.setAttribute('r', r);
      er.setAttribute('cx', ex); er.setAttribute('cy', ey); er.setAttribute('r', r);
      br.setAttribute('d', `M${-ex - 12} ${ey - 16 - brow}L${-ex + 10} ${ey - 18}M${ex - 10} ${ey - 18}L${ex + 12} ${ey - 16 - brow}`);
      no.setAttribute('d', `M2 ${ey + 6}L-7 ${ey + 6 + nose}L4 ${ey + 9 + nose}`);
      mo.setAttribute('d', `M${-mw} ${my}Q0 ${my + mc * 2} ${mw} ${my}`);
      if (ms) {
        const P = [[-hw, 0], [-ex, ey], [ex, ey], [hw, 0], [-mw, my], [mw, my], [0, hh], [0, ey + nose], [-hw * 0.6, -hh * 0.8], [hw * 0.6, -hh * 0.8]];
        const E = [[0, 1], [1, 2], [2, 3], [1, 7], [2, 7], [7, 4], [7, 5], [4, 6], [5, 6], [0, 4], [3, 5], [8, 1], [9, 2], [8, 9], [0, 8], [3, 9]];
        ms.setAttribute('d', E.map(([a, b]) => `M${P[a][0]} ${P[a][1]}L${P[b][0]} ${P[b][1]}`).join(''));
      }
    };
    set(q0);
    return { g, set, ms };
  };

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const cvs = $$('.cv-strip canvas', el);
      c.fr = cvs.map((cv, i) => ({ cv, V: null, seed: 101 + i * 17, done: 0 }));
      c.blank = (f) => { f.V = null; f.done = 0; drawPx(f.cv, ALG.noise(ALG.rng(f.seed += 7))); };
      c.start = (i) => { const f = c.fr[i]; if (f.V && !f.done) return; f.V = ALG.makeVideo((f.seed += 13), [[0, 0]], false); f.done = 0; };
      c.fr.forEach(c.blank);
      cvs.forEach((cv, i) => cv.addEventListener('pointerenter', () => c.start(i)));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 2.0 }), 0.5)
        .from($('.cv-strip', el), { y: -60, rotation: 4, opacity: 0, duration: 0.8, ease: 'back.out(1.6)' }, 1.0);
      pen(tl, $('.cv-ring path', el), 2.4, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.8)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.6)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.1);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    enter(el, c) { c.fr.forEach(c.blank); },
    live(el, c) {
      let k = 0, fn = 0, lastAuto = performance.now();
      const P = pal();
      const tick = () => {
        const now = performance.now();
        fn++;
        c.fr.forEach((f) => {
          if (f.V && !f.done) { if (fn % 2 === 0) { f.V.step(); drawPx(f.cv, f.V.x[0], P); if (f.V.t <= 0) f.done = now; } }
          else if (f.done && now - f.done > 7000) c.blank(f);
        });
        if (now - D.pointer.moved > 1800 && now - lastAuto > 1600 && now > 0) { lastAuto = now; const f = c.fr[k % 5]; if (!f.V || f.done) c.start(k % 5); k++; }
      };
      const wait = gsap.delayedCall(2.6, () => gsap.ticker.add(tick));
      return () => { wait.kill(); gsap.ticker.remove(tick); };
    },
  });

  /* ═════════ 02 선셋대로 ═════════ */
  D.define('strike', {
    build(el, c) {
      const svg = $('.sk-face', el);
      const f = makeFace(svg, 110, 118, 0.9, true);
      gsap.set(f.ms, { opacity: 0 });
      c.scanR = S(svg, 'rect', { class: 'fm-scanb', x: 30, y: 20, width: 160, height: 0 });
      c.scanL = S(svg, 'line', { class: 'fm-scan', x1: 26, x2: 194, y1: 20, y2: 20 });
      S(svg, 'path', { class: 'fm-wave', d: 'M176 150q6 -14 12 0t12 0M180 168q5 -10 10 0t10 0' });
      const cp = $('.sk-copies', el);
      c.copies = [[-30, -22], [-60, -44], [-90, -66]].map(([dx, dy]) => {
        const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 220 220'); cp.appendChild(s);
        const g = makeFace(s, 110, 118, 0.9, false); g.g.querySelectorAll('*').forEach((e) => e.setAttribute('class', 'fm-o'));
        gsap.set(s, { x: dx, y: dy, opacity: 0 }); return s;
      });
      c.ms = f.ms;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sk-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sk-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.5)
        .from($('.sk-ill', el), { x: 120, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.3)
        .from($('.sk-sign', el), { y: 260, rotation: -10, opacity: 0, duration: 0.8, ease: 'back.out(1.5)' }, 0.8)
        .add(D.typed($('.sk-say', el), { dur: 1.3 }), 1.5);
      const s1 = D.tl();
      tap(s1, $('.sk-scan', el), 0, { rotation: 5 });
      s1.to(c.ms, { opacity: 1, duration: 0.5 }, 0.5)
        .to(c.copies, { opacity: (i) => 0.75 - i * 0.2, duration: 0.35, stagger: 0.25 }, 1.0);
      hl(s1, $('.sk-scan .hl', el), 0.5);
      return [tl, s1];
    },
    live(el, c) {
      const o = { y: 20 };
      const tw = gsap.to(o, { y: 210, duration: 2.2, repeat: -1, ease: 'sine.inOut', yoyo: true, onUpdate() { c.scanL.setAttribute('y1', o.y); c.scanL.setAttribute('y2', o.y); c.scanR.setAttribute('height', Math.max(0, o.y - 20)); } });
      return () => tw.kill();
    },
  });

  /* ═════════ 03 동의와 보상 ═════════ */
  D.define('deal', {
    build(el, c) {
      const svg = $('.dl-svg', el), msg = $('.dl-msg', el), keys = $$('.dl-key', el);
      // 필름 한 칸 속 디지털 복제본
      S(svg, 'rect', { class: 'dl-film', x: 10, y: 40, width: 330, height: 380, rx: 6 });
      for (let k = 0; k < 9; k++) { S(svg, 'rect', { class: 'dl-sp', x: 24, y: 58 + k * 40, width: 16, height: 22, rx: 3 }); S(svg, 'rect', { class: 'dl-sp', x: 310, y: 58 + k * 40, width: 16, height: 22, rx: 3 }); }
      const fg = S(svg, 'g', { class: 'dl-pf' });
      const face = makeFace(fg, 175, 230, 0.95, true);
      c.cross = S(svg, 'path', { class: 'fm-scan', d: 'M80 110L270 360M270 110L80 360', 'stroke-linecap': 'round' });
      S(svg, 'text', { class: 'dl-ct', x: 175, y: 452, 'text-anchor': 'middle' }).textContent = '디지털 복제본 · 가상의 배우(시연용)';
      // 자물쇠: 열쇠 구멍 두 개
      c.sh = S(svg, 'path', { class: 'dl-shackle', d: 'M548 210V140C548 50 732 50 732 140V210' });
      S(svg, 'rect', { class: 'dl-body', x: 480, y: 200, width: 320, height: 240, rx: 26 });
      c.holes = [580, 700].map((x) => { const g = S(svg, 'g'); S(g, 'circle', { class: 'dl-hole', cx: x, cy: 290, r: 22 }); S(g, 'path', { class: 'dl-hole', d: `M${x - 9} 300L${x + 9} 300L${x + 6} 350L${x - 6} 350Z` }); return g; });
      [['사전 동의', 580], ['정당한 보상', 700]].forEach(([t, x]) => { S(svg, 'text', { class: 'dl-ht', x, y: 398, 'text-anchor': 'middle' }).textContent = t; });
      c.st = S(svg, 'text', { class: 'dl-st', x: 640, y: 6, 'text-anchor': 'middle' });
      c.face = fg;
      c.k = { consent: 0, pay: 0 };
      const SAY = {
        neither: '<b>잠김</b> — 동의도, 보상도 없습니다. 열쇠 두 개를 눌러 꽂아 보세요.',
        noconsent: '<b>잠김</b> — 보상을 준다고 해도, 배우의 <b>사전 동의</b>가 없으면 복제본을 만들거나 쓸 수 없습니다.',
        nopay: '<b>잠김</b> — 동의를 받았어도, <b>정당한 보상</b>이 없으면 쓸 수 없습니다.',
        ok: '<b>열림</b> — 사전 동의와 정당한 보상, 두 열쇠가 모두 꽂혀야 비로소 디지털 복제본을 쓸 수 있습니다.',
      };
      c.render = (anim) => {
        const r = ALG.replica({ real: 1, ...c.k }), open = r === 'ok';
        keys.forEach((b) => b.classList.toggle('on', !!c.k[b.dataset.k]));
        c.holes[0].querySelectorAll('.dl-hole').forEach((h) => h.classList.toggle('on', !!c.k.consent));
        c.holes[1].querySelectorAll('.dl-hole').forEach((h) => h.classList.toggle('on', !!c.k.pay));
        gsap.to(c.sh, { y: open ? -30 : 0, duration: anim ? 0.5 : 0, ease: open ? 'back.out(2.5)' : 'power2.out' });
        gsap.to(c.face, { opacity: open ? 1 : 0.35, duration: anim ? 0.3 : 0 });
        gsap.to(c.cross, { opacity: open ? 0 : 0.85, duration: anim ? 0.3 : 0 });
        c.st.textContent = open ? '사용 가능' : '사용 불가'; c.st.classList.toggle('on', open);
        msg.innerHTML = SAY[r];
        if (anim && open) D.sfx('bell');
      };
      keys.forEach((b) => b.addEventListener('click', () => { const k = b.dataset.k; c.k[k] = c.k[k] ? 0 : 1; D.sfx('key'); c.render(true); }));
      // 시청 가구 수 손잡이
      const track = $('.dl-track', el), knob = $('.dl-knob', el), fill = $('.dl-fill', el), badge = $('.dl-badge', el), TH = 0.62;
      c.setH = (v) => { c.h = D.clamp(v, 0, 1); const w = track.clientWidth || 380; gsap.set(knob, { x: c.h * w }); gsap.set(fill, { scaleX: c.h }); const on = c.h >= TH; if (on !== badge.classList.contains('on')) { badge.classList.toggle('on', on); if (on) { gsap.fromTo(badge, { scale: 1.4 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' }); D.sfx('lamp'); } } };
      let drag = false;
      const at = (e) => { const r = track.getBoundingClientRect(); c.setH((e.clientX - r.left) / r.width); };
      track.addEventListener('pointerdown', (e) => { drag = true; track.setPointerCapture(e.pointerId); at(e); });
      track.addEventListener('pointermove', (e) => { if (drag) at(e); });
      track.addEventListener('pointerup', () => { drag = false; }); track.addEventListener('pointercancel', () => { drag = false; });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dl-days', el), { x: -60, opacity: 0, duration: 0.6 }, 0.1)
        .add(D.count($('.dl-days b', el), 0, 118, 1.4, (v) => String(Math.round(v)), 'power3.out'), 0.2)
        .from($('.dl-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.dl-txt', el), { y: 24, opacity: 0, duration: 0.5 }, 0.9)
        .from(svg, { opacity: 0, x: 60, duration: 0.7 }, 0.6)
        .from($('.dl-keys', el), { y: 40, opacity: 0, duration: 0.5 }, 1.0)
        .from(msg, { opacity: 0, duration: 0.4 }, 1.2);
      hl(tl, $('.dl-txt .hl', el), 1.4);
      const s1 = D.tl(); tap(s1, $('.dl-ott', el), 0, { rotation: -4 });
      return [tl, s1];
    },
    enter(el, c) { c.k = { consent: 0, pay: 0 }; c.render(false); c.setH(0.3); },
  });

  /* ═════════ 04 합성 배우 ═════════ */
  D.define('synth', {
    build(el, c) {
      const svg = $('.sy-svg', el), tabs = $$('.sy-t', el), vs = $$('.sy-check .v', el), verdict = $('.sy-verdict', el);
      // 본뜬 실존 배우(가상)와 연결선
      c.ghost = S(svg, 'g');
      S(c.ghost, 'path', { class: 'sy-ghost', d: 'M40 330C40 250 200 250 200 330M120 150a44 54 0 1 0 0.1 0Z' });
      const tag = S(c.ghost, 'g', { class: 'sy-tag' }); S(tag, 'rect', { x: 18, y: 352, width: 204, height: 40, rx: 6 }); S(tag, 'text', { x: 120, y: 380, 'text-anchor': 'middle' }).textContent = '본뜬 사람 · 배우 A';
      c.link = S(svg, 'path', { class: 'sy-link', d: 'M170 200C260 160 330 170 390 200' });
      c.q = S(svg, 'text', { class: 'sy-q', x: 120, y: 240, 'text-anchor': 'middle' }); c.q.textContent = '?';
      c.face = makeFace(svg, 500, 250, 1.55, true);
      c.p = { ...FACE_A };
      c.set = (m, anim) => {
        c.m = m; const syn = m === 'syn';
        tabs.forEach((t) => t.classList.toggle('on', t.dataset.m === m));
        const from = { ...c.p }, to = syn ? FACE_B : FACE_A, o = { t: 0 };
        if (c.ftw) c.ftw.kill();
        const lerp = () => { for (const k in to) c.p[k] = from[k] + (to[k] - from[k]) * o.t; c.face.set(c.p); };
        if (anim) c.ftw = gsap.to(o, { t: 1, duration: 0.9, ease: 'power2.inOut', onUpdate: lerp }); else { o.t = 1; lerp(); }
        gsap.to(c.ghost, { opacity: syn ? 0 : 1, duration: anim ? 0.4 : 0 });
        gsap.to(c.link, { opacity: syn ? 0 : 1, duration: anim ? 0.4 : 0 });
        gsap.to(c.q, { opacity: syn ? 1 : 0, scale: syn ? 1 : 0.4, svgOrigin: '120 210', duration: anim ? 0.5 : 0, ease: 'back.out(2)' });
        vs.forEach((v) => { v.textContent = syn ? '없음' : '배우 본인'; v.classList.toggle('no', false); v.style.color = syn ? D.color('red') : ''; });
        verdict.innerHTML = syn ? '실존 인물을 모델로 하지 않았으니 — 배우 조합에서도 <span class="hl">뚜렷하게 제재하거나 반대할 명분이 많지 않습니다.</span>'
          : '실존 배우를 본떴으니, 지난 합의의 <b>동의와 보상</b> 원칙이 그대로 적용됩니다.';
        if (anim && syn) gsap.fromTo($('.sy-verdict .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7, delay: 0.3 });
      };
      tabs.forEach((t) => t.addEventListener('click', () => { if (t.dataset.m !== c.m) { D.sfx('flip'); c.set(t.dataset.m, true); } }));
      // 아래: 무명 배우와 지망생들
      const crowd = $('.sy-crowd', el), cs = document.createElementNS(NS, 'svg'); cs.setAttribute('viewBox', '0 0 560 190'); crowd.appendChild(cs);
      c.ppl = Array.from({ length: 9 }, (_, i) => {
        const x = 34 + i * 62, y = i % 2 ? 66 : 54, g = S(cs, 'g', { class: 'cw-p' });
        S(g, 'circle', { cx: x, cy: y, r: 17 }); S(g, 'path', { d: `M${x - 24} ${y + 78}C${x - 24} ${y + 36} ${x - 12} ${y + 22} ${x} ${y + 22}S${x + 24} ${y + 36} ${x + 24} ${y + 78}Z` });
        return g;
      });
      [['조연', 64], ['엑스트라', 250], ['지망생', 460]].forEach(([t, x]) => { S(cs, 'text', { class: 'cw-t', x, y: 178, 'text-anchor': 'middle' }).textContent = t; });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.sy-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.sy-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.4)
        .from(tabs, { x: -60, opacity: 0, stagger: 0.1, duration: 0.5, clearProps: 'transform,opacity' }, 0.6)
        .from(svg, { opacity: 0, scale: 0.92, transformOrigin: '50% 50%', duration: 0.7 }, 0.5)
        .from($('.sy-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      tap(tl, $('.sy-check', el), 0.9, { rotation: 5 });
      const s1 = D.tl();
      s1.from($('.sy-hit', el), { y: 40, opacity: 0, duration: 0.6 }, 0)
        .from(c.ppl, { y: 30, opacity: 0, stagger: 0.06, duration: 0.4, ease: 'back.out(2)' }, 0.1)
        .add(() => c.ppl.forEach((g, i) => gsap.delayedCall(0.9 + i * 0.12, () => g.classList.toggle('gone', D.step >= 1 && i % 3 !== 1))), 0.2);
      hl(s1, $('.sy-hit .hl', el), 0.8);
      return [tl, s1];
    },
    enter(el, c) { c.set('real', false); c.ppl.forEach((g) => g.classList.remove('gone')); },
    step(n, c) { if (n < 1) c.ppl.forEach((g) => g.classList.remove('gone')); },
  });

  /* ═════════ 05 캐스팅 보드 ═════════ */
  const person = (p, bot) => {
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 30 40'); if (bot) s.classList.add('bot'); p.appendChild(s);
    if (bot) { S(s, 'rect', { x: 7, y: 2, width: 16, height: 14, rx: 2 }); S(s, 'path', { d: 'M3 39V26C3 20 8 18 15 18S27 20 27 26V39Z' }); }
    else { S(s, 'circle', { cx: 15, cy: 9, r: 7 }); S(s, 'path', { d: 'M3 39C3 24 8 19 15 19S27 24 27 39Z' }); }
    return s;
  };
  D.define('cast', {
    build(el, c) {
      const board = $('.cs-board', el), seatsEl = $('.cs-seats', el), barI = $('.cs-bar i', el), costB = $('.cs-cost', el), seatB = $('.cs-seat', el), law = $('.cs-law', el), msg = $('.cs-msg', el);
      const DESC = { lead: '이야기의 얼굴', sup: '무명 배우가 경력을 쌓는 자리', extra: '지망생이 첫발을 딛는 자리', vfx: '건물 붕괴, 군중, 배경', loc: '먼 나라까지 가서 찍는 장면' };
      c.rows = ALG.CAST.map((r) => {
        const row = document.createElement('div'); row.className = 'cs-row';
        row.innerHTML = `<h3>${r.name}<small>${DESC[r.k]}</small></h3><button class="cs-sw" data-k="${r.k}" aria-label="${r.name} 사람/AI 바꾸기"><span>사람</span><span>AI</span></button><div class="cs-ppl"></div>`;
        board.appendChild(row);
        const box = $('.cs-ppl', row);
        if (!r.seats && !r.actor) box.outerHTML = `<p>${r.k === 'vfx' ? 'AI로 만들면 시간과 비용이 크게 준다' : 'AI로 배경을 만들면 촬영지까지 가지 않아도'}</p>`;
        return { r, row, box: $('.cs-ppl', row), sw: $('.cs-sw', row) };
      });
      c.seats = Array.from({ length: 16 }, () => { const i = document.createElement('i'); seatsEl.appendChild(i); return i; });
      c.ai = {};
      c.render = (anim) => {
        const R = ALG.castEval(c.ai);
        c.rows.forEach(({ r, box, sw }) => {
          sw.classList.toggle('ai', !!c.ai[r.k]);
          if (box) { box.innerHTML = ''; for (let k = 0; k < Math.max(1, r.seats); k++) person(box, !!c.ai[r.k]); }
        });
        gsap.to(barI, { scaleX: R.cost / 100, duration: anim ? 0.45 : 0, ease: 'back.out(1.6)' });
        costB.textContent = R.cost % 1 ? R.cost.toFixed(1) : R.cost;
        seatB.textContent = R.seats;
        c.seats.forEach((s, i) => s.classList.toggle('off', i >= R.seats));
        law.classList.toggle('warn', R.allAI);
        $('.cs-lt', law).textContent = R.allAI ? '캐릭터 저작권 — 위험' : '캐릭터 저작권';
        $('.cs-lp', law).innerHTML = R.allAI ? '인간 배우 없이 100% AI 배우로만 만들면, AI로 만든 저작물에는 저작권이 인정되지 않아 그 캐릭터의 <span class="hl">독점적 저작권을 주장하기 어렵습니다</span>. 상업적 위험 부담.'
          : R.leadAI ? 'AI 배우가 주연 — 책은 이런 사례가 <b>당분간 드물 것</b>으로 봅니다. 출연진을 모두 AI로 바꾸면 무슨 일이 생길까요?'
            : '출연진 가운데 사람 배우가 있습니다. 주연·조연·엑스트라를 모두 AI로 바꾸면 무슨 일이 생길까요?';
        const cut = Math.round((100 - R.cost) * 10) / 10, lost = R.all - R.seats;
        msg.innerHTML = cut === 0 ? '지금은 모두 사람입니다. 조연·엑스트라·특수효과·로케이션 칸을 AI로 바꿔 보세요.'
          : lost === 0 ? `비용이 <b>${cut}</b>만큼 줄었고, 신인의 자리는 그대로입니다.`
            : `비용은 <b>${cut}</b>만큼 줄었지만, 신인이 설 자리가 <b>${lost}</b>개 사라졌습니다. 이것이 약이 될지 독이 될지는 아직 예측하기 어렵습니다.`;
        if (anim && R.allAI) gsap.fromTo($('.cs-lp .hl', el), { '--hl': '0%' }, { '--hl': '100%', duration: 0.7 });
      };
      board.addEventListener('click', (e) => { const b = e.target.closest('.cs-sw'); if (!b) return; const k = b.dataset.k; c.ai[k] = c.ai[k] ? 0 : 1; D.sfx('flip'); c.render(true); });
      c.render(false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cs-lead', el), { opacity: 0, y: 14, duration: 0.5 }, 0.8)
        .from(c.rows.map((r) => r.row), { x: -60, opacity: 0, stagger: 0.08, duration: 0.5 }, 0.4)
        .from($$('.cs-side > *', el), { x: 60, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.6)
        .from($('.cs-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      return [tl];
    },
    enter(el, c) { c.ai = {}; c.render(false); },
  });

  /* ═════════ 06 넷플릭스 가이드라인 ═════════ */
  D.define('netflix', {
    build(el, c) {
      const rules = $('.nf-rules', el), no = $('.nf-no b', el), req = $('.nf-req', el), stamp = $('.nf-stamp', el), msg = $('.nf-msg', el), nextB = $('.nf-next', el), vb = $$('.nf-btns [data-v=pass], .nf-btns [data-v=stop]', el);
      rules.innerHTML = ALG.RULES.map((t, i) => `<li><b>${i + 1}</b><span>${t}</span></li>`).join('');
      const lis = $$('li', rules);
      c.show = (i) => {
        c.i = i; c.done = false; no.textContent = i + 1; req.textContent = ALG.CASES[i].t;
        stamp.className = 'nf-stamp'; stamp.textContent = ''; lis.forEach((l) => l.classList.remove('hit', 'ok'));
        vb.forEach((b) => { b.disabled = false; }); nextB.disabled = true; nextB.textContent = i === ALG.CASES.length - 1 ? '처음부터 ↺' : '다음 요청 →';
        msg.innerHTML = i === 0 ? '오른쪽 다섯 원칙에 비추어, 이 요청을 <b>통과</b>시킬지 <b>반려</b>할지 골라 보세요.' : '';
      };
      c.answer = (v) => {
        if (c.done) return; c.done = true;
        const hit = ALG.judge(ALG.CASES[c.i].f), pass = !hit.length, right = (v === 'pass') === pass;
        c.score += right ? 1 : 0;
        stamp.textContent = pass ? '통과' : '반려'; stamp.className = 'nf-stamp ' + (pass ? 'pass' : 'stop');
        gsap.fromTo(stamp, { scale: 1.8 }, { scale: 1, duration: 0.35, ease: 'power3.in' });
        lis.forEach((l, k) => { l.classList.toggle('hit', hit.includes(k)); l.classList.toggle('ok', pass); });
        D.sfx(right ? 'bell' : 'thud');
        const why = pass ? '다섯 원칙 어디에도 걸리지 않습니다 — AI를 <span class="hl">도구로 쓰는</span> 경우입니다.' : `원칙 <b>${hit.map((h) => h + 1).join('·')}</b>번에 걸립니다.`;
        const last = c.i === ALG.CASES.length - 1;
        msg.innerHTML = `${right ? '<b>맞았습니다.</b>' : '<b>판정이 다릅니다.</b>'} ${why}${last ? ` 일곱 장 가운데 <b>${c.score}</b>장을 맞혔습니다.` : ''}`;
        vb.forEach((b) => { b.disabled = true; }); nextB.disabled = false;
      };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('.nf-btns [data-v]'); if (!b) return;
        if (b.dataset.v === 'next') { if (c.i === ALG.CASES.length - 1) c.score = 0; D.sfx('flip'); c.show((c.i + 1) % ALG.CASES.length); gsap.from($('.nf-card', el), { x: 60, rotation: 3, opacity: 0, duration: 0.4 }); }
        else c.answer(b.dataset.v);
      });
      c.score = 0; c.show(0);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.nf-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.nf-por', el), { scale: 0.7, rotation: -6, opacity: 0, duration: 0.6, ease: 'back.out(2)', clearProps: 'transform' }, 0.4)
        .from($('.nf-desk', el), { y: 40, opacity: 0, duration: 0.6 }, 0.9)
        .from(lis, { x: 60, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 1.0)
        .from($('.nf-src', el), { opacity: 0, duration: 0.4 }, 1.5);
      tap(tl, $('.nf-say', el), 0.6, { rotation: -4 }); hl(tl, $('.nf-say .hl', el), 1.1);
      return [tl];
    },
    enter(el, c) { c.score = 0; c.show(0); },
  });

  /* ═════════ 07 10배 빠른 시각효과 ═════════ */
  D.define('vfx', {
    build(el, c) {
      const goB = $('.vx-go', el);
      c.lanes = $$('.vx-lane', el).map((ln, li) => {
        const svg = $('svg', ln);
        S(svg, 'path', { class: 'vx-ground', d: 'M10 296H430' });
        const blks = [];
        for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) {
          const x = 90 + q * 52, y = 258 - r * 36, g = S(svg, 'g');
          S(g, 'rect', { class: 'vx-blk' + ((q + r) % 3 ? '' : ' r'), x, y, width: 52, height: 36 });
          S(g, 'rect', { class: 'vx-win', x: x + 16, y: y + 9, width: 20, height: 18 });
          blks.push({ g, x, y, r, q });
        }
        const wire = S(svg, 'rect', { class: 'vx-wire', x: 90, y: 6, width: 260, height: 288 });
        const dust = S(svg, 'ellipse', { class: 'vx-dust', cx: 220, cy: 290, rx: 0, ry: 0 });
        return { ln, svg, blks, wire, dust, pg: $('.vx-pg i', ln), t: $('.vx-t', ln), dur: li ? 0.7 : 7 };
      });
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.lanes.forEach((L) => { L.blks.forEach((b) => gsap.set(b.g, { opacity: 0.08, x: 0, y: 0, rotation: 0 })); gsap.set(L.pg, { scaleX: 0 }); L.t.textContent = '0.0초'; gsap.set(L.dust, { attr: { rx: 0, ry: 0 }, opacity: 1 }); });
        goB.disabled = false; goB.textContent = '▶ 두 방식으로 동시에 처리';
      };
      const collapse = (tl, L, at) => {
        L.blks.forEach((b) => {
          const dx = (b.q - 2) * (18 + Math.random() * 30), fall = 296 - 36 - b.y + Math.random() * 6 - (b.r < 2 ? 0 : (6 - b.r) * 2);
          tl.to(b.g, { y: Math.max(0, fall - (b.q % 2) * 10), x: dx, rotation: (Math.random() - 0.5) * 70, svgOrigin: `${b.x + 26} ${b.y + 18}`, duration: 0.6 + b.r * 0.07, ease: 'power2.in' }, at + (6 - b.r) * 0.05);
        });
        tl.to(L.dust, { attr: { rx: 210, ry: 40 }, duration: 0.8, ease: 'power2.out' }, at + 0.5).to(L.dust, { opacity: 0.4, duration: 0.8 }, at + 1.2);
      };
      c.go = () => {
        c.reset(); goB.disabled = true;
        const tl = gsap.timeline({ onComplete() { goB.disabled = false; goB.textContent = '↺ 다시'; c.anim = null; } }); c.anim = tl;
        c.lanes.forEach((L, li) => {
          const o = { p: 0 };
          tl.to(o, { p: 1, duration: L.dur, ease: 'none', onUpdate() {
            const k = Math.floor(o.p * L.blks.length);
            L.blks.forEach((b, i) => { if (i < k) gsap.set(b.g, { opacity: 1 }); });
            gsap.set(L.pg, { scaleX: o.p }); L.t.textContent = (o.p * L.dur * (li ? 1 : 1)).toFixed(1) + '초' + (o.p >= 1 ? ' · 완료' : '');
          } }, 0);
          collapse(tl, L, L.dur + 0.1);
          tl.call(() => D.sfx(li ? 'bell' : 'thud'), null, L.dur);
        });
      };
      goB.addEventListener('click', () => c.go());
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vx-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.vx-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.4)
        .from($$('.vx-lane', el), { y: 50, opacity: 0, stagger: 0.12, duration: 0.6 }, 0.6)
        .from(goB.parentNode.querySelector('.vx-go'), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.vx-src', el), { opacity: 0, duration: 0.4 }, 1.1);
      hl(tl, $('.vx-lead .hl', el), 1.0);
      const s1 = D.tl(); tap(s1, $$('.vx-notes .note', el), 0, { stagger: 0.2 }); hl(s1, $('.vx-notes .hl', el), 0.6);
      return [tl, s1];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 08 디즈니 × 오픈AI ═════════ */
  D.define('disney', {
    build(el) {
      const svg = $('.dz-chars svg', el);
      const dots = Array.from({ length: 200 }, (_, i) => S(svg, 'circle', { class: 'dz-dot', cx: 10 + (i % 25) * 20.8, cy: 12 + Math.floor(i / 25) * 24, r: 7 }));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.dz-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.dz-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.dz-ill', el), { y: 60, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.5)
        .from(dots, { attr: { r: 0 }, stagger: 0.006, duration: 0.25, ease: 'back.out(3)' }, 0.7)
        .add(D.count($('.dz-n', el), 0, 200, 1.3, (v) => String(Math.round(v)), 'none'), 0.7)
        .from($$('.dz-chars p', el), { x: 40, opacity: 0, duration: 0.5 }, 0.7);
      tap(tl, $$('.dz-flow p', el), 1.6, { stagger: 0.14 });
      const s1 = D.tl();
      tap(s1, $('.dz-a', el), 0, { rotation: -5 }); tap(s1, $('.dz-b', el), 0.3, { rotation: 5 });
      hl(s1, $$('.dz-two .hl', el), 0.6, { stagger: 0.3 });
      s1.from($('.dz-sum', el), { y: 20, opacity: 0, duration: 0.5 }, 1.1).from($('.dz-src', el), { opacity: 0, duration: 0.4 }, 1.3);
      return [tl, s1];
    },
  });

  /* ═════════ 09 확률과 무결점 ═════════ */
  const fmtN = (n) => {
    const r = Number(n.toPrecision(2));
    if (r >= 1e4) { const m = r / 1e4; return (m >= 100 ? Math.round(m).toLocaleString('ko-KR') : String(Number(m.toPrecision(2)))) + '만'; }
    return Math.round(r).toLocaleString('ko-KR');
  };
  const fmtP = (p) => String(Number((p * 100).toPrecision(2))) + '%';
  D.define('flaw', {
    build(el, c) {
      const grid = $('.fl-grid', el), [sp, sn] = $$('.fl-sl input', el), [bp, bn] = $$('.fl-sl b', el), eB = $('.fl-e', el), zB = $('.fl-z', el), cap = $('.fl-cap', el);
      const r = ALG.rng(25), U = [];
      c.cells = [];
      for (let i = 0; i < 400; i++) { U.push(r()); c.cells.push(S(grid, 'rect', { class: 'fl-c', x: (i % 25) * 32 + 2, y: Math.floor(i / 25) * 32 + 2, width: 28, height: 28, rx: 4 })); }
      c.render = () => {
        const p = 10 ** (-2 - +sp.value / 100), n = Math.round(10 ** (2 + +sn.value / 100));
        bp.textContent = fmtP(p); bn.textContent = fmtN(n) + ' 편';
        const e = ALG.expected(p, n), z = ALG.flawless(p, n);
        eB.textContent = e < 10 ? e.toFixed(1) : fmtN(e);
        zB.textContent = z >= 0.001 ? (z * 100).toFixed(1) + '%' : z > 0 ? '사실상 0%' : '0%';
        const per = n / 400, q = n <= 400 ? p : 1 - ALG.flawless(p, per);
        c.cells.forEach((cl, i) => { cl.setAttribute('class', 'fl-c' + (n <= 400 && i >= n ? ' none' : U[i] < q ? ' bad' : '')); });
        cap.textContent = n <= 400 ? `칸 하나 = 영상 한 편 · 주황 = 설정에서 벗어난 영상` : `칸 하나 = 영상 약 ${fmtN(per)}편 · 주황 = 설정에서 벗어난 영상이 섞인 칸`;
      };
      [sp, sn].forEach((s) => s.addEventListener('input', c.render));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fl-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fl-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.4)
        .from($$('.fl-sl, .fl-out', el), { x: -50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.6)
        .from(c.cells, { opacity: 0, scale: 0.4, transformOrigin: '50% 50%', stagger: { each: 0.002, from: 'random' }, duration: 0.3 }, 0.6)
        .from([cap, $('.fl-src', el)], { opacity: 0, duration: 0.4 }, 1.2);
      hl(tl, $$('.fl-lead .hl', el), 1.0, { stagger: 0.3 });
      const s1 = D.tl(); tap(s1, $('.fl-lesson', el), 0, { rotation: -4 }); hl(s1, $$('.fl-lesson .hl', el), 0.5, { stagger: 0.4 });
      return [tl, s1];
    },
    enter(el, c) { $$('.fl-sl input', el)[0].value = 100; $$('.fl-sl input', el)[1].value = 200; c.render(); },
  });

  /* ═════════ 10 웹툰 6개월 → 2주 ═════════ */
  D.define('toon', {
    build(el, c) {
      const cal = $('.tn-cal', el), goB = $('.tn-go', el), rb = $('.tn-read b', el), ratio = $('.tn-ratio', el);
      const lab = document.createElement('p'); lab.className = 'tn-m'; lab.style.left = '0'; lab.style.top = '0'; lab.textContent = '6개월 ≈ 26주 · 한 칸 = 1주'; cal.appendChild(lab);
      c.w = Array.from({ length: ALG.WEEKS_6M }, (_, i) => {
        const d = document.createElement('div'); d.className = 'tn-w'; d.textContent = i + 1;
        d.style.left = (i % 13) * 72 + 'px'; d.style.top = 44 + Math.floor(i / 13) * 76 + 'px'; cal.appendChild(d); return d;
      });
      c.set = (ai, anim) => {
        c.ai = ai; if (c.tw) c.tw.kill();
        const tl = gsap.timeline(); c.tw = tl;
        c.w.forEach((d, i) => {
          const keep = i < ALG.WEEKS_AI;
          d.classList.toggle('ai', ai && keep);
          if (keep) return;
          if (ai) tl.to(d, { x: 300 + Math.random() * 500, y: -260 - Math.random() * 200, rotation: (Math.random() - 0.3) * 160, opacity: 0, duration: anim ? 0.7 : 0, ease: 'power2.in' }, anim ? (ALG.WEEKS_6M - i) * 0.025 : 0);
          else tl.to(d, { x: 0, y: 0, rotation: 0, opacity: 1, duration: anim ? 0.4 : 0, ease: 'back.out(1.6)' }, anim ? i * 0.02 : 0);
        });
        const o = { v: ai ? ALG.WEEKS_6M : ALG.WEEKS_AI };
        tl.to(o, { v: ai ? ALG.WEEKS_AI : ALG.WEEKS_6M, duration: anim ? 0.9 : 0, ease: 'power2.out', onUpdate() { rb.textContent = Math.round(o.v); } }, 0);
        ratio.textContent = ai ? `약 ${ALG.WEEKS_6M / ALG.WEEKS_AI}분의 1` : '';
        goB.textContent = ai ? '↺ 다시 6개월로' : 'AI 플랫폼으로 만들기';
        if (anim) D.sfx(ai ? 'bell' : 'flip');
      };
      goB.addEventListener('click', () => c.set(!c.ai, true));
      const tl = D.tl(); kick(tl, el);
      tl.from($('.tn-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(c.w, { scale: 0, opacity: 0, stagger: 0.025, duration: 0.3, ease: 'back.out(2.4)', clearProps: 'scale' }, 0.4)
        .from([lab, $('.tn-row', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 0.9)
        .from($('.tn-ill', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.4)
        .from($('.tn-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      const s1 = D.tl(); tap(s1, $$('.tn-cards .note', el), 0, { stagger: 0.18 }); s1.from($('.tn-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 0.7);
      return [tl, s1];
    },
    enter(el, c) { c.set(false, false); },
  });

  /* ═════════ 11 3D → 2D ═════════ */
  const drawCel = (svg, yaw, pitch, sc) => {
    svg.querySelectorAll('.ce-f,.ce-floor').forEach((e) => e.remove());
    const fl = [];
    for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2, p = ALG.rot([Math.cos(a) * 0.75, -1.05, Math.sin(a) * 0.55], yaw, pitch); fl.push(`${(p[0] * sc).toFixed(1)} ${(-p[1] * sc).toFixed(1)}`); }
    S(svg, 'path', { class: 'ce-floor', d: 'M' + fl.join('L') + 'Z' });
    for (const f of ALG.render3d(yaw, pitch)) S(svg, 'path', { class: `ce-f ${f.mat}${f.lit ? '' : ' d'}`, d: 'M' + f.pts.map(([x, y]) => `${(x * sc).toFixed(1)} ${(y * sc).toFixed(1)}`).join('L') + 'Z' });
  };
  D.define('cel', {
    build(el, c) {
      const view = $('.ce-view', el), ang = $('.ce-ang', el), panels = $$('.ce-strip svg', el);
      c.yaw = 0.35; c.pitch = 0.17; c.k = 0;
      c.draw = () => { drawCel(view, c.yaw, c.pitch, 150); const d = (v) => Math.round((((v * 180) / Math.PI) % 360 + 540) % 360 - 180); ang.innerHTML = `좌우 <b>${d(c.yaw)}°</b> · 위아래 <b>${d(c.pitch)}°</b>`; };
      c.clear = () => { c.k = 0; panels.forEach((p, i) => { p.innerHTML = ''; S(p, 'text', { class: 'ce-empty', x: 0, y: 8, 'text-anchor': 'middle' }).textContent = `컷 ${i + 1} · 비어 있음`; }); };
      c.shot = () => {
        const p = panels[c.k % 3]; p.innerHTML = ''; drawCel(p, c.yaw, c.pitch, 92);
        S(p, 'text', { class: 'ce-no', x: -140, y: -96 }).textContent = `컷 ${(c.k % 3) + 1}`;
        gsap.fromTo(p, { scale: 1.08 }, { scale: 1, duration: 0.35, ease: 'back.out(3)', transformOrigin: '50% 50%' });
        D.sfx('key'); c.k++;
      };
      let drag = false, x0 = 0, y0 = 0, a0 = 0, b0 = 0;
      view.addEventListener('pointerdown', (e) => { drag = true; c.dragging = true; view.setPointerCapture(e.pointerId); view.classList.add('drag'); x0 = e.clientX; y0 = e.clientY; a0 = c.yaw; b0 = c.pitch; });
      view.addEventListener('pointermove', (e) => { if (!drag) return; c.yaw = a0 + ((e.clientX - x0) / D.scale) * 0.012; c.pitch = D.clamp(b0 + ((e.clientY - y0) / D.scale) * 0.008, -0.25, 0.7); c.touched = performance.now(); c.draw(); });
      const up = () => { drag = false; c.dragging = false; view.classList.remove('drag'); c.touched = performance.now(); };
      view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up);
      el.addEventListener('click', (e) => { const b = e.target.closest('.ce-ctl [data-act]'); if (!b) return; if (b.dataset.act === 'shot') c.shot(); else { c.clear(); D.sfx('flip'); } });
      c.draw(); c.clear();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ce-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(view, { opacity: 0, scale: 0.9, transformOrigin: '50% 50%', duration: 0.7 }, 0.4)
        .from($$('.ce-ctl > *', el), { x: 40, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.7)
        .from($('.ce-strip', el), { y: 60, opacity: 0, duration: 0.7, ease: 'back.out(1.4)' }, 0.6)
        .from($('.ce-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      const s1 = D.tl(); tap(s1, $$('.ce-notes .note', el), 0, { stagger: 0.2 }); hl(s1, $('.ce-notes .hl', el), 0.5);
      return [tl, s1];
    },
    enter(el, c) {
      c.yaw = 0.35; c.pitch = 0.17; c.clear(); c.draw();
      // 처음에는 세 각도로 미리 한 컷씩 찍어 둔다
      [[-0.6, 0.12], [0.35, 0.17], [2.6, 0.3]].forEach(([a, b]) => { c.yaw = a; c.pitch = b; c.shot(); });
      c.yaw = 0.35; c.pitch = 0.17; c.k = 0; c.draw();
    },
    live(el, c) {
      c.touched = performance.now();
      const tick = () => { if (!c.dragging && performance.now() - c.touched > 1800) { c.yaw += 0.008; c.draw(); } };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 12 사다리 ═════════ */
  const LADM = {
    toon: { r1: '어시스턴트', r1s: '채색 · 배경 · 보정', r2: '신진 작가', top: '기성 작가', sl: 'AI가 맡는 어시스턴트 일', y: '기성 작가 수' },
    film: { r1: '엑스트라', r1s: '지망생이 첫발을 딛는 곳', r2: '조연', top: '주연급 배우', sl: 'AI가 맡는 엑스트라 · 조연 배역', y: '주연급 배우 수' },
  };
  D.define('ladder', {
    build(el, c) {
      const svg = $('.ld-svg', el), chart = $('.ld-chart', el), sl = $('.ld-sl input', el), slB = $('.ld-sl b', el), slL = $('.ld-sll', el), read = $('.ld-read', el);
      S(svg, 'path', { class: 'ld-rail', d: 'M140 510L170 120M330 510L300 120' });
      const RY = [450, 380, 300, 230];
      c.rungs = RY.map((y) => {
        const t = (510 - y) / 390, xl = 140 + 30 * t, xr = 330 - 30 * t, segs = [];
        for (let k = 0; k < 10; k++) segs.push(S(svg, 'line', { class: 'ld-rung', x1: xl + ((xr - xl) * k) / 10 + 2, x2: xl + ((xr - xl) * (k + 1)) / 10 - 2, y1: y, y2: y }));
        return { y, xl, xr, segs };
      });
      S(svg, 'path', { class: 'ld-rail', d: 'M150 120H520' });
      c.labs = [[415, 'r1', 'r1s'], [265, 'r2'], [100, 'top']].map(([y, k, k2]) => {
        const t = S(svg, 'text', { class: 'ld-lab', x: 360, y }); t.dataset.k = k;
        const s = k2 ? S(svg, 'text', { class: 'ld-lab2', x: 360, y: y + 26 }) : null; if (s) s.dataset.k = k2;
        return [t, s];
      });
      c.cnt = S(svg, 'text', { class: 'ld-cnt', x: 360, y: 150 });
      c.men = S(svg, 'g');
      // 차트
      const X = (y) => 70 + (y / 30) * 720, Y = (v) => 290 - (v / 140) * 270;
      S(chart, 'rect', { class: 'ld-lag', x: X(0), y: 20, width: X(5) - X(0), height: 270 });
      S(chart, 'text', { class: 'ld-tl', x: X(2.5), y: 44, 'text-anchor': 'middle' }).textContent = '시차';
      S(chart, 'path', { class: 'ld-ax', d: `M70 14V290H800` });
      [0, 10, 20, 30].forEach((y) => { S(chart, 'text', { class: 'ld-tx', x: X(y), y: 318, 'text-anchor': 'middle' }).textContent = y ? `${y}년 뒤` : '지금'; });
      [0, 50, 100].forEach((v) => { S(chart, 'text', { class: 'ld-tx', x: 60, y: Y(v) + 6, 'text-anchor': 'end' }).textContent = v; });
      const base = ALG.ladder(0).base;
      S(chart, 'path', { class: 'ld-base', d: `M${X(0)} ${Y(base)}H${X(30)}` });
      c.yl = S(chart, 'text', { class: 'ld-tl', x: 82, y: 12 });
      c.line = S(chart, 'path', { class: 'ld-line' });
      c.dot = S(chart, 'circle', { class: 'ld-dot', r: 8 });
      c.render = () => {
        const a = +sl.value / 100, L = ALG.ladder(a), M = LADM[c.m];
        slB.textContent = sl.value + '%'; slL.textContent = M.sl;
        c.rungs.forEach((r, i) => r.segs.forEach((s, k) => s.classList.toggle('ai', k < Math.round(a * 10))));
        c.labs.flat().forEach((t) => { if (t) t.textContent = M[t.dataset.k]; });
        c.yl.textContent = M.y + ' (점선 = AI가 없을 때)';
        c.line.setAttribute('d', L.top.map((v, y) => `${y ? 'L' : 'M'}${X(y).toFixed(1)} ${Y(v).toFixed(1)}`).join(''));
        c.dot.setAttribute('cx', X(30)); c.dot.setAttribute('cy', Y(L.top[30]));
        const ch = Math.round((L.top[30] / base - 1) * 100);
        read.innerHTML = `<small>30년 뒤 ${M.top}</small><b>${Math.round(L.top[30])}명</b><span>AI가 없을 때 ${Math.round(base)}명 → <b style="display:inline;font:inherit;color:var(--red)">${ch}%</b></span><small>비용은 올해부터 줄지만, 맨 위 칸은 몇 해 뒤부터 비어 갑니다</small>`;
        c.a = a;
      };
      sl.addEventListener('input', c.render);
      el.addEventListener('click', (e) => { const b = e.target.closest('.ld-tabs .chip'); if (!b) return; c.m = b.dataset.m; $$('.ld-tabs .chip', el).forEach((x) => x.classList.toggle('on', x === b)); D.sfx('flip'); c.render(); });
      c.m = 'toon'; c.render();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ld-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ld-ill', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.3)
        .from($('.ld-tabs', el), { opacity: 0, y: 20, duration: 0.4 }, 0.8)
        .from($$('.ld-rail', svg), { opacity: 0, duration: 0.5 }, 0.6)
        .from(c.rungs.flatMap((r) => r.segs), { opacity: 0, stagger: 0.01, duration: 0.2 }, 0.8)
        .from([$('.ld-sl', el), chart, read], { x: 50, opacity: 0, stagger: 0.1, duration: 0.5 }, 0.9)
        .from($('.ld-src', el), { opacity: 0, duration: 0.4 }, 1.3);
      tap(tl, $('.ld-why', el), 0.5, { rotation: -3 }); hl(tl, $$('.ld-why .hl', el), 1.0, { stagger: 0.3 });
      return [tl];
    },
    enter(el, c) { $('.ld-sl input', el).value = 50; c.m = 'toon'; $$('.ld-tabs .chip', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'toon')); c.render(); },
    live(el, c) {
      const r = ALG.rng(9), men = [];
      let spawn = 0, last = performance.now(), go = 0, top = 0;
      const tick = () => {
        const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
        if ((spawn -= dt) <= 0 && men.length < 30) {
          spawn = 0.32;
          const fate = ALG.climb(c.a, r), x = 175 + r() * 120;
          men.push({ el: S(c.men, 'circle', { class: 'ld-man', r: 9, cx: x, cy: 520 }), x, y: 520, fate, stop: fate === 0 ? 440 : fate === 1 ? 290 : 120, vx: 0, vy: -170, falling: false, done: false });
          go++;
        }
        for (let i = men.length - 1; i >= 0; i--) {
          const m = men[i];
          if (!m.falling) {
            m.y += m.vy * dt;
            if (m.y <= m.stop) {
              if (m.fate === 2) { m.y = 112; m.x += 160 * dt; m.el.setAttribute('class', 'ld-man top'); if (m.x > 500) { m.el.remove(); men.splice(i, 1); top++; continue; } }
              else { m.falling = true; m.vx = -60 - r() * 60; m.vy = 0; m.el.setAttribute('class', 'ld-man fall'); }
            }
          } else { m.vy += 900 * dt; m.x += m.vx * dt; m.y += m.vy * dt; if (m.y > 540) { m.el.remove(); men.splice(i, 1); continue; } }
          m.el.setAttribute('cx', m.x.toFixed(1)); m.el.setAttribute('cy', m.y.toFixed(1));
        }
        c.cnt.textContent = `출발 ${go} · 맨 위 도착 ${top}`;
      };
      const wait = gsap.delayedCall(1.2, () => gsap.ticker.add(tick));
      c.resetMen = () => { go = 0; top = 0; };
      $('.ld-sl input', el).addEventListener('change', c.resetMen);
      return () => { wait.kill(); gsap.ticker.remove(tick); men.forEach((m) => m.el.remove()); $('.ld-sl input', el).removeEventListener('change', c.resetMen); };
    },
  });

  /* ═════════ 13 사람이 만든 콘텐츠 ═════════ */
  const ROLES = ['감독', '각본', '제작', '촬영', '조명', '미술', '의상', '분장', '편집', '음악', '음향', '시각효과', '캐스팅', '스턴트', '출연'];
  D.define('credit', {
    build(el, c) {
      const bowl = $('.cr-bowl svg', el);
      const defs = S(bowl, 'defs'), pt = S(defs, 'pattern', { id: 'crHatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
      S(pt, 'rect', { class: 'cr-hb', width: 8, height: 8 }); S(pt, 'line', { class: 'cr-hl', x1: 0, y1: 0, x2: 0, y2: 8 });
      const sq = Array.from({ length: 50 }, (_, i) => S(bowl, 'rect', { class: 'cr-sq' + (i < 25 ? ' ai' : i < 31 ? ' maybe' : ''), x: (i % 10) * 30 + 2, y: Math.floor(i / 10) * 30 + 2, width: 26, height: 26, rx: 3 }));
      const roll = $('.cr-roll', el), screen = $('.cr-screen', el);
      roll.innerHTML = ROLES.map((r) => `<p><small>${r}</small>— — —</p>`).join('') + '<p class="gap"></p><p class="fin">이 영화에는 생성형 AI가<br>사용되지 않았습니다</p><p class="gap"></p><p class="gap"></p>';
      c.y = 0;
      c.setY = (y) => { const H = roll.scrollHeight, h = screen.clientHeight || 226; c.H = H; c.y = ((y % (H + h)) + (H + h)) % (H + h); gsap.set(roll, { y: h - c.y }); };
      let drag = false, py = 0;
      screen.addEventListener('pointerdown', (e) => { drag = true; c.drag = true; screen.setPointerCapture(e.pointerId); py = e.clientY; });
      screen.addEventListener('pointermove', (e) => { if (!drag) return; c.setY(c.y - (e.clientY - py) / D.scale); py = e.clientY; });
      const up = () => { drag = false; c.drag = false; }; screen.addEventListener('pointerup', up); screen.addEventListener('pointercancel', up);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from(sq, { scale: 0, transformOrigin: '50% 50%', stagger: 0.012, duration: 0.25, ease: 'back.out(3)' }, 0.4)
        .from($('.cr-bowl p', el), { x: 30, opacity: 0, duration: 0.5 }, 0.6)
        .from($('.cr-nf', el), { y: 30, opacity: 0, duration: 0.5 }, 0.9)
        .add(D.count($('.cr-nf b', el), 0, 20, 1.0, (v) => String(Math.round(v))), 0.9)
        .from($('.cr-both', el), { opacity: 0, duration: 0.5 }, 1.3);
      hl(tl, $('.cr-bowl .hl', el), 0.9); hl(tl, $('.cr-both .hl', el), 1.6);
      const s1 = D.tl();
      s1.from($('.cr-cine', el), { clipPath: 'inset(0% 0% 100% 0%)', duration: 1.0, ease: 'power3.inOut' }, 0)
        .from($('.cr-cap', el), { y: 30, opacity: 0, duration: 0.5 }, 0.7)
        .from([$('.cr-hand', el), $('.cr-src', el)], { opacity: 0, duration: 0.5 }, 1.0);
      hl(s1, $('.cr-cap .hl', el), 1.0);
      const s2 = D.tl();
      s2.to($('.cr-both', el), { autoAlpha: 0, duration: 0.3 }, 0);
      tap(s2, $('.cr-end', el), 0.2, { rotation: -4 }); hl(s2, $('.cr-end .hl', el), 0.7);
      return [tl, s1, s2];
    },
    enter(el, c) { c.setY(0); },
    live(el, c) {
      let last = performance.now();
      const tick = () => { const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; if (D.step >= 1 && !c.drag) c.setY(c.y + dt * 34); };
      gsap.ticker.add(tick);
      return () => gsap.ticker.remove(tick);
    },
  });

  /* ═════════ 14 확산 모델 ═════════ */
  D.define('diff', {
    build(el, c) {
      const cv = $('.df-canvas canvas', el), tB = $('.df-t b', el), set = $('.df-set', el), sl = $('.df-fwd input', el), msg = $('.df-msg', el), genB = $('.df-rev .btn', el);
      set.innerHTML = ALG.KEYS.map((k) => `<li data-k="${k}"><canvas width="24" height="24"></canvas><b>${ALG.NAMES[k]}</b><span>25%</span><u><s></s></u></li>`).join('');
      const lis = $$('li', set);
      lis.forEach((li, i) => drawPx($('canvas', li), SPR[i]));
      c.eps = ALG.noise(ALG.rng(77));
      c.bars = (w) => lis.forEach((li, i) => { $('span', li).textContent = pct(w[i]); $('s', li).style.width = (w[i] * 100).toFixed(1) + '%'; });
      c.fwd = () => {
        const t = +sl.value, x = t ? ALG.noisy(SPR[c.sel], c.eps, t) : SPR[c.sel];
        drawPx(cv, x); tB.textContent = t;
        const w = t ? ALG.softmax(ALG.logw(x, SPR, t)) : SPR.map((_, i) => (i === c.sel ? 1 : 0));
        c.bars(w);
        const name = ALG.NAMES[ALG.KEYS[c.sel]];
        msg.innerHTML = t === 0 ? `학습한 그림 <b>${name}</b> 그대로입니다. 슬라이더를 끌어 노이즈를 조금씩 더해 보세요.`
          : t < 40 ? `노이즈 단계 <b>${t}</b>. 이 흐린 그림이 ‘${name}’였을 가능성 <b>${pct(w[c.sel])}</b> — 노이즈가 짙어질수록 원래 그림을 알아보기 어려워집니다.`
            : '거의 노이즈뿐입니다. 이제 ②로 가서, 이런 노이즈에서 <b>거꾸로</b> 걷어내 보세요.';
      };
      c.mode = (m) => {
        c.m = m; if (c.anim) { c.anim.kill(); c.anim = null; }
        $$('.df-mode .chip', el).forEach((b) => b.classList.toggle('on', b.dataset.m === m));
        gsap.set($('.df-fwd', el), { autoAlpha: m === 'fwd' ? 1 : 0 }); gsap.set($('.df-rev', el), { autoAlpha: m === 'rev' ? 1 : 0 });
        lis.forEach((li, i) => li.classList.toggle('on', m === 'fwd' && i === c.sel));
        if (m === 'fwd') c.fwd();
        else { const V = ALG.makeVideo(c.seed, [[0, 0]], false); drawPx(cv, V.x[0]); tB.textContent = 40; c.bars(V.w[0]); genB.disabled = false; msg.innerHTML = '새 노이즈입니다. ▶를 누르면 40단계에 걸쳐 노이즈를 거꾸로 걷어냅니다.'; }
      };
      c.gen = () => {
        const V = ALG.makeVideo(c.seed++, [[0, 0]], false), P = pal();
        drawPx(cv, V.x[0], P); genB.disabled = true;
        const o = { k: 0 };
        c.anim = gsap.to(o, { k: ALG.T, duration: 3.2, ease: 'none', onUpdate() {
          while (ALG.T - V.t < Math.floor(o.k)) V.step();
          drawPx(cv, V.x[0], P); tB.textContent = V.t; c.bars(V.w[0]);
        }, onComplete() {
          V.run(); drawPx(cv, V.x[0], P); tB.textContent = 0; c.bars(V.w[0]); genB.disabled = false; c.anim = null; D.sfx('bell');
          msg.innerHTML = `완성 — <b>${ALG.NAMES[ALG.KEYS[V.pick()[0]]]}</b>. 노이즈를 걷어낼수록 학습한 그림 쪽으로 다가갔습니다. 그림을 4장밖에 모르니, 그중 하나를 그대로 닮은 결과가 나옵니다. 다시 눌러 보세요.`;
        } });
        msg.innerHTML = '걷어내는 중… 막대가 지금 닮아 가는 그림을 보여 줍니다.';
      };
      sl.addEventListener('input', () => c.fwd());
      set.addEventListener('click', (e) => { const li = e.target.closest('li'); if (!li || c.m !== 'fwd') return; c.sel = lis.indexOf(li); lis.forEach((x) => x.classList.toggle('on', x === li)); D.sfx('tick'); c.fwd(); });
      $('.df-mode', el).addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b && b.dataset.m !== c.m) { D.sfx('flip'); c.mode(b.dataset.m); } });
      genB.addEventListener('click', () => c.gen());
      c.sel = 2; c.seed = 5;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.df-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.df-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.df-canvas', el), { opacity: 0, scale: 0.9, duration: 0.7 }, 0.5)
        .from($$('.df-side > *', el), { x: -40, opacity: 0, stagger: 0.07, duration: 0.45 }, 0.7)
        .from($('.df-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      return [tl];
    },
    enter(el, c) { $('.df-fwd input', el).value = 0; c.sel = 2; c.mode('fwd'); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 15 네 프레임, 한 인물 ═════════ */
  D.define('frames', {
    build(el, c) {
      const fr = $$('.fr-f', el), cvs = fr.map((f) => $('canvas', f)), labs = fr.map((f) => $('b', f)), sw = $('.fr-sw input', el), read = $('.fr-read', el), genB = $('.fr-ctl .btn', el), att = $('.fr-att', el);
      const CX = [220, 633, 1047, 1460];
      c.arcs = [];
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) c.arcs.push(S(att, 'path', { class: 'fr-arc', pathLength: 1, d: `M${CX[i]} 80Q${(CX[i] + CX[j]) / 2} ${80 - 22 * (j - i) - 8} ${CX[j]} 80` }));
      c.showArcs = (on, anim) => gsap.to(c.arcs, { strokeDashoffset: on ? 0 : 1.02, opacity: on ? 1 : 0, duration: anim ? 0.6 : 0, stagger: anim ? 0.05 : 0 });
      gsap.set(c.arcs, { strokeDashoffset: 1.02, opacity: 0 });
      c.blank = () => { const r = ALG.rng(c.seed * 31 + 3); cvs.forEach((cv) => drawPx(cv, ALG.noise(r))); labs.forEach((b) => { b.textContent = ''; b.classList.remove('odd'); }); read.innerHTML = '어텐션을 끈 채로, 또 켠 채로 영상을 만들어 비교해 보세요.'; };
      c.gen = () => {
        if (c.anim) c.anim.kill();
        const joint = sw.checked, V = ALG.makeVideo(c.seed++, ALG.SHIFTS, joint), P = pal();
        genB.disabled = true; read.innerHTML = '노이즈를 걷어내는 중…';
        const o = { k: 0 };
        c.anim = gsap.to(o, { k: ALG.T, duration: 2.6, ease: 'none', onUpdate() {
          while (ALG.T - V.t < Math.floor(o.k)) V.step();
          V.x.forEach((x, f) => drawPx(cvs[f], x, P));
        }, onComplete() {
          V.run(); V.x.forEach((x, f) => drawPx(cvs[f], x, P));
          const pk = V.pick(), cnt = {}; pk.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
          const best = +Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0], mx = cnt[best];
          labs.forEach((b, f) => { b.textContent = ALG.NAMES[ALG.KEYS[pk[f]]]; b.classList.toggle('odd', pk[f] !== best); });
          read.innerHTML = joint ? `어텐션 켬 — 네 프레임이 서로의 판단을 합쳐 <b>같은 인물</b>을 그렸습니다. 인물만 한 칸씩 옮겨 갑니다.`
            : mx === 4 ? '어텐션 끔 — 이번에는 우연히 네 프레임이 같은 인물입니다. 몇 번 더 눌러 보세요.' : `어텐션 끔 — 프레임마다 따로 노이즈를 걷어내니, 같은 인물은 네 장 중 <b>${mx}</b>장뿐. 인물이 프레임마다 바뀝니다.`;
          genB.disabled = false; c.anim = null; D.sfx(joint || mx === 4 ? 'bell' : 'thud');
        } });
      };
      sw.addEventListener('change', () => { c.showArcs(sw.checked, true); D.sfx('flip'); });
      genB.addEventListener('click', () => c.gen());
      c.seed = 1;
      gsap.set($('.fr-two', el), { autoAlpha: 0 });
      const tl = D.tl(); kick(tl, el);
      tl.from($('.fr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.fr-lead', el), { y: 24, opacity: 0, duration: 0.5 }, 0.4)
        .from($('.fr-strip', el), { y: 60, opacity: 0, duration: 0.7, ease: 'back.out(1.4)' }, 0.5)
        .from($$('.fr-ctl > *', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.9)
        .from($('.fr-src', el), { opacity: 0, duration: 0.4 }, 1.2);
      hl(tl, $('.fr-lead .hl', el), 1.0);
      const s1 = D.tl();
      s1.to([$('.fr-ctl', el), $('.fr-src', el)], { autoAlpha: 0, duration: 0.3 }, 0)
        .to($('.fr-two', el), { autoAlpha: 1, duration: 0.01 }, 0.25);
      tap(s1, $$('.fr-two .note', el), 0.3, { stagger: 0.2 }); hl(s1, $('.fr-two .hl', el), 0.8);
      return [tl, s1];
    },
    enter(el, c, { atEnd }) {
      $('.fr-sw input', el).checked = false; c.showArcs(false, false); c.seed = 1; c.blank();
      if (!atEnd) c.auto = gsap.delayedCall(1.6, () => c.gen());
    },
    leave(el, c) { if (c.auto) c.auto.kill(); if (c.anim) { c.anim.kill(); c.anim = null; } $('.fr-ctl .btn', el).disabled = false; },
  });

  /* ═════════ 16 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = [
        '책은 이것을 ‘아이러니’라고 부릅니다. 모든 효율성의 이면에서 사람이 만든 콘텐츠에 대한 프리미엄 시장도 함께 열리고 있다고요 — 2024년 영화 〈이단자〉의 엔딩 크레딧처럼.',
        'AI가 제작 비용을 획기적으로 낮추고 창작의 진입 장벽을 허무는 것도 사실입니다. 다만 책은 덧붙입니다. 콘텐츠의 미래는 양자택일이 아니며, 이야기를 만드는 창작의 원천은 여전히 인간에게서 나온다고.',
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
