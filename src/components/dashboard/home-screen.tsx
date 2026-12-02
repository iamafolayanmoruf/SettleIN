"use client";

import { DashboardGate } from "./gate";
import { IndividualHome } from "./individual-home";
import { PartnerHome } from "./partner-home";

export function HomeScreen() {
  return <DashboardGate>{(account) => (account.accountType === "partner" ? <PartnerHome account={account} /> : <IndividualHome account={account} />)}</DashboardGate>;
}
