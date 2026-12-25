"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import { documentLanguages, documentMaxBytes, documentServiceTypes, documentTypes, needsLanguages, sourceFileAllowed } from "@/lib/documents/catalog";

export function DocumentRequestForm() {
  const router = useRouter();
  const [serviceType, setServiceType] = useState("");
  const [serviceOther, setServiceOther] = useState("");
  const [documentType, setDocumentType] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [originalLanguage, setOriginalLanguage] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("");
  const [instructions, setInstructions] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [languageQuery, setLanguageQuery] = useState("");
  const [targetQuery, setTargetQuery] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const showLanguages = needsLanguages(serviceType);
  const originalOptions = useMemo(() => filterLanguages(languageQuery), [languageQuery]);
  const targetOptions = useMemo(() => filterLanguages(targetQuery), [targetQuery]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!files.length) {
      setError("Upload at least one document.");
      return;
    }
    if (files.some((file) => !sourceFileAllowed(file.name, file.size))) {
      setError("Each file must be a PDF, Word, JPG, or PNG and no larger than 25 MB.");
      return;
    }
    setPending(true);
    const created = await fetch("/api/documents/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ serviceType, serviceOther, documentType, documentTitle, originalLanguage, targetLanguage, instructions }),
    });
    const createdBody = (await created.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!created.ok || !createdBody?.id) {
      setPending(false);
      setError(createdBody?.message || "The request could not be saved.");
      return;
    }
    for (const file of files) {
      const uploaded = await uploadSource(createdBody.id, file);
      if (!uploaded.ok) {
        setPending(false);
        setError(uploaded.message);
        return;
      }
    }
    router.push(`/document-translation/pay/${createdBody.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto grid max-w-3xl gap-8 px-5 py-12 md:px-8">
      <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 1 – Select service</h2>
        <FieldLabel htmlFor="service-type">What would you like us to do?</FieldLabel>
        <select id="service-type" value={serviceType} onChange={(event) => setServiceType(event.target.value)} className={textFieldClass("idle")} required>
          <option value="">Choose a service</option>
          {documentServiceTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
        {serviceType === "other" ? (
          <input value={serviceOther} onChange={(event) => setServiceOther(event.target.value)} placeholder="Please specify" className={textFieldClass("idle")} required />
        ) : null}
      </section>
      <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 2 – Document information</h2>
        <FieldLabel htmlFor="document-type">What type of document are you uploading?</FieldLabel>
        <select id="document-type" value={documentType} onChange={(event) => setDocumentType(event.target.value)} className={textFieldClass("idle")} required>
          <option value="">Choose a document type</option>
          {documentTypes.map((item) => <option key={item}>{item}</option>)}
        </select>
        <FieldLabel htmlFor="document-title">Document title</FieldLabel>
        <input id="document-title" value={documentTitle} onChange={(event) => setDocumentTitle(event.target.value)} placeholder="University Degree Certificate" className={textFieldClass("idle")} required minLength={2} />
      </section>
      {showLanguages ? (
        <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
          <h2 className="text-xl font-semibold">Step 3 – Language selection</h2>
          <LanguageField id="original-language" label="Original language" query={languageQuery} setQuery={setLanguageQuery} value={originalLanguage} setValue={setOriginalLanguage} options={originalOptions} />
          <LanguageField id="target-language" label="Translate to" query={targetQuery} setQuery={setTargetQuery} value={targetLanguage} setValue={setTargetLanguage} options={targetOptions} />
        </section>
      ) : null}
      <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">{showLanguages ? "Step 4 – Additional instructions" : "Step 3 – Additional instructions"}</h2>
        <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} rows={6} placeholder="Tell us exactly what you need. For example, explain a particular section, translate the entire document, summarise the document, or answer specific questions about it." className={`${textFieldClass("idle")} py-3`} />
      </section>
      <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">{showLanguages ? "Step 5 – Upload document" : "Step 4 – Upload document"}</h2>
        <p className="text-sm leading-6 text-muted">PDF, DOC, DOCX, JPG, JPEG, or PNG. Maximum {documentMaxBytes / 1024 / 1024} MB per file. You can upload more than one file.</p>
        <input type="file" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/msword,image/jpeg,image/png" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} className="text-sm" required />
        {files.length ? <ul className="text-sm">{files.map((file) => <li key={`${file.name}-${file.size}`}>{file.name} · {fileSizeLabel(file.size)}</li>)}</ul> : null}
      </section>
      {error ? <p className="rounded-2xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Sending request…" : "Submit request"}</Button>
    </form>
  );
}

function LanguageField({ id, label, query, setQuery, value, setValue, options }: { id: string; label: string; query: string; setQuery: (value: string) => void; value: string; setValue: (value: string) => void; options: readonly string[] }) {
  return (
    <div>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input id={id} list={`${id}-list`} value={query || value} onChange={(event) => { setQuery(event.target.value); setValue(event.target.value); }} className={textFieldClass("idle")} required placeholder="Search languages" />
      <datalist id={`${id}-list`}>{options.map((item) => <option key={item} value={item} />)}</datalist>
    </div>
  );
}

function fileSizeLabel(size: number) {
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
}

function filterLanguages(query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return documentLanguages;
  return documentLanguages.filter((item) => item.toLowerCase().includes(needle));
}

async function uploadSource(requestId: string, file: File) {
  const started = await fetch("/api/documents/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestId, fileName: file.name, fileSize: file.size, contentType: file.type || "application/octet-stream" }),
  });
  const body = (await started.json().catch(() => null)) as { signedUrl?: string; path?: string; message?: string } | null;
  if (!started.ok || !body?.signedUrl || !body.path) return { ok: false as const, message: body?.message || "The document could not be uploaded." };
  const put = await fetch(body.signedUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
  if (!put.ok) return { ok: false as const, message: "The document upload did not finish." };
  const recorded = await fetch("/api/documents/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "record", requestId, path: body.path, fileName: file.name, fileSize: file.size }),
  });
  const recordedBody = (await recorded.json().catch(() => null)) as { message?: string } | null;
  if (!recorded.ok) return { ok: false as const, message: recordedBody?.message || "The document could not be saved." };
  return { ok: true as const, message: "" };
}
