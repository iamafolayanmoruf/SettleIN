const verifiedFrom = "SettlingIN <hello@settlingin.uk>";

export function settlingInFrom() {
  const configured = process.env.PICKUP_FROM_EMAIL?.trim() ?? "";
  if (configured.includes("@settlingin.uk")) return configured;
  return verifiedFrom;
}

export async function sendSettlingInMail(input: { to: string; subject: string; html: string; text: string }) {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = input.to.trim();
  if (!key || !to) return { sent: false as const };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: settlingInFrom(),
      to,
      reply_to: "hello@settlingin.uk",
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  return { sent: Boolean(response?.ok) };
}
