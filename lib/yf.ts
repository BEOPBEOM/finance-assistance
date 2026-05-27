const BASE = 'https://www.alphavantage.co/query';
const KEY  = process.env.ALPHA_VANTAGE_KEY ?? '';

const memCache = new Map<string, { ts: number; data: any }>();
const TTL_MS = 60 * 60 * 1000;

// Alpha Vantage 무료 키는 분당 5회 제한 → 요청 간 딜레이
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export async function getDailyCloses(
  ticker: string, years = 5
): Promise<{ date: Date; close: number }[]> {
  const key = `${ticker}:${years}`;
  const hit = memCache.get(key);
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.data;

  try {
    await sleep(300); // API 속도 제한 방지
  const url = `${BASE}?function=TIME_SERIES_DAILY&symbol=${ticker}&outputsize=full&apikey=${KEY}`;
    const res  = await fetch(url, { next: { revalidate: 3600 } });
    const json = await res.json();

    const series = json['Time Series (Daily)'];
    if (!series) throw new Error(`No data for ${ticker}`);

    const cutoff = new Date();
    cutoff.setFullYear(cutoff.getFullYear() - years);

    const rows = Object.entries(series)
      .map(([dateStr, v]: [string, any]) => ({
        date:  new Date(dateStr),
        close: parseFloat(v['4. close']),
      }))
      .filter(r => r.date >= cutoff && !isNaN(r.close))
      .sort((a, b) => a.date.getTime() - b.date.getTime());

    if (rows.length > 0) {
      memCache.set(key, { ts: Date.now(), data: rows });
      return rows;
    }
  } catch (e) {
    console.warn(`[av] ${ticker} 실패:`, e);
  }

  // API 실패 시 더미 데이터 (차트가 빈 칸 대신 샘플이라도 표시)
  console.warn(`[av] ${ticker} 더미 데이터 사용`);
  const start = new Date();
  start.setFullYear(start.getFullYear() - years);
  const dummy = Array.from({ length: 252 * years }, (_, i) => ({
    date:  new Date(start.getTime() + i * 24 * 60 * 60 * 1000),
    close: 100 * Math.exp(0.0003 * i + (Math.random() - 0.48) * 0.012),
  }));
  memCache.set(key, { ts: Date.now(), data: dummy });
  return dummy;
}