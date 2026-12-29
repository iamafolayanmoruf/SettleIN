import { sendSettlingInMail } from "@/lib/mail/send";
import { formatPence } from "./money";
import type { PickupBooking } from "./types";

export function bookingEmail(booking: PickupBooking) {
  const name = `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim();
  const subject = `Your SettlingIN pickup is booked · ${booking.reference}`;
  const rows = [
    ["Customer", name],
    ["Booking reference", booking.reference],
    ["Payment reference", booking.paymentReference],
    ["Base fare", formatPence(booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId)?.basePence ?? 0)],
    ["Distance charge", formatPence(booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId)?.distancePence ?? 0)],
    ["Airport fee", formatPence(booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId)?.airportPence ?? 0)],
    ["Booking fee", formatPence(booking.quote.fares.find((item) => item.vehicleId === booking.vehicleId)?.bookingPence ?? 0)],
    ["Amount paid", formatPence(booking.totalPence)],
    ["Payment method", booking.paymentMethod || "Card"],
    ["Payment status", "Paid"],
    ["Arrival airport", booking.flight.airportLabel],
    ["Country of departure", booking.flight.departureCountry],
    ...([booking.flight.airline, booking.flight.flightNumber].filter(Boolean).length
      ? [["Flight", [booking.flight.airline, booking.flight.flightNumber].filter(Boolean).join(" ")]]
      : []),
    ["Arrival", `${booking.flight.arrivalDate} at ${booking.flight.arrivalTime}`],
    ["Pickup destination", booking.destination.address],
    ["Vehicle", booking.vehicleName],
    ["Booking date", new Date(booking.paidAt || booking.createdAt).toLocaleString("en-GB", { timeZone: "Europe/London" })],
  ];
  const html = `<!doctype html>
<html>
  <body style="margin:0;background:#f4f7fb;font-family:Georgia,serif;color:#10233a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7fb;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:24px;padding:32px;">
          <tr><td>
            <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;font-weight:700;letter-spacing:0.04em;color:#0b63f3;">SETTLINGIN</p>
            <h1 style="margin:16px 0 8px;font-size:28px;line-height:1.2;">Your Airport Pickup has been successfully booked.</h1>
            <p style="margin:0 0 24px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#516175;">Hello ${escapeHtml(name)}, payment has been received. Our Operations Team will assign a professional driver before your scheduled arrival. You will receive your driver's details in the SettlingIn app as soon as a driver has been assigned or accepts your booking.</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-family:Arial,sans-serif;font-size:14px;">
              ${rows.map(([label, value]) => `<tr><td style="padding:8px 0;color:#516175;">${label}</td><td style="padding:8px 0;text-align:right;font-weight:700;">${escapeHtml(value)}</td></tr>`).join("")}
            </table>
            <p style="margin:24px 0 0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#516175;">This is a booking email from SettlingIN, not a newsletter. Questions before you fly? Write to <a href="mailto:hello@settlingin.uk" style="color:#0b63f3;">hello@settlingin.uk</a> or visit the help centre. If you are already in the UK and need urgent help, use 999 or 111.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  return { subject, html, to: booking.passenger.email };
}

export async function sendBookingEmail(booking: PickupBooking) {
  const message = bookingEmail(booking);
  const name = `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim();
  const sent = await sendSettlingInMail({
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: `Hello ${name}, your SettlingIN airport pickup is booked. Reference ${booking.reference}. Amount paid ${formatPence(booking.totalPence)}. This is a booking email, not a newsletter.`,
  });
  return {
    sentAt: new Date().toISOString(),
    provider: sent.sent ? "resend" as const : "preview" as const,
    to: message.to,
    subject: message.subject,
    html: message.html,
  };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}
