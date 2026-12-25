import { signedInCleaningUser } from "@/lib/cleaning/auth";
import { searchCleaners } from "@/lib/cleaning/store";
import { validUkPostcode } from "@/lib/cleaning/catalog";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await signedInCleaningUser();
  if (!user) return Response.json({ message: "Create an account and confirm your email before searching for cleaners." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { city?: string; area?: string; postcode?: string; date?: string; sort?: string } | null;
  const city = body?.city?.trim() ?? "";
  const area = body?.area?.trim() ?? "";
  const postcode = body?.postcode?.trim() ?? "";
  if (city.length < 2) return Response.json({ message: "Enter the city." }, { status: 400 });
  if (!validUkPostcode(postcode)) return Response.json({ message: "Enter a UK postcode, such as SW1A 1AA." }, { status: 400 });
  const cleaners = await searchCleaners({ city, area, postcode, date: body?.date ?? "", sort: body?.sort ?? "distance" });
  return Response.json({ cleaners });
}
