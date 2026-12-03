import { HomePage } from "@/components/marketing/home";
import { listGuides } from "@/lib/knowledge/repository";

export const dynamic = "force-dynamic";

export default async function Page() {
  const guides = await listGuides(false);
  return <HomePage guides={guides} />;
}
