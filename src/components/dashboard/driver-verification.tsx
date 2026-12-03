"use client";

import { useEffect, useState } from "react";
import { VerificationBanner } from "@/components/partner/verification-banner";
import { loadVerificationState } from "@/lib/partner/status";
import { updateAccount } from "@/lib/auth/client";
import { driverDocumentKinds, loadDriverDocuments, submitDriverVerification, submitPartnerReview, uploadDriverDocument, uploadFollowUp, uploadProfilePhoto, type StoredDocument } from "@/lib/auth/driver-files";
import type { AccountProfile } from "@/lib/auth/types";

const niPattern = /^[A-CEGHJ-PR-TW-Z]{2}\d{6}[A-D]$/;

type Docs = Record<string, { fileName: string; previewUrl: string }>;

export function verificationProgress(account: AccountProfile, docs: Docs) {
  const done = [
    Boolean(docs[driverDocumentKinds.licence]),
    Boolean(docs[driverDocumentKinds.dbs]),
    Boolean(docs[driverDocumentKinds.vehicle]),
    niPattern.test(account.nationalInsurance.replace(/\s+/g, "").toUpperCase()),
    adult(account.dateOfBirth),
    isPostcode(account.postcode),
    Boolean(account.avatarUrl),
    account.citiesCovered.trim().length > 1,
    account.areasCovered.trim().length > 1,
  ];
  return Math.round((100 * done.filter(Boolean).length) / done.length);
}

export function DriverVerification({ account }: { account: AccountProfile }) {
  const [dateOfBirth, setDateOfBirth] = useState(account.dateOfBirth);
  const [postcode, setPostcode] = useState(account.postcode);
  const [nationalInsurance, setNationalInsurance] = useState(account.nationalInsurance);
  const [cities, setCities] = useState(account.citiesCovered);
  const [areas, setAreas] = useState(account.areasCovered);
  const [avatarName, setAvatarName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState(account.avatarUrl);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [docs, setDocs] = useState<Docs>({});
  const [files, setFiles] = useState<Partial<Record<string, { file: File; preview: string }>>>({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [inputKey, setInputKey] = useState<Record<string, number>>({});

  useEffect(() => {
    void loadDriverDocuments(account.id).then((rows) => {
      const next: Docs = {};
      for (const row of rows) next[row.kind] = { fileName: row.fileName, previewUrl: row.previewUrl };
      setDocs(next);
    });
  }, [account.id]);

  const draft: AccountProfile = {
    ...account,
    dateOfBirth,
    postcode,
    nationalInsurance,
    citiesCovered: cities,
    areasCovered: areas,
    avatarUrl: avatarPreview,
  };
  if (account.verificationStatus === "approved" || account.verificationStatus === "more_info" || account.verificationStatus === "expired") {
    return <ApprovedVerification userId={account.id} complete={account.verificationStatus === "approved"} />;
  }

  const progress = verificationProgress(draft, {
    ...docs,
    ...(files[driverDocumentKinds.licence] ? { [driverDocumentKinds.licence]: { fileName: files[driverDocumentKinds.licence]!.file.name, previewUrl: files[driverDocumentKinds.licence]!.preview } } : {}),
    ...(files[driverDocumentKinds.dbs] ? { [driverDocumentKinds.dbs]: { fileName: files[driverDocumentKinds.dbs]!.file.name, previewUrl: files[driverDocumentKinds.dbs]!.preview } } : {}),
    ...(files[driverDocumentKinds.vehicle] ? { [driverDocumentKinds.vehicle]: { fileName: files[driverDocumentKinds.vehicle]!.file.name, previewUrl: files[driverDocumentKinds.vehicle]!.preview } } : {}),
  });

  function chooseAvatar(file: File | undefined) {
    if (!file) return;
    setAvatarFile(file);
    setAvatarName(file.name);
    setAvatarPreview(URL.createObjectURL(file));
  }

  function chooseDoc(kind: string, file: File | undefined) {
    if (!file) return;
    const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : "";
    setFiles((current) => ({ ...current, [kind]: { file, preview } }));
    setNotes((current) => ({ ...current, [kind]: "Chosen. It is sent when you press Submit verification." }));
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const ni = nationalInsurance.replace(/\s+/g, "").toUpperCase();
    if (dateOfBirth && !adult(dateOfBirth)) {
      setMessage("Enter a date of birth. You need to be 18 or over to drive for SettlingIN.");
      return;
    }
    if (postcode.trim() && !isPostcode(postcode)) {
      setMessage("Enter a UK postcode, such as SW1A 1AA.");
      return;
    }
    if (ni && !niPattern.test(ni)) {
      setMessage("Enter a National Insurance number in the form QQ123456C.");
      return;
    }
    setPending(true);
    setMessage("");
    const saved = await updateAccount({
      dateOfBirth,
      postcode,
      nationalInsurance: ni,
      citiesCovered: cities,
      areasCovered: areas,
    });
    if (!saved.ok) {
      setPending(false);
      setMessage(saved.message);
      return;
    }
    if (avatarFile) {
      const photo = await uploadProfilePhoto(account.id, avatarFile);
      if (!photo.ok) {
        setPending(false);
        setMessage(photo.message);
        return;
      }
      setAvatarPreview(photo.avatarUrl);
      setAvatarFile(null);
    }
    for (const [kind, picked] of Object.entries(files)) {
      if (!picked) continue;
      const uploaded = await uploadDriverDocument(account.id, kind, picked.file);
      if (!uploaded.ok) {
        setPending(false);
        setMessage(uploaded.message);
        return;
      }
    }
    const rows = await loadDriverDocuments(account.id);
    const next: Docs = {};
    for (const row of rows) next[row.kind] = { fileName: row.fileName, previewUrl: row.previewUrl };
    setDocs(next);
    setFiles({});
    const supabaseStatus = await submitDriverVerification(account.id);
    setPending(false);
    setMessage(supabaseStatus.ok ? "Submitted. Your verification is under review." : supabaseStatus.message);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <p className="text-sm font-semibold text-primary">{progress}% complete</p>
      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Your details</h2>
        <label className="grid gap-2 text-sm font-medium">
          Profile photo
          <span className="flex items-center gap-4">
            <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-card text-sm font-semibold">
              {avatarPreview ? <img src={avatarPreview} alt="" className="h-full w-full object-cover" /> : "Photo"}
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseAvatar(event.target.files?.[0])} className="text-sm" />
          </span>
          <span className="font-normal text-muted">{avatarName || (account.avatarUrl ? "A photo is already on your profile." : "JPG, PNG, or WebP, under 5 MB.")}</span>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-medium">Date of birth<input type="date" value={dateOfBirth} onChange={(event) => setDateOfBirth(event.target.value)} className="min-h-12 rounded-2xl border border-border bg-background px-4" /></label>
          <label className="grid gap-1 text-sm font-medium">Postcode<input value={postcode} onChange={(event) => setPostcode(event.target.value)} autoComplete="postal-code" placeholder="SW1A 1AA" className="min-h-12 rounded-2xl border border-border bg-background px-4" /></label>
        </div>
        <label className="grid gap-1 text-sm font-medium">National Insurance number<input value={nationalInsurance} onChange={(event) => setNationalInsurance(event.target.value.toUpperCase())} autoComplete="off" placeholder="QQ123456C" className="min-h-12 rounded-2xl border border-border bg-background px-4 uppercase" /><span className="font-normal text-muted">Two letters, six numbers, and a final letter.</span></label>
        <label className="grid gap-1 text-sm font-medium">Cities you cover<input value={cities} onChange={(event) => setCities(event.target.value)} placeholder="London, Manchester" className="min-h-12 rounded-2xl border border-border bg-background px-4" /></label>
        <label className="grid gap-1 text-sm font-medium">Areas you cover<input value={areas} onChange={(event) => setAreas(event.target.value)} placeholder="Stratford, Canary Wharf" className="min-h-12 rounded-2xl border border-border bg-background px-4" /></label>
      </section>
      <section className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6">
        <h2 className="text-lg font-semibold">Documents</h2>
        <FileField label="Driving licence" hint="Upload a photo or PDF of your licence. A new file replaces the one on your account." kind={driverDocumentKinds.licence} accept="image/jpeg,image/png,image/webp,application/pdf" saved={docs[driverDocumentKinds.licence]} pickedName={files[driverDocumentKinds.licence]?.file.name} preview={files[driverDocumentKinds.licence]?.preview} note={notes[driverDocumentKinds.licence]} inputKey={inputKey[driverDocumentKinds.licence] ?? 0} onPick={chooseDoc} />
        <FileField label="DBS certificate" hint="Upload your DBS certificate. A new file replaces the one on your account." kind={driverDocumentKinds.dbs} accept="image/jpeg,image/png,image/webp,application/pdf" saved={docs[driverDocumentKinds.dbs]} pickedName={files[driverDocumentKinds.dbs]?.file.name} preview={files[driverDocumentKinds.dbs]?.preview} note={notes[driverDocumentKinds.dbs]} inputKey={inputKey[driverDocumentKinds.dbs] ?? 0} onPick={chooseDoc} />
        <FileField label="Vehicle picture" hint="Upload a photo of the vehicle. A new picture replaces the one on your account." kind={driverDocumentKinds.vehicle} accept="image/jpeg,image/png,image/webp" saved={docs[driverDocumentKinds.vehicle]} pickedName={files[driverDocumentKinds.vehicle]?.file.name} preview={files[driverDocumentKinds.vehicle]?.preview} note={notes[driverDocumentKinds.vehicle]} inputKey={inputKey[driverDocumentKinds.vehicle] ?? 0} onPick={chooseDoc} />
      </section>
      <button type="submit" disabled={pending} className="min-h-12 w-fit rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending ? "Submitting…" : "Submit verification"}</button>
    </form>
  );
}

function ApprovedVerification({ userId, complete }: { userId: string; complete: boolean }) {
  const [rows, setRows] = useState<StoredDocument[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [chosen, setChosen] = useState<Record<string, File>>({});

  useEffect(() => {
    void loadDriverDocuments(userId).then(setRows);
  }, [userId]);

  const open = rows.filter((row) => row.status === "Requested" || row.status === "Rejected" || row.status === "Pending");
  const waiting = open.filter((row) => row.status !== "Pending");

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (waiting.some((row) => !chosen[row.id])) {
      setMessage("Choose every requested document, then press Submit.");
      return;
    }
    setPending(true);
    setMessage("");
    for (const row of waiting) {
      const uploaded = await uploadFollowUp(userId, row.id, chosen[row.id]);
      if (!uploaded.ok) {
        setPending(false);
        setMessage(uploaded.message);
        return;
      }
    }
    const submitted = await submitPartnerReview();
    setPending(false);
    if (!submitted.ok) {
      setMessage(submitted.message);
      return;
    }
    await loadVerificationState(true);
    setChosen({});
    setMessage(submitted.message);
    setRows(await loadDriverDocuments(userId));
    setRefresh((value) => value + 1);
  }

  return (
    <div className="grid gap-6">
      <VerificationBanner key={refresh} initialStatus={complete && open.length === 0 ? "approved" : ""} />
      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      {open.length > 0 ? (
        <form onSubmit={(event) => void send(event)} className="grid gap-4">
          <h2 className="text-lg font-semibold">Documents SettlingIN asked for</h2>
          {open.map((row) => (
            <article key={row.id} className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-5">
              <div>
                <p className="font-semibold">{row.kind}</p>
                <p className="text-sm text-muted">{row.status === "Pending" ? "Submitted. Waiting for review." : row.status === "Rejected" ? "Not accepted. Choose a new file, then press Submit." : "Choose this document, then press Submit. Nothing is sent until you do."}</p>
              </div>
              {row.reviewNote ? <p className="text-sm leading-6">{row.reviewNote}</p> : null}
              {row.fileName ? <p className="text-sm text-muted">{row.fileName}</p> : null}
              {chosen[row.id] ? <p className="text-sm font-semibold">Ready: {chosen[row.id].name}</p> : null}
              {row.status === "Pending" ? null : (
                <label className="grid gap-2 text-sm font-medium">
                  Choose file
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" disabled={pending} onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    setChosen((current) => ({ ...current, [row.id]: file }));
                  }} />
                  <span className="font-normal text-muted">JPG, PNG, WebP, or PDF.</span>
                </label>
              )}
            </article>
          ))}
          {waiting.length > 0 ? <button type="submit" disabled={pending} className="min-h-12 w-fit rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending ? "Submitting…" : "Submit"}</button> : null}
        </form>
      ) : null}
    </div>
  );
}

function FileField({ label, hint, kind, accept, saved, pickedName, preview, note, inputKey, onPick }: { label: string; hint: string; kind: string; accept: string; saved?: { fileName: string; previewUrl: string }; pickedName?: string; preview?: string; note?: string; inputKey: number; onPick: (kind: string, file: File | undefined) => void }) {
  const image = preview || (saved?.previewUrl && !saved.fileName.toLowerCase().endsWith(".pdf") ? saved.previewUrl : "");
  return (
    <label className="grid gap-2 rounded-2xl border border-border bg-background p-4 text-sm font-medium">
      {label}
      <span className="font-normal text-muted">{hint}</span>
      {image ? <img src={image} alt="" className="h-28 w-40 rounded-xl object-cover" /> : null}
      <span className="font-normal text-muted">{pickedName || saved?.fileName || "Nothing uploaded yet."}</span>
      {note ? <span className="font-semibold text-primary">{note}</span> : null}
      <input key={inputKey} type="file" accept={accept} onChange={(event) => void onPick(kind, event.target.files?.[0])} />
    </label>
  );
}

function adult(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const born = new Date(`${value}T00:00:00`);
  if (Number.isNaN(born.getTime())) return false;
  const limit = new Date();
  limit.setFullYear(limit.getFullYear() - 18);
  return born <= limit;
}

function isPostcode(value: string) {
  return /^[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(value.trim());
}
