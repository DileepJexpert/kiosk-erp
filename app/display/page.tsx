"use client";

import { Tv } from "lucide-react";
import { KioskSelector } from "@/components/kiosk-selector";

export default function DisplayIndexPage() {
  return (
    <KioskSelector
      title="Select Live TV Token Board"
      subtitle="Choose which kiosk counter pickup display to launch in full screen."
      routePrefix="/display"
      icon={Tv}
      dark
    />
  );
}
