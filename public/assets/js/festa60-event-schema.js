import {
  APPLICATION_DEADLINE_ISO,
  COHORTS,
  CURRENT_PRICING_VERSION,
  RECEPTION_ATTENDANCE,
  isApplicationOpen,
  ticketLineAmount,
} from "./festa60-pricing.js";

const registrationUrl = "https://tus-fantasista-festa60.pages.dev/festa60-register/";
const cohortLabels = {
  obog_5_under: `${COHORTS.five_under.graduation_year_from}〜${COHORTS.five_under.graduation_year_to}年度卒部`,
  obog_6_10: `${COHORTS.six_ten.graduation_year_from}〜${COHORTS.six_ten.graduation_year_to}年度卒部`,
  obog: `${COHORTS.eleven_over.graduation_year_to}年度以前卒部・学習院桜友会`,
};
const validThrough = APPLICATION_DEADLINE_ISO;

export function buildEventOffers(now = new Date()) {
  if (!isApplicationOpen(now)) return [];
  const period = "regular";
  return Object.entries(cohortLabels).flatMap(([cohort, label]) => RECEPTION_ATTENDANCE.map((reception) => ({
    "@type": "Offer",
    name: `通常参加（${label}／${reception === "attending" ? "FESTA＋懇親会" : "FESTAのみ"}）`,
    description: "本人1名の通常料金。同伴者料金は別途です。",
    url: registrationUrl,
    price: ticketLineAmount(cohort, period, reception, CURRENT_PRICING_VERSION),
    priceCurrency: "JPY",
    availability: "https://schema.org/InStock",
    validFrom: "2027-01-01",
    validThrough,
    priceValidUntil: validThrough.slice(0, 10),
  })));
}

export function buildEventPriceCopy(now = new Date()) {
  if (!isApplicationOpen(now)) {
    return { heading: "参加申込の受付は終了しました", example: "詳しくは事務局へお問い合わせください。" };
  }
  const period = "regular";
  const deadline = validThrough.slice(0, 10).split("-").map(Number);
  const heading = `${deadline[0]}年${deadline[1]}月${deadline[2]}日まで、参加申込受付中`;
  const attending = ticketLineAmount("obog_5_under", period, "attending", CURRENT_PRICING_VERSION);
  const festaOnly = ticketLineAmount("obog_5_under", period, "without_reception", CURRENT_PRICING_VERSION);
  return {
    heading,
    example: `卒部年次割引は、通常参加・参加者向け寄付プランに適用します。${cohortLabels.obog_5_under}の方は、通常参加（第一部＋第二部）が${formatAmount(attending)}、第一部のみなら${formatAmount(festaOnly)}です。`,
  };
}

function formatAmount(amount) {
  return `${amount.toLocaleString("ja-JP")}円`;
}

export function refreshEventSchema(scope, now = new Date()) {
  const element = scope.querySelector("#festa60-event-schema");
  if (!element) return;
  const event = JSON.parse(element.textContent);
  const offers = buildEventOffers(now);
  if (offers.length) event.offers = offers;
  else delete event.offers;
  element.textContent = JSON.stringify(event, null, 2);
  const copy = buildEventPriceCopy(now);
  const heading = scope.querySelector("[data-event-price-heading]");
  const example = scope.querySelector("[data-event-price-example]");
  if (heading) heading.innerHTML = copy.heading;
  if (example) example.textContent = copy.example;
}

if (typeof document !== "undefined" && document.querySelector("#festa60-event-schema")) {
  const refresh = () => refreshEventSchema(document);
  refresh();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refresh();
  });
  window.addEventListener("focus", refresh);
  window.setInterval(() => {
    if (document.visibilityState === "visible") refresh();
  }, 60_000);
}
