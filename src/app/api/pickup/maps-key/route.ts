export const dynamic = "force-dynamic";

export function GET() {
  const key = process.env.GOOGLE_MAPS_API_KEY?.trim() || "";
  return Response.json({ google: Boolean(key), key: key || null });
}
