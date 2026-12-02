import { PageEnter } from "@/components/marketing/page-enter";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="flex-1 bg-background">
      <PageEnter>{children}</PageEnter>
    </main>
  );
}
