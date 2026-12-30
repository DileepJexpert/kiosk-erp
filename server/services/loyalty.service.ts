import { PrismaClient } from "@prisma/client";

export interface StampProgressionResult {
  nextStamps: number;
  rewardEarned: boolean;
  newStamps: number;
  extraReward: number;
}

export function calculateLoyaltyStampProgression(
  currentStamps: number,
  targetStamps = 5
): StampProgressionResult {
  const nextStamps = currentStamps + 1;
  const rewardEarned = nextStamps >= targetStamps;
  const newStamps = rewardEarned ? nextStamps % targetStamps : nextStamps;
  const extraReward = rewardEarned ? 1 : 0;

  return {
    nextStamps,
    rewardEarned,
    newStamps,
    extraReward,
  };
}

export function formatStampDisplay(stamps: number, target = 5): string {
  const safeStamps = Math.max(0, Math.min(stamps, target));
  return "⭐".repeat(safeStamps) + "⚪".repeat(target - safeStamps);
}

export function generateWhatsAppPassbookMessage(options: {
  kioskName?: string;
  phone: string;
  stampsCount: number;
  freeChaisAvailable: number;
  target?: number;
}): { message: string; url: string } {
  const target = options.target || 5;
  const starIcons = formatStampDisplay(options.stampsCount, target);

  const message =
    `☕ *${options.kioskName || "Kiosk Chai Club"} — Digital Stamp Passbook* ☕\n\n` +
    `Customer Phone: ${options.phone}\n` +
    `Your Progress: [${starIcons}] (${options.stampsCount}/${target} Chais)\n` +
    (options.freeChaisAvailable > 0
      ? `🎁 *You have ${options.freeChaisAvailable} FREE Chai ready to claim! Show code: FREECHAI${options.stampsCount} at the counter!*\n\n`
      : `⚡ Buy ${target - options.stampsCount} more chais to get your next FREE cup!\n\n`) +
    `No app download required. Thank you for your daily visits!`;

  const encoded = encodeURIComponent(message);
  return {
    message,
    url: `https://wa.me/91${options.phone}?text=${encoded}`,
  };
}

export async function creditCustomerLoyalty(
  db: PrismaClient,
  options: { phone: string; name?: string; billAmount?: number }
) {
  const billAmount = options.billAmount || 0;
  const pointsEarned = billAmount > 0 ? Math.floor(billAmount / 10) : 0;

  let customer = await db.customer.findUnique({
    where: { phone: options.phone },
  });

  if (!customer) {
    customer = await db.customer.create({
      data: {
        phone: options.phone,
        name: options.name || "Valued Customer",
        totalVisits: 1,
        stampsCount: 1,
        freeChaisAvailable: 0,
        loyaltyPts: pointsEarned,
        totalSpend: billAmount,
        lastVisitAt: new Date(),
      },
    });
    return {
      customer,
      stampsCount: 1,
      targetStamps: 5,
      freeChaisAvailable: 0,
      earnedReward: false,
    };
  }

  const { newStamps, rewardEarned, extraReward } = calculateLoyaltyStampProgression(
    customer.stampsCount,
    5
  );

  customer = await db.customer.update({
    where: { id: customer.id },
    data: {
      totalVisits: customer.totalVisits + 1,
      totalSpend: customer.totalSpend + billAmount,
      loyaltyPts: customer.loyaltyPts + pointsEarned,
      stampsCount: newStamps,
      freeChaisAvailable: customer.freeChaisAvailable + extraReward,
      lastVisitAt: new Date(),
    },
  });

  return {
    customer,
    stampsCount: newStamps,
    targetStamps: 5,
    freeChaisAvailable: customer.freeChaisAvailable,
    earnedReward: rewardEarned,
  };
}
