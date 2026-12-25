import type { Metadata } from "next";
import { MySkillsRequests } from "@/components/skills/my-requests";

export const metadata: Metadata = {
  title: "My Skills Development Requests",
  robots: { index: false, follow: false },
};

export default function SkillsRequestsPage() {
  return <MySkillsRequests />;
}
