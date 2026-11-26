import { SiteFooter } from "@/components/marketing/footer";
import { SiteHeader } from "@/components/marketing/header";
import { PwaRegister } from "@/components/marketing/pwa";
import { ScrollTop } from "@/components/marketing/scroll-top";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <ScrollTop />
      <PwaRegister />
    </div>
  );
}
