import { NextResponse } from 'next/server';
import { listClients, upsertClient, deleteClient } from '@/lib/clientStore';

export async function GET() { return NextResponse.json(await listClients()); }
export async function POST(req: Request) {
  return NextResponse.json(await upsertClient(await req.json()));
}
export async function DELETE(req: Request) {
  const { id } = await req.json();
  await deleteClient(id);
  return NextResponse.json({ ok: true });
}
