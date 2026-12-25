import { signedInCvUser } from "@/lib/cv/auth";
import { createAssistantBooking, listOwnAssistantBookings } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET() {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see your Personal Assistant bookings." }, { status: 401 });
  return Response.json({ bookings: await listOwnAssistantBookings(user.id) });
}

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to book a Personal Assistant." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const city = text(body?.city, 80);
  const address = text(body?.address, 240);
  const preferredDate = text(body?.preferredDate, 10);
  const phone = text(body?.phone, 40);
  const taskDescription = text(body?.taskDescription, 4000);
  const assistantId = text(body?.assistantId, 80);
  const source = body?.source === "search" ? "search" : "request";
  if (city.length < 2) return Response.json({ message: "Enter the city." }, { status: 400 });
  if (address.length < 5) return Response.json({ message: "Enter the full address." }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) return Response.json({ message: "Choose the preferred date." }, { status: 400 });
  if (phone.replace(/\D/g, "").length < 7) return Response.json({ message: "Enter a phone number." }, { status: 400 });
  if (taskDescription.length < 10) return Response.json({ message: "Describe the task." }, { status: 400 });
  if (source === "search" && !assistantId) return Response.json({ message: "Choose a Personal Assistant." }, { status: 400 });
  const saved = await createAssistantBooking({
    userId: user.id,
    email: user.email,
    fullName: user.name,
    phone,
    city,
    address,
    preferredDate,
    taskDescription,
    assistantId: source === "search" ? assistantId : undefined,
  }, source);
  if (!saved.ok) return Response.json({ message: saved.message }, { status: 500 });
  return Response.json(saved);
}
