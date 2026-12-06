import type { Metadata } from "next";
import { DrivingLessonForm } from "@/components/driving/request-form";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Driving lessons",
  description: "Request UK driving lessons. Tell SettlingIN your city and the kind of lesson you need.",
  path: "/driving-lessons",
});

export default function DrivingLessonsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Driving lessons"
        title="Lessons for UK roads"
        lead="Tell us the city and the kind of lesson you need. The request opens as a chat with SettlingIN, and you can read it later in My bookings."
      />
      <DrivingLessonForm />
    </>
  );
}
