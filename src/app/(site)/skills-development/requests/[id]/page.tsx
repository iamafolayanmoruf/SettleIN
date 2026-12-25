import { SkillsRequestDetail } from "@/components/skills/request-detail";

export default async function SkillsRequestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SkillsRequestDetail id={id} />;
}
