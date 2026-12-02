import { randomUUID } from "node:crypto";
import { bookingInputSchema } from "@/lib/pickup/schema";
import { buildBooking } from "@/lib/pickup/service";
import { saveBooking } from "@/lib/pickup/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const parsed = bookingInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ message: "Some booking details still need a look." }, { status: 400 });
  try {
    const result = await buildBooking(parsed.data, randomUUID());
    if (!result.ok) return Response.json({ message: result.message }, { status: 422 });
    await saveBooking(result.booking);
    return Response.json({ booking: result.booking });
  } catch {
    return Response.json({ message: "We could not save this booking. Try again." }, { status: 500 });
  }
}
