import assert from "node:assert/strict";
import { calculateVoiceEstimate } from "../public/assets/js/festa60-voice-pricing.js";

const config = { ok: true, application_open: true, pricing_version: "festa60-2026-v2" };
const args = { cohort: "obog_6_10", plan: "none", reception: "attending", companions: [] };
const december = new Date("2026-12-13T03:00:00Z");
const january = new Date("2027-01-01T03:00:00Z");
assert.equal(calculateVoiceEstimate(args, config, december).amount_jpy, 12000);
assert.equal(calculateVoiceEstimate(args, config, january).amount_jpy, 13000);
assert.equal(calculateVoiceEstimate({ ...args, reception: "without_reception" }, config, december).amount_jpy, 8000);
assert.equal(calculateVoiceEstimate({ ...args, plan: "bronze", companions: [{ type: "adult", reception: "attending" }, { type: "child", reception: "without_reception" }] }, config, december).amount_jpy, 26000);
assert.ok(calculateVoiceEstimate({ ...args, companions: undefined }, config, december).error);
assert.ok(calculateVoiceEstimate({ ...args, reception: "without_reception", companions: [{ type: "adult", reception: "attending" }] }, config, december).error);
assert.ok(calculateVoiceEstimate(args, { ...config, application_open: false }, december).error);
assert.ok(calculateVoiceEstimate(args, { ...config, pricing_version: "unknown" }, december).error);
assert.ok(calculateVoiceEstimate(args, config, new Date("2027-02-01T00:00:00+09:00")).error);
console.log("FESTA voice pricing tests passed.");
