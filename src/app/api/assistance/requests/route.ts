import { signedInCvUser } from "@/lib/cv/auth";
import { listOwnAssistantBookings } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to see your assistance requests." }, { status: 401 });
  const bookings = await listOwnAssistantBookings(user.id);
  return Response.json({
    requests: bookings.map((item) => ({
      id: item.id,
      city: item.city,
      task: item.taskDescription,
      date: item.preferredDate,
      notes: item.userNote,
      createdAt: item.createdAt,
      adminReply: item.userNote,
      status: item.status,
    })),
  });
}
