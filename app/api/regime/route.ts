import { NextResponse } from 'next/server';
import { getRegimeSignal, regimeTilt } from '@/lib/regime';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const { baseWeights } = await req.json();
  const signal = await getRegimeSignal();
  const tilted = regimeTilt(baseWeights, signal);
  return NextResponse.json({ signal, tilted });
}
