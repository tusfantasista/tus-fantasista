import assert from "node:assert/strict";
import { mock } from "node:test";
import worker from "../public/_worker.js";
import { feePeriodForDate, FEE_PERIOD_END_MS, ticketAmount } from "../public/assets/js/festa60-pricing.js";

const midnight = Date.parse("2027-01-01T00:00:00+09:00");
const origin = "https://registration.example.invalid";
const env = {
  ENVIRONMENT: "staging",
  APPLICATION_RATE_LIMITER: { async limit() { return { success: true }; } },
  get DB() { throw new Error("An obsolete quote must not reach the database"); },
};
const ctx = { waitUntil() { throw new Error("Unexpected background work"); } };
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error("Unexpected external request"); };
mock.timers.enable({ apis: ["Date"], now: midnight - 1 });
try {
  assert.equal(FEE_PERIOD_END_MS.year_end, midnight);
  for (const [now, period] of [[midnight - 1, "year_end"], [midnight, "regular"]]) {
    mock.timers.setTime(now);
    const response = await worker.fetch(new Request(origin + "/api/festa60/config"), env, ctx);
    const config = await response.json();
    assert.equal(config.server_time_ms, now);
    assert.equal(config.application_open, true);
    assert.equal(config.fee_period, period);
    assert.equal(feePeriodForDate(now), period);
    assert.equal(ticketAmount("obog", 0, period), now === midnight ? 15000 : 14000);
  }

  // Simulate a POST arriving just after midnight, including pre-update tabs
  // that submitted a period but no explicit expected amount.
  const stale = { family_name: "確認", given_name: "見本", family_name_kana: "かくにん",
    given_name_kana: "みほん", email: "fee@example.invalid", ticket_type: "obog",
    graduation_year: 2015, school_lineage: "tus_obog", reception_attendance: "attending",
    privacy_consent: true, photo_consent: true, cancellation_policy_consent: true,
    companions: [], companion_count: 0, fee_period: "year_end" };
  for (const action of ["submit_online", "preview_bank_transfer"]) {
    for (const quote of [{}, { expected_amount_jpy: 14000 }, { fee_period: "regular", expected_amount_jpy: 14000 }]) {
      const payment_method = action === "submit_online" ? "stripe" : "bank_transfer";
      const response = await worker.fetch(new Request(origin + "/api/festa60/applications", {
        method: "POST", headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ ...stale, ...quote, action, payment_method }),
      }), env, ctx);
      const result = await response.json();
      assert.equal(response.status, 409, JSON.stringify(result));
      assert.equal(result.error, "fee_changed");
      assert.equal(result.fee_period, "regular");
      assert.equal(result.amount_jpy, 15000);
    }
  }
  console.log("PASS JST midnight, public config, late card and bank quotes, legacy forms");
} finally {
  mock.timers.reset();
  globalThis.fetch = originalFetch;
}
