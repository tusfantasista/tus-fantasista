import assert from "node:assert/strict";

const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...args) { super(...(args.length ? args : ["2026-12-13T03:00:00Z"])); } };
const elements = Object.fromEntries(["start", "stop", "status", "consent", "estimate", "answer"].map((name) => [name, {
  hidden: false, checked: false, textContent: "", disabled: false, addEventListener(type, callback) { this[type] = callback; },
}]));
const root = { dataset: {}, hidden: true, querySelector(selector) { return elements[selector.match(/data-voice-([\w-]+)/)[1]]; } };
globalThis.document = { querySelectorAll: () => [root], createElement: () => ({ play: async () => {}, pause() {} }) };
globalThis.location = { hostname: "localhost" };
const track = { enabled: true, stop() {} };
const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
Object.defineProperty(globalThis, "navigator", { value: { mediaDevices: { getUserMedia: async () => stream } }, configurable: true });
const utterances = [];
globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
globalThis.speechSynthesis = { getVoices: () => [], speak: (utterance) => utterances.push(utterance), cancel() {} };
globalThis.window = { isSecureContext: true, RTCPeerConnection: true, speechSynthesis, SpeechSynthesisUtterance, addEventListener() {} };
let channel;
globalThis.RTCPeerConnection = class {
  addTrack() {} createDataChannel() { return channel = { sent: [], send(data) { this.sent.push(JSON.parse(data)); }, close() {} }; }
  async createOffer() { return { sdp: "v=0" }; } async setLocalDescription() {} async setRemoteDescription() { channel.onopen(); } close() {}
};
globalThis.fetch = async (url, options) => {
  if (url === "/api/festa60/config") return { ok: true, json: async () => ({ ok: true, application_open: true, pricing_version: "festa60-2026-v2" }) };
  return options?.method === "POST" ? { ok: true, text: async () => "v=0" } : { ok: true, json: async () => ({ available: true }) };
};
await import("../public/assets/js/festa60-voice.js");
elements.consent.checked = true;
await elements.start.click();
const send = (output) => channel.onmessage({ data: JSON.stringify({ type: "response.done", response: { status: "completed", output } }) });
send([{ type: "message", content: [{ type: "output_text", text: "同伴者はいらっしゃいますか？" }] }]);
assert.equal(track.enabled, false, "microphone must be muted during speech");
assert.equal(utterances[0].text, "同伴者はいらっしゃいますか？");
utterances[0].onend();
await new Promise((resolve) => setTimeout(resolve, 550));
assert.equal(track.enabled, true, "microphone must resume after speech");
send([{ type: "function_call", name: "calculate_festa_fee", call_id: "call1", arguments: JSON.stringify({ cohort: "obog_6_10", plan: "none", reception: "attending", companions: [] }) }]);
assert.match(elements.estimate.textContent, /12,000円/);
assert.match(utterances[1].text, /12,000円/);
assert.equal(track.enabled, false);
assert.deepEqual(channel.sent.map((event) => event.type), ["conversation.item.create"], "no automatic tool-response loop");
utterances[1].onend();
elements.stop.click();
console.log("FESTA voice conversation tests passed.");
