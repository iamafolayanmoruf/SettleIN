import { notFound } from "next/navigation";
import { LocalServiceForm } from "@/components/services/local-service-form";
import { PageHeader } from "@/components/marketing/page-header";
import { localServiceBySlug } from "@/lib/requests/local-services";

export function LocalServicePage({ slug }: { slug: string }) {
  const service = localServiceBySlug(slug);
  if (!service) notFound();
  return (
    <>
      <PageHeader eyebrow={service.eyebrow} title={service.title} lead={service.lead} />
      <LocalServiceForm service={service} />
    </>
  );
}
