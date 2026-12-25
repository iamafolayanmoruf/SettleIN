import { loadCleanerCard } from "@/lib/cleaning/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const cleaner = await loadCleanerCard(id);
  if (!cleaner) return Response.json({ message: "That cleaner could not be found." }, { status: 404 });
  return Response.json({ cleaner });
}
