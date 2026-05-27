/**
 * Black-Litterman: 시장 균형 사전분포 + PB 뷰 결합
 * - Π: implied equilibrium return (역최적화)
 * - P, Q: 뷰 행렬과 기대값 (예: "주식이 채권보다 3% 초과")
 * - Ω: 뷰의 불확실성
 * 결과: 사후 기대수익률 E[R]
 */
export function blackLitterman(opts: {
  Sigma: number[][];        // 공분산
  wMkt: number[];           // 시장 가중치 (시가총액 비율 근사)
  riskAversion?: number;    // λ, 기본 2.5
  tau?: number;             // 사전분포 신뢰도, 기본 0.05
  P: number[][];            // 뷰 행렬 (q×k)
  Q: number[];              // 뷰 기대값 (q)
  omegaDiag?: number[];     // 뷰 불확실성 (없으면 자동)
}): number[] {
  const { Sigma, wMkt, P, Q } = opts;
  const lambda = opts.riskAversion ?? 2.5;
  const tau = opts.tau ?? 0.05;
  const k = wMkt.length;

  // Π = λ Σ w
  const Pi = matVec(scale(Sigma, lambda), wMkt);
  const tauSigma = scale(Sigma, tau);

  // Ω 자동: diag(P τΣ Pᵀ)
  const PtauS = matMul(P, tauSigma);
  const PtauSPt = matMul(PtauS, transpose(P));
  const Omega = opts.omegaDiag
    ? diag(opts.omegaDiag)
    : diag(PtauSPt.map((row, i) => row[i]));

  // E[R] = [ (τΣ)⁻¹ + Pᵀ Ω⁻¹ P ]⁻¹ [ (τΣ)⁻¹ Π + Pᵀ Ω⁻¹ Q ]
  const invTauSigma = invert(tauSigma);
  const invOmega = invert(Omega);
  const PtOiP = matMul(matMul(transpose(P), invOmega), P);
  const A = addM(invTauSigma, PtOiP);
  const b = addV(matVec(invTauSigma, Pi), matVec(matMul(transpose(P), invOmega), Q));
  return matVec(invert(A), b);
}

// === 작은 행렬 유틸 (3x3 정도라 충분) ===
const scale = (M: number[][], s: number) => M.map(r => r.map(v => v * s));
const transpose = (M: number[][]) => M[0].map((_, j) => M.map(r => r[j]));
const matMul = (A: number[][], B: number[][]) =>
  A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)));
const matVec = (M: number[][], v: number[]) =>
  M.map(r => r.reduce((s, x, i) => s + x * v[i], 0));
const addM = (A: number[][], B: number[][]) =>
  A.map((r, i) => r.map((v, j) => v + B[i][j]));
const addV = (a: number[], b: number[]) => a.map((v, i) => v + b[i]);
const diag = (d: number[]) =>
  d.map((v, i) => d.map((_, j) => (i === j ? v : 0)));

function invert(M: number[][]): number[][] {
  const n = M.length;
  const A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let i = 0; i < n; i++) {
    let p = A[i][i];
    if (Math.abs(p) < 1e-12) {
      const swap = A.findIndex((r, k) => k > i && Math.abs(r[i]) > 1e-12);
      if (swap < 0) throw new Error('Singular matrix');
      [A[i], A[swap]] = [A[swap], A[i]];
      p = A[i][i];
    }
    for (let j = 0; j < 2 * n; j++) A[i][j] /= p;
    for (let k = 0; k < n; k++) {
      if (k === i) continue;
      const f = A[k][i];
      for (let j = 0; j < 2 * n; j++) A[k][j] -= f * A[i][j];
    }
  }
  return A.map(r => r.slice(n));
}
