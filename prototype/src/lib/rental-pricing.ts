import type { RentalPeriodUnit } from "@/lib/platform-api";
import { localDateTimeTimestamp } from "@/lib/period-validation";

export type DemoRentalQuote = {
  units: number;
  unitRate: number;
  total: number;
};

function addCalendarUnits(start: Date, count: number, unit: "monthly" | "yearly") {
  const targetMonth = start.getMonth() + (unit === "yearly" ? count * 12 : count);
  const firstOfTarget = new Date(start.getFullYear(), targetMonth, 1, start.getHours(), start.getMinutes(), 0, 0);
  const lastDay = new Date(firstOfTarget.getFullYear(), firstOfTarget.getMonth() + 1, 0).getDate();
  firstOfTarget.setDate(Math.min(start.getDate(), lastDay));
  return firstOfTarget;
}

/** Demo-only estimate: every started period unit is rounded up. It is never a payment fact. */
export function calculateDemoRentalQuote(
  startsAt: string,
  endsAt: string,
  unit: RentalPeriodUnit,
  unitRate: string | undefined,
): DemoRentalQuote | null {
  const startMs = localDateTimeTimestamp(startsAt);
  const endMs = localDateTimeTimestamp(endsAt);
  const rate = Number(unitRate);
  if (startMs === null || endMs === null || endMs <= startMs || !Number.isFinite(rate) || rate <= 0) return null;

  let units: number;
  if (unit === "monthly" || unit === "yearly") {
    const start = new Date(startMs);
    units = 1;
    while (units < 1200 && addCalendarUnits(start, units, unit).getTime() < endMs) units += 1;
  } else {
    const sizeMs = unit === "hourly" ? 60 * 60 * 1000 : unit === "weekly" ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    units = Math.max(1, Math.ceil((endMs - startMs) / sizeMs));
  }
  return { units, unitRate: rate, total: Math.round(rate * units * 100) / 100 };
}

export function formatDemoAmount(amount: number) {
  return new Intl.NumberFormat("ar-SA-u-nu-latn", { maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(amount);
}
