import { processVerifiedEvent } from "./engine";
import { verifyFlutterwaveWebhook, verifyPaystackWebhook, verifyStripeWebhook } from "./providers";
import { writePaymentAudit } from "./store";

const hits = new Map<string, number[]>();

function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "";
}

function rateLimited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((stamp) => now - stamp < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 60;
}

export async function handleUniversalWebhook(request: Request) {
  const ip = clientIp(request);
  if (rateLimited(ip)) {
    await writePaymentAudit({ eventType: "webhook_rate_limited", result: "blocked", ipAddress: ip });
    return Response.json({ message: "Too many webhook requests." }, { status: 429 });
  }
  const payload = await request.text();
  try {
    const stripeSignature = request.headers.get("stripe-signature");
    const paystackSignature = request.headers.get("x-paystack-signature");
    const flutterwaveSignature = request.headers.get("verif-hash");
    const event = stripeSignature
      ? await verifyStripeWebhook(payload, stripeSignature)
      : paystackSignature
        ? verifyPaystackWebhook(payload, paystackSignature)
        : flutterwaveSignature
          ? verifyFlutterwaveWebhook(payload, flutterwaveSignature)
          : null;
    if (!event) {
      await writePaymentAudit({ eventType: "webhook_rejected", result: "invalid_signature", ipAddress: ip });
      return Response.json({ message: "Webhook could not be verified." }, { status: 400 });
    }
    await processVerifiedEvent(event, ip);
    return Response.json({ received: true });
  } catch {
    await writePaymentAudit({ eventType: "webhook_rejected", result: "invalid_signature", ipAddress: ip });
    return Response.json({ message: "Webhook could not be verified." }, { status: 400 });
  }
}
