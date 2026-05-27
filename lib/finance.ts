import { getDailyCloses } from './yf';

export const TRADING_DAYS = 252;
export const RISK_FREE_RATE = 0.035;

export const ASSET_PROXIES = {
  growth:      ['SPY', 'QQQ', 'EFA'],
  defensive:   ['IEF', 'TLT', 'LQD'],
  alternative: ['GLD', 'VNQ', 'DBC'],
} as const;

export const FX_TICKER = 'KRW=X'; // USD/KRW

export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
export const std = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1));
};
export const cov = (a: number[], b: number[]) => {
  const n = Math.min(a.length, b.length);
  const A = a.slice(-n), B = b.slice(-n);
  const ma = mean(A), mb = mean(B);
  let s = 0;
  for (let i = 0; i < n; i++) s += (A[i] - ma) * (B[i] - mb);
  return s / (n - 1);
};

// 날짜 교집합 정렬
export function alignByDate(
  series: { date: Date; close: number }[][]
): { dates: Date[]; closes: number[][] } {
  const maps = series.map(s => {
    const m = new Map<string, number>();
    s.forEach(r => m.set(r.date.toISOString().slice(0, 10), r.close));
    return m;
  });
  const common = [...maps[0].keys()].filter(k => maps.every(m => m.has(k))).sort();
  const closes = maps.map(m => common.map(k => m.get(k)!));
  return { dates: common.map(d => new Date(d)), closes };
}

export const toReturns = (closes: number[]): number[] => {
  const r: number[] = [];
  for (let i = 1; i < closes.length; i++) r.push(closes[i] / closes[i - 1] - 1);
  return r;
};

// 자산군 프록시 평균 → 단일 시계열
export async function buildAssetClosesKRW(
  tickers: readonly string[], fxKrwPerUsd: number[]
): Promise<number[]> {
  const all = await Promise.all(tickers.map(t => getDailyCloses(t, 5)));
  const aligned = alignByDate([...all, fxKrwPerUsd.map((v, i) => ({ date: new Date(i), close: v }))]);
  // ↑ FX는 길이만 맞추는 용도이므로 실제 결합은 아래에서 별도 처리
  const { closes } = alignByDate(all);
  // 평균 가격 시계열(USD)
  const avgUsd = closes[0].map((_, i) => mean(closes.map(c => c[i])));
  // KRW 환산: FX 길이를 맞춰 곱
  const n = Math.min(avgUsd.length, fxKrwPerUsd.length);
  return avgUsd.slice(-n).map((p, i) => p * fxKrwPerUsd[fxKrwPerUsd.length - n + i]);
}

export function maxDrawdown(rets: number[]): number {
  let nav = 1, peak = 1, mdd = 0;
  for (const r of rets) {
    nav *= 1 + r;
    if (nav > peak) peak = nav;
    const dd = nav / peak - 1;
    if (dd < mdd) mdd = dd;
  }
  return mdd;
}

// Box-Muller
function randn(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * 몬테카를로 자산 고갈 확률
 * - 매년 withdrawalKRW 인출, muAnn/sigAnn으로 GBM
 * - depleteProb = 만기 전 잔액 0 도달 비율
 * - 만기 잔액 P10/P50/P90 반환
 */
export function monteCarloDepletion(opts: {
  startKRW: number; muAnn: number; sigAnn: number;
  years: number; withdrawalKRW: number; sims?: number;
}) {
  const sims = opts.sims ?? 5000;
  const dt = 1, drift = opts.muAnn - 0.5 * opts.sigAnn ** 2;
  const finals: number[] = []; let depleted = 0;
  // 연도별 P10/P50/P90 경로 저장용
  const yearly: number[][] = Array.from({ length: opts.years + 1 }, () => []);
  yearly[0] = Array(sims).fill(opts.startKRW);

  for (let s = 0; s < sims; s++) {
    let v = opts.startKRW; let died = false;
    for (let y = 1; y <= opts.years; y++) {
      const shock = drift * dt + opts.sigAnn * Math.sqrt(dt) * randn();
      v = v * Math.exp(shock) - opts.withdrawalKRW;
      if (v <= 0) { v = 0; died = true; }
      yearly[y].push(v);
    }
    if (died) depleted++;
    finals.push(v);
  }
  finals.sort((a, b) => a - b);
  const q = (p: number) => finals[Math.floor(p * finals.length)];

  const pct = (arr: number[], p: number) => {
    const sorted = [...arr].sort((a, b) => a - b);
    return sorted[Math.floor(p * sorted.length)];
  };
  const fanChart = yearly.map((arr, y) => ({
    year: y,
    p10: pct(arr, 0.1), p50: pct(arr, 0.5), p90: pct(arr, 0.9),
  }));

  return {
    depleteProb: depleted / sims,
    finalP10: q(0.1), finalP50: q(0.5), finalP90: q(0.9),
    sims, fanChart,
  };
}
/**
 * Ledoit-Wolf Shrinkage 공분산 추정
 * 표본 공분산 S를 단위행렬*평균분산 F쪽으로 수축
 * Σ_shrink = δ·F + (1-δ)·S
 */
export function ledoitWolfShrinkage(returns: number[][]): number[][] {
  const k = returns.length;          // 자산 수
  const T = returns[0].length;       // 관측 수
  const means = returns.map(r => mean(r));
  const X = returns.map((r, i) => r.map(v => v - means[i])); // demeaned

  // 표본 공분산 S
  const S: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
  for (let i = 0; i < k; i++)
    for (let j = 0; j < k; j++) {
      let s = 0;
      for (let t = 0; t < T; t++) s += X[i][t] * X[j][t];
      S[i][j] = s / T;
    }

  // 수축 타겟 F: 대각=평균분산, 비대각=0
  const muVar = S.reduce((s, _, i) => s + S[i][i], 0) / k;
  const F: number[][] = Array.from({ length: k }, (_, i) =>
    Array.from({ length: k }, (_, j) => (i === j ? muVar : 0))
  );

  // 수축계수 δ (Ledoit-Wolf 단순화 버전)
  let pi = 0, gamma = 0;
  for (let i = 0; i < k; i++)
    for (let j = 0; j < k; j++) {
      let pij = 0;
      for (let t = 0; t < T; t++)
        pij += Math.pow(X[i][t] * X[j][t] - S[i][j], 2);
      pi += pij / T;
      gamma += Math.pow(F[i][j] - S[i][j], 2);
    }
  const delta = Math.max(0, Math.min(1, pi / (gamma * T || 1)));

  return S.map((row, i) => row.map((s, j) => delta * F[i][j] + (1 - delta) * s));
}
