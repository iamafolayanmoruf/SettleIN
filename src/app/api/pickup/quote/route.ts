import { buildQuote } from "@/lib/pickup/service";
import { quoteInputSchema } from "@/lib/pickup/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsed = quoteInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Check the airport, date and destination." }, { status: 400 });
  try {
    const result = await buildQuote(parsed.data);
    if (!result.ok) return Response.json({ message: result.message }, { status: 422 });
    return Response.json({ quote: result.quote });
  } catch {
    return Response.json({ message: "We could not price that route just now. Try again." }, { status: 502 });
  }
}
