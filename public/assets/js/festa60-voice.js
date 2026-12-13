import { calculateVoiceEstimate } from "./festa60-voice-pricing.js";
import { guardVoiceReply } from "./festa60-voice-guard.js";

const endpoint = "/api/festa60/voice-session";
const reviewHost = ".fantasista-review-202605-staging.pages.dev";
const localHosts = ["localhost", "127.0.0.1", "[::1]"];

for (const root of document.querySelectorAll("[data-festa-voice]")) {
  if (!location.hostname.endsWith(reviewHost) && !localHosts.includes(location.hostname)) continue;
  const startButton = root.querySelector("[data-voice-start]");
  const stopButton = root.querySelector("[data-voice-stop]");
  const status = root.querySelector("[data-voice-status]");
  const consent = root.querySelector("[data-voice-consent]");
  const estimate = root.querySelector("[data-voice-estimate]");
  const answer = root.querySelector("[data-voice-answer]");
  let active = null;

  function speak(text) {
    answer.textContent = text;
    answer.hidden = false;
    const session = active;
    if (!session) return;
    clearTimeout(session.resumeMicTimer);
    session.pendingSpeech = (session.pendingSpeech || 0) + 1;
    session.stream?.getAudioTracks().forEach((track) => { track.enabled = false; });
    show("live", "回答を読み上げています。読み上げ後にお話しください。");
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      session.pendingSpeech--;
      if (session.pendingSpeech || active !== session) return;
      session.resumeMicTimer = setTimeout(() => {
        if (active !== session || session.pendingSpeech) return;
        session.stream?.getAudioTracks().forEach((track) => { track.enabled = true; });
        show("live", session.fallbackSpeech ? "AI音声を利用できないため、端末の音声で読み上げました。相談を続けられます。" : "相談中です。日本語でお話しください。");
      }, 500);
    };
    const play = async () => {
      if (active !== session) return;
      try {
        const response = await fetch("/api/festa60/voice-speech", { method: "POST", signal: session.abort.signal,
          headers: { "content-type": "application/json", "X-Festa-Voice-Consent": "accepted" }, body: JSON.stringify({ text }) });
        if (!response.ok) throw new Error("speech_unavailable");
        const blob = await response.blob();
        if (active !== session) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        session.speechAudio = audio;
        try {
          await new Promise((resolve, reject) => {
            session.cancelSpeech = resolve;
            audio.onended = resolve;
            audio.onerror = reject;
            audio.play().catch(reject);
          });
        } finally {
          URL.revokeObjectURL(url);
          if (session.speechAudio === audio) session.speechAudio = null;
          session.cancelSpeech = null;
        }
      } catch {
        if (active !== session || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
        session.fallbackSpeech = true;
        await new Promise((resolve) => {
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = "ja-JP";
          const voice = speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith("ja"));
          if (voice) utterance.voice = voice;
          utterance.onend = resolve;
          utterance.onerror = resolve;
          session.cancelSpeech = resolve;
          try { speechSynthesis.speak(utterance); } catch { resolve(); }
        });
      }
    };
    session.speechQueue = (session.speechQueue || Promise.resolve()).then(play).finally(finish);
  }

  function show(state, text) {
    root.dataset.voiceState = state;
    status.textContent = text;
    startButton.disabled = Boolean(active) || !consent.checked;
    stopButton.disabled = !active;
  }

  function stop(message, state = "idle") {
    const session = active;
    if (!session) return;
    active = null;
    clearTimeout(session.timer);
    clearTimeout(session.resumeMicTimer);
    session.abort.abort();
    session.channel?.close();
    session.peer?.close();
    session.stream?.getTracks().forEach((track) => track.stop());
    session.speechAudio?.pause();
    session.cancelSpeech?.();
    window.speechSynthesis?.cancel();
    session.audio?.pause();
    if (session.audio) session.audio.srcObject = null;
    show(state, message);
  }

  function handleEvent(session, message) {
    if (active !== session) return;
    let event;
    try { event = JSON.parse(message.data); } catch { return; }
    if (event.type === "error") {
      stop("音声相談でエラーが発生しました。もう一度お試しください。", "error");
      return;
    }
    if (event.type !== "response.done") return;
    if (event.response?.status === "failed") {
      stop("音声相談の応答に失敗しました。もう一度お試しください。", "error");
      return;
    }
    if (event.response?.status !== "completed") return;
    const calls = (event.response?.output || []).filter((item) => item.type === "function_call");
    for (const item of event.response?.output || []) {
      if (item.type !== "message") continue;
      const text = (item.content || []).filter((part) => part.type === "output_text").map((part) => part.text).join(" ");
      if (text) speak(guardVoiceReply(text));
    }
    for (const call of calls) {
      let result = { error: "条件を確認できません。申込画面をご確認ください。" };
      let args;
      estimate.hidden = true;
      try {
        args = JSON.parse(call.arguments);
        if (call.name === "calculate_festa_fee") result = calculateVoiceEstimate(args, session.pricing);
      } catch { /* Send a safe error instead of guessing a fee. */ }
      if (Number.isSafeInteger(result.amount_jpy) && result.amount_jpy >= 0) {
        const cohorts = { obog: "卒部11年目以上", obog_6_10: "卒部6〜10年目", obog_5_under: "卒部1〜5年目" };
        const plans = { none: "通常参加", bronze: "ブロンズ", silver: "シルバー", gold: "ゴールド", platinum: "プラチナ" };
        const detail = `${cohorts[args.cohort]}、${plans[args.plan]}、懇親会${args.reception === "attending" ? "参加" : "不参加"}、同伴者${args.companions.length}人`;
        const text = `${detail}の場合、参加費は合計${result.amount_jpy.toLocaleString("ja-JP")}円です。申込画面でもご確認ください。`;
        estimate.textContent = text;
        estimate.hidden = false;
        speak(text);
        result = { ok: true, message: "計算結果を画面と音声で案内しました。金額は繰り返さないでください。" };
      } else {
        speak(result.error);
      }
      session.channel.send(JSON.stringify({ type: "conversation.item.create", item: {
        type: "function_call_output", call_id: call.call_id, output: JSON.stringify(result),
      } }));
    }
  }

  async function start() {
    if (active || !consent.checked) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      show("error", "このブラウザでは音声相談を利用できません。FAQをご覧ください。");
      return;
    }
    const session = { abort: new AbortController() };
    estimate.hidden = true;
    answer.hidden = true;
    active = session;
    show("connecting", "マイクを準備しています。許可を求められた場合は、マイクを許可してください。");
    session.timer = setTimeout(() => stop("接続に時間がかかりました。もう一度お試しください。", "error"), 45000);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (active !== session) { stream.getTracks().forEach((track) => track.stop()); return; }
      session.stream = stream;
      session.peer = new RTCPeerConnection();
      session.audio = document.createElement("audio");
      session.audio.autoplay = true;
      session.peer.ontrack = (event) => { session.audio.srcObject = event.streams[0]; session.audio.play().catch(() => {}); };
      session.peer.onconnectionstatechange = () => {
        if (active === session && ["failed", "closed"].includes(session.peer.connectionState)) stop("音声の接続が切れました。", "error");
      };
      stream.getTracks().forEach((track) => session.peer.addTrack(track, stream));
      session.channel = session.peer.createDataChannel("oai-events");
      session.channel.onmessage = (event) => handleEvent(session, event);
      session.channel.onopen = () => {
        if (active !== session) return;
        clearTimeout(session.timer);
        session.timer = setTimeout(() => stop("試用時間に達したため終了しました。"), 180000);
        show("live", "相談中です。日本語でお話しください。");
      };
      const pricingResponse = await fetch("/api/festa60/config", { cache: "no-store", signal: session.abort.signal });
      session.pricing = pricingResponse.ok ? await pricingResponse.json() : null;
      const offer = await session.peer.createOffer();
      await session.peer.setLocalDescription(offer);
      const response = await fetch(endpoint, { method: "POST", cache: "no-store", signal: session.abort.signal,
        headers: { "content-type": "application/sdp", "X-Festa-Voice-Consent": "accepted" }, body: offer.sdp });
      if (!response.ok) throw new Error("connection_failed");
      const answer = await response.text();
      if (active !== session) return;
      await session.peer.setRemoteDescription({ type: "answer", sdp: answer });
    } catch (error) {
      if (active !== session) return;
      stop(error.name === "NotAllowedError" ? "マイクの利用を許可してください。" : "音声相談に接続できませんでした。時間をおいてお試しください。", "error");
    }
  }

  consent.checked = false;
  consent.addEventListener("change", () => {
    if (!consent.checked && active) stop("音声相談を終了しました。");
    else startButton.disabled = !consent.checked || Boolean(active);
  });
  startButton.addEventListener("click", start);
  stopButton.addEventListener("click", () => stop("音声相談を終了しました。"));
  window.addEventListener("pagehide", () => stop("音声相談を終了しました。"));
  fetch(endpoint, { cache: "no-store" }).then(async (response) => {
    if (response.ok && (await response.json()).available) {
      show("idle", "内容を確認してから音声相談を開始してください。");
      root.hidden = false;
    }
  }).catch(() => {});
}
