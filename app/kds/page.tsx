"use client";

import { UtensilsCrossed } from "lucide-react";
import { KioskSelector } from "@/components/kiosk-selector";

export default function KDSIndexPage() {
  return (
    <KioskSelector
      title="Select Kitchen KDS Counter"
      subtitle="Choose which kitchen terminal to load for real-time ticket display and prep timing."
      routePrefix="/kds"
      icon={UtensilsCrossed}
      dark
    />
  );
}
