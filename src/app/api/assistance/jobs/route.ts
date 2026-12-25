import { signedInCleaningUser } from "@/lib/cleaning/auth";
import { listAssistantJobs } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Sign in to see your Personal Assistant jobs." }, { status: 401 });
  const role = user.partnerRole.toLowerCase();
  if (user.accountType !== "partner" || user.verificationStatus !== "approved" || !(role === "personal_assistant" || role.includes("assistant"))) {
    return Response.json({ message: "This page is for Personal Assistants." }, { status: 403 });
  }
  return Response.json({ jobs: await listAssistantJobs(user.id) });
}
