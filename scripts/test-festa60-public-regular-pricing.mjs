import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { CURRENT_PRICING_VERSION, ticketLineAmount, attendingPlanAmount } from "../public/assets/js/festa60-pricing.js";
const html = await fs.readFile("public/festa-60th/support/index.html", "utf8");
assert(!html.includes('id="support-period"'), "Expired periods are not selectable");
assert(!/超早期|早期申込|申込時期|2026年(?:10月31日|11月1日)/.test(html), "No obsolete public-period copy");
const matches = [...html.matchAll(/<td data-support-current-(amount|plan)="([^"]+)"(?: data-support-cohort="([^"]+)")? data-support-reception="([^"]+)">([\d,]+)円<\/td>/g)];
assert.equal(matches.length, 30);
for (const [,kind,key,cohort,reception,value] of matches) {
  const expected = kind === "amount"
    ? ticketLineAmount(key, "regular", reception, CURRENT_PRICING_VERSION)
    : attendingPlanAmount(key, cohort, "regular", reception, CURRENT_PRICING_VERSION);
  assert.equal(Number(value.replaceAll(",","")), expected, [key,cohort,reception].join(" "));
}
const js = await fs.readFile("public/assets/js/festa60-support.js", "utf8");
assert(!/periodSelect|feePeriodForDate/.test(js), "Calculator uses only regular fees, independently of clock");
const register = await fs.readFile("public/festa60-register/index.html","utf8");
assert.match(register, /id="fee_period" name="fee_period" type="hidden" value="regular"/);
assert(!/超早期|早期申込|申込時期|2026年(?:10月31日|11月1日)/.test(register));
const pages = ["public/festa-60th/index.html", "public/festa-60th/faq/index.html", "public/festa-60th/news/index.html", "public/festa-60th/terms/index.html", "public/festa-60th/legal/index.html", "public/archive/index.html", "public/news/festa60-registration-open/index.html", "public/news/festa60-site-open/index.html", "public/news/festa60-early-discount-extension/index.html","public/news/festa60-early-discount-20261101/index.html"];
for (const path of pages) {
  const page = await fs.readFile(path, "utf8");
  assert(!/超早期申込|早期申込割引|申込時期.{0,8}割引|2026年10月31日までの申込料金/.test(page), path);
}
console.log("PASS 30 static public prices, regular-only calculator, registration defaults and public copy");
// Execute the actual browser module with a small, isolated DOM fixture.
// This never loads a live page or fetches any endpoint.
const cell = (dataset = {}) => ({dataset, textContent: "", hidden: true});
const select = (value) => ({value, callbacks: [], addEventListener(name, fn){ if (name==="change") this.callbacks.push(fn); }, change(value){this.value=value; this.callbacks.forEach(fn=>fn());}});
const cohort = select(""), reception = select("attending");
const total = cell(), conditions = cell(), discount = cell(), title = cell();
const plan = cell({supportPlanAmount:"gold"});
const standard = cell({supportCurrentAmount:"obog_5_under",supportReception:"without_reception"});
const donation = cell({supportCurrentPlan:"gold",supportCohort:"obog",supportReception:"attending"});
const nodes = {"[data-support-current-amount]":[standard],"[data-support-current-plan]":[donation],"[data-support-total]":[total],"[data-support-conditions]":[conditions],"[data-support-discount]":[discount],"[data-support-price-heading]":[title],"[data-support-plan-amount]":[plan]};
const main = {querySelectorAll: key=>nodes[key]||[],addEventListener(){}};
const form = {hidden:true,querySelector: key=>key==="#support-cohort"?cohort:key==="#support-reception"?reception:null,closest:()=>main,addEventListener(){}};
globalThis.document={querySelector:key=>key==="main"?main:key==="[data-support-calculator]"?form:null,querySelectorAll:()=>[],addEventListener(){},visibilityState:"visible"};
globalThis.window={addEventListener(){},setInterval(){}};
globalThis.location={hash:""};
const RealDate=Date;
globalThis.Date=class extends RealDate {constructor(...args){super(...(args.length?args:["2026-10-30T12:00:00+09:00"]));}};
try {
  await import("../public/assets/js/festa60-support.js");
  assert.equal(form.hidden,false);
  assert.equal(standard.textContent,"7,000円");
  assert.equal(donation.textContent,"50,000円");
  for (const [key,a,b] of [["obog_5_under","11,000円","7,000円"],["obog_6_10","13,000円","9,000円"],["obog","15,000円","11,000円"]]) {
    cohort.change(key);
    reception.change("attending"); assert.equal(total.textContent,a);
    reception.change("without_reception"); assert.equal(total.textContent,b);
  }
  reception.change("attending"); assert.equal(plan.textContent,"50,000円");
  assert(!conditions.textContent.includes("申込時期"));
  console.log("PASS actual calculator module: six regular fees, gold, old browser clock, no network");
} finally {
  globalThis.Date=RealDate; delete globalThis.document; delete globalThis.window; delete globalThis.location;
}
