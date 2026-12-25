import { signedInCvUser } from "@/lib/cv/auth";
import { searchAssistants } from "@/lib/assistance/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCvUser();
  if (!user) return Response.json({ message: "Sign in to find a Personal Assistant." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { city?: string; date?: string } | null;
  const city = body?.city?.trim() ?? "";
  if (city.length < 2) return Response.json({ message: "Enter the city." }, { status: 400 });
  return Response.json({ assistants: await searchAssistants(city, body?.date ?? "") });
}
