import { NextResponse } from 'next/server';
import { getDailyCloses } from '@/lib/yf';
import {
  ASSET_PROXIES, FX_TICKER, RISK_FREE_RATE, TRADING_DAYS,
  mean, std, cov, alignByDate, toReturns, maxDrawdown, monteCarloDepletion,
  ledoitWolfShrinkage,
} from '@/lib/finance';
import { blackLitterman } from '@/lib/blackLitterman';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    const {
      weights,
      totalAsset = '10억원',
      externalFinancialIncome = 0,
      horizonYears = 10,
      annualWithdrawalKRW = 0,
      pbViews = [],
    } = await request.json();

    const { growth, defensive, alternative } = weights;
    const total = growth + defensive + alternative;
    if (Math.abs(total - 100) > 0.5)
      return NextResponse.json({ error: `비중 합계 ${total} (100 필요)` }, { status: 400 });
    const w = [growth / 100, defensive / 100, alternative / 100];

    // 1) FX (USD→KRW) 시계열
    const fxRows = await getDailyCloses(FX_TICKER, 5);

    // 2) 자산군 프록시 raw fetch
    const [g, d, a] = await Promise.all([
      Promise.all(ASSET_PROXIES.growth.map(t => getDailyCloses(t, 5))),
      Promise.all(ASSET_PROXIES.defensive.map(t => getDailyCloses(t, 5))),
      Promise.all(ASSET_PROXIES.alternative.map(t => getDailyCloses(t, 5))),
    ]);

    // 3) 자산군별 평균 USD 가격 → FX 곱해 KRW 환산
    const buildKRW = (group: { date: Date; close: number }[][]) => {
      const aligned = alignByDate([...group, fxRows]);
      const n = aligned.dates.length;
      const groupCloses = aligned.closes.slice(0, group.length);
      const fxC = aligned.closes[group.length];
      const avgUsd = Array.from({ length: n }, (_, i) =>
        mean(groupCloses.map(c => c[i]))
      );
      return avgUsd.map((p, i) => p * fxC[i]);
    };
    const closesG_KRW = buildKRW(g);
    const closesD_KRW = buildKRW(d);
    const closesA_KRW = buildKRW(a);

    // 4) 세 자산군 길이 정합
    const N = Math.min(closesG_KRW.length, closesD_KRW.length, closesA_KRW.length);
    const G = toReturns(closesG_KRW.slice(-N));
    const D = toReturns(closesD_KRW.slice(-N));
    const A = toReturns(closesA_KRW.slice(-N));

    // 5) 연율 통계
    const muAnn = [mean(G), mean(D), mean(A)].map(m => m * TRADING_DAYS);
    const sigAnn = [std(G), std(D), std(A)].map(s => s * Math.sqrt(TRADING_DAYS));
    const covM = ledoitWolfShrinkage([G, D, A]).map(row => row.map(v => v * TRADING_DAYS));

    // ===== ★ [수정됨] Black-Litterman을 기대수익 계산 전으로 이동 =====
    let muFinal = muAnn;
    if (Array.isArray(pbViews) && pbViews.length > 0) {
      try {
        const assetIdx = { growth: 0, defensive: 1, alternative: 2 } as const;
        const P: number[][] = [];
        const Q: number[] = [];
        const omegaDiag: number[] = [];

        for (const v of pbViews) {
          const row = [0, 0, 0];
          if (v.long && assetIdx[v.long as keyof typeof assetIdx] !== undefined) {
            row[assetIdx[v.long as keyof typeof assetIdx]] = 1;
          }
          if (v.short && assetIdx[v.short as keyof typeof assetIdx] !== undefined) {
            row[assetIdx[v.short as keyof typeof assetIdx]] = -1;
          }
          P.push(row);
          Q.push(Number(v.alpha) || 0);
          omegaDiag.push((1 - (Number(v.confidence) || 0.5)) * 0.05 + 0.001);
        }

        const blResult = blackLitterman({
          Sigma: covM,
          wMkt: w,           
          P, Q, omegaDiag,
        });
        muFinal = blResult;
      } catch (e) {
        console.warn('[BL] 적용 실패, 기본 muAnn 사용:', e);
      }
    }

    // 6) 포트폴리오 기대수익 / 변동성 (muFinal이 정상적으로 확정된 후 계산)
    const portReturn = w[0]*muFinal[0] + w[1]*muFinal[1] + w[2]*muFinal[2];

    let portVar = 0;
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) portVar += w[i]*w[j]*covM[i][j];
    const portVol = Math.sqrt(portVar);

    // 7) 일간 포트폴리오 시계열 → MDD + NAV(백테스팅 차트용)
    const len = Math.min(G.length, D.length, A.length);
    const portDaily = Array.from({ length: len }, (_, i) =>
      w[0]*G[G.length-len+i] + w[1]*D[D.length-len+i] + w[2]*A[A.length-len+i]
    );
    const mdd = maxDrawdown(portDaily);

    // 8) 60/40 벤치마크 IR
    const bm = Array.from({ length: len }, (_, i) =>
      0.6*G[G.length-len+i] + 0.4*D[D.length-len+i]
    );
    const active = portDaily.map((r, i) => r - bm[i]);
    const teAnn = std(active) * Math.sqrt(TRADING_DAYS);
    const alphaAnn = mean(active) * TRADING_DAYS;
    const infoRatio = teAnn > 0 ? alphaAnn / teAnn : 0;

    // 9) 샤프
    const sharpe = portVol > 0 ? (portReturn - RISK_FREE_RATE) / portVol : 0;

    // 10) 세금 (소득 기준)
    const startKRW = (parseInt(String(totalAsset).replace(/[^0-9]/g, '')) || 10) * 1e8;
    const estDividendKRW = startKRW * portReturn * 0.35;
    const totalFinIncomeKRW = estDividendKRW + Number(externalFinancialIncome || 0);
    const effTax =
      totalFinIncomeKRW > 2e7 ? (startKRW >= 5e9 ? 0.418 : 0.275) : 0.154;
    const afterTax = portReturn * (1 - effTax);

    // 11) 백테스팅 NAV (월 다운샘플)
    const dates = (await getDailyCloses(ASSET_PROXIES.growth[0], 5))
      .slice(-len).map(r => r.date.toISOString().slice(0, 10));
    let v = 100;
    const navFull = portDaily.map(r => (v *= 1 + r));
    const backtest: { date: string; nav: number }[] = [];
    for (let i = 0; i < navFull.length; i += 20)
      backtest.push({ date: dates[i] ?? '', nav: Number(navFull[i].toFixed(2)) });

    // 12) 몬테카를로 (3번)
    const mc = monteCarloDepletion({
      startKRW,
      muAnn: portReturn,
      sigAnn: portVol,
      years: horizonYears,
      withdrawalKRW: Number(annualWithdrawalKRW || 0),
      sims: 5000,
    });

    return NextResponse.json({
      blApplied: pbViews.length > 0,
      expectedReturn: (portReturn*100).toFixed(2),
      afterTaxReturn: (afterTax*100).toFixed(2),
      volatility:     (portVol*100).toFixed(2),
      estimatedMDD:   (mdd*100).toFixed(2),
      sharpeRatio:    sharpe.toFixed(2),
      infoRatio:      infoRatio.toFixed(2),
      effectiveTaxRate: (effTax*100).toFixed(1),
      backtest,
      monteCarlo: {
        depleteProb: (mc.depleteProb*100).toFixed(1),
        finalP10: Math.round(mc.finalP10),
        finalP50: Math.round(mc.finalP50),
        finalP90: Math.round(mc.finalP90),
        fanChart: mc.fanChart.map(p => ({
          year: p.year,
          p10: Math.round(p.p10),
          p50: Math.round(p.p50),
          p90: Math.round(p.p90),
        })),
      },
      meta: { dataPoints: len, riskFreeRate: RISK_FREE_RATE, currency: 'KRW' },
    });
  } catch (e: any) {
    console.error('[market]', e);
    return NextResponse.json(
      { error: 'market_calc_failed', detail: e?.message ?? 'unknown' },
      { status: 500 }
    );
  }
}