"use client";

import { DashboardGate } from "./gate";
import { PaymentCentre } from "./payment-centre";

export function PaymentCentreScreen() {
  return (
    <DashboardGate>
      {() => <PaymentCentre />}
    </DashboardGate>
  );
}
