import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { AccommodationRequest } from "./types";

const filePath = writableFile();

async function writableFile() {
  const preferred = path.join(process.cwd(), "data");
  try {
    await mkdir(preferred, { recursive: true });
    await writeFile(path.join(preferred, ".write-test"), "ok");
    return path.join(preferred, "accommodation-requests.json");
  } catch {
    const fallback = path.join(tmpdir(), "settlingin-accommodation");
    await mkdir(fallback, { recursive: true });
    return path.join(fallback, "accommodation-requests.json");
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

async function readAll(): Promise<AccommodationRequest[]> {
  try {
    const raw = await readFile(await filePath, "utf8");
    const parsed = JSON.parse(raw) as AccommodationRequest[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function fileList() {
  return readAll();
}

export async function fileSave(request: AccommodationRequest) {
  await queue(async () => {
    const all = await readAll();
    const index = all.findIndex((item) => item.id === request.id);
    if (index >= 0) all[index] = request;
    else all.unshift(request);
    await writeFile(await filePath, JSON.stringify(all, null, 2));
  });
}
