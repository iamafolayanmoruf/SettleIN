"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FieldLabel, textFieldClass } from "@/components/auth/fields";
import { Button } from "@/components/ui/button";
import {
  itDeviceBrands,
  itDeviceTypes,
  itSupportFileAllowed,
  itSupportGroups,
  itSupportMethods,
  itSupportMinDescription,
} from "@/lib/it-support/catalog";

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function ItSupportRequestForm() {
  const router = useRouter();
  const [deviceType, setDeviceType] = useState("");
  const [deviceBrand, setDeviceBrand] = useState("");
  const [deviceModel, setDeviceModel] = useState("");
  const [operatingSystem, setOperatingSystem] = useState("");
  const [deviceAge, setDeviceAge] = useState("");
  const [supportTypes, setSupportTypes] = useState<string[]>([]);
  const [softwareItems, setSoftwareItems] = useState<string[]>([]);
  const [softwareOther, setSoftwareOther] = useState("");
  const [trainingItems, setTrainingItems] = useState<string[]>([]);
  const [otherIssue, setOtherIssue] = useState("");
  const [description, setDescription] = useState("");
  const [supportMethod, setSupportMethod] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (description.trim().length < itSupportMinDescription) {
      setError("Describe exactly how we can help you in at least 100 characters.");
      return;
    }
    if (files.some((file) => !itSupportFileAllowed(file.name, file.size))) {
      setError("Each file must be a JPG, PNG, PDF, DOCX, or MP4 and no larger than 25 MB.");
      return;
    }
    setPending(true);
    const created = await fetch("/api/it-support/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceType, deviceBrand, deviceModel, operatingSystem, deviceAge, supportTypes, softwareItems, softwareOther, trainingItems, otherIssue, description, supportMethod }),
    });
    const createdBody = (await created.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (created.status === 401) {
      setPending(false);
      setError("Sign in to submit this request.");
      return;
    }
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
    router.push(`/remote-it-support/pay/${createdBody.id}`);
  }

  return (
    <form id="request" onSubmit={onSubmit} className="mx-auto grid w-full min-w-0 max-w-3xl gap-8 overflow-x-hidden px-5 py-12 md:px-8">
      <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 1 – Select Device</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {itDeviceTypes.map((item) => (
            <label key={item} className="flex items-center gap-2 rounded-2xl border border-border px-3 py-2 text-sm">
              <input type="radio" name="device" checked={deviceType === item} onChange={() => setDeviceType(item)} required />
              {item}
            </label>
          ))}
        </div>
      </section>
      <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 2 – Device Information</h2>
        <FieldLabel htmlFor="device-brand">Device Brand</FieldLabel>
        <select id="device-brand" value={deviceBrand} onChange={(event) => setDeviceBrand(event.target.value)} className={textFieldClass("idle")} required>
          <option value="">Choose a brand</option>
          {itDeviceBrands.map((item) => <option key={item}>{item}</option>)}
        </select>
        <FieldLabel htmlFor="device-model">Device Model</FieldLabel>
        <input id="device-model" value={deviceModel} onChange={(event) => setDeviceModel(event.target.value)} className={textFieldClass("idle")} required />
        <FieldLabel htmlFor="operating-system">Operating System</FieldLabel>
        <input id="operating-system" value={operatingSystem} onChange={(event) => setOperatingSystem(event.target.value)} className={textFieldClass("idle")} required />
        <FieldLabel htmlFor="device-age">Device Age</FieldLabel>
        <input id="device-age" value={deviceAge} onChange={(event) => setDeviceAge(event.target.value)} placeholder="For example, 2 years" className={textFieldClass("idle")} required />
      </section>
      <section className="grid min-w-0 gap-5 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 3 – Type of Support Required</h2>
        <p className="text-sm text-muted">Choose one or more services.</p>
        {itSupportGroups.map((group) => (
          <div key={group.id} className="grid gap-2">
            <h3 className="font-semibold">{group.label}</h3>
            {group.id === "other" ? (
              <textarea value={otherIssue} onChange={(event) => setOtherIssue(event.target.value)} rows={4} placeholder="Describe any other technical issue" className="rounded-2xl border border-border bg-background px-4 py-3 text-sm" />
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {group.options.map((option) => {
                  const selected = group.id === "software" ? softwareItems : group.id === "training" ? trainingItems : supportTypes;
                  const setSelected = group.id === "software" ? setSoftwareItems : group.id === "training" ? setTrainingItems : setSupportTypes;
                  return (
                    <label key={`${group.id}-${option}`} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selected.includes(option)} onChange={() => setSelected(toggle(selected, option))} />
                      {option}
                    </label>
                  );
                })}
              </div>
            )}
            {group.id === "software" && softwareItems.includes("Other Software (Please Specify)") ? (
              <input value={softwareOther} onChange={(event) => setSoftwareOther(event.target.value)} placeholder="Other Software (Please Specify)" className={textFieldClass("idle")} required />
            ) : null}
          </div>
        ))}
      </section>
      <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 4 – Detailed Description</h2>
        <FieldLabel htmlFor="description">Describe exactly how we can help you</FieldLabel>
        <textarea id="description" value={description} onChange={(event) => setDescription(event.target.value)} rows={6} minLength={itSupportMinDescription} required placeholder="Please explain your issue in as much detail as possible. Include any error messages, what you've already tried, and the outcome you're expecting. The more information you provide, the better we can assist you." className="rounded-2xl border border-border bg-background px-4 py-3 text-sm" />
        <p className="text-sm text-muted">{description.trim().length} / 100 characters minimum</p>
      </section>
      <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 5 – Upload Files</h2>
        <p className="text-sm text-muted">Screenshots, photos, error messages, documents, or videos. JPG, PNG, PDF, DOCX, or MP4. Maximum 25MB per file.</p>
        <input type="file" multiple accept=".jpg,.jpeg,.png,.pdf,.docx,.mp4" onChange={(event) => setFiles(Array.from(event.target.files ?? []))} className="block w-full max-w-full text-sm" />
        {files.length ? <p className="text-sm">{files.map((file) => file.name).join(", ")}</p> : null}
      </section>
      <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 6 – Preferred Support Method</h2>
        <div className="grid gap-2">
          {itSupportMethods.map((item) => (
            <label key={item} className="flex items-center gap-2 text-sm">
              <input type="radio" name="method" checked={supportMethod === item} onChange={() => setSupportMethod(item)} required />
              {item}
            </label>
          ))}
        </div>
      </section>
      <section className="grid min-w-0 gap-4 rounded-[1.75rem] border border-border bg-surface p-6">
        <h2 className="text-xl font-semibold">Step 7 – Submit Request</h2>
        <p className="text-sm leading-6">Submitting saves the request, creates a Support Request ID, and sets the status to Awaiting Payment. The £20.00 fee is paid on the next page.</p>
        {error ? <p className="text-sm text-danger">{error} {error.startsWith("Sign in") ? <Link href="/login?next=/remote-it-support" className="font-semibold text-primary">Sign in</Link> : null}</p> : null}
        <Button type="submit" disabled={pending}>{pending ? "Saving request…" : "Submit Request"}</Button>
      </section>
    </form>
  );
}

async function uploadSource(requestId: string, file: File) {
  const started = await fetch("/api/it-support/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requestId, fileName: file.name, fileSize: file.size }),
  });
  const body = (await started.json().catch(() => null)) as { signedUrl?: string; path?: string; message?: string } | null;
  if (!started.ok || !body?.signedUrl || !body.path) return { ok: false as const, message: body?.message || "The file could not be uploaded." };
  const put = await fetch(body.signedUrl, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
  if (!put.ok) return { ok: false as const, message: "The file upload did not finish." };
  const recorded = await fetch("/api/it-support/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "record", requestId, path: body.path, fileName: file.name, fileSize: file.size }),
  });
  const recordedBody = (await recorded.json().catch(() => null)) as { message?: string } | null;
  if (!recorded.ok) return { ok: false as const, message: recordedBody?.message || "The file could not be saved." };
  return { ok: true as const, message: "" };
}
