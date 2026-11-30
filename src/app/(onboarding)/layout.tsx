export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="flex-1 bg-background">
      {children}
    </main>
  );
}
