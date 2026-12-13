import assert from "node:assert/strict";
import { handleFestaVoiceSpeech } from "../public/festa60-voice-api.js";

const env = { ENVIRONMENT: "staging", FESTA60_CHAT_OPENAI_API_KEY: "test-only" };
const url = "http://localhost/api/festa60/voice-speech";
const headers = { Origin: "http://localhost", "X-Festa-Voice-Consent": "accepted", "Content-Type": "application/json" };
let sent;
let spoken = "参加費は12,000円です。";
globalThis.fetch = async (target, options) => {
  assert.equal(target, "https://api.openai.com/v1/realtime?model=gpt-realtime-2.1-mini");
  assert.equal(options.headers.Upgrade, "websocket");
  const handlers = {};
  const emit = (type, data) => handlers.message({ data: JSON.stringify({ type, ...data }) });
  return { webSocket: {
    addEventListener(type, callback) { handlers[type] = callback; },
    accept() { queueMicrotask(() => emit("session.created", {})); },
    send(data) {
      const event = JSON.parse(data);
      if (event.type === "session.update") queueMicrotask(() => emit("session.updated", {}));
      if (event.type === "response.create") {
        sent = event.response;
        queueMicrotask(() => {
          emit("response.output_audio.delta", { delta: btoa("1234") });
          emit("response.output_audio_transcript.done", { transcript: spoken });
          emit("response.done", { response: { status: "completed" } });
        });
      }
    }, close() {},
  } };
};
const request = (body, customHeaders = headers) => new Request(url, { method: "POST", headers: customHeaders, body: JSON.stringify(body) });
assert.equal((await handleFestaVoiceSpeech(request({ text: "こんにちは" }, { Origin: "http://localhost" }), env)).status, 403);
assert.equal((await handleFestaVoiceSpeech(request({ text: "x".repeat(501) }), env)).status, 400);
const response = await handleFestaVoiceSpeech(request({ text: "参加費は12,000円です。" }), env);
assert.equal(response.status, 200);
assert.equal(response.headers.get("content-type"), "audio/wav");
assert.match(sent.instructions, /12,000円/);
assert.equal((await response.arrayBuffer()).byteLength, 48);
spoken = "参加費は17,000円です。";
assert.equal((await handleFestaVoiceSpeech(request({ text: "参加費は12,000円です。" }), env)).status, 503);
assert.equal((await handleFestaVoiceSpeech(request({ text: "こんにちは" }), { ...env, ENVIRONMENT: "production" })).status, 404);
console.log("FESTA speech API tests passed.");
