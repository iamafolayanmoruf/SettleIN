import { formatPence } from "./money";
import type { PickupBooking } from "./types";

export function bookingEmail(booking: PickupBooking) {
  const name = `${booking.passenger.firstName} ${booking.passenger.lastName}`.trim();
  const subject = `Your SettlingIN pickup is booked · ${booking.reference}`;
  const rows = [
    ["Customer", name],
    ["Booking reference", booking.reference],
    ["Payment reference", booking.paymentReference],
    ["Amount paid", formatPence(booking.totalPence)],
    ["Payment status", "Paid"],
    ["Arrival airport", booking.flight.airportLabel],
    ["Country of departure", booking.flight.departureCountry],
    ["Flight", [booking.flight.airline, booking.flight.flightNumber].filter(Boolean).join(" ") || "Not added"],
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
            <h1 style="margin:16px 0 8px;font-size:28px;line-height:1.2;">Your airport pickup is booked.</h1>
            <p style="margin:0 0 24px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#516175;">Hello ${escapeHtml(name)}, payment has been received. A driver will be assigned before you land, and this reference is the one to keep.</p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="font-family:Arial,sans-serif;font-size:14px;">
              ${rows.map(([label, value]) => `<tr><td style="padding:8px 0;color:#516175;">${label}</td><td style="padding:8px 0;text-align:right;font-weight:700;">${escapeHtml(value)}</td></tr>`).join("")}
            </table>
            <p style="margin:24px 0 0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#516175;">Questions before you fly? Write to <a href="mailto:hello@settlingin.uk" style="color:#0b63f3;">hello@settlingin.uk</a> or visit the help centre. If you are already in the UK and need urgent help, use 999 or 111.</p>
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
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PICKUP_FROM_EMAIL?.trim() || "SettlingIN <bookings@settlingin.uk>";
  if (key) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: message.to, subject: message.subject, html: message.html }),
    });
    if (response.ok) {
      return { sentAt: new Date().toISOString(), provider: "resend" as const, to: message.to, subject: message.subject, html: message.html };
    }
  }
  return { sentAt: new Date().toISOString(), provider: "preview" as const, to: message.to, subject: message.subject, html: message.html };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}
