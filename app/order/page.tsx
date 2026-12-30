"use client";

import { QrCode } from "lucide-react";
import { KioskSelector } from "@/components/kiosk-selector";

export default function OrderIndexPage() {
  return (
    <KioskSelector
      title="Select Kiosk Menu"
      subtitle="Choose your nearby outlet to browse live items and self-order."
      routePrefix="/order"
      icon={QrCode}
      dark={false}
    />
  );
}
