import fs from 'fs/promises';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'clients.json');

async function ensure() {
  await fs.mkdir(path.dirname(DB_PATH), { recursive: true });
  try { await fs.access(DB_PATH); } catch { await fs.writeFile(DB_PATH, '[]'); }
}

export async function listClients() {
  await ensure();
  return JSON.parse(await fs.readFile(DB_PATH, 'utf-8'));
}

export async function upsertClient(client: any) {
  const list = await listClients();
  const idx = list.findIndex((c: any) => c.id === client.id);
  if (idx >= 0) list[idx] = client; else list.push({ ...client, id: client.id ?? Date.now() });
  await fs.writeFile(DB_PATH, JSON.stringify(list, null, 2));
  return client;
}

export async function deleteClient(id: number) {
  const list = (await listClients()).filter((c: any) => c.id !== id);
  await fs.writeFile(DB_PATH, JSON.stringify(list, null, 2));
}
