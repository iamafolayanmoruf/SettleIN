import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

export type AssistanceRequest = {
  id: string;
  userId: string;
  email: string;
  city: string;
  task: string;
  date: string;
  notes: string;
  createdAt: string;
};

const filePath = writableFile();

async function writableFile() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    await writeFile(path.join(preferred, ".write-test"), "ok");
    return path.join(preferred, "assistance-requests.json");
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-assistance");
    await mkdir(fallback, { recursive: true });
    return path.join(fallback, "assistance-requests.json");
  }
}

let chain: Promise<unknown> = Promise.resolve();

function queue<T>(task: () => Promise<T>) {
  const run = chain.then(task, task);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readAll(): Promise<AssistanceRequest[]> {
  try {
    const raw = await readFile(await filePath, "utf8");
    const parsed = JSON.parse(raw) as AssistanceRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function listAssistanceRequests(userId: string) {
  return queue(async () => (await readAll()).filter((item) => item.userId === userId));
}

export function listAllAssistanceRequests() {
  return queue(readAll);
}

export function removeAssistanceForAccount(userId: string, email: string) {
  const normalised = email.trim().toLowerCase();
  return queue(async () => {
    const all = await readAll();
    const next = all.filter((item) => item.userId !== userId && item.email.trim().toLowerCase() !== normalised);
    await writeFile(await filePath, JSON.stringify(next, null, 2));
  });
}

export function saveAssistanceRequest(request: AssistanceRequest) {
  return queue(async () => {
    const all = await readAll();
    all.unshift(request);
    await writeFile(await filePath, JSON.stringify(all, null, 2));
    return request;
  });
}
