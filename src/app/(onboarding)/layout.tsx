import { PresencePing } from "@/components/presence-ping";
import { PageEnter } from "@/components/marketing/page-enter";

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="flex-1 bg-background">
      <PresencePing />
      <PageEnter>{children}</PageEnter>
    </main>
  );
}
