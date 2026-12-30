import { PrismaClient } from "@prisma/client";
import {
  DynamicRuleInput,
  isRuleActiveAtTime,
  calculateAdjustedPrice,
  applyDynamicDiscountPercent,
} from "@/lib/pricing";

export type { DynamicRuleInput };
export { isRuleActiveAtTime, calculateAdjustedPrice, applyDynamicDiscountPercent };

/**
 * Checks whether a Prisma DynamicPricingRule record is active at a given date/time.
 * Uses DB convention: discountPercent > 0 = % discount, discountPercent < 0 = % surge.
 */
export function isDbRuleActiveAtTime(
  rule: {
    isActive: boolean;
    startTime?: string | null;
    endTime?: string | null;
    daysOfWeek?: string | null;
  },
  date: Date = new Date()
): boolean {
  if (!rule.isActive) return false;

  const daysOfWeek = rule.daysOfWeek
    ? rule.daysOfWeek
        .split(",")
        .map((d) => parseInt(d.trim(), 10))
        .filter((d) => !Number.isNaN(d))
    : [];

  return isRuleActiveAtTime(
    {
      name: "",
      adjustmentType: "PERCENTAGE",
      adjustmentValue: 0,
      startTime: rule.startTime || "00:00",
      endTime: rule.endTime || "23:59",
      daysOfWeek,
      isActive: rule.isActive,
    },
    date
  );
}

/**
 * Fetches currently active DynamicPricingRule rows for a kiosk (kiosk-specific first, then global).
 */
export async function getActiveRulesForKiosk(
  db: PrismaClient,
  kioskId?: string,
  now: Date = new Date()
) {
  const allActive = await db.dynamicPricingRule.findMany({
    where: {
      isActive: true,
      OR: [
        { kioskId: null },
        ...(kioskId ? [{ kioskId }] : []),
      ],
    },
    orderBy: [{ kioskId: "desc" }, { createdAt: "desc" }],
  });

  return allActive.filter((rule) => isDbRuleActiveAtTime(rule, now));
}
