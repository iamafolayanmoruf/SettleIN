export default async function MobilePaymentReturn({ searchParams }: { searchParams: Promise<{ booking?: string; cancelled?: string; session_id?: string }> }) {
  const params = await searchParams;
  const booking = params.booking?.trim() ?? "";
  const cancelled = params.cancelled === "1";
  const query = new URLSearchParams();
  if (booking) query.set("booking", booking);
  if (params.session_id) query.set("session_id", params.session_id);
  if (cancelled) query.set("cancelled", "1");
  const href = `settlingin://payment?${query.toString()}`;
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#f3f7fb", color: "#10233a", fontFamily: "sans-serif" }}>
      <section style={{ maxWidth: 420, background: "white", borderRadius: 24, padding: 24 }}>
        <h1 style={{ fontSize: 24, margin: 0 }}>{cancelled ? "Payment cancelled" : "Payment received"}</h1>
        <p>{cancelled ? "You can return to the SettlingIN app and try again." : "Return to the SettlingIN app to see your booking."}</p>
        <a href={href} style={{ display: "inline-flex", minHeight: 44, alignItems: "center", borderRadius: 999, background: "#0b63f3", color: "white", padding: "0 18px", textDecoration: "none", fontWeight: 700 }}>
          Open the app
        </a>
      </section>
      <script dangerouslySetInnerHTML={{ __html: `window.location.replace(${JSON.stringify(href)});` }} />
    </main>
  );
}
