export function welcomeEmail(input: { name: string; email: string }) {
  const name = input.name.trim() || "there";
  const dashboard = "https://settle-in-pi.vercel.app/dashboard";
  const subject = "Welcome to SettlingIN";
  const html = `<!doctype html>
<html>
  <body style="margin:0;background:#f4f7fb;font-family:Georgia,serif;color:#10233a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7fb;padding:32px 16px;">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:24px;padding:32px;">
          <tr><td>
            <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;font-weight:700;letter-spacing:0.04em;color:#0b63f3;">SETTLINGIN</p>
            <h1 style="margin:16px 0 8px;font-size:28px;line-height:1.2;">Welcome. Your account is ready.</h1>
            <p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#516175;">Hello ${escapeHtml(name)}, thank you for creating a SettlingIN account with Google. You can open your dashboard now and start with accommodation, airport pickup, work, and the first days in the UK.</p>
            <p style="margin:0 0 24px;"><a href="${dashboard}" style="display:inline-block;background:#0b63f3;color:#ffffff;font-family:Arial,sans-serif;font-size:15px;font-weight:700;text-decoration:none;border-radius:999px;padding:14px 22px;">Open my dashboard</a></p>
            <p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#516175;">If you did not create this account, write to <a href="mailto:hello@settlingin.uk" style="color:#0b63f3;">hello@settlingin.uk</a>.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
  return { subject, html, to: input.email };
}

export async function sendWelcomeEmail(input: { name: string; email: string }) {
  const message = welcomeEmail(input);
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.PICKUP_FROM_EMAIL?.trim() || "SettlingIN <hello@settlingin.uk>";
  if (!key || !message.to) return { sent: false as const };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: message.to, subject: message.subject, html: message.html }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return { sent: Boolean(response?.ok) };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] || char);
}
