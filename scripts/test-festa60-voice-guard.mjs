import assert from "node:assert/strict";
import { guardVoiceReply } from "../public/assets/js/festa60-voice-guard.js";

for (const text of ["参加費は17,000円です。", "料金は１７０００です。", "一万七千です。", "いちまんななせんえんです。", "12000です。 "]) {
  assert.equal(guardVoiceReply(text), "料金は、確認した条件に基づく計算結果をご確認ください。");
}
assert.equal(guardVoiceReply("同伴者はいらっしゃいますか？"), "同伴者はいらっしゃいますか？");
assert.equal(guardVoiceReply("2027年に開催します。"), "2027年に開催します。");
console.log("FESTA voice guard tests passed.");
