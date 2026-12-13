import { CURRENT_PRICING_VERSION, feePeriodForDate, isApplicationOpen, ticketAmount } from "./festa60-pricing.js?v=20260829-1";

const cohorts = ["obog", "obog_6_10", "obog_5_under"];
const plans = ["none", "bronze", "silver", "gold", "platinum"];
const receptions = ["attending", "without_reception"];

export function calculateVoiceEstimate(args, config, now = new Date()) {
  if (!config || config.ok !== true || config.application_open !== true ||
      !isApplicationOpen(now) || config.pricing_version !== CURRENT_PRICING_VERSION) {
    return { error: "現在の料金を確認できません。申込画面をご確認ください。" };
  }
  if (!args || !cohorts.includes(args.cohort) || !plans.includes(args.plan) ||
      !receptions.includes(args.reception) || !Array.isArray(args.companions) || args.companions.length > 5 ||
      args.companions.some((item) => !item || !["adult", "child", "preschool"].includes(item.type) ||
        !receptions.includes(item.reception) || (args.reception === "without_reception" && item.reception === "attending"))) {
    return { error: "条件が揃っていません。卒部区分、プラン、懇親会、同伴者の人数と区分をご確認ください。" };
  }
  const ticket = args.plan === "none" ? args.cohort : `${args.cohort}__${args.plan}`;
  const companions = args.companions.map((item) => ({ attendee_type: item.type, reception_attendance: item.reception }));
  const amount = ticketAmount(ticket, companions, feePeriodForDate(now), args.reception, config.pricing_version);
  return { amount_jpy: amount, note: "現在の条件による見積りです。申込画面で条件と金額を確認してください。" };
}
