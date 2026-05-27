const FRED = 'https://api.stlouisfed.org/fred/series/observations';

async function fred(seriesId: string, n = 24): Promise<number[]> {
  const url = `${FRED}?series_id=${seriesId}&api_key=${process.env.FRED_API_KEY}&file_type=json&sort_order=desc&limit=${n}`;
  const r = await fetch(url, { next: { revalidate: 86400 } });
  const j = await r.json();
  return (j.observations ?? [])
    .map((o: any) => parseFloat(o.value))
    .filter((v: number) => !isNaN(v))
    .reverse();
}

const trend = (a: number[]) => (a.length < 2 ? 0 : (a[a.length - 1] - (a[a.length - 6] ?? 0)));
export type RegimeSignal = {
  growth: 'Expansion' | 'Slowdown' | 'Contraction' | 'Recovery';
  inflation: 'Disinflation' | 'Stable' | 'Reflation';
  credit: 'Risk-On' | 'Neutral' | 'Risk-Off';
  composite: string;     // 4사분면 라벨
  scores: { growth: number; inflation: number; credit: number };
  raw: any;
};

export async function getRegimeSignal(): Promise<RegimeSignal> {
  const [pmi, unrate, lei, cpi, t5yie, hyOas, nfci] = await Promise.all([
    fred('NAPM'),         // ISM PMI
    fred('UNRATE'),       // 실업률
    fred('USSLIND'),      // LEI 대용 (Conference Board는 유료라 St.Louis Fed Lead Index 사용)
    fred('CPIAUCSL'),     // CPI
    fred('T5YIE'),        // 5yr Breakeven Inflation
    fred('BAMLH0A0HYM2'), // HY OAS
    fred('NFCI'),         // Chicago Fed NFCI
  ]);

  // 1) 성장 점수 (-2 ~ +2)
  const pmiLast = pmi.at(-1) ?? 50;
  const unTrend = trend(unrate);
  const leiTrend = trend(lei);
  const growthScore =
    (pmiLast > 50 ? 1 : -1) +
    (unTrend < 0 ? 1 : -1) +
    (leiTrend > 0 ? 1 : -1);

  // 2) 물가 점수
  const cpiYoY = cpi.length >= 13 ? (cpi.at(-1)! / cpi[cpi.length - 13] - 1) * 100 : 0;
  const bei = t5yie.at(-1) ?? 2;
  const inflScore = (cpiYoY > 3 ? 1 : -1) + (bei > 2.3 ? 1 : -1);

  // 3) 신용/금융여건
  const oas = hyOas.at(-1) ?? 4;
  const nfciLast = nfci.at(-1) ?? 0;
  const creditScore = (oas < 4 ? 1 : -1) + (nfciLast < 0 ? 1 : -1);

  const growth =
    growthScore >= 2 ? 'Expansion'
    : growthScore <= -2 ? 'Contraction'
    : unTrend < 0 ? 'Recovery' : 'Slowdown';
  const inflation =
    inflScore >= 1 ? 'Reflation' : inflScore <= -1 ? 'Disinflation' : 'Stable';
  const credit =
    creditScore >= 1 ? 'Risk-On' : creditScore <= -1 ? 'Risk-Off' : 'Neutral';

  return {
    growth, inflation, credit,
    composite: `${growth} × ${inflation} × ${credit}`,
    scores: { growth: growthScore, inflation: inflScore, credit: creditScore },
    raw: { pmiLast, unTrend, leiTrend, cpiYoY, bei, oas, nfciLast },
  };
}

/**
 * 레짐 → 비중 조정 (베이스 비중에 ± 가산)
 */
export function regimeTilt(
  base: { growth: number; defensive: number; alternative: number },
  sig: RegimeSignal
) {
  let g = base.growth, d = base.defensive, a = base.alternative;

  if (sig.growth === 'Expansion')      { g += 8; d -= 5; a -= 3; }
  if (sig.growth === 'Contraction')    { g -= 10; d += 7; a += 3; }
  if (sig.inflation === 'Reflation')   { g -= 3; d -= 5; a += 8; }
  if (sig.inflation === 'Disinflation'){ g += 2; d += 5; a -= 7; }
  if (sig.credit === 'Risk-Off')       { g -= 7; d += 5; a += 2; }
  if (sig.credit === 'Risk-On')        { g += 4; d -= 4; }

  // 0~100 클램프 후 합 정규화
  const cl = (v: number) => Math.max(5, Math.min(85, v));
  g = cl(g); d = cl(d); a = cl(a);
  const sum = g + d + a;
  return {
    growth: Math.round((g / sum) * 100),
    defensive: Math.round((d / sum) * 100),
    alternative: 100 - Math.round((g / sum) * 100) - Math.round((d / sum) * 100),
  };
}
