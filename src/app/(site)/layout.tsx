import { SiteChrome } from "@/components/marketing/site-chrome";
import { readSettings } from "@/lib/admin/settings";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await readSettings();
  return <SiteChrome maintenance={settings.maintenance}>{children}</SiteChrome>;
}
