export async function sendPartnerMail(to: string, subject: string, body: string) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PICKUP_FROM_EMAIL?.trim() || "SettlingIN <bookings@settlingin.uk>";
  const html = `<!doctype html><body style="margin:0;background:#f4f7fb;font-family:Arial,sans-serif;color:#10233a;"><table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;"><tr><td align="center"><table width="100%" style="max-width:560px;background:#fff;border-radius:24px;padding:32px;"><tr><td><p style="margin:0;font-weight:700;color:#0b63f3;">SETTLINGIN</p><h1 style="font-family:Georgia,serif;font-size:28px;">${escapeHtml(subject)}</h1><p style="font-size:15px;line-height:1.6;color:#516175;">${escapeHtml(body)}</p></td></tr></table></td></tr></table></body>`;
  if (!key || !to) return { sent: false };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, html }),
  });
  return { sent: response.ok };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}
