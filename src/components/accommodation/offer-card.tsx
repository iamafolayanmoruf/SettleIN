"use client";

import { useState } from "react";
import { formatPounds, type StayOption } from "@/lib/accommodation/workflow";

export type OfferView = StayOption & { totalPence?: number };

export function OfferCard({ offer, preview = false, onAccept, onDecline, pending = "" }: {
  offer: OfferView;
  preview?: boolean;
  onAccept?: (agreed: boolean) => void;
  onDecline?: (reason: string) => void;
  pending?: string;
}) {
  const [agreed, setAgreed] = useState(false);
  const [reason, setReason] = useState("Price too high");
  const pictures = orderedImages(offer);
  const terms = [offer.cancellation, offer.refund, offer.damage, offer.paymentTerms, offer.terms].filter(Boolean);
  const needsTerms = terms.length > 0 || Boolean(offer.termsUrl);
  const amount = formatMoney(offer.currency, offer.totalPence ?? offer.pricePence + (offer.additionalFeesPence || 0));
  const amenities = offer.amenityList?.length ? offer.amenityList : offer.amenities ? offer.amenities.split(",").map((item) => item.trim()).filter(Boolean) : [];

  return (
    <article className="overflow-hidden rounded-2xl border border-[#e6ecf3] bg-white text-[#102443]">
      {pictures.length > 0 ? (
        <div className="grid gap-2 p-3 sm:grid-cols-2">
          {pictures.map((url) => <img key={url} src={url} alt="" className="h-44 w-full rounded-xl object-cover" />)}
        </div>
      ) : null}
      {(offer.videos?.length ? offer.videos : offer.videoUrl ? [offer.videoUrl] : []).map((url) => (
        <video key={url} src={url} controls className="mx-3 mb-3 h-48 w-[calc(100%-1.5rem)] rounded-xl bg-black" />
      ))}
      <div className="grid gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-wide text-[#6d7f96]">{offer.propertyType || "Accommodation"}</p>
            <h3 className="text-xl font-bold">{offer.name || "Untitled place"}</h3>
            <p className="mt-1 text-sm text-[#6d7f96]">{[offer.address, offer.location, offer.postalCode, offer.country].filter(Boolean).join(", ") || "Address not provided yet"}</p>
          </div>
          <p className="text-right">
            <span className="block text-2xl font-bold">{amount}</span>
            <span className="text-xs text-[#6d7f96]">{offer.priceKind === "total" ? "Total cost" : "Monthly"}</span>
          </p>
        </div>
        {offer.description ? <Rich text={offer.description} /> : <p className="text-sm text-[#6d7f96]">No description yet.</p>}
        <dl className="grid gap-1 text-sm sm:grid-cols-2">
          <Fact label="Check-in" value={offer.checkIn} />
          <Fact label="Bedrooms" value={offer.bedrooms} />
          <Fact label="Bathrooms" value={offer.bathrooms} />
          <Fact label="Beds" value={offer.beds} />
          <Fact label="Deposit" value={offer.depositPence ? formatMoney(offer.currency, offer.depositPence) : ""} />
          <Fact label="Additional fees" value={offer.additionalFeesPence ? formatMoney(offer.currency, offer.additionalFeesPence) : ""} />
          <Fact label="Bills" value={offer.bills} />
          <Fact label="Furnished" value={offer.furnished} />
          <Fact label="Distance to city centre" value={offer.distance} />
        </dl>
        {amenities.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {amenities.map((item) => <li key={item} className="rounded-full bg-[#eaf2ff] px-3 py-1 text-xs font-semibold text-[#2463eb]">{item}</li>)}
          </ul>
        ) : null}
        <Info title="Nearby" lines={[offer.nearbyAttractions && `Attractions: ${offer.nearbyAttractions}`, offer.nearbyTransport && `Transport: ${offer.nearbyTransport}`, offer.nearbySchools && `Schools: ${offer.nearbySchools}`, offer.nearbyHospitals && `Hospitals: ${offer.nearbyHospitals}`, offer.nearbyShops && `Shops: ${offer.nearbyShops}`, offer.nearby]} />
        <Info title="House rules" lines={[offer.smoking && `Smoking: ${offer.smoking}`, offer.petsPolicy && `Pets: ${offer.petsPolicy}`, offer.visitors && `Visitors: ${offer.visitors}`, offer.quietHours && `Quiet hours: ${offer.quietHours}`, offer.checkInRules && `Check-in: ${offer.checkInRules}`, offer.checkOutRules && `Check-out: ${offer.checkOutRules}`, offer.rules]} />
        {needsTerms ? (
          <div className="rounded-xl bg-[#f7f9fc] p-4 text-sm">
            <h4 className="font-semibold">Terms and conditions</h4>
            {offer.cancellation ? <p className="mt-2">Cancellation: {offer.cancellation}</p> : null}
            {offer.refund ? <p className="mt-1">Refund: {offer.refund}</p> : null}
            {offer.damage ? <p className="mt-1">Damage: {offer.damage}</p> : null}
            {offer.paymentTerms ? <p className="mt-1">Booking: {offer.paymentTerms}</p> : null}
            {offer.terms ? <Rich text={offer.terms} /> : null}
            {offer.termsUrl ? <a href={offer.termsUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex font-semibold text-[#2463eb]">Read the full terms</a> : null}
            {preview ? null : (
              <label className="mt-3 flex items-start gap-2">
                <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-1" />
                I have read and accept these terms.
              </label>
            )}
          </div>
        ) : null}
        {offer.listingUrl ? <a href={offer.listingUrl} target="_blank" rel="noreferrer" className="inline-flex font-semibold text-[#2463eb]">View Full Property Listing</a> : null}
        {offer.mapUrl ? <a href={offer.mapUrl} target="_blank" rel="noreferrer" className="inline-flex text-sm font-semibold text-[#2463eb]">Open map</a> : null}
        {preview ? <p className="text-xs text-[#6d7f96]">This is how the member will see this offer. Accept and Decline are shown here only as a preview.</p> : null}
        <div className="flex flex-wrap items-end gap-2">
          <button type="button" disabled={preview || pending === "accept" || (needsTerms && !agreed)} onClick={() => onAccept?.(agreed || !needsTerms)} className="h-10 rounded-xl bg-[#2463eb] px-4 text-sm font-semibold text-white disabled:opacity-40">Accept accommodation</button>
          {preview ? <button type="button" disabled className="h-10 rounded-xl border border-[#e6ecf3] px-4 text-sm font-semibold opacity-40">Decline accommodation</button> : (
            <>
              <label className="text-sm">Reason
                <select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 block h-10 rounded-xl border border-[#e6ecf3] bg-white px-3">
                  {["Price too high", "Location not suitable", "Property does not meet expectations", "Need different options", "Other"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </label>
              <button type="button" disabled={pending === "decline"} onClick={() => onDecline?.(reason)} className="h-10 rounded-xl border border-[#e6ecf3] bg-white px-4 text-sm font-semibold">Decline accommodation</button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function orderedImages(offer: OfferView) {
  const images = offer.images ?? [];
  if (!offer.coverImage) return images;
  return [offer.coverImage, ...images.filter((item) => item !== offer.coverImage)];
}

function formatMoney(currency: string, pence: number) {
  if ((currency || "GBP").toUpperCase() === "GBP") return formatPounds(pence || 0);
  return `${currency} ${((pence || 0) / 100).toFixed(2)}`;
}

function Fact({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return <div className="flex justify-between gap-3"><dt className="text-[#6d7f96]">{label}</dt><dd>{value}</dd></div>;
}

function Info({ title, lines }: { title: string; lines: (string | false | undefined)[] }) {
  const items = lines.filter((item): item is string => Boolean(item));
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold">{title}</h4>
      {items.map((item) => <p key={item} className="mt-1 text-sm text-[#334e68]">{item}</p>)}
    </div>
  );
}

function Rich({ text }: { text: string }) {
  return (
    <div className="grid gap-1 text-sm leading-6">
      {text.split("\n").map((line, index) => <p key={index}>{line.split(/(\*\*[^*]+\*\*)/g).map((part, partIndex) => part.startsWith("**") && part.endsWith("**") ? <strong key={partIndex}>{part.slice(2, -2)}</strong> : part)}</p>)}
    </div>
  );
}
