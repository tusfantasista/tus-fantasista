import assert from "node:assert/strict";
import { handleFestaVoiceSpeech } from "../public/festa60-voice-api.js";

const env = { ENVIRONMENT: "staging", FESTA60_CHAT_OPENAI_API_KEY: "test-only" };
const url = "http://localhost/api/festa60/voice-speech";
const headers = { Origin: "http://localhost", "X-Festa-Voice-Consent": "accepted", "Content-Type": "application/json" };
let sent;
globalThis.fetch = async (target, options) => {
  assert.equal(target, "https://api.openai.com/v1/audio/speech");
  sent = JSON.parse(options.body);
  return new Response("mock audio", { headers: { "Content-Type": "audio/mpeg" } });
};
const request = (body, customHeaders = headers) => new Request(url, { method: "POST", headers: customHeaders, body: JSON.stringify(body) });
assert.equal((await handleFestaVoiceSpeech(request({ text: "こんにちは" }, { Origin: "http://localhost" }), env)).status, 403);
assert.equal((await handleFestaVoiceSpeech(request({ text: "x".repeat(501) }), env)).status, 400);
const response = await handleFestaVoiceSpeech(request({ text: "参加費は12,000円です。" }), env);
assert.equal(response.status, 200);
assert.equal(response.headers.get("content-type"), "audio/mpeg");
assert.equal(sent.model, "gpt-4o-mini-tts");
assert.equal(sent.input, "参加費は12,000円です。");
assert.equal(await response.text(), "mock audio");
assert.equal((await handleFestaVoiceSpeech(request({ text: "こんにちは" }), { ...env, ENVIRONMENT: "production" })).status, 404);
console.log("FESTA speech API tests passed.");
