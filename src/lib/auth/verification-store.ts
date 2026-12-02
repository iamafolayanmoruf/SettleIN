import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

type Challenge = { token: string; email: string; name: string; expiresAt: string; usedAt?: string };

const file = writableFile();

async function writableFile() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    await writeFile(path.join(preferred, ".write-test"), "ok");
    return path.join(preferred, "email-verifications.json");
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-pickup");
    await mkdir(fallback, { recursive: true });
    return path.join(fallback, "email-verifications.json");
  }
}

async function readAll(): Promise<Challenge[]> {
  try {
    const raw = await readFile(await file, "utf8");
    const parsed = JSON.parse(raw) as Challenge[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeAll(challenges: Challenge[]) {
  const target = await file;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, JSON.stringify(challenges, null, 2));
}

export async function saveVerification(input: { token: string; email: string; name: string }) {
  const challenges = (await readAll()).filter((item) => item.email !== input.email && Date.parse(item.expiresAt) > Date.now());
  challenges.push({ ...input, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString() });
  await writeAll(challenges);
}

export async function consumeVerification(token: string) {
  const challenges = await readAll();
  const match = challenges.find((item) => item.token === token);
  if (!match || Date.parse(match.expiresAt) < Date.now()) return null;
  if (match.usedAt && Date.now() - Date.parse(match.usedAt) > 2 * 60 * 1000) return null;
  await writeAll(challenges.map((item) => (item.token === token ? { ...item, usedAt: item.usedAt || new Date().toISOString() } : item)));
  return { email: match.email, name: match.name };
}
