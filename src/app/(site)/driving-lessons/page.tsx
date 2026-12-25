import type { Metadata } from "next";
import { DrivingLessonAssistant } from "@/components/driving/assistant";
import { PageHeader } from "@/components/marketing/page-header";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Driving Lesson Assistant",
  description: "Prepare for the UK theory test, then ask SettlingIN to match you with an affordable local driving instructor.",
  path: "/driving-lessons",
});

export default function DrivingLessonsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Driving Lesson Assistant"
        title="From theory test to practical lessons"
        lead="Study for the theory test, apply for a provisional licence, then send a practical lesson request. SettlingIN matches you with nearby DVSA-approved instructors."
      />
      <DrivingLessonAssistant />
    </>
  );
}
