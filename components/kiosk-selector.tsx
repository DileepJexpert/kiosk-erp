"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc-client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Store, ArrowRight, LucideIcon } from "lucide-react";

interface KioskSelectorProps {
  title: string;
  subtitle: string;
  routePrefix: string;
  icon: LucideIcon;
  dark?: boolean;
}

export function KioskSelector({
  title,
  subtitle,
  routePrefix,
  icon: Icon,
  dark = true,
}: KioskSelectorProps) {
  const router = useRouter();
  const kiosksQuery = trpc.kiosk.listPublic.useQuery();

  useEffect(() => {
    if (kiosksQuery.data && kiosksQuery.data.length === 1) {
      router.replace(`${routePrefix}/${kiosksQuery.data[0].id}`);
    }
  }, [kiosksQuery.data, routePrefix, router]);

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center p-6 ${
        dark ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
      }`}
    >
      <div className="max-w-md w-full space-y-6 text-center">
        <div
          className={`h-16 w-16 rounded-2xl flex items-center justify-center mx-auto border ${
            dark
              ? "bg-amber-500/20 text-amber-400 border-amber-500/30"
              : "bg-orange-100 text-orange-600 border-orange-200"
          }`}
        >
          <Icon className="h-8 w-8" />
        </div>

        <div>
          <h1 className="text-2xl font-black">{title}</h1>
          <p className={`text-xs mt-1 ${dark ? "text-slate-400" : "text-slate-600"}`}>
            {subtitle}
          </p>
        </div>

        <div className="space-y-2.5 text-left">
          {kiosksQuery.isLoading ? (
            <p className="text-xs text-slate-500 text-center py-8">Loading active kiosks...</p>
          ) : kiosksQuery.data?.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-8">No active kiosks found.</p>
          ) : (
            kiosksQuery.data?.map((kiosk) => (
              <Card
                key={kiosk.id}
                className={`p-4 cursor-pointer flex justify-between items-center transition-all ${
                  dark
                    ? "bg-slate-900 border-slate-800 hover:border-amber-500/50"
                    : "bg-white border-slate-200 hover:border-orange-400"
                }`}
                onClick={() => router.push(`${routePrefix}/${kiosk.id}`)}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`h-10 w-10 rounded-xl flex items-center justify-center ${
                      dark ? "bg-slate-800 text-slate-300" : "bg-orange-50 text-orange-600"
                    }`}
                  >
                    <Store className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className={`font-bold text-sm ${dark ? "text-white" : "text-slate-900"}`}>
                      {kiosk.name}
                    </h3>
                    <p className={`text-xs ${dark ? "text-slate-400" : "text-slate-500"}`}>
                      {kiosk.location}
                    </p>
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="ghost"
                  className={dark ? "text-amber-400 hover:bg-slate-800" : "text-orange-600 hover:bg-orange-50"}
                >
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
