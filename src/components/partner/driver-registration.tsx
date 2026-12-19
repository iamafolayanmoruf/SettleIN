"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { savePartnerApplication, submitPartnerApplication, uploadPartnerFile } from "@/lib/partner/client";
import { countries } from "@/lib/auth/countries";
import { identityDocumentOptions, stepsFor, validateStep, type DocumentRecord, type PartnerApplication, type PartnerFile } from "@/lib/partner/model";
import { RequestedDocuments } from "@/components/partner/requested-documents";

const field = "min-h-12 w-full rounded-2xl border border-border bg-background px-4";
const fuels = ["Petrol", "Diesel", "Hybrid", "Electric"];

const progressTail = ["Pending Verification", "Approved"];

export function DriverRegistration({
  userId,
  initialForm,
  initialStatus,
  submittedAt,
  reviewNote,
  reviewedAt,
}: {
  userId: string;
  initialForm: PartnerApplication;
  initialStatus: string;
  submittedAt: string;
  reviewNote: string;
  reviewedAt: string;
}) {
  const steps = useMemo(() => stepsFor("airport_driver"), []);
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState(initialStatus);
  const [sentAt, setSentAt] = useState(submittedAt);
  const [step, setStep] = useState(() => firstOpenStep(initialForm));
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [crop, setCrop] = useState<{ file: File; url: string } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void savePartnerApplication(userId, form);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [form, userId]);

  const current = steps[step];
  const waiting = (status === "pending" || status === "submitted") && sentAt && !editing;
  const approved = status === "approved";

  function patch(next: PartnerApplication) {
    setForm({ ...next, category: "airport_driver" });
    setMessage("");
  }

  async function go(nextStep: number) {
    const problem = nextStep > step ? validateStep(current.id, form) : "";
    if (problem) {
      setMessage(problem);
      return;
    }
    setPending(true);
    const saved = await savePartnerApplication(userId, form);
    setPending(false);
    if (!saved.ok) {
      setMessage(saved.message);
      return;
    }
    setStep(nextStep >= steps.length ? steps.length - 1 : nextStep);
  }

  async function submit() {
    const problem = steps.map((item) => validateStep(item.id, form)).find(Boolean);
    if (problem) {
      setMessage(problem);
      const index = steps.findIndex((item) => validateStep(item.id, form));
      if (index >= 0) setStep(index);
      return;
    }
    setPending(true);
    const saved = await savePartnerApplication(userId, form);
    if (!saved.ok) {
      setPending(false);
      setMessage(saved.message);
      return;
    }
    const result = await submitPartnerApplication();
    setPending(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setStatus("pending");
    setSentAt(new Date().toISOString());
    setEditing(false);
  }

  async function storeFile(kind: string, file: File, apply: (uploaded: PartnerFile, record: DocumentRecord) => PartnerApplication) {
    setPending(true);
    const uploaded = await uploadPartnerFile(userId, kind, file);
    setPending(false);
    if (!uploaded.ok) {
      setMessage(uploaded.message);
      return;
    }
    const record: DocumentRecord = { uploadedAt: new Date().toISOString(), expires: form.driver.records[kind]?.expires ?? "", status: "pending" };
    const next = apply(uploaded.file, record);
    patch({ ...next, driver: { ...next.driver, records: { ...next.driver.records, [kind]: record } } });
    if (uploaded.previewUrl) setPreviews((currentPreviews) => ({ ...currentPreviews, [uploaded.file.path]: uploaded.previewUrl }));
    setMessage("Document saved.");
  }

  if (approved) return <Approved userId={userId} reviewedAt={reviewedAt} />;
  if (status === "more_info" || status === "expired") return <RequestedDocuments userId={userId} reviewNote={reviewNote} />;
  if (waiting) {
    return (
      <Pending
        reviewNote={reviewNote}
        onEdit={() => setEditing(true)}
      />
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 md:py-12">
      <header>
        <p className="text-sm font-semibold text-primary">Airport Pickup Driver</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.045em]">Become a SettlingIN Partner</h1>
        <p className="mt-2 text-muted">Your partner account stays pending until every required document is uploaded and the Support Team approves it. Details already on your account are filled in.</p>
      </header>
      {status === "rejected" || status === "more_info" ? (
        <p className="rounded-2xl bg-accent px-4 py-3 text-sm leading-6">{status === "rejected" ? "The Support Team did not approve this application." : "The Support Team needs something else."} {reviewNote}</p>
      ) : null}
      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      <ol className="grid gap-2">
        {steps.map((item, index) => {
          const open = index === step;
          const done = !validateStep(item.id, form) && !open;
          return (
            <li key={item.id} className="overflow-hidden rounded-2xl">
              <button type="button" aria-expanded={open} onClick={() => setStep(open ? -1 : index)} className={`flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-semibold ${open ? "bg-primary text-primary-foreground" : "bg-card"}`}>
                <span className={`grid h-7 w-7 place-items-center rounded-full text-xs ${done ? "bg-emerald-600 text-white" : open ? "bg-white/20" : "bg-background"}`}>{done ? "✓" : index + 1}</span>
                {item.title}
              </button>
              {open ? (
                <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} onSubmit={(event) => { event.preventDefault(); void (item.id === "review" ? submit() : go(index + 1)); }} className="grid gap-4 border border-t-0 border-border bg-surface p-5 sm:p-6">
                  <p className="text-sm leading-6 text-muted">Fill in {item.title} here, then continue to the next section.</p>
                  {item.id === "personal" ? <Personal form={form} preview={previews[form.identity.selfie?.path ?? ""]} onChange={patch} onPhoto={(file) => setCrop({ file, url: URL.createObjectURL(file) })} /> : null}
                  {item.id === "identity" ? <Identity form={form} previews={previews} onChange={patch} onFile={(kind, file, apply) => void storeFile(kind, file, apply)} /> : null}
                  {item.id === "licence" ? <Licence form={form} previews={previews} onChange={patch} onFile={(kind, file, apply) => void storeFile(kind, file, apply)} /> : null}
                  {item.id === "driverCheck" ? <DriverCheck form={form} previews={previews} onChange={patch} onFile={(kind, file, apply) => void storeFile(kind, file, apply)} /> : null}
                  {item.id === "vehicle" ? <Vehicle form={form} onChange={patch} /> : null}
                  {item.id === "vehicleDocs" ? <VehicleDocs form={form} previews={previews} onChange={patch} onFile={(kind, file, apply) => void storeFile(kind, file, apply)} /> : null}
                  {item.id === "bank" ? <Bank form={form} previews={previews} onChange={patch} onFile={(kind, file, apply) => void storeFile(kind, file, apply)} /> : null}
                  {item.id === "review" ? <Review form={form} onChange={patch} onEdit={(id) => setStep(steps.findIndex((entry) => entry.id === id))} /> : null}
                  <div className="flex flex-wrap gap-3">
                    <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending ? "Saving…" : item.id === "review" ? "Submit Partner Application" : "Continue"}</button>
                  </div>
                </motion.form>
              ) : null}
            </li>
          );
        })}
        {progressTail.map((label) => (
          <li key={label} className="flex min-h-11 items-center gap-3 rounded-2xl bg-card px-3 text-sm font-semibold text-muted">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-background text-xs">○</span>
            {label}
          </li>
        ))}
      </ol>
      {crop ? <Cropper file={crop.file} url={crop.url} onClose={() => { URL.revokeObjectURL(crop.url); setCrop(null); }} onSave={(file) => { setCrop(null); void storeFile("profile-selfie", file, (uploaded) => ({ ...form, identity: { ...form.identity, selfie: uploaded }, profilePhoto: "" })); }} /> : null}
    </div>
  );
}

function firstOpenStep(form: PartnerApplication) {
  const steps = stepsFor("airport_driver");
  const index = steps.findIndex((item) => validateStep(item.id, form));
  return index === -1 ? steps.length - 1 : index;
}

function Personal({ form, preview, onChange, onPhoto }: { form: PartnerApplication; preview: string; onChange: (form: PartnerApplication) => void; onPhoto: (file: File) => void }) {
  const set = (key: keyof PartnerApplication["personal"], value: string) => onChange({ ...form, personal: { ...form.personal, [key]: value } });
  const photo = preview || form.profilePhoto;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <p className="sm:col-span-2 text-sm leading-6 text-muted">Anything already saved on your SettlingIN account is filled in. Add only what is still missing.</p>
      <Text label="First name" value={form.personal.firstName} onChange={(value) => set("firstName", value)} />
      <Text label="Last name" value={form.personal.lastName} onChange={(value) => set("lastName", value)} />
      <label className="grid gap-1 text-sm font-medium">Date of birth<input type="date" className={field} value={form.personal.dateOfBirth} onChange={(event) => set("dateOfBirth", event.target.value)} /></label>
      <Text label="Email address" value={form.personal.email} onChange={() => undefined} />
      <Text label="Mobile number" value={form.personal.phone} onChange={(value) => set("phone", value)} />
      <Text label="Residential address" value={form.personal.street} onChange={(value) => set("street", value)} />
      <Text label="House number" value={form.personal.houseNumber} onChange={(value) => set("houseNumber", value)} />
      <Text label="City" value={form.personal.city} onChange={(value) => set("city", value)} />
      <Text label="Postcode" value={form.personal.postcode} onChange={(value) => set("postcode", value.toUpperCase())} />
      <Text label="Country" value={form.personal.country} onChange={(value) => set("country", value)} />
      <Text label="National Insurance number" value={form.nationalInsurance} onChange={(value) => onChange({ ...form, nationalInsurance: value.toUpperCase() })} />
      <Text label="Emergency contact name" value={form.professional.emergencyName} onChange={(value) => onChange({ ...form, professional: { ...form.professional, emergencyName: value } })} />
      <Text label="Emergency contact number" value={form.professional.emergencyPhone} onChange={(value) => onChange({ ...form, professional: { ...form.professional, emergencyPhone: value } })} />
      <div className="sm:col-span-2">
        <DropUpload label="Profile photo" fileName={form.identity.selfie?.fileName || (form.profilePhoto ? "Saved profile photo" : "")} preview={photo} accept="image/jpeg,image/png,image/webp" onFile={onPhoto} />
      </div>
    </div>
  );
}

function Identity({ form, previews, onChange, onFile }: FileStep) {
  const record = form.driver.records["identity-document"];
  const options = identityDocumentOptions(form.identity.country, true);
  const documentType = options.some(([value]) => value === form.identity.documentType) ? form.identity.documentType : options[0]?.[0] ?? "passport";
  return (
    <div className="grid gap-4">
      <label className="grid gap-1 text-sm font-medium">Country you are from
        <select className={field} value={form.identity.country} onChange={(event) => {
          const country = event.target.value;
          const next = identityDocumentOptions(country, true);
          onChange({ ...form, identity: { ...form.identity, country, documentType: next[0]?.[0] ?? "passport" } });
        }}>
          <option value="">Choose a country</option>
          {countries.map((country) => <option key={country.iso} value={country.name}>{country.name}</option>)}
        </select>
      </label>
      {form.identity.country ? (
        <label className="grid gap-1 text-sm font-medium">Identity document from {form.identity.country}
          <select className={field} value={documentType} onChange={(event) => onChange({ ...form, identity: { ...form.identity, documentType: event.target.value } })}>
            {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      ) : <p className="text-sm leading-6 text-muted">Choose the country first. The identity documents for that country will appear next.</p>}
      {form.identity.country ? <DropUpload label="Upload the document" fileName={form.identity.document?.fileName} preview={previewFor(previews, form.identity.document)} onFile={(file) => onFile("identity-document", file, (uploaded) => ({ ...form, identity: { ...form.identity, country: form.identity.country, documentType, document: uploaded } }))} /> : null}
      <StatusLine record={record} applicationStatus="draft" />
    </div>
  );
}

function Licence({ form, previews, onChange, onFile }: FileStep) {
  return (
    <div className="grid gap-4">
      <Text label="Driving licence number" value={form.driver.licenceNumber} onChange={(value) => onChange({ ...form, driver: { ...form.driver, licenceNumber: value.toUpperCase() } })} />
      <label className="grid gap-1 text-sm font-medium">Licence expiry date<input type="date" className={field} value={form.driver.licenceExpiry} onChange={(event) => onChange({ ...form, driver: { ...form.driver, licenceExpiry: event.target.value } })} /></label>
      <DropUpload label="Front of UK driving licence" fileName={form.driver.licenceFront?.fileName} preview={previewFor(previews, form.driver.licenceFront)} onFile={(file) => onFile("licence-front", file, (uploaded) => ({ ...form, driver: { ...form.driver, licenceFront: uploaded } }))} />
      <StatusLine record={form.driver.records["licence-front"]} applicationStatus="draft" />
      <DropUpload label="Back of UK driving licence" fileName={form.driver.licenceBack?.fileName} preview={previewFor(previews, form.driver.licenceBack)} onFile={(file) => onFile("licence-back", file, (uploaded) => ({ ...form, driver: { ...form.driver, licenceBack: uploaded } }))} />
      <StatusLine record={form.driver.records["licence-back"]} applicationStatus="draft" />
    </div>
  );
}

function DriverCheck({ form, previews, onChange, onFile }: FileStep) {
  return (
    <div className="grid gap-4">
      <Text label="DVLA licence check code" value={form.driver.dvlaCode} onChange={(value) => onChange({ ...form, driver: { ...form.driver, dvlaCode: value.toUpperCase() } })} />
      <DropUpload label="Private hire driver licence" fileName={form.driver.privateHireDriver?.fileName} preview={previewFor(previews, form.driver.privateHireDriver)} onFile={(file) => onFile("private-hire-driver", file, (uploaded) => ({ ...form, driver: { ...form.driver, privateHireDriver: uploaded } }))} />
      <StatusLine record={form.driver.records["private-hire-driver"]} applicationStatus="draft" />
      <DropUpload label="DBS certificate" fileName={form.driver.dbs?.fileName} preview={previewFor(previews, form.driver.dbs)} onFile={(file) => onFile("dbs-certificate", file, (uploaded) => ({ ...form, driver: { ...form.driver, dbs: uploaded } }))} />
      <StatusLine record={form.driver.records["dbs-certificate"]} applicationStatus="draft" />
      <DropUpload label="Proof of right to work in the UK" fileName={form.rightToWork.document?.fileName} preview={previewFor(previews, form.rightToWork.document)} onFile={(file) => onFile("right-to-work", file, (uploaded) => ({ ...form, rightToWork: { ...form.rightToWork, document: uploaded, declaration: true } }))} />
      <StatusLine record={form.driver.records["right-to-work"]} applicationStatus="draft" />
    </div>
  );
}

function Vehicle({ form, onChange }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void }) {
  const set = (key: "make" | "model" | "year" | "colour" | "plate" | "seats" | "fuel" | "accessibility", value: string) => onChange({ ...form, driver: { ...form.driver, [key]: value } });
  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-muted">If you will not use your own vehicle, you can skip the vehicle details and documents.</p>
      <div className="flex flex-wrap gap-2">
        {([["yes", "I will use my own vehicle"], ["no", "I will not use my own vehicle"]] as const).map(([value, label]) => (
          <button key={value} type="button" aria-pressed={form.driver.ownVehicle === value} onClick={() => onChange({ ...form, driver: { ...form.driver, ownVehicle: value } })} className={`min-h-11 rounded-full px-4 text-sm font-semibold ${form.driver.ownVehicle === value ? "bg-primary text-primary-foreground" : "bg-card"}`}>{label}</button>
        ))}
      </div>
      {form.driver.ownVehicle === "yes" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Vehicle make" value={form.driver.make} onChange={(value) => set("make", value)} />
          <Text label="Vehicle model" value={form.driver.model} onChange={(value) => set("model", value)} />
          <Text label="Vehicle year" value={form.driver.year} onChange={(value) => set("year", value.replace(/\D/g, "").slice(0, 4))} />
          <Text label="Vehicle colour" value={form.driver.colour} onChange={(value) => set("colour", value)} />
          <Text label="Registration number" value={form.driver.plate} onChange={(value) => set("plate", value.toUpperCase())} />
          <Text label="Number of seats" value={form.driver.seats} onChange={(value) => set("seats", value.replace(/\D/g, "").slice(0, 2))} />
          <label className="grid gap-1 text-sm font-medium">Fuel type
            <select className={field} value={form.driver.fuel} onChange={(event) => set("fuel", event.target.value)}>
              <option value="">Choose</option>
              {fuels.map((fuel) => <option key={fuel}>{fuel}</option>)}
            </select>
          </label>
          <Text label="Accessibility features (optional)" value={form.driver.accessibility} onChange={(value) => set("accessibility", value)} />
        </div>
      ) : null}
    </div>
  );
}

function VehicleDocs({ form, previews, onChange, onFile }: FileStep) {
  if (form.driver.ownVehicle === "no") return <p className="text-sm leading-6 text-muted">Vehicle documents are not required because you will not use your own vehicle.</p>;
  const docs = [
    ["v5c", "Vehicle registration certificate (V5C)", form.driver.v5c, (uploaded: PartnerFile) => ({ ...form, driver: { ...form.driver, v5c: uploaded } })],
    ["private-hire-vehicle", "Private hire vehicle licence", form.driver.privateHire, (uploaded: PartnerFile) => ({ ...form, driver: { ...form.driver, privateHire: uploaded } })],
    ["vehicle-insurance", "Vehicle insurance certificate", form.driver.insurance, (uploaded: PartnerFile) => ({ ...form, driver: { ...form.driver, insurance: uploaded } })],
    ["vehicle-mot", "MOT certificate, where it applies", form.driver.mot, (uploaded: PartnerFile) => ({ ...form, driver: { ...form.driver, mot: uploaded } })],
    ["vehicle-inspection", "Vehicle inspection certificate, if required", form.driver.inspection, (uploaded: PartnerFile) => ({ ...form, driver: { ...form.driver, inspection: uploaded } })],
  ] as const;
  return (
    <div className="grid gap-4">
      {docs.map(([kind, label, file, apply]) => (
        <div key={kind} className="grid gap-2">
          <DropUpload label={label} fileName={file?.fileName} preview={previewFor(previews, file)} onFile={(next) => onFile(kind, next, apply)} />
          <label className="grid gap-1 text-sm font-medium">Expiry date
            <input type="date" className={field} value={form.driver.records[kind]?.expires ?? ""} onChange={(event) => onChange({ ...form, driver: { ...form.driver, records: { ...form.driver.records, [kind]: { uploadedAt: form.driver.records[kind]?.uploadedAt ?? "", expires: event.target.value, status: form.driver.records[kind]?.status ?? "pending" } } } })} />
          </label>
          <StatusLine record={form.driver.records[kind]} applicationStatus="draft" />
        </div>
      ))}
    </div>
  );
}

function Bank({ form, previews, onChange, onFile }: FileStep) {
  return (
    <div className="grid gap-3">
      <p className="rounded-2xl bg-card px-4 py-3 text-sm leading-6">Banking information is encrypted and stored securely. It is used only to pay approved partners.</p>
      <Text label="Account name" value={form.bank.accountHolder} onChange={(value) => onChange({ ...form, bank: { ...form.bank, accountHolder: value } })} />
      <Text label="Bank name" value={form.bank.bankName} onChange={(value) => onChange({ ...form, bank: { ...form.bank, bankName: value } })} />
      <Text label="Sort code" value={form.bank.sortCode} onChange={(value) => onChange({ ...form, bank: { ...form.bank, sortCode: value.replace(/\D/g, "").slice(0, 6) } })} />
      <Text label="Account number" value={form.bank.accountNumber} onChange={(value) => onChange({ ...form, bank: { ...form.bank, accountNumber: value.replace(/\D/g, "").slice(0, 8) } })} />
      <DropUpload label="Recent bank statement" fileName={form.bank.statement?.fileName} preview={previewFor(previews, form.bank.statement)} onFile={(file) => onFile("bank-statement", file, (uploaded) => ({ ...form, bank: { ...form.bank, statement: uploaded } }))} />
      <StatusLine record={form.driver.records["bank-statement"]} applicationStatus="draft" />
    </div>
  );
}

function Review({ form, onChange, onEdit }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void; onEdit: (id: string) => void }) {
  const rows = [
    ["Personal Information", `${form.personal.firstName} ${form.personal.lastName}, ${form.personal.city} ${form.personal.postcode}`, "personal"],
    ["Identity Verification", form.identity.country ? `${form.identity.country} · ${form.identity.document?.fileName || "Missing"}` : "Missing", "identity"],
    ["Driving Licence", form.driver.licenceNumber || "Missing", "licence"],
    ["Driver Verification", form.driver.dbs?.fileName || "Missing", "driverCheck"],
    ["Vehicle Information", form.driver.ownVehicle === "no" ? "No personal vehicle" : `${form.driver.make} ${form.driver.model} ${form.driver.plate}`.trim() || "Missing", "vehicle"],
    ["Vehicle Documents", form.driver.ownVehicle === "no" ? "Not required" : form.driver.insurance?.fileName || "Missing", "vehicleDocs"],
    ["Banking Details", form.bank.bankName ? `${form.bank.bankName}, account ending ${form.bank.accountNumber.slice(-4)}` : "Missing", "bank"],
  ];
  return (
    <div className="grid gap-3">
      {rows.map(([label, value, id]) => (
        <div key={label} className="flex items-start justify-between gap-3 rounded-2xl border border-border px-4 py-3">
          <div><p className="text-sm font-semibold">{label}</p><p className="text-sm text-muted">{value}</p></div>
          <button type="button" onClick={() => onEdit(id)} className="text-sm font-semibold text-primary">Edit</button>
        </div>
      ))}
      <button type="button" onClick={() => downloadApplication(form)} className="min-h-11 w-fit rounded-full bg-card px-4 text-sm font-semibold">Download a copy</button>
      <label className="flex items-start gap-2 text-sm leading-6">
        <input type="checkbox" checked={form.confirmed} onChange={(event) => onChange({ ...form, confirmed: event.target.checked })} />
        I confirm that all information and uploaded documents are accurate and up to date.
      </label>
    </div>
  );
}

function Pending({ reviewNote, onEdit }: { reviewNote: string; onEdit: () => void }) {
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-10">
      <p className="text-sm font-semibold text-primary">Application Submitted</p>
      <h1 className="text-4xl font-semibold tracking-[-0.045em]">Pending Verification</h1>
      <p className="text-muted">Thank you for applying to become a SettlingIN Partner. Our Support Team is currently reviewing your application and documents. You&apos;ll receive a notification once your application has been reviewed.</p>
      {reviewNote ? <p className="rounded-2xl bg-card px-4 py-3 text-sm">{reviewNote}</p> : null}
      <p className="rounded-2xl border border-border bg-surface px-4 py-3 text-sm font-semibold">You cannot receive Airport Pickup jobs while this application is pending.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={onEdit} className="min-h-12 rounded-full bg-card px-5 text-sm font-semibold">View submitted documents</button>
        <Link href="/help" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Contact Support</Link>
      </div>
    </div>
  );
}

function Approved({ userId, reviewedAt }: { userId: string; reviewedAt: string }) {
  const when = reviewedAt ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric" }).format(new Date(reviewedAt)) : "";
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-10">
      <p className="text-sm font-semibold text-primary">Approved</p>
      <h1 className="text-4xl font-semibold tracking-[-0.045em]">Congratulations!</h1>
      <p className="text-muted">Your SettlingIN Partner account has been approved. Your Partner Dashboard is now available and you can begin accepting Airport Pickup requests.</p>
      <dl className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-5 text-sm">
        <div><dt className="text-muted">Partner ID</dt><dd className="font-semibold">{userId.slice(0, 8).toUpperCase()}</dd></div>
        <div><dt className="text-muted">Approval date</dt><dd className="font-semibold">{when || "Approved"}</dd></div>
        <div><dt className="text-muted">Partner status</dt><dd className="font-semibold">Approved</dd></div>
        <div><dt className="text-muted">Verification</dt><dd className="inline-flex rounded-full bg-emerald-100 px-3 py-1 font-semibold text-emerald-950">Verified partner</dd></div>
      </dl>
      <div className="flex flex-wrap gap-3">
        <Link href="/dashboard" className="inline-flex min-h-12 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">Go to Partner Dashboard</Link>
        <Link href="/dashboard/requests" className="inline-flex min-h-12 items-center rounded-full bg-card px-5 text-sm font-semibold">View Available Jobs</Link>
      </div>
    </div>
  );
}

function StatusLine({ record, applicationStatus }: { record?: DocumentRecord; applicationStatus: string }) {
  if (!record?.uploadedAt && applicationStatus !== "approved") return null;
  const label = applicationStatus === "approved" ? "Verified" : applicationStatus === "rejected" ? "Rejected" : "Pending";
  const uploaded = record?.uploadedAt ? new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric" }).format(new Date(record.uploadedAt)) : "";
  return <p className="text-xs text-muted">{uploaded ? `Uploaded ${uploaded}` : "Uploaded"}{record?.expires ? ` · Expires ${record.expires}` : ""} · {label}</p>;
}

function DropUpload({ label, fileName, preview, accept = "image/jpeg,image/png,image/webp,application/pdf", onFile }: { label: string; fileName?: string; preview?: string; accept?: string; onFile: (file: File) => void }) {
  return (
    <label
      className="grid gap-2 rounded-2xl border border-dashed border-border bg-background p-4 text-sm font-medium"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const file = event.dataTransfer.files?.[0];
        if (file) onFile(file);
      }}
    >
      {label}
      {preview ? <img src={preview} alt="" className="h-28 w-40 rounded-xl object-cover" /> : null}
      <span className="font-normal text-muted">{fileName || "Drag a file here, or choose one. JPG, PNG, or PDF, up to 10 MB."}</span>
      <input type="file" accept={accept} className="text-sm" onChange={(event) => { const file = event.target.files?.[0]; if (file) onFile(file); }} />
    </label>
  );
}

function Cropper({ file, url, onClose, onSave }: { file: File; url: string; onClose: () => void; onSave: (file: File) => void }) {
  const [zoom, setZoom] = useState(1);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-[#10233a]/70 p-4">
      <div className="grid w-full max-w-md gap-4 rounded-[1.75rem] bg-surface p-5">
        <h2 className="text-xl font-semibold">Crop your profile photo</h2>
        <div className="mx-auto h-56 w-56 overflow-hidden rounded-full border border-border bg-card">
          <img src={url} alt="" className="h-full w-full object-cover" style={{ transform: `scale(${zoom})` }} />
        </div>
        <label className="grid gap-1 text-sm font-medium">Zoom<input type="range" min="1" max="2" step="0.01" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className="min-h-11 rounded-full bg-card px-4 text-sm font-semibold">Cancel</button>
          <button type="button" onClick={() => void cropSquare(file, url, zoom).then(onSave)} className="min-h-11 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Use this photo</button>
        </div>
      </div>
    </div>
  );
}

async function cropSquare(file: File, url: string, zoom: number) {
  const image = await loadImage(url);
  const size = Math.min(image.width, image.height) / zoom;
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 640;
  const context = canvas.getContext("2d");
  if (!context) return file;
  const sx = (image.width - size) / 2;
  const sy = (image.height - size) / 2;
  context.drawImage(image, sx, sy, size, size, 0, 0, 640, 640);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) return file;
  return new File([blob], "profile-photo.jpg", { type: "image/jpeg" });
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The photo could not be opened."));
    image.src = url;
  });
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="grid gap-1 text-sm font-medium">{label}<input className={field} value={value} onChange={(event) => onChange(event.target.value)} readOnly={label === "Email address"} /></label>;
}

type FileStep = {
  form: PartnerApplication;
  previews: Record<string, string>;
  onChange: (form: PartnerApplication) => void;
  onFile: (kind: string, file: File, apply: (uploaded: PartnerFile) => PartnerApplication) => void;
};

function previewFor(previews: Record<string, string>, file: PartnerFile | null | undefined) {
  if (!file || file.fileName.toLowerCase().endsWith(".pdf")) return "";
  return previews[file.path] ?? "";
}

function downloadApplication(form: PartnerApplication) {
  const lines = [
    "SettlingIN Partner application",
    `Name: ${form.personal.firstName} ${form.personal.lastName}`,
    `Email: ${form.personal.email}`,
    `Phone: ${form.personal.phone}`,
    `Address: ${form.personal.houseNumber} ${form.personal.street}, ${form.personal.city} ${form.personal.postcode}, ${form.personal.country}`,
    `Date of birth: ${form.personal.dateOfBirth}`,
    `National Insurance: ${form.nationalInsurance}`,
    `Emergency contact: ${form.professional.emergencyName} ${form.professional.emergencyPhone}`,
    `Identity: ${form.identity.country} ${form.identity.documentType} ${form.identity.document?.fileName || ""}`,
    `Licence: ${form.driver.licenceNumber} expires ${form.driver.licenceExpiry}`,
    `Vehicle: ${form.driver.ownVehicle === "no" ? "No personal vehicle" : `${form.driver.make} ${form.driver.model} ${form.driver.plate}`}`,
    `Bank: ${form.bank.bankName} ${form.bank.accountHolder}`,
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "settlingin-partner-application.txt";
  link.click();
  URL.revokeObjectURL(link.href);
}
