"use client";

import { useEffect, useState } from "react";
import { OfferCard } from "@/components/accommodation/offer-card";
import { emptyOffer, formatPounds, type StayOption } from "@/lib/accommodation/workflow";
import { getSupabase } from "@/lib/supabase/browser";

const steps = ["Basics", "Pricing", "Stay", "Amenities", "Gallery", "Area", "Rules", "Terms", "Notes"];
const propertyTypes = ["Apartment", "Studio", "Shared House", "House", "Hotel", "Room", "Student hall"];
const presetAmenities = ["Wi-Fi", "Parking", "Air Conditioning", "Heating", "Washing Machine", "Kitchen", "TV", "Workspace", "Gym", "Swimming Pool", "Security", "Elevator", "Furnished", "Balcony"];

export function OfferBuilder({ initial, city, onClose, onSave }: {
  initial?: StayOption | null;
  city: string;
  onClose: () => void;
  onSave: (offer: StayOption) => Promise<void>;
}) {
  const [step, setStep] = useState(0);
  const [offer, setOffer] = useState<StayOption>(() => emptyOffer(initial ?? { location: city, country: "" }));
  const [uploading, setUploading] = useState("");
  const [customAmenity, setCustomAmenity] = useState("");
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  const [savedAt, setSavedAt] = useState("");

  useEffect(() => {
    if (!offer.name.trim()) return;
    const timer = window.setTimeout(() => {
      void save(false, true);
    }, 1500);
    return () => window.clearTimeout(timer);
    // Autosave the draft while the form is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offer]);

  function patch(next: Partial<StayOption>) {
    setOffer((current) => ({ ...current, ...next }));
  }

  function validate() {
    if (!offer.name.trim()) return "Add a property name.";
    if (!offer.propertyType) return "Choose a property type.";
    if (!offer.description.trim()) return "Add a description.";
    if (!offer.address.trim() || !offer.location.trim()) return "Add the address and city.";
    if (offer.pricePence <= 0) return "Add the price.";
    if (offer.images.length === 0 && offer.videos.length === 0 && !offer.videoUrl && !offer.listingUrl) return "Upload media or add a property listing link.";
    return "";
  }

  async function save(publish: boolean, silent = false) {
    if (publish) {
      const problem = validate();
      if (problem) {
        setError(problem);
        return;
      }
    }
    setSaving(publish ? "publish" : "draft");
    setError("");
    const next = { ...offer, published: publish ? true : silent ? offer.published : false, amenities: offer.amenityList.join(", "), wifi: offer.amenityList.includes("Wi-Fi"), parking: offer.amenityList.includes("Parking"), furnished: offer.amenityList.includes("Furnished") ? "Furnished" : offer.furnished };
    try {
      await onSave(next);
      if (!silent) setOffer(next);
      setSavedAt(new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" }));
      if (publish) onClose();
    } catch (reason) {
      if (!silent) setError(reason instanceof Error ? reason.message : "The offer could not be saved.");
    } finally {
      setSaving("");
    }
  }

  async function takeFiles(list: FileList | null) {
    if (!list?.length) return;
    setError("");
    for (const file of Array.from(list)) {
      try {
        await upload(file);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "The file could not be uploaded.");
      }
    }
  }

  async function upload(file: File) {
    const kind = file.type.startsWith("video") || /\.(mp4|webm|mov)$/i.test(file.name) ? "video" : file.type.startsWith("image") || /\.(jpe?g|png|webp|gif)$/i.test(file.name) ? "image" : "";
    if (!kind) throw new Error("Choose an image or a video.");
    if (kind === "image" && file.size > 10 * 1024 * 1024) throw new Error("Pictures must be 10 MB or smaller.");
    if (kind === "video" && file.size > 25 * 1024 * 1024) throw new Error("Videos must be 25 MB or smaller.");
    setUploading(file.name);
    try {
      const url = await sendMedia(file);
      if (kind === "image") {
        setOffer((current) => ({ ...current, images: [...current.images, url].slice(0, 12), coverImage: current.coverImage || url }));
      } else {
        setOffer((current) => ({ ...current, videos: [...current.videos, url].slice(0, 4) }));
      }
    } finally {
      setUploading("");
    }
  }

  function moveImage(index: number, direction: -1 | 1) {
    setOffer((current) => {
      const images = [...current.images];
      const target = index + direction;
      if (target < 0 || target >= images.length) return current;
      const [item] = images.splice(index, 1);
      images.splice(target, 0, item);
      return { ...current, images };
    });
  }

  const total = offer.pricePence + (offer.additionalFeesPence || 0);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#102443]/50 p-4">
      <div className="mx-auto grid max-w-5xl gap-4 rounded-3xl bg-surface p-4 lg:grid-cols-[12rem_1fr]">
        <aside className="grid content-start gap-1">
          <h2 className="px-2 text-sm font-semibold">Create Accommodation Offer</h2>
          {steps.map((label, index) => (
            <button key={label} type="button" onClick={() => setStep(index)} className={`rounded-xl px-3 py-2 text-left text-sm ${step === index ? "bg-primary text-primary-foreground" : "hover:bg-card"}`}>{index + 1}. {label}</button>
          ))}
          <p className="px-2 text-xs text-muted">{savedAt ? `Draft saved ${savedAt}` : "Drafts save automatically."}</p>
        </aside>
        <div className="grid gap-4">
          <header className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-semibold">{steps[step]}</h3>
            <button type="button" onClick={onClose} className="text-sm font-semibold">Close</button>
          </header>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          {step === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Property name" value={offer.name} onChange={(name) => patch({ name })} />
              <label className="text-sm font-semibold">Property type
                <select value={offer.propertyType} onChange={(event) => patch({ propertyType: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal">
                  <option value="">Choose</option>
                  {propertyTypes.map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold sm:col-span-2">Description
                <textarea value={offer.description} onChange={(event) => patch({ description: event.target.value })} className="mt-1 min-h-28 w-full rounded-xl border border-border bg-background px-3 py-2 font-normal" placeholder="Use **bold** for emphasis" />
              </label>
              <Field label="Full address" value={offer.address} onChange={(address) => patch({ address })} />
              <Field label="City" value={offer.location} onChange={(location) => patch({ location })} />
              {city ? <p className="-mt-2 text-xs text-muted sm:col-span-2">City is filled from the member's request. Address, postal code, and map stay blank until you add them.</p> : null}
              <Field label="Country" value={offer.country} onChange={(country) => patch({ country })} />
              <Field label="Postal code" value={offer.postalCode} onChange={(postalCode) => patch({ postalCode })} />
              <Field label="Google Maps location (optional)" value={offer.mapUrl} onChange={(mapUrl) => patch({ mapUrl })} />
            </div>
          ) : null}
          {step === 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Money label="Total price" value={offer.pricePence} onChange={(pricePence) => patch({ pricePence })} />
              <Money label="Deposit amount (optional)" value={offer.depositPence} onChange={(depositPence) => patch({ depositPence })} />
              <label className="text-sm font-semibold">Monthly or total cost
                <select value={offer.priceKind} onChange={(event) => patch({ priceKind: event.target.value === "total" ? "total" : "monthly" })} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal">
                  <option value="monthly">Monthly</option>
                  <option value="total">Total</option>
                </select>
              </label>
              <Field label="Currency" value={offer.currency} onChange={(currency) => patch({ currency: currency.toUpperCase() })} />
              <Money label="Additional fees (optional)" value={offer.additionalFeesPence} onChange={(additionalFeesPence) => patch({ additionalFeesPence })} />
              <p className="self-end text-sm font-semibold">Total due {formatPounds(total)}{offer.priceKind === "monthly" ? " per month" : ""}. The deposit is shown separately.</p>
            </div>
          ) : null}
          {step === 2 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold">Check-in date
                <input type="date" value={offer.checkIn} onChange={(event) => patch({ checkIn: event.target.value })} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal" />
              </label>
              <Field label="Bedrooms" value={offer.bedrooms} onChange={(bedrooms) => patch({ bedrooms })} />
              <Field label="Bathrooms" value={offer.bathrooms} onChange={(bathrooms) => patch({ bathrooms })} />
              <Field label="Beds" value={offer.beds} onChange={(beds) => patch({ beds })} />
            </div>
          ) : null}
          {step === 3 ? (
            <div className="grid gap-3">
              <div className="flex flex-wrap gap-2">
                {presetAmenities.map((item) => {
                  const on = offer.amenityList.includes(item);
                  return <button key={item} type="button" onClick={() => patch({ amenityList: on ? offer.amenityList.filter((entry) => entry !== item) : [...offer.amenityList, item] })} className={`rounded-full border px-3 py-2 text-sm font-semibold ${on ? "border-primary bg-lavender text-primary" : "border-border"}`}>{item}</button>;
                })}
              </div>
              <div className="flex gap-2">
                <input value={customAmenity} onChange={(event) => setCustomAmenity(event.target.value)} placeholder="Custom amenity" className="h-11 flex-1 rounded-xl border border-border bg-background px-3 text-sm" />
                <button type="button" className="h-11 rounded-xl border border-border px-4 text-sm font-semibold" onClick={() => { const value = customAmenity.trim(); if (!value || offer.amenityList.includes(value)) return; patch({ amenityList: [...offer.amenityList, value] }); setCustomAmenity(""); }}>Add</button>
              </div>
            </div>
          ) : null}
          {step === 4 ? (
            <div className="grid gap-4">
              <label onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); void takeFiles(event.dataTransfer.files); }} className="grid min-h-36 place-items-center rounded-2xl border border-dashed border-border bg-background p-6 text-center text-sm">
                Drop pictures or a video here, or choose files
                <span className="mt-1 block text-xs text-muted">Pictures up to 10 MB. Videos up to 25 MB.</span>
                <input type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" className="mt-3" onChange={(event) => { void takeFiles(event.target.files); event.target.value = ""; }} />
                {uploading ? <span className="mt-2 block text-xs font-semibold">Uploading {uploading}…</span> : null}
              </label>
              <div className="grid gap-2 sm:grid-cols-3">
                {offer.images.map((url, index) => (
                  <div key={url} className="rounded-xl border border-border p-2" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", String(index))} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { const from = Number(event.dataTransfer.getData("text/plain")); if (Number.isNaN(from)) return; const images = [...offer.images]; const [item] = images.splice(from, 1); images.splice(index, 0, item); patch({ images }); }}>
                    <img src={url} alt="" className="h-28 w-full rounded-lg object-cover" />
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                      <button type="button" onClick={() => patch({ coverImage: url })}>{offer.coverImage === url ? "Cover" : "Set cover"}</button>
                      <button type="button" onClick={() => moveImage(index, -1)}>Earlier</button>
                      <button type="button" onClick={() => moveImage(index, 1)}>Later</button>
                      <button type="button" onClick={() => patch({ images: offer.images.filter((item) => item !== url), coverImage: offer.coverImage === url ? "" : offer.coverImage })}>Remove</button>
                    </div>
                  </div>
                ))}
              </div>
              {offer.videos.map((url) => (
                <div key={url} className="flex items-center gap-3">
                  <video src={url} className="h-20 w-32 rounded-lg bg-black" />
                  <button type="button" className="text-sm font-semibold" onClick={() => patch({ videos: offer.videos.filter((item) => item !== url) })}>Remove video</button>
                </div>
              ))}
              <Field label="Property listing URL" value={offer.listingUrl} onChange={(listingUrl) => patch({ listingUrl })} />
              <p className="text-xs text-muted">Upload media, add an Airbnb, Booking.com, Rightmove, Zoopla, or agency link, or use both.</p>
            </div>
          ) : null}
          {step === 5 ? (
            <div className="grid gap-3">
              <Area label="Nearby attractions" value={offer.nearbyAttractions} onChange={(nearbyAttractions) => patch({ nearbyAttractions })} />
              <Area label="Nearby public transport" value={offer.nearbyTransport} onChange={(nearbyTransport) => patch({ nearbyTransport })} />
              <Field label="Distance to city centre" value={offer.distance} onChange={(distance) => patch({ distance })} />
              <Area label="Nearby schools" value={offer.nearbySchools} onChange={(nearbySchools) => patch({ nearbySchools })} />
              <Area label="Nearby hospitals" value={offer.nearbyHospitals} onChange={(nearbyHospitals) => patch({ nearbyHospitals })} />
              <Area label="Nearby shops" value={offer.nearbyShops} onChange={(nearbyShops) => patch({ nearbyShops })} />
            </div>
          ) : null}
          {step === 6 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Smoking policy" value={offer.smoking} onChange={(smoking) => patch({ smoking })} />
              <Field label="Pet policy" value={offer.petsPolicy} onChange={(petsPolicy) => patch({ petsPolicy })} />
              <Field label="Visitor policy" value={offer.visitors} onChange={(visitors) => patch({ visitors })} />
              <Field label="Quiet hours" value={offer.quietHours} onChange={(quietHours) => patch({ quietHours })} />
              <Area label="Check-in rules" value={offer.checkInRules} onChange={(checkInRules) => patch({ checkInRules })} />
              <Area label="Check-out rules" value={offer.checkOutRules} onChange={(checkOutRules) => patch({ checkOutRules })} />
            </div>
          ) : null}
          {step === 7 ? (
            <div className="grid gap-3">
              <Area label="Cancellation policy" value={offer.cancellation} onChange={(cancellation) => patch({ cancellation })} />
              <Area label="Refund policy" value={offer.refund} onChange={(refund) => patch({ refund })} />
              <Area label="Damage policy" value={offer.damage} onChange={(damage) => patch({ damage })} />
              <Area label="Booking conditions" value={offer.paymentTerms} onChange={(paymentTerms) => patch({ paymentTerms })} />
              <Area label="Additional terms" value={offer.terms} onChange={(terms) => patch({ terms })} />
              <Field label="Or a link to the terms" value={offer.termsUrl} onChange={(termsUrl) => patch({ termsUrl })} />
            </div>
          ) : null}
          {step === 8 ? (
            <label className="text-sm font-semibold">Internal notes
              <textarea value={offer.staffNotes} onChange={(event) => patch({ staffNotes: event.target.value })} className="mt-1 min-h-32 w-full rounded-xl border border-border bg-background px-3 py-2 font-normal" placeholder="Only the support team can see this." />
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setStep((value) => Math.max(0, value - 1))}>Back</button>
            <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setStep((value) => Math.min(steps.length - 1, value + 1))}>Next</button>
            <button type="button" disabled={saving === "draft"} className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => void save(false)}>{saving === "draft" ? "Saving…" : "Save as draft"}</button>
            <button type="button" className="h-10 rounded-full border border-border px-4 text-sm font-semibold" onClick={() => setPreview(true)}>Preview user view</button>
            <button type="button" disabled={saving === "publish"} className="h-10 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => void save(true)}>{saving === "publish" ? "Publishing…" : "Publish accommodation offer"}</button>
          </div>
        </div>
      </div>
      {preview ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#102443]/50 p-4">
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 flex justify-end"><button type="button" className="rounded-full bg-white px-4 py-2 text-sm font-semibold" onClick={() => setPreview(false)}>Close preview</button></div>
            <OfferCard offer={{ ...offer, totalPence: total }} preview />
          </div>
        </div>
      ) : null}
    </div>
  );
}

async function sendMedia(file: File) {
  const supabase = getSupabase();
  const response = await fetch("/api/accommodation/support", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "sign_upload", name: file.name, type: file.type, size: file.size }),
  });
  const signed = (await response.json().catch(() => null)) as { path?: string; token?: string; url?: string; message?: string } | null;
  if (response.ok && signed?.path && signed.token && signed.url && supabase) {
    const saved = await supabase.storage.from("accommodation-media").uploadToSignedUrl(signed.path, signed.token, file, { contentType: file.type || undefined });
    if (!saved.error) return signed.url;
  }
  if (supabase) {
    const path = `${Date.now()}-${file.name.replace(/[^a-z0-9.]+/gi, "-").slice(-48)}`;
    const direct = await supabase.storage.from("accommodation-media").upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (!direct.error) return supabase.storage.from("accommodation-media").getPublicUrl(direct.data.path).data.publicUrl;
  }
  if (file.size <= 4 * 1024 * 1024) {
    const form = new FormData();
    form.set("file", file);
    const fallback = await fetch("/api/accommodation/support", { method: "POST", body: form });
    const body = (await fallback.json().catch(() => null)) as { url?: string; message?: string } | null;
    if (fallback.ok && body?.url) return body.url;
    throw new Error(body?.message || signed?.message || "The file could not be uploaded.");
  }
  throw new Error(signed?.message || "The file could not be uploaded.");
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm font-semibold">{label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal" />
    </label>
  );
}

function Area({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="text-sm font-semibold">{label}
      <textarea value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 min-h-20 w-full rounded-xl border border-border bg-background px-3 py-2 font-normal" />
    </label>
  );
}

function Money({ label, value, onChange }: { label: string; value: number; onChange: (pence: number) => void }) {
  return (
    <label className="text-sm font-semibold">{label}
      <input value={value ? (value / 100).toString() : ""} inputMode="decimal" onChange={(event) => onChange(Math.round(Number(event.target.value || 0) * 100))} className="mt-1 h-11 w-full rounded-xl border border-border bg-background px-3 font-normal" />
    </label>
  );
}
