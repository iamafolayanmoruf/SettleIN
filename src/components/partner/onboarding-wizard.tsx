"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { currentAccount } from "@/lib/auth/client";
import { loadPartnerApplication, savePartnerApplication, submitPartnerApplication, uploadPartnerFile } from "@/lib/partner/client";
import { DriverRegistration } from "@/components/partner/driver-registration";
import { countries } from "@/lib/auth/countries";
import { RequestedDocuments } from "@/components/partner/requested-documents";
import { categoryLabel, identityDocumentOptions, stepsFor, validateStep, type PartnerApplication, type PartnerFile } from "@/lib/partner/model";

const field = "min-h-12 rounded-2xl border border-border bg-background px-4";
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function PartnerOnboarding() {
  const router = useRouter();
  const [userId, setUserId] = useState("");
  const [form, setForm] = useState<PartnerApplication | null>(null);
  const [status, setStatus] = useState("draft");
  const [submittedAt, setSubmittedAt] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [reviewedAt, setReviewedAt] = useState("");
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(false);
  const [previews, setPreviews] = useState<Record<string, string>>({});

  useEffect(() => {
    void currentAccount().then(async (account) => {
      if (!account) {
        router.replace("/login?next=/partner/onboarding");
        return;
      }
      if (account.accountType !== "partner") {
        router.replace("/dashboard");
        return;
      }
      if (account.verificationStatus === "approved") {
        router.replace("/dashboard");
        return;
      }
      if (account.verificationStatus === "expired") {
        router.replace("/dashboard/verification");
        return;
      }
      const loaded = await loadPartnerApplication(account);
      setUserId(account.id);
      setForm(loaded.form);
      setStatus(loaded.status === "draft" ? account.verificationStatus || "draft" : loaded.status);
      setSubmittedAt(loaded.submittedAt);
      setReviewNote(loaded.reviewNote);
      setReviewedAt(loaded.reviewedAt);
    });
  }, [router]);

  const steps = useMemo(() => stepsFor(form?.category ?? ""), [form?.category]);
  const current = steps[Math.min(step, steps.length - 1)];

  if (!form || !current) return <p className="px-5 py-16 text-muted">Opening partner verification…</p>;
  if (form.category === "airport_driver") {
    return <DriverRegistration userId={userId} initialForm={form} initialStatus={status} submittedAt={submittedAt} reviewNote={reviewNote} reviewedAt={reviewedAt} />;
  }
  if ((status === "pending" || status === "submitted") && submittedAt && !editing) return <Waiting reviewNote={reviewNote} />;
  if (status === "approved") return <p className="px-5 py-16 text-muted">Your dashboard is opening…</p>;
  if (status === "more_info" || status === "expired") return <RequestedDocuments userId={userId} reviewNote={reviewNote} />;

  function patch(next: PartnerApplication) {
    setForm(next);
    setMessage("");
  }

  async function save(next = form) {
    if (!next) return { ok: false as const, message: "The application is still loading." };
    return savePartnerApplication(userId, next);
  }

  async function go(nextStep: number) {
    const problem = validateStep(current.id, form!);
    if (nextStep > step && problem) {
      setMessage(problem);
      return;
    }
    setPending(true);
    const saved = await save();
    setPending(false);
    if (!saved.ok) {
      setMessage(saved.message);
      return;
    }
    setStep(nextStep);
    setMessage("");
  }

  async function submit() {
    const problem = steps.map((item) => validateStep(item.id, form!)).find(Boolean);
    if (problem) {
      setMessage(problem);
      return;
    }
    setPending(true);
    const saved = await save();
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
    setSubmittedAt(new Date().toISOString());
    setEditing(false);
    setMessage(result.message);
  }

  async function choose(kind: string, file: File | undefined, apply: (uploaded: PartnerFile) => PartnerApplication) {
    if (!file) return;
    setPending(true);
    const uploaded = await uploadPartnerFile(userId, kind, file);
    setPending(false);
    if (!uploaded.ok) {
      setMessage(uploaded.message);
      return;
    }
    const next = apply(uploaded.file);
    patch(next);
    if (uploaded.previewUrl) setPreviews((currentPreviews) => ({ ...currentPreviews, [uploaded.file.path]: uploaded.previewUrl }));
    await save(next);
    setMessage("Document updated.");
  }

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 md:py-12">
      <header>
        <p className="text-sm font-semibold text-primary">Partner verification</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-[-0.045em]">Complete your application</h1>
        <p className="mt-2 text-muted">The partner dashboard stays locked until the Support Team approves this application.</p>
      </header>
      {status === "rejected" || status === "more_info" ? (
        <p className="rounded-2xl bg-accent px-4 py-3 text-sm leading-6">{status === "rejected" ? "The application was not approved." : "More information is needed."} {reviewNote} Update the documents and submit again.</p>
      ) : null}
      <ol className="flex gap-2 overflow-x-auto pb-1">
        {steps.map((item, index) => (
          <li key={item.id}>
            <button type="button" onClick={() => void go(index)} className={`min-h-10 rounded-full px-3 text-sm font-semibold ${index === step ? "bg-primary text-primary-foreground" : "bg-card"}`}>{index + 1}. {item.title}</button>
          </li>
        ))}
      </ol>
      {message ? <p role="status" className="text-sm font-semibold">{message}</p> : null}
      <form onSubmit={(event) => { event.preventDefault(); void (current.id === "review" ? submit() : go(step + 1)); }} className="grid gap-4 rounded-[1.75rem] border border-border bg-surface p-5 sm:p-6">
        {current.id === "personal" ? <Personal form={form} onChange={patch} /> : null}
        {current.id === "identity" ? <Identity form={form} previews={previews} onChange={patch} onFile={choose} /> : null}
        {current.id === "work" ? <RightToWork form={form} previews={previews} onChange={patch} onFile={choose} /> : null}
        {current.id === "bank" ? <Bank form={form} onChange={patch} /> : null}
        {current.id === "ni" ? <Insurance form={form} onChange={patch} /> : null}
        {current.id === "professional" ? <Professional form={form} onChange={patch} /> : null}
        {current.id === "driver" ? <Driver form={form} previews={previews} onChange={patch} onFile={choose} /> : null}
        {current.id === "assistant" ? <Assistant form={form} previews={previews} onChange={patch} onFile={choose} /> : null}
        {current.id === "accommodation" ? <Accommodation form={form} previews={previews} onChange={patch} onFile={choose} /> : null}
        {current.id === "recruitment" ? <Recruitment form={form} onChange={patch} /> : null}
        {current.id === "review" ? <Review form={form} onEdit={(id) => setStep(steps.findIndex((item) => item.id === id))} /> : null}
        <div className="flex flex-wrap gap-3">
          {step > 0 ? <button type="button" onClick={() => setStep((value) => value - 1)} className="min-h-12 rounded-full bg-card px-5 text-sm font-semibold">Back</button> : null}
          <button type="submit" disabled={pending} className="min-h-12 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">{pending ? "Saving…" : current.id === "review" ? "Submit verification" : "Continue"}</button>
        </div>
      </form>
    </div>
  );
}

function Waiting({ reviewNote }: { reviewNote: string }) {
  const marks = [
    ["Account created", true],
    ["Email verified", true],
    ["Verification submitted", true],
    ["Under review", true],
    ["Approved", false],
    ["Dashboard activated", false],
  ];
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-4 py-10">
      <h1 className="text-4xl font-semibold tracking-[-0.045em]">Your application is under review</h1>
      <p className="text-muted">Thank you for applying to become a SettlingIN Partner. Our Support Team is reviewing your documents. The partner dashboard stays locked until the application is approved.</p>
      {reviewNote ? <p className="rounded-2xl bg-card px-4 py-3 text-sm">{reviewNote}</p> : null}
      <ol className="grid gap-3 rounded-[1.75rem] border border-border bg-surface p-5">
        {marks.map(([label, done]) => (
          <li key={String(label)} className="flex items-center gap-3 text-sm font-semibold"><span className={`grid h-7 w-7 place-items-center rounded-full ${done ? "bg-primary text-primary-foreground" : "bg-card"}`}>{done ? "✓" : ""}</span>{label}</li>
        ))}
      </ol>
    </div>
  );
}

function Personal({ form, onChange }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void }) {
  const set = (key: keyof PartnerApplication["personal"], value: string) => onChange({ ...form, personal: { ...form.personal, [key]: value } });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Text label="First name" value={form.personal.firstName} onChange={(value) => set("firstName", value)} />
      <Text label="Other name" value={form.personal.otherName} onChange={(value) => set("otherName", value)} />
      <Text label="Last name" value={form.personal.lastName} onChange={(value) => set("lastName", value)} />
      <Text label="Email" value={form.personal.email} onChange={() => undefined} />
      <Text label="Phone number" value={form.personal.phone} onChange={(value) => set("phone", value)} />
      <label className="grid gap-1 text-sm font-medium">Date of birth<input type="date" className={field} value={form.personal.dateOfBirth} onChange={(event) => set("dateOfBirth", event.target.value)} /></label>
      <Select label="Gender" value={form.personal.gender} options={["Female", "Male", "Non-binary", "Prefer not to say"]} onChange={(value) => set("gender", value)} />
      <Text label="Nationality" value={form.personal.nationality} onChange={(value) => set("nationality", value)} />
      <Text label="Ethnicity" value={form.personal.ethnicity} onChange={(value) => set("ethnicity", value)} />
      <Select label="Marital status (optional)" value={form.personal.maritalStatus} options={["", "Single", "Married", "Civil partnership", "Divorced", "Widowed", "Prefer not to say"]} onChange={(value) => set("maritalStatus", value)} />
      <Text label="Languages spoken" value={form.personal.languages} onChange={(value) => set("languages", value)} />
      <Text label="House number" value={form.personal.houseNumber} onChange={(value) => set("houseNumber", value)} />
      <Text label="Street address" value={form.personal.street} onChange={(value) => set("street", value)} />
      <Text label="City" value={form.personal.city} onChange={(value) => set("city", value)} />
      <Text label="County (optional)" value={form.personal.county} onChange={(value) => set("county", value)} />
      <Text label="Postcode" value={form.personal.postcode} onChange={(value) => set("postcode", value.toUpperCase())} />
      <Text label="Country" value={form.personal.country} onChange={(value) => set("country", value)} />
    </div>
  );
}

function Identity({ form, previews, onChange, onFile }: FileProps & { onChange: (form: PartnerApplication) => void }) {
  const options = identityDocumentOptions(form.identity.country);
  const documentType = options.some(([value]) => value === form.identity.documentType) ? form.identity.documentType : options[0]?.[0] ?? "passport";
  return (
    <div className="grid gap-4">
      <label className="grid gap-1 text-sm font-medium">Country you are from
        <select className={field} value={form.identity.country} onChange={(event) => {
          const country = event.target.value;
          const next = identityDocumentOptions(country);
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
      <p className="text-sm leading-6 text-muted">Then add a selfie with your face clear, in good light, without sunglasses or filters. JPG, PNG, or PDF, up to 10 MB.</p>
      {form.identity.country ? <FileSlot label="Identity document" file={form.identity.document} preview={previewFor(previews, form.identity.document)} onChange={(file) => void onFile("identity-document", file, (uploaded) => ({ ...form, identity: { ...form.identity, documentType, document: uploaded } }))} /> : null}
      <FileSlot label="Profile photo / selfie" file={form.identity.selfie} preview={previewFor(previews, form.identity.selfie)} accept="image/jpeg,image/png,image/webp" onChange={(file) => void onFile("profile-selfie", file, (uploaded) => ({ ...form, identity: { ...form.identity, selfie: uploaded } }))} />
    </div>
  );
}

function RightToWork({ form, previews, onChange, onFile }: FileProps & { onChange: (form: PartnerApplication) => void }) {
  return (
    <div className="grid gap-4">
      <Select label="Evidence" value={form.rightToWork.evidenceType} options={["share_code", "visa", "biometric_residence_permit", "british_passport", "irish_passport", "other"]} onChange={(value) => onChange({ ...form, rightToWork: { ...form.rightToWork, evidenceType: value } })} />
      {form.rightToWork.evidenceType === "share_code" ? <Text label="Share code" value={form.rightToWork.shareCode} onChange={(value) => onChange({ ...form, rightToWork: { ...form.rightToWork, shareCode: value } })} /> : null}
      <FileSlot label="Right-to-work document" file={form.rightToWork.document} preview={previewFor(previews, form.rightToWork.document)} onChange={(file) => void onFile("right-to-work", file, (uploaded) => ({ ...form, rightToWork: { ...form.rightToWork, document: uploaded } }))} />
      <label className="flex items-start gap-2 text-sm leading-6"><input type="checkbox" checked={form.rightToWork.declaration} onChange={(event) => onChange({ ...form, rightToWork: { ...form.rightToWork, declaration: event.target.checked } })} />I confirm that the information and documents in this application are accurate.</label>
    </div>
  );
}

function Bank({ form, onChange }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void }) {
  return (
    <div className="grid gap-3">
      <p className="rounded-2xl bg-card px-4 py-3 text-sm leading-6">Your banking information is encrypted and used only for approved partner payouts.</p>
      <Text label="Bank name" value={form.bank.bankName} onChange={(value) => onChange({ ...form, bank: { ...form.bank, bankName: value } })} />
      <Text label="Account holder name" value={form.bank.accountHolder} onChange={(value) => onChange({ ...form, bank: { ...form.bank, accountHolder: value } })} />
      <Text label="Account number" value={form.bank.accountNumber} onChange={(value) => onChange({ ...form, bank: { ...form.bank, accountNumber: value.replace(/\D/g, "").slice(0, 8) } })} />
      <Text label="Sort code" value={form.bank.sortCode} onChange={(value) => onChange({ ...form, bank: { ...form.bank, sortCode: value.replace(/\D/g, "").slice(0, 6) } })} />
    </div>
  );
}

function Insurance({ form, onChange }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void }) {
  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-muted">Your National Insurance number is used only for verification and payment administration where it applies.</p>
      <Text label="National Insurance number" value={form.nationalInsurance} onChange={(value) => onChange({ ...form, nationalInsurance: value.toUpperCase() })} />
    </div>
  );
}

function Professional({ form, onChange }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void }) {
  const set = (key: keyof PartnerApplication["professional"], value: string) => onChange({ ...form, professional: { ...form.professional, [key]: value } });
  return (
    <div className="grid gap-3">
      <Text label="Years of experience" value={form.professional.years} onChange={(value) => set("years", value)} />
      <Text label="Areas covered" value={form.professional.areas} onChange={(value) => set("areas", value)} />
      <Text label="Cities covered" value={form.professional.cities} onChange={(value) => set("cities", value)} />
      <Text label="Postcodes covered" value={form.professional.postcodes} onChange={(value) => set("postcodes", value)} />
      <label className="grid gap-1 text-sm font-medium">Short professional bio<textarea className={`${field} min-h-28 py-3`} value={form.professional.bio} onChange={(event) => set("bio", event.target.value)} /></label>
      <fieldset className="grid gap-2"><legend className="text-sm font-medium">Working days</legend><div className="flex flex-wrap gap-2">{days.map((day) => <label key={day} className="flex items-center gap-2 rounded-full bg-card px-3 py-2 text-sm"><input type="checkbox" checked={form.professional.days.includes(day)} onChange={(event) => onChange({ ...form, professional: { ...form.professional, days: event.target.checked ? [...form.professional.days, day] : form.professional.days.filter((item) => item !== day) } })} />{day}</label>)}</div></fieldset>
      <Text label="Working hours" value={form.professional.hours} onChange={(value) => set("hours", value)} />
      <Text label="Emergency contact name" value={form.professional.emergencyName} onChange={(value) => set("emergencyName", value)} />
      <Text label="Emergency contact phone" value={form.professional.emergencyPhone} onChange={(value) => set("emergencyPhone", value)} />
      <Text label="Website (optional)" value={form.professional.website} onChange={(value) => set("website", value)} />
      <Text label="LinkedIn (optional)" value={form.professional.linkedin} onChange={(value) => set("linkedin", value)} />
      <Text label="Company name (optional)" value={form.professional.companyName} onChange={(value) => set("companyName", value)} />
      <Text label="Business registration number (optional)" value={form.professional.companyNumber} onChange={(value) => set("companyNumber", value)} />
    </div>
  );
}

function Driver({ form, previews, onChange, onFile }: FileProps & { onChange: (form: PartnerApplication) => void }) {
  const full = form.category === "airport_driver";
  const photo = (slot: string, label: string) => (
    <FileSlot key={slot} label={label} file={form.driver.photos[slot]} preview={previewFor(previews, form.driver.photos[slot])} accept="image/jpeg,image/png,image/webp" onChange={(file) => void onFile(`vehicle-${slot}`, file, (uploaded) => ({ ...form, driver: { ...form.driver, photos: { ...form.driver.photos, [slot]: uploaded } } }))} />
  );
  return (
    <div className="grid gap-4">
      <FileSlot label="Driving licence, front" file={form.driver.licenceFront} preview={previewFor(previews, form.driver.licenceFront)} onChange={(file) => void onFile("licence-front", file, (uploaded) => ({ ...form, driver: { ...form.driver, licenceFront: uploaded } }))} />
      <FileSlot label="Driving licence, back" file={form.driver.licenceBack} preview={previewFor(previews, form.driver.licenceBack)} onChange={(file) => void onFile("licence-back", file, (uploaded) => ({ ...form, driver: { ...form.driver, licenceBack: uploaded } }))} />
      {full ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <Text label="Vehicle make" value={form.driver.make} onChange={(value) => onChange({ ...form, driver: { ...form.driver, make: value } })} />
            <Text label="Vehicle model" value={form.driver.model} onChange={(value) => onChange({ ...form, driver: { ...form.driver, model: value } })} />
            <Text label="Vehicle year" value={form.driver.year} onChange={(value) => onChange({ ...form, driver: { ...form.driver, year: value } })} />
            <Text label="Vehicle colour" value={form.driver.colour} onChange={(value) => onChange({ ...form, driver: { ...form.driver, colour: value } })} />
            <Text label="Registration plate" value={form.driver.plate} onChange={(value) => onChange({ ...form, driver: { ...form.driver, plate: value.toUpperCase() } })} />
            <Text label="Passenger seats" value={form.driver.seats} onChange={(value) => onChange({ ...form, driver: { ...form.driver, seats: value } })} />
            <Text label="Luggage capacity" value={form.driver.luggage} onChange={(value) => onChange({ ...form, driver: { ...form.driver, luggage: value } })} />
          </div>
          {photo("front", "Front view")}
          {photo("rear", "Rear view")}
          {photo("left", "Left side")}
          {photo("right", "Right side")}
          {photo("interior", "Interior")}
          {photo("boot", "Boot / luggage space")}
          <FileSlot label="Vehicle insurance certificate" file={form.driver.insurance} preview={previewFor(previews, form.driver.insurance)} onChange={(file) => void onFile("vehicle-insurance", file, (uploaded) => ({ ...form, driver: { ...form.driver, insurance: uploaded } }))} />
          <FileSlot label="MOT certificate, where it applies" file={form.driver.mot} preview={previewFor(previews, form.driver.mot)} onChange={(file) => void onFile("vehicle-mot", file, (uploaded) => ({ ...form, driver: { ...form.driver, mot: uploaded } }))} />
          <FileSlot label="V5C, if it applies" file={form.driver.v5c} preview={previewFor(previews, form.driver.v5c)} onChange={(file) => void onFile("vehicle-v5c", file, (uploaded) => ({ ...form, driver: { ...form.driver, v5c: uploaded } }))} />
          <FileSlot label="Private hire licence, only if the law requires it" file={form.driver.privateHire} preview={previewFor(previews, form.driver.privateHire)} onChange={(file) => void onFile("private-hire", file, (uploaded) => ({ ...form, driver: { ...form.driver, privateHire: uploaded } }))} />
        </>
      ) : null}
    </div>
  );
}

function Assistant({ form, previews, onChange, onFile }: FileProps & { onChange: (form: PartnerApplication) => void }) {
  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-muted">A DBS certificate is recommended when the work involves close personal support.</p>
      <Text label="Skills" value={form.assistant.skills} onChange={(value) => onChange({ ...form, assistant: { ...form.assistant, skills: value } })} />
      <Text label="Availability" value={form.assistant.availability} onChange={(value) => onChange({ ...form, assistant: { ...form.assistant, availability: value } })} />
      <FileSlot label="DBS certificate (recommended)" file={form.assistant.dbs} preview={previewFor(previews, form.assistant.dbs)} onChange={(file) => void onFile("dbs", file, (uploaded) => ({ ...form, assistant: { ...form.assistant, dbs: uploaded } }))} />
    </div>
  );
}

function Accommodation({ form, previews, onChange, onFile }: FileProps & { onChange: (form: PartnerApplication) => void }) {
  return (
    <div className="grid gap-3">
      <Text label="Business name, if you have one" value={form.accommodation.businessName} onChange={(value) => onChange({ ...form, accommodation: { ...form.accommodation, businessName: value } })} />
      <FileSlot label="Proof of address" file={form.accommodation.proofOfAddress} preview={previewFor(previews, form.accommodation.proofOfAddress)} onChange={(file) => void onFile("proof-of-address", file, (uploaded) => ({ ...form, accommodation: { ...form.accommodation, proofOfAddress: uploaded } }))} />
      <FileSlot label="Company registration, if it applies" file={form.accommodation.companyRegistration} preview={previewFor(previews, form.accommodation.companyRegistration)} onChange={(file) => void onFile("company-registration", file, (uploaded) => ({ ...form, accommodation: { ...form.accommodation, companyRegistration: uploaded } }))} />
    </div>
  );
}

function Recruitment({ form, onChange }: { form: PartnerApplication; onChange: (form: PartnerApplication) => void }) {
  return (
    <div className="grid gap-3">
      <Text label="Company name" value={form.recruitment.companyName} onChange={(value) => onChange({ ...form, recruitment: { ...form.recruitment, companyName: value } })} />
      <Text label="Business registration number, if it applies" value={form.recruitment.registrationNumber} onChange={(value) => onChange({ ...form, recruitment: { ...form.recruitment, registrationNumber: value } })} />
      <Text label="Company address" value={form.recruitment.address} onChange={(value) => onChange({ ...form, recruitment: { ...form.recruitment, address: value } })} />
      <label className="grid gap-1 text-sm font-medium">Recruitment experience<textarea className={`${field} min-h-28 py-3`} value={form.recruitment.experience} onChange={(event) => onChange({ ...form, recruitment: { ...form.recruitment, experience: event.target.value } })} /></label>
    </div>
  );
}

function Review({ form, onEdit }: { form: PartnerApplication; onEdit: (id: string) => void }) {
  const rows = [
    ["Personal", `${form.personal.firstName} ${form.personal.lastName}, ${form.personal.city} ${form.personal.postcode}`, "personal"],
    ["Category", categoryLabel(form.category), ""],
    ["Identity", form.identity.country ? `${form.identity.country} · ${form.identity.document?.fileName || "Missing"}` : "Missing", "identity"],
    ["Right to work", form.rightToWork.document?.fileName || form.rightToWork.shareCode || "Missing", "work"],
    ["Bank", form.bank.bankName ? `${form.bank.bankName}, account ending ${form.bank.accountNumber.slice(-4)}` : "Missing", "bank"],
    ["National Insurance", form.nationalInsurance || "Missing", "ni"],
    ["Coverage", `${form.professional.cities} · ${form.professional.areas}`, "professional"],
  ];
  return (
    <div className="grid gap-3">
      <p className="text-sm leading-6 text-muted">Check every section. You can go back and change it before you submit.</p>
      {rows.map(([label, value, id]) => (
        <div key={label} className="flex items-start justify-between gap-3 rounded-2xl border border-border px-4 py-3">
          <div><p className="text-sm font-semibold">{label}</p><p className="text-sm text-muted">{value}</p></div>
          {id ? <button type="button" onClick={() => onEdit(id)} className="text-sm font-semibold text-primary">Edit</button> : null}
        </div>
      ))}
    </div>
  );
}

type FileProps = {
  form: PartnerApplication;
  previews: Record<string, string>;
  onFile: (kind: string, file: File | undefined, apply: (uploaded: PartnerFile) => PartnerApplication) => Promise<void>;
};

function FileSlot({ label, file, preview, accept = "image/jpeg,image/png,image/webp,application/pdf", onChange }: { label: string; file: PartnerFile | null | undefined; preview?: string; accept?: string; onChange: (file: File | undefined) => void }) {
  return (
    <label className="grid gap-2 rounded-2xl border border-border bg-background p-4 text-sm font-medium">
      {label}
      {preview ? <img src={preview} alt="" className="h-28 w-40 rounded-xl object-cover" /> : null}
      <span className="font-normal text-muted">{file?.fileName || "Nothing uploaded yet."}</span>
      <input type="file" accept={accept} onChange={(event) => onChange(event.target.files?.[0])} />
    </label>
  );
}

function Text({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="grid gap-1 text-sm font-medium">{label}<input className={field} value={value} onChange={(event) => onChange(event.target.value)} readOnly={label === "Email"} /></label>;
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <label className="grid gap-1 text-sm font-medium">{label}
      <select className={field} value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Choose</option>
        {options.filter(Boolean).map((option) => <option key={option} value={option}>{option.replaceAll("_", " ")}</option>)}
      </select>
    </label>
  );
}

function previewFor(previews: Record<string, string>, file: PartnerFile | null | undefined) {
  if (!file || file.fileName.toLowerCase().endsWith(".pdf")) return "";
  return previews[file.path] ?? "";
}
