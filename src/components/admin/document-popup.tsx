"use client";

import { useEffect, useState } from "react";

export function isPdfDocument(fileName: string, url: string) {
  return fileName.toLowerCase().endsWith(".pdf") || /\.pdf(\?|$)/i.test(url);
}

export function DocumentPopup({
  title,
  fileName,
  url,
  onClose,
}: {
  title: string;
  fileName: string;
  url: string;
  onClose: () => void;
}) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pdf = isPdfDocument(fileName, url);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#102443]/55 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 cursor-default" aria-label="Close document" onClick={onClose} />
      <div className="relative z-10 flex h-[92vh] w-[min(96vw,80rem)] flex-col overflow-hidden rounded-[1.5rem] bg-surface shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <p className="text-lg font-semibold">{title}</p>
            <p className="text-sm text-muted">{fileName || "Document"}</p>
          </div>
          <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={onClose}>Close</button>
        </div>
        <div className="min-h-0 flex-1 bg-[#0f1724] p-3">
          {pdf ? (
            <iframe title={title} src={url} className="h-full w-full rounded-xl bg-white" />
          ) : (
            <img src={url} alt={title} className="h-full w-full object-contain" />
          )}
        </div>
      </div>
    </div>
  );
}

export function DocumentOpenButton({ title, fileName, url }: { title: string; fileName: string; url: string }) {
  const [open, setOpen] = useState(false);
  if (!url.startsWith("https://")) return null;
  return (
    <>
      <button type="button" className="text-sm font-semibold text-primary" onClick={() => setOpen(true)}>Open document</button>
      {open ? <DocumentPopup title={title} fileName={fileName} url={url} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
