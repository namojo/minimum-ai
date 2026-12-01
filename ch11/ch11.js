/* 11장 「연구 노트」 — 슬라이드별 움직임과 조작
   색은 모두 토큰(Deck.color / CSS var)으로만 쓴다. */
(() => {
  const D = Deck, { $, $$ } = D;
  const NS = 'http://www.w3.org/2000/svg';
  const S = (p, tag, a = {}) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
  const kick = (tl, el) => tl.from($('.kicker', el), { x: -50, opacity: 0, duration: 0.5 }, 0);
  const pen = (tl, els, at, o = {}) => tl.from(els, { strokeDashoffset: 1.02, duration: 0.8, ease: 'power2.inOut', ...o }, at);
  const hl = (tl, els, at, o = {}) => tl.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: 0.6, ease: 'power2.inOut', ...o }, at);
  const tap = (tl, els, at, o = {}) => tl.from(els, { scale: 0.86, y: 18, opacity: 0, duration: 0.42, ease: 'back.out(2.2)', ...o }, at);
  const sweep = (els, dur = 0.7) => gsap.fromTo(els, { '--hl': '0%' }, { '--hl': '100%', duration: dur, ease: 'power2.inOut' });
  /** 받침이 있으면 a, 없으면 b (이/가) */
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 ? a : b; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  /** 무대 좌표로 요소의 상자를 읽는다 */
  const box = (e) => { const s = $('#stage').getBoundingClientRect(), r = e.getBoundingClientRect(); return { x: (r.left - s.left) / D.scale, y: (r.top - s.top) / D.scale, w: r.width / D.scale, h: r.height / D.scale }; };
  /** 손으로 휘갈긴 줄(지어낸 답) — 결정적인 의사난수 */
  const scribble = (n, w, seed = 3, y0 = 24, dy = 34) => {
    const r = ALG.rng(seed); let d = '';
    for (let l = 0; l < n; l++) {
      const len = l === n - 1 ? w * (0.45 + r() * 0.3) : w * (0.86 + r() * 0.12), y = y0 + l * dy;
      d += `M6 ${y.toFixed(1)}`;
      for (let x = 6; x < len; x += 22) d += `q${(6 + r() * 5).toFixed(1)} ${(-10 - r() * 8).toFixed(1)} ${(11 + r() * 4).toFixed(1)} ${(r() * 4 - 2).toFixed(1)}t${(10 + r() * 3).toFixed(1)} ${(r() * 3 - 1.5).toFixed(1)}`;
    }
    return d;
  };

  /* ═════════ 알고리즘(브라우저 밖 node 에서도 검증한다: qa/ch11_tests) ═════════ */
  const ALG = {};
  ALG.rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* 서고 = 이 책 11장 본문(68~73쪽)을 주제 단위로 나눈 16칸. 글은 본문 그대로(영문 병기만 괄호로 정리) */
  ALG.SHELF = [
    { p: '68', t: '앵무새의 약점', x: "똑똑한 앵무새에게도 치명적인 약점이 있습니다. 바로 '기억의 유통기한'과 '지식의 한계'입니다. 아무리 화려하게 말을 흉내내는 앵무새라도, 학습된 데이터 밖의 세상에 대해서는 태연하게 소설을 쓰곤 합니다. 이 앵무새에게 '진실의 이정표'를 세워주는 핵심 기술, RAG(검색 증강 생성)에 대해 이야기해보겠습니다." },
    { p: '68', t: '암기의 한계 : 파인튜닝', x: "AI를 더 똑똑하게 만들기 위해 우리는 흔히 '파인튜닝(Fine-Tuning)', 일명 '미세 조정'을 활용합니다. AI 모델에 새로운 지식을 추가 학습시켜 전문성을 높이는 방식이죠. 이는 한 명의 수험생에게 세상의 모든 수험 서적을 암기시키는 과정과 비슷합니다. 그러나 인간의 뇌가 그러하듯, AI의 암기력에도 치명적인 구멍이 있습니다." },
    { p: '68~69', t: '지식의 절벽', x: "첫째는 '지식의 절벽'입니다. AI 모델은 학습이 끝난 순간 시계가 멈춥니다. 오늘 일어난 뉴스를 물으면 과거의 지식으로 소설을 쓰기 시작하죠. 학습이 끝나면, AI는 새로운 지식을 습득할 수 있는 방법이 없습니다." },
    { p: '69', t: '기억의 왜곡', x: "둘째는 '기억의 왜곡'입니다. 너무 많은 것을 억지로 외우다보니, 서로 다른 정보가 머릿속에서 엉켜버립니다. 그래서, 정보가 너무 많아지면, AI는 문장의 앞부분과 뒷부분은 잘 기억하지만, 정작 중요한 중간 내용은 대충 넘기는 경향이 있어요." },
    { p: '69', t: '비용', x: "셋째는 '비용'입니다. 기업들이 최신 정보를 파인튜닝에 반영하려면 막대한 비용과 시간이 필요합니다. 보통 한 번의 파인튜닝에 수십만 달러가 들기도 합니다." },
    { p: '69', t: '개방형 지능', x: "RAG의 외부 정보 활용은 모델에 직접 데이터를 넣기 보다, 데이터베이스의 정보를 활용한다는 거에요. 공학자들은 여기서 중요한 아이디어를 떠올렸습니다. 천재 학자에게 세상의 모든 것을 외우라고 강요할 것이 아니라, 최신식 도서관과 유능한 사서를 붙여주는 것이 현명하다는 것을요. 모든 것을 머릿속에 가두는 '폐쇄형 지능'에서, 필요할 때 올바른 정보를 찾아내는 '개방형 지능'으로의 전환, 그것이 바로 RAG 방식입니다." },
    { p: '70', t: 'Retrieval의 원리', x: "RAG의 'Retrieval(검색)'은 골든 리트리버라는 견종의 이름과 어원을 같이합니다. '되찾아오다', '가져오다'라는 뜻이죠. 컴퓨터공학에서 이 용어는 방대한 데이터의 우주 속에서 사용자의 질문과 가장 맥락이 맞닿아 있는 '단 하나의 지식'을 정교하게 추출해내는 탐색의 기술을 의미합니다." },
    { p: '70', t: '디지털 사서', x: "사용자가 질문을 던지면 AI는 모호한 내부 기억에만 의존하는 대신 '디지털 사서'를 외부 서고로 보냅니다. 이 사서는 질문의 의미를 따라가며, 수만 권의 책 중에서 가장 관련성이 높은 자료들을 선별해오죠. AI는 이 자료들을 곁눈질하면서 답변을 만들어냅니다." },
    { p: '70', t: 'RAG 도서관의 핵심 기술', x: "사서가 아무 책이나 꺼내온다고 해서 명쾌한 답이 되지는 않습니다. 도서관을 제대로 정리해두고, 사용자의 의도를 정확히 파악하며, 불필요한 내용은 걸러내야 합니다." },
    { p: '70', t: '청킹 : 파인애플 조각', x: "아무리 똑똑한 AI라도 수만 페이지의 전공 서적을 한꺼번에 읽고 소화할 수는 없습니다. 파인애플을 껍질째 통으로 삼킬 수는 없는 것처럼요. 사람은 파인애플을 삼킬 수 있는 조각으로 잘라 먹는데, 이 조각을 영어로 청크(Chunk)라고 합니다. 지식도 마찬가지로 방대한 정보를 의미 있는 단위로 쪼개는데, 이를 청킹(Chunking)이라고 합니다. 단순히 글자수로 싹둑 자르는 것이 아니라, 하나의 맥락이 온전히 보존되도록 문단이나 주제 단위로 세심하게 나누는 과정입니다. 정보가 너무 크면 핵심을 놓치고, 너무 작으면 맥락이 깨집니다." },
    { p: '70~71', t: '맥락 기반 검색', x: "전통적인 검색이 '단어'의 일치를 따졌다면, RAG의 검색은 단어 뒤에 숨은 '의도'를 찾습니다. 사용자가 '배가 고프다'라고 말했을 때 그것이 신체적 허기인지 정서적 갈증인지를 구분해서 관련 정보를 찾아내는 것이죠. 기술적으로는 텍스트를 고차원적인 의미 공간(임베딩)으로 옮겨 사이의 거리를 계산하는 방식과 유사한 방법을 사용합니다." },
    { p: '71', t: '리랭킹', x: "사서가 서고에서 여러 권의 책을 가져왔더라도, 제목만 비슷하고 내용은 다른 자료가 섞여있을 수 있습니다. 이때 필요한 것이 리랭킹(Re-Ranking)입니다. 추출된 정보들을 다시 꼼꼼히 검토해서 실제 질문과 얼마나 일치하는지 순위를 다시 매기는 과정이죠. '이 문서가 정말 사용자의 궁금증을 해결해줄 수 있는가?'를 최종 판별해서 가장 가치 있는 정보만을 AI에게 전달합니다." },
    { p: '71', t: '환각 현상', x: "AI 분야에서는 이 현상을 '환각(Hallucination)'이라고 부릅니다. AI가 실제로 존재하지 않는 정보를 마치 사실인 것처럼 자신 있게 생성하는 현상을 말합니다. 환각이 발생하는 원인은 여러 가지가 있지만, 가장 근본적인 원인은 AI의 작동 원리 자체에 있습니다. 거대언어모델은 '다음에 올 확률이 가장 높은 단어'를 예측하는 방식으로 작동합니다. 문제는 AI가 '사실인가'를 검증하는 것이 아니라 '그럴듯한가'를 기준으로 단어를 선택한다는 점입니다." },
    { p: '72', t: '가짜 판례', x: "그래서 존재하지 않는 학술 논문의 제목과 저자를 지어내거나, 실제로 일어나지 않은 역사적 사건을 상세하게 서술하기도 합니다. 뉴욕의 한 변호사가 소송 준비 중 AI가 생성한 가짜 판례를 법원에 제출했다가 징계를 받은 사건은 환각의 위험성을 보여주는 대표적 사례입니다." },
    { p: '72', t: '환각을 줄이는 법', x: "RAG(검색 증강 생성)가 바로 이 환각을 줄이기 위한 핵심 기술입니다. AI가 내부 기억에만 의존하지 않고 외부의 신뢰할 수 있는 자료를 참조하여 답변하도록 함으로써, '그럴듯하지만 거짓인 답변'의 가능성을 크게 낮추는 것입니다. 그러나 환각을 완전히 제거하는 것은 현재 기술로는 불가능하며, AI의 답변을 무조건 신뢰하지 않고 중요한 정보는 반드시 확인하는 습관이 여전히 필요합니다." },
    { p: '72~73', t: '파인튜닝 vs RAG', x: "파인튜닝은 AI의 '두뇌 자체'를 바꾸는 방법입니다. 반면 RAG는 AI의 두뇌를 바꾸지 않고, 대신 '참고 자료'를 제공합니다. 파인튜닝은 의대를 졸업하여 의학 지식을 머릿속에 내재화한 의사이고, RAG는 백과사전과 최신 논문을 옆에 두고 수시로 참고하면서 진료하는 방식입니다. 실제 현장에서는 파인튜닝으로 기본 전문성을 갖추고, RAG로 최신 정보를 보강하는 하이브리드 방식이 가장 효과적이라고 알려져 있습니다." },
  ];

  /* 글자 조각(두 글자씩) 가방 → TF-IDF → 코사인 유사도 */
  ALG.norm = (s) => s.toLowerCase().replace(/[^0-9a-z가-힣\s]/g, ' ');
  ALG.grams = (s) => {
    const m = new Map(), add = (g) => m.set(g, (m.get(g) || 0) + 1);
    for (const w of ALG.norm(s).split(/\s+/).filter(Boolean)) { if (w.length === 1) add(w); else for (let i = 0; i < w.length - 1; i++) add(w.slice(i, i + 2)); }
    return m;
  };
  ALG.index = (texts) => {
    const bags = texts.map(ALG.grams), df = new Map(), N = texts.length;
    bags.forEach((b) => b.forEach((_, g) => df.set(g, (df.get(g) || 0) + 1)));
    const idf = (g) => Math.log((N + 1) / ((df.get(g) || 0) + 1)) + 1;
    const vec = (bag) => { const v = new Map(); let n = 0; bag.forEach((tf, g) => { const w = tf * idf(g); v.set(g, w); n += w * w; }); return { v, n: Math.sqrt(n) || 1 }; };
    const docs = bags.map(vec);
    const cos = (a, b) => { let s = 0; const [x, y] = a.v.size < b.v.size ? [a, b] : [b, a]; x.v.forEach((w, g) => { const u = y.v.get(g); if (u) s += w * u; }); return s / (a.n * b.n); };
    return {
      docs, vec: (t) => vec(ALG.grams(t)), cos,
      search: (q) => { const qv = vec(ALG.grams(q)); return docs.map((d, i) => ({ i, s: cos(qv, d) })).sort((a, b) => b.s - a.s || a.i - b.i); },
      /** 정규화하지 않은 겹침(제목처럼 짧은 글을 거칠게 고를 때) */
      overlap: (q) => { const qv = vec(ALG.grams(q)); return docs.map((d, i) => ({ i, s: cos(qv, d) * qv.n * d.n })).sort((a, b) => b.s - a.s || a.i - b.i); },
    };
  };
  ALG.sentences = (t) => t.split(/(?<=[.?!])\s+/).filter(Boolean);
  ALG.bestSentence = (ix, q, text) => {
    const qv = ix.vec(q);
    return ALG.sentences(text).map((s, k) => ({ s, k, v: ix.cos(qv, ix.vec(s)) })).sort((a, b) => b.v - a.v || a.k - b.k)[0];
  };
  ALG.LIB = null;
  ALG.lib = () => (ALG.LIB = ALG.LIB || ALG.index(ALG.SHELF.map((c) => c.t + ' ' + c.x)));
  ALG.ask = (q) => {
    const ix = ALG.lib(), r = ix.search(q).slice(0, 3);
    const top = ALG.SHELF[r[0].i], best = ALG.bestSentence(ix, q, top.x);
    return { hits: r, top: r[0], ok: r[0].s >= 0.06, sentence: best.s };
  };
  ALG.PRESETS = ['파인튜닝 한 번에 비용은 얼마나 드나요?', '청킹은 정보를 어떤 단위로 나누나요?', 'Retrieval은 무슨 뜻인가요?', '환각이 발생하는 원인은?', '변호사가 징계를 받은 사건은?', '파인튜닝과 RAG는 무엇이 다른가요?'];

  /* 청킹: 본문 68~69쪽 '암기의 한계' 대목을 자른다 */
  ALG.CK_PARAS = [ALG.SHELF[1].x, ALG.SHELF[2].x, ALG.SHELF[3].x, ALG.SHELF[4].x];
  ALG.CK_TEXT = ALG.CK_PARAS.join(' ');
  ALG.CK_Q = '파인튜닝 한 번에 드는 비용은?';
  ALG.CK_ANS = '보통 한 번의 파인튜닝에 수십만 달러가 들기도 합니다.';
  ALG.CK_IDX = ALG.index(ALG.CK_PARAS);
  /** 자르기: mode 'char' 는 n글자마다, 'para' 는 문단마다. 돌려주는 값은 [시작, 끝) 구간들 */
  ALG.cut = (mode, n) => {
    const T = ALG.CK_TEXT, out = [];
    if (mode === 'para') { let a = 0; ALG.CK_PARAS.forEach((p, k) => { const b = a + p.length; out.push([a, b + (k < ALG.CK_PARAS.length - 1 ? 1 : 0)]); a = b + 1; }); return out; }
    for (let a = 0; a < T.length; a += n) out.push([a, Math.min(T.length, a + n)]);
    return out;
  };
  ALG.chunkPick = (mode, n) => {
    const T = ALG.CK_TEXT, parts = ALG.cut(mode, n), ix = ALG.CK_IDX, qv = ix.vec(ALG.CK_Q);
    const sc = parts.map(([a, b], k) => ({ k, s: ix.cos(qv, ix.vec(T.slice(a, b))) }));
    const best = sc.slice().sort((x, y) => y.s - x.s || x.k - y.k)[0];
    const [a, b] = parts[best.k], A0 = T.indexOf(ALG.CK_ANS), A1 = A0 + ALG.CK_ANS.length;
    const inA = Math.max(0, Math.min(b, A1) - Math.max(a, A0));
    return { parts, k: best.k, s: best.s, a, b, A0, A1, whole: a <= A0 && b >= A1, share: inA / (b - a), covered: inA / ALG.CK_ANS.length };
  };

  /* 맥락 검색: 시연용 책 여섯 권과 손으로 만든 의미 사전 [식사·허기, 몸·건강, 마음·감정, 사람·관계, 말·글, 과일] */
  ALG.DIMS = ['식사·허기', '몸·건강', '마음·감정', '사람·관계', '말·글', '과일'];
  ALG.LEX = {
    점심: [1, 0.2, 0, 0, 0, 0], 끼니: [1, 0.2, 0, 0, 0, 0], 거르: [0.8, 0.5, 0, 0, 0, 0], 거른: [0.8, 0.5, 0, 0, 0, 0], 밥: [1, 0, 0, 0, 0, 0], 국: [0.8, 0, 0, 0, 0, 0], 차리: [0.7, 0, 0, 0, 0, 0], 든든: [0.7, 0.3, 0, 0, 0, 0],
    일만: [0, 0.4, 0, 0, 0, 0], 공복: [0.7, 0.8, 0, 0, 0, 0], 몸: [0, 1, 0, 0, 0, 0], 식사: [1, 0.3, 0, 0, 0, 0], 기운: [0.2, 0.9, 0, 0, 0, 0], 집중: [0, 0.6, 0.2, 0, 0, 0],
    외롭: [0, 0, 0.7, 1, 0, 0], 외로움: [0, 0, 0.7, 1, 0, 0], 허기: [0.6, 0.2, 0.4, 0, 0, 0], 허전: [0.1, 0, 1, 0.4, 0, 0], 마음: [0, 0, 1, 0.3, 0, 0], 사람: [0, 0, 0.3, 1, 0, 0],
    가짜: [0, 0, 0.3, 0, 0.1, 0], 배고픔: [0.6, 0.2, 0.3, 0, 0, 0], 신호: [0, 0.3, 0.5, 0, 0, 0], 감정: [0, 0, 1, 0.2, 0, 0], 요즘: [0, 0, 0.2, 0, 0, 0], 자꾸: [0, 0, 0.3, 0, 0, 0],
    배가: [0.55, 0.25, 0.25, 0, 0, 0], 고프: [0.6, 0.3, 0.3, 0, 0, 0], 띄어쓰기: [0, 0, 0, 0, 1, 0], 맞춤법: [0, 0, 0, 0, 1, 0], 바른: [0, 0, 0, 0, 0.5, 0],
    '배(과일)': [0.1, 0, 0, 0, 0, 1], 달고: [0.2, 0, 0, 0, 0, 0.6], 시원: [0.1, 0, 0, 0, 0, 0.5], 고르는: [0, 0, 0, 0, 0, 0.5], 껍질: [0, 0, 0, 0, 0, 0.8], 묵직: [0, 0, 0, 0, 0, 0.6],
  };
  ALG.lexOf = (w) => { if (ALG.LEX[w]) return ALG.LEX[w]; let best = null, L = 0; for (const k in ALG.LEX) if (w.startsWith(k) && k.length > L) { best = ALG.LEX[k]; L = k.length; } return best; };
  ALG.meanVec = (words) => { const v = [0, 0, 0, 0, 0, 0]; words.forEach((w) => { const e = ALG.lexOf(w); if (e) e.forEach((x, i) => { v[i] += x; }); }); return v; };
  ALG.vcos = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? s / Math.sqrt(x * y) : 0; };
  /** 전통적인 단어 일치: 조사 한 글자를 떼고 같은 낱말이 몇 번 나오나 */
  ALG.stem = (w) => w.replace(/[‘’'".,?!]/g, '').replace(/(을|를|이|가|은|는|에|의|도|만)$/, '');
  ALG.BOOKS = [
    { t: '든든한 점심 한 끼 차리기', l: '끼니를 거른 날, 밥과 국을 빨리 차리는 법', m: ['든든한', '점심', '끼니', '거른', '밥', '국', '차리는'] },
    { t: '공복이 길어지면 몸에 생기는 일', l: '식사를 거르면 기운이 떨어지고 집중이 흐려진다', m: ['공복', '몸', '식사', '거르면', '기운', '집중'] },
    { t: '외로움이 허기처럼 느껴질 때', l: '허전한 마음은 음식보다 사람으로 채워진다', m: ['외로움', '허기', '허전한', '마음', '사람'] },
    { t: '가짜 배고픔, 마음이 보내는 신호', l: '감정이 흔들릴 때 찾아오는 허기 알아차리기', m: ['가짜', '배고픔', '마음', '신호', '감정', '허기'] },
    { t: '‘배가 고프다’ 바른 띄어쓰기', l: '배가 고프다, 배고프다 — 맞춤법은 어느 쪽?', m: ['배가', '고프다', '바른', '띄어쓰기', '맞춤법'] },
    { t: '달고 시원한 배 고르는 법', l: '껍질이 매끈하고 묵직한 배가 맛있다', m: ['달고', '시원한', '배(과일)', '고르는', '껍질', '묵직한'] },
  ];
  ALG.QUERIES = [
    { k: 'body', label: '신체적 허기', q: '점심을 거르고 일만 했더니 배가 고프다' },
    { k: 'mind', label: '정서적 갈증', q: '요즘 외롭고 허전해서 자꾸 배가 고프다' },
    { k: 'bare', label: '단서 없이', q: '배가 고프다' },
  ];
  ALG.kwScore = (q, b) => {
    const qs = new Set(q.split(/\s+/).map(ALG.stem).filter(Boolean));
    const words = (b.t + ' ' + b.l).split(/\s+/).map(ALG.stem);
    let s = 0; const hit = new Set(); words.forEach((w) => { if (qs.has(w)) { s++; hit.add(w); } });
    return { s, hit };
  };
  ALG.rankKw = (q) => ALG.BOOKS.map((b, i) => ({ i, ...ALG.kwScore(q, b) })).sort((a, b) => b.s - a.s || a.i - b.i);
  ALG.rankMean = (q) => { const qv = ALG.meanVec(q.split(/\s+/)); return ALG.BOOKS.map((b, i) => ({ i, s: ALG.vcos(qv, ALG.meanVec(b.m)), v: ALG.meanVec(b.m) })).sort((a, b) => b.s - a.s || a.i - b.i); };

  /* 리랭킹: 1차는 제목만, 2차는 본문 전체 */
  ALG.RR_Q = '파인튜닝 한 번에 비용이 얼마나 들까?';
  ALG.rerank = () => {
    const titles = ALG.index(ALG.SHELF.map((c) => c.t)), full = ALG.lib();
    const ov = titles.overlap(ALG.RR_Q), first = ov.slice(0, 4), mx = first[0].s || 1;
    const qv = full.vec(ALG.RR_Q);
    const second = first.map((h) => ({ i: h.i, t: h.s / mx, s: full.cos(qv, full.docs[h.i]) })).sort((a, b) => b.s - a.s || a.i - b.i);
    return { first: first.map((h) => ({ i: h.i, t: h.s / mx })), second };
  };

  /* 환각: 다음 단어 고르기. 확률은 시연용으로 지어낸 값, 서고를 확인하면 자료에 있는 낱말의 무게를 키운다 */
  ALG.NEXT = [['공부가', 0.34], ['휴식이', 0.21], ['기억이', 0.17], ['친구가', 0.11], ['도서관이', 0.07], ['(그 밖의 낱말)', 0.10]];
  ALG.SOURCE = '■ 11장. AI도 도서관이 필요하다 : RAG, 기억의 한계를 넘어서는 법';
  ALG.nextProbs = (rag, boost = 30) => {
    const w = ALG.NEXT.map(([t, p]) => p * (rag && ALG.SOURCE.includes(t) ? boost : 1)), z = w.reduce((a, b) => a + b, 0);
    return ALG.NEXT.map(([t], i) => ({ t, p: w[i] / z }));
  };
  ALG.pick = (rag) => ALG.nextProbs(rag).filter((x) => !x.t.startsWith('(')).sort((a, b) => b.p - a.p)[0].t;

  /* 기억의 왜곡(개념도): 정보가 많을수록 가운데가 깊게 꺼지는 U자 */
  ALG.recall = (t, n) => { const depth = 0.12 + 0.68 * D.clamp((n - 3) / 12, 0, 1); return 1 - depth * Math.pow(Math.sin(Math.PI * D.clamp(t, 0, 1)), 1.3); };

  /* 파인튜닝 vs RAG — 칸마다 본문의 문장 */
  ALG.VS = {
    fast: { ft: [1, '별도의 자료 없이도 빠른 판단이 가능하다'], rg: [0, '질문이 들어올 때마다 자료를 찾아 참고한다'] },
    new: { ft: [-1, '새 연구가 나오면 다시 교육(재파인튜닝)을 받아야 한다'], rg: [1, '항상 최신 정보를 참고할 수 있다'] },
    read: { ft: [1, '전문 용어와 판단 기준을 내재화했다'], rg: [-1, '기본 소양이 없으면 자료를 제대로 해석하지 못할 수 있다'] },
  };
  ALG.vsCell = (r, ft, rg) => {
    const R = ALG.VS[r];
    if (!ft && !rg) return [0, ''];
    if (ft && rg) return [1, { fast: '기본 전문성으로 빠르게 판단한다', new: 'RAG로 최신 정보를 보강한다', read: '파인튜닝으로 갖춘 소양으로 해석한다' }[r]];
    return ft ? R.ft : R.rg;
  };
  D.ch11 = ALG;

  /* ═════════ 01 표지 ═════════ */
  D.define('cover', {
    build(el, c) {
      const svg = $('.cv-shelf', el), r = ALG.rng(11);
      S(svg, 'path', { class: 'sh-ln', d: 'M0 142H760', pathLength: 1 });
      let x = 8; c.sp = [];
      for (let i = 0; i < 16; i++) {
        const w = 30 + Math.round(r() * 16), h = 82 + Math.round(r() * 46), g = S(svg, 'g', { class: 'sp k' + (i % 4) });
        S(g, 'rect', { x, y: 140 - h, width: w, height: h, rx: 3 });
        S(g, 'path', { d: `M${x + 6} ${140 - h + 14}H${x + w - 6}M${x + 6} ${140 - h + 22}H${x + w - 6}`, class: 'bd' });
        c.sp.push({ g, x: x + w / 2, last: -1e9 });
        x += w + 9;
      }
      const lift = (s) => {
        const now = performance.now(); if (now - s.last < 900) return; s.last = now;
        gsap.timeline().to(s.g, { y: -34, rotation: (s.x % 2 ? 4 : -4), svgOrigin: `${s.x} 140`, duration: 0.25, ease: 'power2.out' })
          .to(s.g, { y: 0, rotation: 0, svgOrigin: `${s.x} 140`, duration: 0.5, ease: 'bounce.out' }, 0.55);
        D.sfx('flip');
      };
      c.sp.forEach((s) => s.g.addEventListener('pointerenter', () => lift(s)));
      c.lift = lift;
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cv-print', el), { clipPath: 'inset(100% 0% 0% 0%)', duration: 1.2, ease: 'power3.inOut' }, 0.1)
        .from($('.cv-print img', el), { scale: 1.15, duration: 2.2, ease: 'power2.out' }, 0.1)
        .add(D.typed($('.cv-title', el), { dur: 1.6 }), 0.5);
      pen(tl, $('.cv-ring path', el), 2.0, { duration: 0.9, ease: 'power2.out' });
      tl.from($('.cv-ring span', el), { scale: 0.4, opacity: 0, duration: 0.4, ease: 'back.out(2.5)' }, 2.4)
        .from($('.cv-sub', el), { x: -40, opacity: 0, duration: 0.6 }, 2.2);
      pen(tl, $('.sh-ln', el), 2.5, { duration: 0.6 });
      tl.from(c.sp.map((s) => s.g), { y: 60, opacity: 0, stagger: 0.04, duration: 0.4, ease: 'back.out(2)' }, 2.6)
        .from($('.cv-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 3.3);
      tap(tl, $('.cv-note', el), 3.4);
      return [tl];
    },
    live(el, c) {
      const img = $('.cv-print img', el);
      const qx = gsap.quickTo(img, 'x', { duration: 1, ease: 'power3' }), qy = gsap.quickTo(img, 'y', { duration: 1, ease: 'power3' });
      let k = 0, idle = performance.now();
      const tick = () => {
        qx((D.pointer.x - 960) * -0.02); qy((D.pointer.y - 540) * -0.02);
        const now = performance.now();
        if (now - D.pointer.moved > 2500 && now - idle > 1300 && D.ctx[D.cur].tls[0].progress() > 0.95) { idle = now; c.lift(c.sp[(k = (k + 5) % 16)]); }
      };
      gsap.ticker.add(tick);
      return () => { gsap.ticker.remove(tick); c.sp.forEach((s) => { gsap.killTweensOf(s.g); gsap.set(s.g, { y: 0, rotation: 0 }); }); };
    },
  });

  /* ═════════ 02 앵무새의 약점 ═════════ */
  D.define('parrot', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.pa-ill', el), { x: -120, opacity: 0, duration: 1.0, ease: 'power3.out' }, 0.1)
        .from($('.pa-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.3);
      tap(tl, $$('.pa-tag', el), 0.9, { stagger: 0.2, rotation: -8 });
      hl(tl, $$('.pa-tag .hl', el), 1.2, { stagger: 0.2 });
      tl.from($('.pa-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.6);
      const s1 = D.tl(), lets = $$('.rg-l', el);
      s1.from($('.rag-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0)
        .from(lets.map((l) => $('b', l)), { scale: 0, opacity: 0, stagger: 0.12, duration: 0.45, ease: 'back.out(3)' }, 0.2)
        .from(lets.map((l) => $('span', l)), { clipPath: 'inset(0% 100% 0% 0%)', stagger: 0.12, duration: 0.5, ease: 'power2.out' }, 0.5)
        .from(lets.map((l) => $('i', l)), { y: 16, opacity: 0, stagger: 0.12, duration: 0.4 }, 0.8)
        .from($('.rag-ko', el), { y: 20, opacity: 0, duration: 0.5 }, 1.2);
      hl(s1, $('.rag-ko .hl', el), 1.5);
      return [tl, s1];
    },
  });

  /* ═════════ 03 암기의 한계 ═════════ */
  D.define('cram', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.cr-ill', el), { y: 140, opacity: 0, duration: 1.1, ease: 'power4.out' }, 0.3);
      tap(tl, $('.cr-def', el), 0.8, { rotation: -5 });
      hl(tl, $('.cr-def .hl', el), 1.2);
      tl.from($('.cr-like', el), { x: 40, opacity: 0, duration: 0.6 }, 1.3);
      const s1 = D.tl(), holes = $$('.hole', el);
      s1.from($('.cr-but', el), { y: 20, opacity: 0, duration: 0.5 }, 0)
        .from(holes.map((h) => $('i', h)), { scale: 0, duration: 0.35, stagger: 0.28, ease: 'back.out(3)' }, 0.35)
        .call(() => D.sfx('thud'), null, 0.4)
        .from(holes.map((h) => [$('small', h), $('b', h)]).flat(), { y: 16, opacity: 0, stagger: 0.07, duration: 0.35 }, 0.55)
        .from($('.cr-hand', el), { opacity: 0, x: -20, duration: 0.5 }, 1.3);
      return [tl, s1];
    },
  });

  /* ═════════ 04 지식의 절벽 ═════════ */
  D.define('cliff', {
    build(el, c) {
      const svg = $('.cf-svg', el), knob = $('.cf-knob', el), wc = $('.c-world', el), gapB = $('.cf-gap b', el), a0 = $('.cf-a0', el), scr = $('.cf-scrib', el);
      const X0 = 1010, X1 = 1800, GY = 900;
      S(svg, 'path', { class: 'cf-body', d: 'M100 640H980L1004 700L990 762L1012 830L1000 900H100Z' });
      S(svg, 'path', { class: 'cf-edge', d: 'M100 640H980L1004 700L990 762L1012 830L1000 900H1840', pathLength: 1 });
      for (let x = 130; x < 960; x += 30) S(svg, 'rect', { class: 'cf-doc', x, y: 612 - ((x * 7) % 3) * 4, width: 18, height: 24, rx: 2 });
      S(svg, 'text', { class: 'cf-lb', x: 130, y: 596 }).textContent = '학습한 데이터';
      S(svg, 'path', { class: 'cf-pole', d: 'M980 640V520' });
      S(svg, 'path', { class: 'cf-flag', d: 'M980 520L1046 540L980 560Z' });
      S(svg, 'text', { class: 'cf-ft', x: 966, y: 506, 'text-anchor': 'end' }).textContent = '학습이 끝난 순간';
      c.news = [];
      for (let x = 1050; x <= 1790; x += 37) c.news.push({ x, e: S(svg, 'circle', { class: 'cf-new', cx: x, cy: GY - 18, r: 0 }) });
      const ticks = (g) => { for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; S(g, 'line', { x1: 100 + Math.sin(a) * 70, y1: 100 - Math.cos(a) * 70, x2: 100 + Math.sin(a) * 78, y2: 100 - Math.cos(a) * 78 }); } };
      $$('.cf-clock .tk', el).forEach(ticks);
      const hand = (clk, h, m) => { gsap.set($('.hh', clk), { rotation: h, svgOrigin: '100 100' }); gsap.set($('.mh', clk), { rotation: m, svgOrigin: '100 100' }); };
      hand($('.c-ai', el), 305, 60);
      c.set = (x, quiet) => {
        x = D.clamp(x, X0, X1); c.x = x;
        const fl = x > 1560; wc.classList.toggle('flip', fl); gsap.set(knob, { x: x - 36 }); gsap.set(wc, { x: fl ? x - 235 : x - 65 });
        const m = 60 + (x - X0) * 2.6; hand(wc, 305 + (m - 60) / 12, m);
        let n = 0; c.news.forEach((d) => { const on = d.x < x - 20; if (on) n++; if (on !== !!d.on) { d.on = on; gsap.to(d.e, { attr: { r: on ? 10 : 0 }, duration: quiet ? 0 : 0.25, ease: on ? 'back.out(3)' : 'power2.in' }); } });
        gapB.textContent = n;
        const lines = n === 0 ? 0 : n < 6 ? 1 : n < 13 ? 2 : 3;
        if (lines !== c.lines) {
          c.lines = lines; el.classList.toggle('novel', lines > 0);
          scr.innerHTML = ''; if (lines) { const p = S(scr, 'path', { class: 'sc', d: scribble(lines, 500, 5 + lines, 30, 36), pathLength: 1 }); if (!quiet) gsap.from(p, { strokeDashoffset: 1, duration: 0.6, ease: 'none' }); }
          a0.innerHTML = lines ? '물론이죠! 오늘의 뉴스는요 —<span class="hand cf-tag">과거의 지식으로 쓴 소설</span>' : '학습이 끝난 그날까지라면 알고 있습니다. ‘오늘’ 손잡이를 오른쪽으로 끌어 보세요.';
        }
      };
      let drag = false;
      const at = (e) => { c.user = true; c.set(D.toStage(e).x); };
      knob.addEventListener('pointerdown', (e) => { drag = true; knob.setPointerCapture(e.pointerId); knob.classList.add('drag'); });
      knob.addEventListener('pointermove', (e) => { if (drag) at(e); });
      const up = () => { drag = false; knob.classList.remove('drag'); };
      knob.addEventListener('pointerup', up); knob.addEventListener('pointercancel', up);
      el.addEventListener('pointerdown', (e) => { if (e.target === knob || e.target.closest('.cf-knob')) return; const p = D.toStage(e); if (p.y > 840 && p.y < 960 && p.x > 1000) { at(e); } });
      c.reset = (x) => { c.user = false; c.lines = -1; c.news.forEach((d) => { d.on = false; gsap.killTweensOf(d.e); gsap.set(d.e, { attr: { r: 0 } }); }); c.set(x, true); };
      c.reset(X0);
      const o = { x: X0 };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.cf-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1);
      pen(tl, $('.cf-edge', el), 0.3, { duration: 1.2 });
      tl.from($('.cf-body', el), { opacity: 0, duration: 0.6 }, 0.6)
        .from($$('.cf-doc', el), { opacity: 0, y: -20, stagger: 0.015, duration: 0.3 }, 0.8)
        .from($$('.cf-lb, .cf-pole, .cf-flag, .cf-ft', el), { opacity: 0, duration: 0.4, stagger: 0.08 }, 1.2)
        .from($('.c-ai', el), { scale: 0.5, opacity: 0, duration: 0.5, ease: 'back.out(2)' }, 1.0)
        .from([knob, wc], { opacity: 0, duration: 0.4 }, 1.4);
      tap(tl, $('.cf-ask', el), 1.5);
      tl.from([$('.cf-ans', el), $('.cf-gap', el)], { opacity: 0, y: 20, stagger: 0.1, duration: 0.5 }, 1.8)
        .from($('.cf-foot', el), { opacity: 0, duration: 0.6 }, 1.9)
        .to(o, { x: 1420, duration: 2.0, ease: 'power2.inOut', onUpdate() { if (!c.user) c.set(o.x); } }, 2.4);
      hl(tl, $('.cf-foot .hl', el), 2.3);
      return [tl];
    },
    enter(el, c, { atEnd }) { c.reset(atEnd ? 1420 : 1010); },
  });

  /* ═════════ 05 기억의 왜곡 ═════════ */
  D.define('middle', {
    build(el, c) {
      const strip = $('.md-strip', el), svg = $('.md-curve', el), rng = $('.md-n', el), nv = $('.md-nv', el), rv = $('.md-rv', el), bar = $('.md-bar s', el);
      const W = 1680;
      const grid = S(svg, 'g', { class: 'md-grid' });
      [0, 0.5, 1].forEach((v) => S(grid, 'path', { d: `M0 ${40 + (1 - v) * 210}H${W}` }));
      S(svg, 'text', { class: 'md-ax', x: 0, y: 22 }).textContent = '기억되는 정도 ↑';
      const fill = S(svg, 'path', { class: 'md-fill' }), curve = S(svg, 'path', { class: 'md-cv' }), dots = S(svg, 'g'), keyDot = S(svg, 'circle', { class: 'md-kd', r: 16 });
      const keyLb = S(svg, 'text', { class: 'md-kl', 'text-anchor': 'middle' });
      const Y = (r) => 40 + (1 - r) * 210;
      c.n = 7; c.k = 3; c.cards = [];
      const slotX = (i, n) => ((i + 0.5) / n) * W;
      const tOf = (i, n) => (n === 1 ? 0.5 : i / (n - 1));
      c.layout = (anim) => {
        const n = c.n, w = Math.min(170, (W - (n - 1) * 14) / n);
        while (c.cards.length < n) {
          const e = document.createElement('div'); e.className = 'md-card';
          e.innerHTML = '<b class="mono"></b><i></i><i></i><i></i>'; strip.appendChild(e); c.cards.push(e);
        }
        c.cards.forEach((e, i) => {
          if (i >= n) { e.style.display = 'none'; return; }
          e.style.display = ''; e.style.width = w + 'px';
          const key = i === c.k; e.classList.toggle('key', key);
          $('b', e).textContent = key ? '중요!' : String(i + 1).padStart(2, '0');
          const x = slotX(i, n) - w / 2;
          if (anim) gsap.to(e, { x, duration: 0.3, ease: 'power2.out', overwrite: 'auto' }); else gsap.set(e, { x });
        });
        let d = '';
        for (let k = 0; k <= 120; k++) { const px = (k / 120) * W, i = (px / W) * n - 0.5, t = D.clamp(i / Math.max(1, n - 1), 0, 1); d += (k ? 'L' : 'M') + px.toFixed(1) + ' ' + Y(ALG.recall(t, n)).toFixed(1); }
        curve.setAttribute('d', d); fill.setAttribute('d', d + `L${W} 250L0 250Z`);
        dots.innerHTML = '';
        for (let i = 0; i < n; i++) S(dots, 'circle', { class: 'md-d', cx: slotX(i, n), cy: Y(ALG.recall(tOf(i, n), n)), r: 7 });
        const r = ALG.recall(tOf(c.k, n), n);
        gsap.to(keyDot, { attr: { cx: slotX(c.k, n), cy: Y(r) }, duration: anim ? 0.3 : 0 });
        keyLb.setAttribute('x', slotX(c.k, n)); keyLb.setAttribute('y', Y(r) - 28); keyLb.textContent = r > 0.8 ? '또렷' : r > 0.55 ? '흐릿' : '대충';
        nv.textContent = n;
        rv.textContent = r > 0.8 ? '또렷하게 기억' : r > 0.55 ? '흐릿하게 기억' : '대충 넘김';
        rv.classList.toggle('bad', r <= 0.55);
        gsap.to(bar, { scaleX: r, duration: anim ? 0.3 : 0 });
      };
      rng.addEventListener('input', () => { const old = c.n; c.n = +rng.value; c.k = Math.round((c.k / Math.max(1, old - 1)) * (c.n - 1)); c.touched = true; c.layout(true); });
      let drag = false;
      strip.addEventListener('pointerdown', (e) => { const card = e.target.closest('.md-card.key'); if (!card) return; drag = true; strip.setPointerCapture(e.pointerId); card.classList.add('drag'); });
      strip.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const x = D.toStage(e).x - 120, k = D.clamp(Math.floor((x / W) * c.n), 0, c.n - 1);
        if (k !== c.k) { c.k = k; c.touched = true; D.sfx('tick'); c.layout(true); }
      });
      const up = () => { drag = false; $$('.md-card', strip).forEach((x) => x.classList.remove('drag')); };
      strip.addEventListener('pointerup', up); strip.addEventListener('pointercancel', up);
      c.reset = () => { c.n = 7; c.k = 3; rng.value = 7; c.touched = false; c.layout(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.md-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.md-lead', el), { x: 40, opacity: 0, duration: 0.6 }, 0.4);
      hl(tl, $('.md-lead .hl', el), 1.0);
      tl.from(strip, { y: 40, opacity: 0, duration: 0.6 }, 0.5)
        .from([fill, curve], { opacity: 0, duration: 0.6 }, 0.9)
        .from([$('.md-ctl', el), $('.md-read', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.5 }, 1.1)
        .from($('.md-hand', el), { opacity: 0, y: 14, duration: 0.5 }, 1.5)
        .from($('.md-src', el), { opacity: 0, duration: 0.5 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      // 처음 들어오면 정보의 양을 늘려 가며 가운데가 꺼지는 모습을 한 번 보여 준다(손대면 멈춤)
      const rng = $('.md-n', el); let n = 7;
      const id = setInterval(() => { if (c.touched || n >= 13) { clearInterval(id); return; } n++; c.n = n; rng.value = n; c.k = Math.floor((n - 1) / 2); c.layout(true); }, 650);
      return () => clearInterval(id);
    },
  });

  /* ═════════ 06 비용 ═════════ */
  D.define('cost', {
    build(el, c) {
      const list = $('.rc-lines', el), sum = $('.rc-sum b', el), hand = $('.co-hand', el);
      c.n = 0;
      c.clear = () => { c.n = 0; list.innerHTML = ''; sum.textContent = '0회'; gsap.set(hand, { autoAlpha: 0 }); };
      c.tune = () => {
        c.n++;
        const li = document.createElement('li');
        li.innerHTML = `<span>#${String(c.n).padStart(2, '0')} 파인튜닝</span><i></i><b>수십만 달러</b><small>+ 시간 · 새 소식 반영</small>`;
        list.appendChild(li);
        while (list.children.length > 6) list.removeChild(list.firstChild);
        gsap.from(li, { y: -24, opacity: 0, duration: 0.35, ease: 'power2.out' });
        sum.textContent = `${c.n}회 × 수십만 달러`;
        gsap.fromTo(sum, { scale: 1.25 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
        D.sfx('key');
        if (c.n === 3) gsap.fromTo(hand, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.4 });
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.co-act [data-act]'); if (!b) return; if (b.dataset.act === 'tune') c.tune(); else { c.clear(); D.sfx('flip'); } });
      c.clear();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.co-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.co-big span', el), { opacity: 0, x: -30, duration: 0.5 }, 0.4)
        .from($('.co-big b', el), { scale: 0.6, opacity: 0, transformOrigin: '0% 50%', duration: 0.6, ease: 'back.out(2)' }, 0.6)
        .from($('.co-big small', el), { opacity: 0, duration: 0.4 }, 0.9)
        .from($('.co-txt', el), { y: 20, opacity: 0, duration: 0.5 }, 1.0)
        .from($('.co-act', el), { y: 20, opacity: 0, duration: 0.5 }, 1.2)
        .from($('.receipt', el), { y: -300, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.5);
      hl(tl, $('.co-txt .hl', el), 1.3);
      const s1 = D.tl(); tap(s1, $('.co-rag', el), 0, { rotation: 4 }); hl(s1, $('.co-rag .hl', el), 0.4);
      return [tl, s1];
    },
    enter(el, c) { c.clear(); },
    live(el, c) {
      // 아무도 누르지 않으면 두 번 찍어 영수증이 어떤지 보여 준다
      const ids = [setTimeout(() => { if (!c.n) c.tune(); }, 2200), setTimeout(() => { if (c.n === 1) c.tune(); }, 3000)];
      return () => ids.forEach(clearTimeout);
    },
  });

  /* ═════════ 07 폐쇄형 → 개방형 ═════════ */
  D.define('open', {
    build(el) {
      const bk = $('.op-head .bk', el), r = ALG.rng(4), books = [];
      for (let k = 0; k < 14; k++) {
        const col = k % 5, row = Math.floor(k / 5), x = 132 + col * 50 + (r() - 0.5) * 10, y = 150 + row * 72 + (r() - 0.5) * 10;
        const g = S(bk, 'rect', { class: 'b' + (k % 3), x, y, width: 40, height: 62, rx: 3, transform: `rotate(${((r() - 0.5) * 34).toFixed(1)} ${x + 20} ${y + 31})` });
        books.push(g);
      }
      const tl = D.tl(); kick(tl, el);
      tl.from($('.op-q', el), { y: 30, opacity: 0, duration: 0.6 }, 0.1);
      hl(tl, $('.op-q .hl', el), 0.7, { duration: 0.8 });
      pen(tl, $('.op-head .hd', el), 0.4, { duration: 1.0 });
      tl.from(books, { y: -60, opacity: 0, stagger: 0.04, duration: 0.35, ease: 'back.out(2)' }, 0.9)
        .from($('.op-head .lk', el), { scale: 0, transformOrigin: '50% 50%', duration: 0.4, ease: 'back.out(3)' }, 1.5)
        .from($$('.op-l h3, .op-l p', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.3);
      pen(tl, $('.op-arrow path', el), 1.8, { duration: 0.6 });
      tl.from($('.op-print', el), { clipPath: 'inset(0% 100% 0% 0%)', duration: 1.0, ease: 'power3.inOut' }, 2.0)
        .from($$('.op-r h3, .op-r p', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 2.5);
      const s1 = D.tl();
      s1.from($('.op-rag', el), { scale: 1.6, opacity: 0, duration: 0.45, ease: 'power3.in' }, 0).call(() => D.sfx('thud'), null, 0.45);
      return [tl, s1];
    },
  });

  /* ═════════ 08 리트리버 ═════════ */
  D.define('retriever', {
    build(el) {
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rt-ill', el), { x: -300, opacity: 0, duration: 1.1, ease: 'power3.out' }, 0.1)
        .from($$('.rw .same', el), { opacity: 0, x: 40, stagger: 0.15, duration: 0.5 }, 0.5)
        .from($$('.rw .tail', el), { opacity: 0, y: 30, stagger: 0.15, duration: 0.45, ease: 'back.out(2)' }, 1.0)
        .from($$('.rw small', el), { opacity: 0, duration: 0.4, stagger: 0.15 }, 1.3)
        .from($('.rt-same', el), { y: 20, opacity: 0, duration: 0.5 }, 1.6)
        .from($('.rt-hand', el), { opacity: 0, scale: 0.6, duration: 0.4, ease: 'back.out(3)' }, 1.4);
      const s1 = D.tl();
      s1.from($('.rt-def', el), { y: 20, opacity: 0, duration: 0.5 }, 0);
      hl(s1, $('.rt-def .hl', el), 0.4);
      s1.from($('.rt-card', el), { y: -260, rotation: -14, opacity: 0, duration: 0.7, ease: 'bounce.out' }, 0.5);
      return [tl, s1];
    },
  });

  /* ═════════ 09 디지털 사서 ═════════ */
  D.define('librarian', {
    build(el, c) {
      const books = $('.lb-books', el), chips = $('.lb-chips', el), inp = $('.lb-in input', el), picked = $('.lb-picked', el), text = $('.lb-text', el), who = $('.lb-who', el), fly = $('.lb-fly', el), nolib = $('.lb-nolib input', el);
      c.spines = ALG.SHELF.map((s, i) => {
        const b = document.createElement('div'); b.className = 'bk k' + (i % 4);
        b.innerHTML = `<i class="lv"></i><span class="tt">${esc(s.t)}</span><small class="mono">${s.p}</small>`;
        books.appendChild(b); return b;
      });
      chips.innerHTML = ALG.PRESETS.map((q, i) => `<button class="chip" data-i="${i}">${esc(q)}</button>`).join('');
      c.clear = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.spines.forEach((b) => { b.classList.remove('pick', 'dim'); gsap.set(b, { y: 0 }); gsap.set($('.lv', b), { scaleY: 0 }); });
        picked.innerHTML = ''; fly.innerHTML = ''; who.textContent = 'AI의 답'; el.classList.remove('nolib-on');
        text.innerHTML = '질문을 고르거나 직접 써서 <b>찾기</b>를 누르세요. 사서가 서고에서 가장 관련 있는 칸을 가져옵니다.';
      };
      c.run = (q) => {
        q = (q || '').trim(); if (!q) { inp.focus(); return; }
        c.clear(); c.q = q;
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        if (nolib.checked) {
          el.classList.add('nolib-on');
          c.spines.forEach((b) => b.classList.add('dim'));
          who.textContent = 'AI의 답 · 기억으로만';
          text.innerHTML = `<p class="lb-q">“${esc(q)}”</p><p>음, 제 기억으로는요 —</p><svg class="lb-scr" viewBox="0 0 760 130"><path pathLength="1" d="${scribble(3, 740, q.length)}"/></svg><p class="hand lb-tag">출처 없이 그럴듯하게 지어낸 소설</p>`;
          tl.from($('.lb-scr path', text), { strokeDashoffset: 1, duration: 1.1, ease: 'none' }, 0.2).from($('.lb-tag', text), { opacity: 0, y: 10, duration: 0.4 }, 1.2);
          D.sfx('thud'); return;
        }
        const R = ALG.ask(q), ix = ALG.lib(), qv = ix.vec(q), all = ALG.SHELF.map((_, i) => ix.cos(qv, ix.docs[i])), mx = Math.max(0.0001, ...all);
        text.innerHTML = '<p class="lb-wait mono">사서가 서고를 훑는 중 …</p>';
        c.spines.forEach((b, i) => tl.to($('.lv', b), { scaleY: all[i] / mx, duration: 0.5, ease: 'power2.out' }, 0.1 + i * 0.035));
        tl.call(() => D.sfx('tick'), null, 0.3);
        if (!R.ok) {
          tl.call(() => { text.innerHTML = `<p class="lb-q">“${esc(q)}”</p><p>서고에서 딱 맞는 자료를 찾지 못했습니다. 이 서고에는 <span class="hl">이 책 11장의 본문만</span> 꽂혀 있어요. 아는 척 지어내는 대신, 모른다고 답합니다.</p>`; sweep($('.hl', text)); }, null, 1.0);
          return;
        }
        const st = box($('#stage'));
        R.hits.filter((h, k) => k === 0 || h.s >= 0.04).forEach((h, k) => {
          const sp = c.spines[h.i], s = ALG.SHELF[h.i];
          const card = document.createElement('div'); card.className = 'pk' + (k === 0 ? ' top' : '');
          card.innerHTML = `<small class="mono">${k + 1}위 · ${s.p}쪽 · ${Math.round(h.s * 100)}점</small><b>${esc(s.t)}</b>`;
          picked.appendChild(card);
          tl.call(() => sp.classList.add('pick'), null, 0.8 + k * 0.18).to(sp, { y: -22, duration: 0.3, ease: 'back.out(2)' }, 0.8 + k * 0.18);
          tl.from(card, { opacity: 0, scale: 0.6, y: 40, duration: 0.45, ease: 'back.out(2)' }, 1.1 + k * 0.18);
          tl.call(() => {
            const a = box(sp), b = box(card), x1 = a.x + a.w / 2, y1 = a.y, x2 = b.x + 10, y2 = b.y + b.h / 2;
            const p = S(fly, 'path', { class: 'ln' + (k ? '' : ' top'), d: `M${x1} ${y1}C${x1} ${y1 - 120} ${x2 - 200} ${y2} ${x2} ${y2}`, pathLength: 1 });
            gsap.from(p, { strokeDashoffset: 1, duration: 0.5, ease: 'power2.out' }); void st;
          }, null, 1.1 + k * 0.18);
        });
        const top = ALG.SHELF[R.top.i];
        tl.call(() => {
          who.textContent = 'AI의 답 · 자료를 곁눈질하며';
          text.innerHTML = `<p class="lb-q">“${esc(q)}”</p><p class="lb-lead"></p><blockquote><span class="hl">${esc(R.sentence)}</span></blockquote><p class="lb-cite mono">출처 · 서고 ${R.top.i + 1}번 칸 「${esc(top.t)}」 · ${top.p}쪽</p>`;
          const lead = $('.lb-lead', text), bq = $('blockquote', text), cite = $('.lb-cite', text);
          gsap.set([bq, cite], { opacity: 0 });
          const t2 = gsap.timeline();
          t2.add(D.typed(lead, { text: '제 기억에는 이런 내용이었지만, 방금 서고에서 확인한 자료를 보니 이렇군요!', dur: 1.0 }))
            .to(bq, { opacity: 1, duration: 0.3 }).add(sweep($('.hl', bq), 0.8), '<').to(cite, { opacity: 1, duration: 0.3 });
          D.sfx('bell');
        }, null, 1.8);
      };
      el.addEventListener('click', (e) => {
        const ch = e.target.closest('.chip'), go = e.target.closest('[data-act=go]');
        if (ch) { inp.value = ALG.PRESETS[+ch.dataset.i]; $$('.chip', el).forEach((x) => x.classList.toggle('on', x === ch)); c.run(inp.value); }
        else if (go) c.run(inp.value);
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); c.run(inp.value); } else if (e.key === 'Escape') inp.blur(); });
      nolib.addEventListener('change', () => { if (c.q) c.run(c.q); });
      c.clear();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.lb-title', el), { y: 40, opacity: 0, duration: 0.6 }, 0.1)
        .from($('.lb-ask', el), { x: -40, opacity: 0, duration: 0.6 }, 0.3)
        .from(c.spines, { y: 50, opacity: 0, stagger: 0.03, duration: 0.35, ease: 'back.out(2)', clearProps: 'opacity' }, 0.5)
        .from($('.lb-cap', el), { opacity: 0, duration: 0.4 }, 1.0)
        .from($('.lb-desk', el), { x: 60, opacity: 0, duration: 0.6 }, 0.6)
        .from($('.lb-src', el), { opacity: 0, duration: 0.5 }, 1.2);
      return [tl];
    },
    enter(el, c) {
      $('.lb-nolib input', el).checked = false; $$('.chip', el).forEach((x) => x.classList.remove('on')); c.q = '';
      $('.lb-in input', el).value = ''; c.clear();
      // 처음 들어오면 첫 질문을 사서에게 한 번 보내 본다
      c.auto = setTimeout(() => { if (!c.q) { $('.lb-in input', el).value = ALG.PRESETS[0]; $$('.chip', el)[0].classList.add('on'); c.run(ALG.PRESETS[0]); } }, 1900);
    },
    leave(el, c) { clearTimeout(c.auto); if (c.anim) c.anim.kill(); c.anim = null; $('.lb-in input', el).blur(); },
    key(e, c) {
      if (e.key.length === 1 && !e.repeat) { const inp = $('.lb-in input', c.el || document.getElementById('librarian')); inp.focus(); inp.value += e.key; return true; }
      return false;
    },
  });

  /* ═════════ 10 청킹 ═════════ */
  D.define('chunk', {
    build(el, c) {
      const txt = $('.ck-text', el), r = $('.ck-r', el), sv = $('.ck-sv', el), size = $('.ck-size', el), msg = $('.ck-msg', el);
      const cnt = $('.ck-cnt', el), whole = $('.ck-whole', el), dense = $('.ck-dense', el), dbar = $('.ck-meter .m3 s', el);
      c.mode = 'char'; c.n = 60;
      c.draw = (flash) => {
        const P = ALG.chunkPick(c.mode, c.n), T = ALG.CK_TEXT;
        let h = '';
        P.parts.forEach(([a, b], k) => {
          const got = k === P.k;
          let inner = '';
          if (got) {
            const x0 = Math.max(a, P.A0), x1 = Math.min(b, P.A1);
            inner = x1 > x0 ? esc(T.slice(a, x0)) + `<span class="hl">${esc(T.slice(x0, x1))}</span>` + esc(T.slice(x1, b)) : esc(T.slice(a, b));
          } else inner = esc(T.slice(a, b));
          h += `<span class="cx ${k % 2 ? 'o' : 'e'}${got ? ' got' : ''}">${inner}</span>` + (k < P.parts.length - 1 ? '<i class="cut"></i>' : '');
        });
        txt.innerHTML = h;
        cnt.textContent = `${P.k + 1}번째 / ${P.parts.length}조각`;
        whole.textContent = P.whole ? '온전함' : P.covered > 0 ? '잘렸음' : '빠졌음';
        whole.classList.toggle('bad', !P.whole);
        dense.textContent = Math.round(P.share * 100) + '%';
        gsap.to(dbar, { scaleX: P.share, duration: 0.3 });
        sv.textContent = c.n + '자';
        size.classList.toggle('off', c.mode === 'para');
        let m;
        if (c.mode === 'para') m = '문단 단위로 나누면 <b>하나의 맥락이 온전히</b> 보존됩니다. 사서는 ‘비용’ 문단 하나만 들고 옵니다.';
        else if (!P.whole && P.covered === 0) m = '‘비용’이라는 낱말이 많은 조각을 가져왔지만, 정작 답 문장은 옆 조각으로 잘려 나갔습니다. <b>너무 작으면 맥락이 깨집니다.</b>';
        else if (!P.whole) m = `답 문장이 조각 경계에서 잘려 ${Math.round(P.covered * 100)}%만 들어왔습니다. <b>너무 작으면 맥락이 깨집니다.</b>`;
        else if (P.share < 0.12) m = `답은 들어 있지만 조각의 ${Math.round(P.share * 100)}%뿐 — 나머지는 군더더기. <b>너무 크면 핵심을 놓칩니다.</b>`;
        else m = '이번엔 운 좋게 답 문장이 한 조각에 다 들어갔습니다. 하지만 글자 수로 자르면 경계가 문장을 가리지 않습니다.';
        msg.innerHTML = m;
        if (flash) { const g = $('.got', txt); if (g) gsap.fromTo(g, { outlineOffset: 10 }, { outlineOffset: 2, duration: 0.4 }); sweep($$('.hl', txt), 0.5); }
      };
      r.addEventListener('input', () => { c.n = +r.value; c.touched = true; c.draw(false); });
      r.addEventListener('change', () => c.draw(true));
      el.addEventListener('click', (e) => { const t = e.target.closest('.ct'); if (!t) return; c.mode = t.dataset.m; c.touched = true; $$('.ct', el).forEach((x) => x.classList.toggle('on', x === t)); D.sfx('flip'); c.draw(true); });
      c.reset = () => { c.mode = 'char'; c.n = 60; r.value = 60; c.touched = false; $$('.ct', el).forEach((x) => x.classList.toggle('on', x.dataset.m === 'char')); c.draw(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ck-ill', el), { x: 80, rotation: 6, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.1)
        .from($('.ck-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.2)
        .from($('.ck-lead', el), { y: 20, opacity: 0, duration: 0.5 }, 0.5)
        .from($$('.ck-tabs .ct', el), { y: 30, opacity: 0, stagger: 0.08, duration: 0.45, clearProps: 'transform,opacity' }, 0.7)
        .from([size, $('.ck-q', el)], { opacity: 0, y: 20, stagger: 0.08, duration: 0.45 }, 0.8)
        .from(txt, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.9, ease: 'power2.inOut' }, 0.9)
        .from($$('.ck-meter > p', el), { x: 40, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.2)
        .from([msg, $('.ck-src', el)], { opacity: 0, duration: 0.5 }, 1.5);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      // 손대지 않으면 조각 크기를 키워 가며 보여 준다: 작게 → 알맞게 → 너무 크게
      const seq = [60, 100, 150, 640], r = $('.ck-r', el); let k = 0;
      const id = setInterval(() => { if (c.touched || k >= seq.length) { clearInterval(id); return; } c.n = seq[k++]; r.value = c.n; c.draw(true); }, 1600);
      return () => clearInterval(id);
    },
  });

  /* ═════════ 11 맥락 기반 검색 ═════════ */
  D.define('intent', {
    build(el, c) {
      const qs = $('.in-qs', el), kwOl = $('.c-kw ol', el), mnOl = $('.c-mn ol', el);
      qs.innerHTML = ALG.QUERIES.map((q, i) => `<button class="iq" data-i="${i}"><small>${q.label}</small><b>“${esc(q.q)}”</b></button>`).join('');
      const mk = (ol) => ALG.BOOKS.map((b, i) => { const li = document.createElement('li'); li.className = 'ib'; li.innerHTML = `<i class="mono rk"></i><b class="tt"></b><span class="ln"></span><em class="mono sc"></em><u><s></s></u>`; ol.appendChild(li); return li; });
      const kwL = mk(kwOl), mnL = mk(mnOl), RH = 104;
      const mark = (s, hit) => s.split(/(\s+)/).map((w) => (hit.has(ALG.stem(w)) ? `<mark>${esc(w)}</mark>` : esc(w))).join('');
      c.show = (qi, anim) => {
        c.qi = qi; const q = ALG.QUERIES[qi].q;
        $$('.iq', el).forEach((b, i) => b.classList.toggle('on', i === qi));
        const K = ALG.rankKw(q), M = ALG.rankMean(q), kmx = Math.max(1, K[0].s);
        K.forEach((h, rank) => {
          const li = kwL[h.i], b = ALG.BOOKS[h.i];
          $('.rk', li).textContent = rank + 1; $('.tt', li).innerHTML = mark(b.t, h.hit); $('.ln', li).innerHTML = mark(b.l, h.hit);
          $('.sc', li).textContent = `일치 ${h.s}`; gsap.to($('s', li), { scaleX: h.s / kmx, duration: anim ? 0.5 : 0 });
          li.classList.toggle('top', rank < 2); li.classList.toggle('zero', h.s === 0);
          gsap.to(li, { y: rank * RH, duration: anim ? 0.6 : 0, ease: 'power3.inOut' });
        });
        M.forEach((h, rank) => {
          const li = mnL[h.i], b = ALG.BOOKS[h.i], d = h.v.indexOf(Math.max(...h.v));
          $('.rk', li).textContent = rank + 1; $('.tt', li).textContent = b.t; $('.ln', li).innerHTML = `<span class="tag">${ALG.DIMS[d]}</span> ${esc(b.l)}`;
          $('.sc', li).textContent = `${Math.round(h.s * 100)}`; gsap.to($('s', li), { scaleX: Math.max(0, h.s), duration: anim ? 0.5 : 0 });
          li.classList.toggle('top', rank < 2); li.classList.toggle('zero', h.s < 0.3);
          gsap.to(li, { y: rank * RH, duration: anim ? 0.6 : 0, ease: 'power3.inOut', delay: anim ? 0.08 : 0 });
        });
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.iq'); if (!b) return; c.touched = true; D.sfx('flip'); c.show(+b.dataset.i, true); });
      c.show(0, false);
      const tl = D.tl(); kick(tl, el);
      tl.from($('.in-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($$('.iq', el), { x: -50, opacity: 0, stagger: 0.1, duration: 0.45, clearProps: 'transform,opacity' }, 0.4)
        .from($$('.in-col h3', el), { y: 20, opacity: 0, stagger: 0.1, duration: 0.4 }, 0.6)
        .from([...kwL, ...mnL], { opacity: 0, stagger: 0.03, duration: 0.3 }, 0.8)
        .from($('.in-foot', el), { opacity: 0, y: 20, duration: 0.5 }, 1.2)
        .from([$('.in-hand', el), $('.in-src', el)], { opacity: 0, duration: 0.5 }, 1.4);
      hl(tl, $('.in-foot .hl', el), 1.6);
      return [tl];
    },
    enter(el, c) { c.touched = false; c.show(0, false); },
    live(el, c) {
      const id = setTimeout(() => { if (!c.touched) c.show(1, true); }, 3400);
      return () => clearTimeout(id);
    },
  });

  /* ═════════ 12 리랭킹 ═════════ */
  D.define('rerank', {
    build(el, c) {
      const wrap = $('.rr-cards', el), msg = $('.rr-msg', el), [bR, bX] = $$('.rr-ctl .btn', el);
      const R = ALG.rerank(), full = ALG.lib(), CW = 390, GAP = 36;
      c.R = R;
      c.cards = R.first.map((h, k) => {
        const s = ALG.SHELF[h.i], best = ALG.bestSentence(full, ALG.RR_Q, s.x).s;
        const e = document.createElement('div'); e.className = 'rc';
        e.innerHTML = `<i class="mono no">${k + 1}</i><small class="mono">${s.p}쪽</small><b>${esc(s.t)}</b><p class="ex">${esc(best.length > 78 ? best.slice(0, 76) + '…' : best)}</p><div class="sc mono"><span>제목 <em>${Math.round(h.t * 100)}</em></span><span class="s2">본문 <em>—</em></span></div><span class="st"></span>`;
        wrap.appendChild(e); return { e, i: h.i, k };
      });
      const lens = document.createElement('div'); lens.className = 'rr-lens';
      lens.innerHTML = '<svg viewBox="0 0 120 120"><circle cx="50" cy="50" r="36"/><path d="M76 76L110 110"/></svg>'; wrap.appendChild(lens);
      const place = (order, anim) => order.forEach((idx, pos) => gsap.to(c.cards[idx].e, { x: pos * (CW + GAP), duration: anim ? 0.7 : 0, ease: 'power3.inOut', delay: anim ? pos * 0.05 : 0 }));
      c.reset = () => {
        if (c.anim) c.anim.kill(); c.anim = null;
        c.cards.forEach((cd, k) => { cd.e.className = 'rc'; $('.no', cd.e).textContent = k + 1; $('.s2 em', cd.e).textContent = '—'; $('.st', cd.e).textContent = ''; });
        place(c.cards.map((_, k) => k), false); gsap.set(lens, { autoAlpha: 0, x: 0, y: 0 });
        bR.disabled = false;
        msg.innerHTML = '사서가 <b>제목</b>이 질문과 닮은 순서대로 네 칸을 가져왔습니다. 그런데 정말 답이 들어 있을까요?';
      };
      c.review = () => {
        bR.disabled = true;
        const tl = gsap.timeline({ onComplete() { c.anim = null; } }); c.anim = tl;
        tl.set(lens, { autoAlpha: 1, x: -40, y: 120 });
        c.cards.forEach((cd, k) => {
          const sc = R.second.find((h) => h.i === cd.i).s, at = 0.2 + k * 0.55;
          tl.to(lens, { x: k * (CW + GAP) + 200, y: 140, duration: 0.4, ease: 'power2.inOut' }, at)
            .call(() => { cd.e.classList.add('read'); D.sfx('tick'); }, null, at + 0.35)
            .add(D.count($('.s2 em', cd.e), 0, Math.round(sc * 100), 0.4, (v) => String(Math.round(v)), 'power2.out'), at + 0.35);
        });
        const order = R.second.map((h) => c.cards.findIndex((cd) => cd.i === h.i)), T = 0.2 + c.cards.length * 0.55 + 0.2;
        tl.to(lens, { autoAlpha: 0, duration: 0.3 }, T)
          .call(() => { place(order, true); D.sfx('flip'); }, null, T)
          .call(() => {
            order.forEach((idx, pos) => { const e = c.cards[idx].e; $('.no', e).textContent = pos + 1; e.classList.add(pos < 2 ? 'pass' : 'drop'); $('.st', e).textContent = pos < 2 ? 'AI에게 전달' : '탈락'; });
            const top = ALG.SHELF[R.second[0].i], was = c.cards.findIndex((cd) => cd.i === R.second[0].i) + 1;
            msg.innerHTML = `제목 순서로는 ${was}위였던 「${esc(top.t)}」${josa(top.t, '이', '가')} 1위로. 제목에 ‘파인’만 겹친 칸은 걸러졌습니다. <b>가장 가치 있는 정보만</b> AI에게 갑니다.`;
            D.sfx('bell');
          }, null, T + 0.8);
      };
      el.addEventListener('click', (e) => { const b = e.target.closest('.rr-ctl [data-act]'); if (!b) return; if (b.dataset.act === 'review') { if (!c.anim) c.review(); } else { c.reset(); D.sfx('flip'); } });
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.rr-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.rr-ill', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.2);
      tap(tl, $('.rr-q', el), 0.5);
      tl.from(c.cards.map((cd) => cd.e), { y: 120, opacity: 0, rotation: (i) => (i % 2 ? 4 : -4), stagger: 0.1, duration: 0.6, ease: 'back.out(1.6)' }, 0.7)
        .from([$('.rr-ctl', el), msg], { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.3)
        .from([$('.rr-ask', el), $('.rr-src', el)], { opacity: 0, duration: 0.5 }, 1.5);
      hl(tl, $('.rr-ask .hl', el), 1.7, { duration: 1.0 });
      return [tl];
    },
    enter(el, c) { c.reset(); },
    leave(el, c) { if (c.anim) { c.anim.kill(); c.anim = null; } },
  });

  /* ═════════ 13 환각 ═════════ */
  D.define('halluc', {
    build(el, c) {
      const bars = $('.ha-bars', el), blank = $('.ha-blank', el), msg = $('.ha-msg', el), rag = $('.ha-rag input', el), src = $('.ha-src-card', el);
      bars.innerHTML = ALG.NEXT.map(([t]) => `<div class="hb"><span>${esc(t)}</span><u><s></s></u><b class="mono">0%</b></div>`).join('');
      const rows = $$('.hb', bars);
      c.paint = (anim) => {
        const P = ALG.nextProbs(rag.checked);
        P.forEach((x, i) => { gsap.to($('s', rows[i]), { scaleX: x.p, duration: anim ? 0.6 : 0, ease: 'power2.out' }); $('b', rows[i]).textContent = Math.round(x.p * 100) + '%'; rows[i].classList.toggle('src', rag.checked && ALG.SOURCE.includes(x.t)); });
        el.classList.toggle('rag-on', rag.checked);
        gsap.to(src, { autoAlpha: rag.checked ? 1 : 0, y: rag.checked ? 0 : 20, duration: anim ? 0.35 : 0 });
      };
      c.clearPick = () => { blank.className = 'ha-blank'; $('b', blank).textContent = '?'; rows.forEach((r) => r.classList.remove('win')); };
      c.pickNow = () => {
        const w = ALG.pick(rag.checked), ok = ALG.SOURCE.includes(w), i = ALG.NEXT.findIndex(([t]) => t === w);
        rows.forEach((r, k) => r.classList.toggle('win', k === i));
        blank.className = 'ha-blank ' + (ok ? 'ok' : 'bad');
        gsap.fromTo(blank, { scale: 1.3 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
        c.tw = D.typed($('b', blank), { text: w, dur: 0.4 });
        msg.innerHTML = ok ? '<b>사실과 일치.</b> 서고의 68쪽 자료가 ‘도서관이’를 가장 유력하게 만들었습니다. 외부의 신뢰할 수 있는 자료를 참조한 덕분입니다.'
          : `<b>그럴듯하지만 거짓.</b> ‘${esc(w)}’가 가장 그럴듯해서 골랐을 뿐, 사실인지는 검증하지 않았습니다. 서고 확인을 켜고 다시 골라 보세요.`;
        D.sfx(ok ? 'bell' : 'thud');
      };
      el.addEventListener('click', (e) => { if (e.target.closest('[data-act=pick]')) { c.touched = true; c.pickNow(); } });
      rag.addEventListener('change', () => { c.touched = true; c.clearPick(); c.paint(true); msg.innerHTML = rag.checked ? '서고에서 이 장의 제목이 적힌 68쪽을 찾아왔습니다. 자료에 있는 낱말에 무게가 실립니다. 다시 골라 보세요.' : '서고 없이, 확률만 보고 고릅니다.'; D.sfx('flip'); });
      c.reset = () => { rag.checked = false; c.touched = false; c.clearPick(); c.paint(false); msg.innerHTML = '거대언어모델은 <b>‘다음에 올 확률이 가장 높은 단어’</b>를 예측하는 방식으로 작동합니다.'; };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.ha-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.ha-frame', el), { y: 30, opacity: 0, duration: 0.6 }, 0.4)
        .from(rows, { x: -40, opacity: 0, stagger: 0.07, duration: 0.4 }, 0.7)
        .from(rows.map((r) => $('s', r)), { scaleX: 0, stagger: 0.07, duration: 0.6, ease: 'power2.out' }, 0.8)
        .from([$('.ha-ctl', el), msg, $('.ha-note', el)], { y: 20, opacity: 0, stagger: 0.1, duration: 0.45 }, 1.2);
      const s1 = D.tl(); tap(s1, $('.ha-case', el), 0, { rotation: 5 }); hl(s1, $('.ha-case .hl', el), 0.4);
      const s2 = D.tl(); s2.from($$('.ha-end p', el), { y: 20, opacity: 0, stagger: 0.2, duration: 0.5 }, 0);
      return [tl, s1, s2];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      const id = setTimeout(() => { if (!c.touched) c.pickNow(); }, 2600);
      return () => { clearTimeout(id); if (c.tw) c.tw.kill(); };
    },
  });

  /* ═════════ 14 파인튜닝 vs RAG ═════════ */
  D.define('versus', {
    build(el, c) {
      const sws = $$('.sw', el), rows = $$('.vr', el), msg = $('.vs-msg', el);
      const ICON = { 1: '<svg viewBox="0 0 40 40"><path d="M8 21L17 30L33 10"/></svg>', '-1': '<svg viewBox="0 0 40 40"><path d="M10 10L30 30M30 10L10 30"/></svg>', 0: '<svg viewBox="0 0 40 40"><path d="M10 20H30"/></svg>' };
      c.on = { ft: false, rg: false };
      c.draw = (anim) => {
        sws.forEach((s) => s.classList.toggle('on', c.on[s.dataset.k]));
        rows.forEach((r, i) => {
          const [v, t] = ALG.vsCell(r.dataset.r, c.on.ft, c.on.rg), b = $('b', r);
          r.dataset.v = v; b.innerHTML = `${ICON[v]}<span>${esc(t)}</span>`;
          if (anim) gsap.from(b, { x: 20, opacity: 0, duration: 0.3, delay: i * 0.06 });
        });
        const both = c.on.ft && c.on.rg;
        el.classList.toggle('both', both);
        msg.innerHTML = both ? '<b>하이브리드.</b> 파인튜닝으로 기본 전문성을 갖추고, RAG로 최신 정보를 보강하는 방식이 가장 효과적이라고 알려져 있습니다. <span class="hl">경쟁이 아니라 보완 관계</span>.'
          : c.on.ft ? '<b>파인튜닝만.</b> 모델의 파라미터를 특정 분야의 데이터로 재학습시켜 두뇌 자체를 바꿨습니다.'
            : c.on.rg ? '<b>RAG만.</b> 두뇌는 그대로 두고, 질문이 들어올 때마다 외부 데이터베이스에서 최신 정보를 가져옵니다.'
              : '두 스위치를 켜고 꺼 보세요. 목적에 따라 선택하거나 함께 씁니다.';
        if (both && anim) { sweep($('.hl', msg), 0.7); D.sfx('bell'); }
      };
      sws.forEach((s) => s.addEventListener('click', () => { c.on[s.dataset.k] = !c.on[s.dataset.k]; c.touched = true; D.sfx('key'); c.draw(true); }));
      c.reset = () => { c.on = { ft: false, rg: false }; c.touched = false; c.draw(false); };
      c.reset();
      const tl = D.tl(); kick(tl, el);
      tl.from($('.vs-title', el), { y: 50, opacity: 0, duration: 0.7 }, 0.1)
        .from($('.vs-ill', el), { x: 80, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.2)
        .from(sws, { y: 60, opacity: 0, stagger: 0.12, duration: 0.55, ease: 'back.out(1.8)', clearProps: 'transform,opacity' }, 0.5)
        .from(rows, { x: -40, opacity: 0, stagger: 0.1, duration: 0.45 }, 0.9)
        .from([msg, $('.vs-hand', el)], { opacity: 0, duration: 0.5, stagger: 0.1 }, 1.3);
      return [tl];
    },
    enter(el, c) { c.reset(); },
    live(el, c) {
      const ids = [setTimeout(() => { if (!c.touched) { c.on.ft = true; c.draw(true); } }, 2200), setTimeout(() => { if (!c.touched) { c.on.rg = true; c.draw(true); } }, 3600)];
      return () => ids.forEach(clearTimeout);
    },
  });

  /* ═════════ 15 닫는 질문 ═════════ */
  D.define('end', {
    build(el, c) {
      const out = $('.vote-out', el), vbs = $$('.vb', el);
      const SAY = {
        y: 'RAG는 ‘그럴듯하지만 거짓인 답변’의 가능성을 크게 낮춥니다. 그래도 환각을 완전히 제거하는 것은 현재 기술로는 불가능합니다. 중요한 정보라면, 출처를 한 번 열어 보세요.',
        n: '좋은 습관입니다. AI의 답변을 무조건 신뢰하지 않고 중요한 정보는 반드시 확인하는 습관 — 서고를 붙인 AI 시대에도 여전히 필요합니다.',
      };
      vbs.forEach((b) => b.addEventListener('click', () => {
        vbs.forEach((x) => { x.classList.toggle('on', x === b); x.classList.toggle('off', x !== b); });
        if (c.tw) c.tw.kill(); out.style.minHeight = '';
        c.tw = D.typed(out, { text: SAY[b.dataset.v], dur: 1.8 });
      }));
      c.clear = () => { if (c.tw) c.tw.kill(); out.innerHTML = ''; vbs.forEach((x) => x.classList.remove('on', 'off')); };
      const tl = D.tl(); kick(tl, el);
      tl.from($('.end-title', el), { y: 60, opacity: 0, duration: 0.8 }, 0.2)
        .from(vbs, { y: 160, rotation: (i) => (i ? 6 : -6), opacity: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }, 0.6);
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
