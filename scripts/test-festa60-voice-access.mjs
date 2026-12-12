import assert from "node:assert/strict";
import worker from "../public/_worker.js";

const path = "/api/festa60/voice-session";
const local = "http://localhost:8788";
const review = "https://fantasista-review-202605-staging.pages.dev";
const production = "https://tus-fantasista-festa60.pages.dev";
const env = { FESTA_VOICE_GEMINI_API_KEY: "test-key", ENVIRONMENT: "staging" };
const originalFetch = globalThis.fetch;

async function send(origin, init, bindings = env) {
  const response = await worker.fetch(new Request(`${origin}${path}`, init), bindings);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response;
}

try {
  let outboundCalls = 0;
  globalThis.fetch = async () => {
    outboundCalls += 1;
    throw new Error("Unexpected outbound request");
  };

  assert.equal((await send(production)).status, 404);
  assert.equal((await send(local, {}, { ...env, ENVIRONMENT: "production" })).status, 404);
  assert.equal((await send(review)).status, 401);
  assert.equal((await send(local, {}, {})).status, 503);
  assert.equal((await send(local, { method: "PUT" })).status, 405);
  assert.equal((await send(local, { method: "POST", headers: { Origin: local } })).status, 403);
  assert.equal((await send(local, {
    method: "POST",
    headers: { Origin: "https://example.com", "X-Festa-Voice-Consent": "accepted" },
  })).status, 403);
  assert.deepEqual(await (await send(local)).json(), { available: true });
  assert.equal(outboundCalls, 0);
  console.log("FESTA voice access tests passed.");
} finally {
  globalThis.fetch = originalFetch;
}
