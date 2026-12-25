// 개념 카드용 그래프 (SVG 문자열). 화면·저장과 무관한 순수 함수. 색은 CSS 클래스로 (다크 모드 대응)
type F = (x: number) => number;
interface Fig { svg: string; cap: string }

const W = 340, L = 10, R = 330, BASE = 128, TOP = 26;

const norm = (mu = 0, s = 1): F => x => Math.exp(-((x - mu) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
const t2: F = x => (2 + x * x) ** -1.5; // 자유도 2인 t분포
const chi2 = (k: 3 | 6): F => x => (k === 3 ? Math.sqrt(x) * Math.exp(-x / 2) / Math.sqrt(2 * Math.PI) : (x * x * Math.exp(-x / 2)) / 16);
const fdist: F = x => x ** 1.5 * (1 + 0.5 * x) ** -7.5; // F(5,10) 모양
const skew: F = x => x * x * Math.exp(-x * 1.6); // 오른쪽 꼬리: 최빈값 1.25 < 중앙값 1.67 < 평균 1.875

interface Opt {
  min: number; max: number;
  curves: { f: F; c?: string }[];
  fills?: { f: F; a: number; b: number; c?: string }[];
  lines?: { x: number; y?: number; c?: string }[];
  ticks?: { x: number; t: string }[];
  texts?: { x: number; y: number; t: string; c?: string; a?: 'start' | 'middle' | 'end' }[];
  extra?: (px: (x: number) => number) => string;
}

function plot(o: Opt): string {
  const px = (x: number) => +(L + ((x - o.min) / (o.max - o.min)) * (R - L)).toFixed(1);
  const xs = Array.from({ length: 121 }, (_, i) => o.min + ((o.max - o.min) * i) / 120);
  const peak = Math.max(...o.curves.flatMap(c => xs.map(c.f)));
  const py = (v: number) => +(BASE - (v / peak) * (BASE - TOP)).toFixed(1);
  const path = (f: F, a: number, b: number) =>
    Array.from({ length: 81 }, (_, i) => a + ((b - a) * i) / 80).map((x, i) => `${i ? 'L' : 'M'}${px(x)} ${py(f(x))}`).join('');
  return [
    ...(o.fills ?? []).map(s => `<path class="${s.c ?? 'fa'}" d="${path(s.f, s.a, s.b)}L${px(s.b)} ${BASE}L${px(s.a)} ${BASE}Z"/>`),
    `<line class="ax" x1="${L}" x2="${R}" y1="${BASE}" y2="${BASE}"/>`,
    ...o.curves.map(c => `<path class="${c.c ?? 'cv'}" d="${path(c.f, o.min, o.max)}"/>`),
    ...(o.lines ?? []).map(l => `<line class="${l.c ?? 'dl'}" x1="${px(l.x)}" x2="${px(l.x)}" y1="${l.y ?? TOP}" y2="${BASE}"/>`),
    ...(o.ticks ?? []).map(k => `<text class="tk" x="${px(k.x)}" y="${BASE + 15}" text-anchor="middle">${k.t}</text>`),
    ...(o.texts ?? []).map(k => `<text class="${k.c ?? 'tx'}" x="${px(k.x)}" y="${k.y}" text-anchor="${k.a ?? 'middle'}">${k.t}</text>`),
    o.extra?.(px) ?? '',
  ].join('');
}

const wrap = (body: string, cap: string, h = 150): Fig => ({
  svg: `<svg viewBox="0 0 ${W} ${h}" role="img" aria-label="${cap.replace(/"/g, '&quot;')}">${body}</svg>`,
  cap,
});

const Z = norm();
const sig = (s: number[]) => s.map(x => ({ x, t: x === 0 ? '평균 μ' : `${x > 0 ? '+' : '−'}${Math.abs(x)}σ` }));
const bracket = (px: (x: number) => number, a: number, b: number, y: number, t: string) =>
  `<path class="br" d="M${px(a)} ${y - 4}v8M${px(a)} ${y}H${px(b)}M${px(b)} ${y - 4}v8"/><text class="tx" x="${(px(a) + px(b)) / 2}" y="${y - 3}" text-anchor="middle">${t}</text>`;

/** 상자 그림: 정규분포 곡선 위에서 Q1·중앙값·Q3·수염 위치를 보여 준다 */
function boxFig(cap: string, outlier: string): Fig {
  const body = plot({
    min: -4, max: 4, curves: [{ f: Z }], fills: [{ f: Z, a: -0.674, b: 0.674 }],
    extra: px => {
      const y = 150;
      return `<path class="br" d="M${px(-2.7)} ${y}H${px(-0.674)}M${px(0.674)} ${y}H${px(2.7)}M${px(-2.7)} ${y - 7}v14M${px(2.7)} ${y - 7}v14"/>
<rect class="bx" x="${px(-0.674)}" y="${y - 10}" width="${px(0.674) - px(-0.674)}" height="20"/>
<line class="hl" x1="${px(0)}" x2="${px(0)}" y1="${y - 10}" y2="${y + 10}"/><circle class="dot" cx="${px(3.5)}" cy="${y}" r="3.5"/>
<text class="tk" x="${px(-0.674)}" y="${y + 26}" text-anchor="middle">Q1</text><text class="tk" x="${px(0)}" y="${y + 26}" text-anchor="middle">Q2</text>
<text class="tk" x="${px(0.674)}" y="${y + 26}" text-anchor="middle">Q3</text><text class="tr" x="${px(3.5)}" y="${y - 12}" text-anchor="middle">${outlier}</text>
<text class="tr" x="${px(0)}" y="110" text-anchor="middle">IQR 50%</text>`;
    },
  });
  return wrap(body, cap, 182);
}

/** 양쪽 꼬리를 칠한 표준정규분포 */
const tails = (c: number, texts: Opt['texts'], ticks: Opt['ticks']) =>
  plot({ min: -4, max: 4, curves: [{ f: Z }], fills: [{ f: Z, a: -4, b: -c }, { f: Z, a: c, b: 4 }], lines: [{ x: -c, y: 80 }, { x: c, y: 80 }], texts, ticks });

const FIGS: Record<string, () => Fig> = {
  c004: () => wrap(
    plot({ min: 0, max: 8, curves: [{ f: x => (x < 4.8 ? skew(x) : 0), c: 'cm' }, { f: x => norm(5.8, 0.55)(x) * 0.37 }],
      fills: [{ f: x => norm(5.8, 0.55)(x) * 0.37, a: 4, b: 7.6 }],
      texts: [{ x: 1.7, y: 16, t: '모집단 (치우침)', c: 'tk' }, { x: 5.8, y: 16, t: '표본평균 (종 모양)', c: 'tr' }] }),
    '원래 자료가 치우쳐 있어도, 30개씩 뽑아 낸 평균을 모으면 종 모양이 된다.'),
  c006: () => wrap(
    plot({ min: -3.5, max: 6.5, curves: [{ f: Z, c: 'cm' }, { f: norm(3) }],
      fills: [{ f: norm(3), a: -0.5, b: 1.645, c: 'fm' }, { f: Z, a: 1.645, b: 4 }],
      lines: [{ x: 1.645, c: 'hl' }],
      texts: [{ x: -1.6, y: 38, t: 'H0', c: 'tk' }, { x: 4.6, y: 38, t: 'H1' }, { x: 3, y: 120, t: 'α (1종)', c: 'tr', a: 'start' }, { x: -0.6, y: 122, t: 'β (2종)' }, { x: 1.645, y: 20, t: '경계' }] }),
    '빨강 = α(맞는 H0를 버림), 회색 = β(틀린 H0를 남김). 경계를 오른쪽으로 옮기면 α는 줄고 β는 늘어난다.'),
  c016: () => wrap(
    plot({ min: 0, max: 7, curves: [{ f: skew }], lines: [{ x: 1.25, y: 22 }, { x: 1.67, y: 44 }, { x: 2.3, y: 66, c: 'hl' }],
      texts: [{ x: 1.2, y: 18, t: '최빈값', a: 'end' }, { x: 1.75, y: 40, t: '중앙값', a: 'start' }, { x: 2.38, y: 62, t: '평균', c: 'tr', a: 'start' }, { x: 5, y: 112, t: '긴 오른쪽 꼬리 →', c: 'tk' }] }),
    '오른쪽 꼬리가 길면: 최빈값 < 중앙값 < 평균. 평균은 꼬리 쪽으로 끌려간다.'),
  c017: () => wrap(
    plot({ min: -6, max: 6, curves: [{ f: norm(0, 1) }, { f: norm(0, 2.2), c: 'cm' }], lines: [{ x: 0 }],
      texts: [{ x: 1.2, y: 34, t: '표준편차 작음', c: 'tr', a: 'start' }, { x: 4, y: 96, t: '표준편차 큼', c: 'tk' }], ticks: [{ x: 0, t: '평균' }] }),
    '평균이 같아도 표준편차가 클수록 넓고 낮게 퍼진다.'),
  c018: () => boxFig('색칠한 가운데 50%가 IQR(Q1~Q3). 수염 밖은 이상치.', '이상치'),
  c053: () => boxFig('위 곡선이 상자그림으로 바뀐 모습. 상자 = Q1~Q3, 가운데 선 = 중앙값.', '이상치'),
  c054: () => boxFig('IQR 방법은 Q1·Q3에서 1.5×IQR 밖(수염 밖)을 이상치로 본다.', '이상치'),
  c025: () => wrap(
    plot({ min: -4, max: 4, curves: [{ f: Z }], lines: [{ x: 0 }, { x: 2, c: 'hl', y: 60 }],
      ticks: [-2, -1, 0, 1, 2].map(x => ({ x, t: String(x) })),
      texts: [{ x: 2, y: 54, t: 'Z = 2', c: 'tr' }, { x: -2.6, y: 34, t: '평균 0, 표준편차 1', c: 'tk' }] }),
    'Z = 평균에서 표준편차 몇 개만큼 떨어졌는가. Z = 2는 오른쪽으로 2칸.'),
  c027: () => wrap(
    plot({ min: -4, max: 4, curves: [{ f: Z }], fills: [{ f: Z, a: 2, b: 4 }], lines: [{ x: 2, c: 'hl', y: 60 }],
      texts: [{ x: 2, y: 54, t: '내 결과' }, { x: 2.9, y: 106, t: 'p-값', c: 'tr' }, { x: -2.4, y: 34, t: 'H0가 맞을 때', c: 'tk' }], ticks: [{ x: 0, t: '0' }] }),
    '내 결과보다 더 극단적인 쪽의 넓이가 p-값. 작을수록 H0를 의심한다.'),
  c033: () => wrap(
    plot({ min: -3.6, max: 3.6, curves: [{ f: Z }], fills: [{ f: Z, a: -1, b: 1 }], lines: [-2, -1, 0, 1, 2].map(x => ({ x, y: x === 0 ? TOP : 70 })),
      ticks: sig([-3, -2, -1, 0, 1, 2, 3]).map(k => ({ ...k, t: k.x === 0 ? 'μ' : k.t })),
      extra: px => bracket(px, -1, 1, 160, '68%') + bracket(px, -2, 2, 182, '95%') + bracket(px, -3, 3, 204, '99.7%') }),
    '평균 ±1σ = 68%, ±2σ = 95%, ±3σ = 99.7%.', 214),
  c034: () => wrap(
    tails(1.96, [{ x: -2.9, y: 108, t: '2.5%', c: 'tr' }, { x: 2.9, y: 108, t: '2.5%', c: 'tr' }, { x: 0, y: 96, t: '95%' }],
      [{ x: -1.96, t: '−1.96' }, { x: 0, t: '0' }, { x: 1.96, t: '1.96' }]),
    '가운데 95%의 경계는 ±1.96 (99%라면 ±2.58).'),
  c036: () => wrap(
    plot({ min: -5, max: 5, curves: [{ f: Z, c: 'cm' }, { f: t2 }],
      texts: [{ x: 1, y: 34, t: '표준정규', c: 'tk', a: 'start' }, { x: 3.4, y: 106, t: 't (꼬리 두꺼움)', c: 'tr' }], ticks: [{ x: 0, t: '0' }] }),
    '빨간 선이 t분포: 가운데가 낮고 꼬리가 두껍다. 자료가 늘수록 회색(정규)에 가까워진다.'),
  c037: () => wrap(
    plot({ min: 0, max: 16, curves: [{ f: chi2(3) }, { f: chi2(6), c: 'cm' }], ticks: [{ x: 0, t: '0' }],
      texts: [{ x: 2.6, y: 30, t: '자유도 3', c: 'tr', a: 'start' }, { x: 8, y: 84, t: '자유도 6', c: 'tk', a: 'start' }] }),
    '0 이상만 있고 오른쪽 꼬리가 길다. 자유도가 커지면 점점 대칭에 가까워진다.'),
  c038: () => wrap(
    plot({ min: 0, max: 5, curves: [{ f: fdist }], fills: [{ f: fdist, a: 3.33, b: 5 }], lines: [{ x: 1 }],
      ticks: [{ x: 0, t: '0' }, { x: 1, t: '1' }], texts: [{ x: 4.1, y: 110, t: '기각역', c: 'tr' }] }),
    '분산의 비율이라 0 이상. 1에서 멀어질수록(오른쪽) 두 분산이 다르다는 신호.'),
  c041: () => wrap(
    plot({ min: -4, max: 4, curves: [{ f: norm(0, 0.5) }, { f: norm(0, 1.5), c: 'cm' }], ticks: [{ x: 0, t: '모평균' }],
      texts: [{ x: 0.9, y: 34, t: 'n 큼 → 좁다', c: 'tr', a: 'start' }, { x: 2.6, y: 98, t: 'n 작음', c: 'tk' }] }),
    '표본평균들의 분포. 표본이 클수록(n↑) 표준오차가 작아져 모평균 근처에 모인다.'),
  c042: () => wrap(
    plot({ min: 0, max: 12, curves: [{ f: x => (x < 6 ? skew(x) : 0) }, { f: x => (x > 6 ? skew(12 - x) : 0), c: 'cm' }],
      texts: [{ x: 3.4, y: 40, t: '왜도 > 0', c: 'tr' }, { x: 8.6, y: 40, t: '왜도 < 0', c: 'tk' }] }),
    '꼬리가 긴 방향이 부호: 오른쪽 꼬리 = 왜도 +, 왼쪽 꼬리 = 왜도 −.'),
  c045: () => wrap(
    tails(1.96, [{ x: 0, y: 96, t: '95%' }, { x: -2.9, y: 108, t: '2.5%', c: 'tr' }, { x: 2.9, y: 108, t: '2.5%', c: 'tr' }],
      [{ x: -1.96, t: '−1.96×SE' }, { x: 0, t: '표본평균' }, { x: 1.96, t: '+1.96×SE' }]),
    '95% 신뢰구간 = 표본평균 ± 1.96 × 표준오차(SE).'),
  c046: () => {
    const half = (two: boolean) => plot({
      min: -4, max: 4, curves: [{ f: Z }], fills: two ? [{ f: Z, a: -4, b: -1.96 }, { f: Z, a: 1.96, b: 4 }] : [{ f: Z, a: 1.645, b: 4 }],
      texts: two ? [{ x: -2.8, y: 108, t: '2.5%', c: 'tr' }, { x: 2.8, y: 108, t: '2.5%', c: 'tr' }, { x: -4, y: 16, t: '양측 (≠)', a: 'start' }]
        : [{ x: 2.8, y: 108, t: '5%', c: 'tr' }, { x: -4, y: 16, t: '단측 (>)', a: 'start' }],
      ticks: two ? [{ x: -1.96, t: '−1.96' }, { x: 1.96, t: '1.96' }] : [{ x: 1.645, t: '1.645' }],
    });
    return wrap(`<g>${half(true)}</g><g transform="translate(0 150)">${half(false)}</g>`,
      '같은 유의수준 5%를 양측은 양쪽에 반씩, 단측은 한쪽에 몰아 둔다.', 300);
  },
  c047: () => wrap(
    tails(1.96, [{ x: -2.9, y: 108, t: '기각역', c: 'tr' }, { x: 2.9, y: 108, t: '기각역', c: 'tr' }, { x: 0, y: 96, t: '기각 안 함' }, { x: 1.96, y: 72, t: '임계값' }],
      [{ x: -1.96, t: '−1.96' }, { x: 1.96, t: '1.96' }]),
    '검정통계량이 색칠한 곳(기각역)에 들어가면 H0를 버린다. 그 시작점이 임계값.'),
};

export const figureIds = Object.keys(FIGS);
export const figure = (id: string): Fig | null => FIGS[id]?.() ?? null;
