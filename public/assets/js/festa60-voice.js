import { calculateVoiceEstimate } from "./festa60-voice-pricing.js";

const sessionEndpoint = "/api/festa60/voice-session";
const socketEndpoint = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";
const microphoneMimeType = "audio/pcm;rate=16000";
const playbackRate = 24000;
const startTimeoutMs = 45000;
const maxBufferedBytes = 65536;
const maxQueuedSeconds = 30;
const reviewHost = "fantasista-review-202605-staging.pages.dev";
const allowedHosts = new Set(["localhost", "127.0.0.1", "[::1]", reviewHost]);
const decoder = new TextDecoder();

document.querySelectorAll("[data-festa-voice]").forEach((root) => {
  const { hostname } = window.location;
  if (!allowedHosts.has(hostname) && !hostname.endsWith(`.${reviewHost}`)) return;
  const startButton = root.querySelector("[data-voice-start]");
  const stopButton = root.querySelector("[data-voice-stop]");
  const status = root.querySelector("[data-voice-status]");
  const consent = root.querySelector("[data-voice-consent]");
  if (!startButton || !stopButton || !status || !consent) return;

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  let active = null;
  let restoreStartFocus = false;

  function show(state, message) {
    root.dataset.voiceState = state;
    status.textContent = message;
    startButton.disabled = Boolean(active) || !consent.checked;
    stopButton.disabled = !active;
  }

  function stopPlayback(session) {
    for (const source of session.playing) source.stop();
    session.playing.clear();
    session.nextAudioAt = 0;
  }

  function stop(message, state = "idle", restoreFocus = true) {
    const session = active;
    if (!session) return;
    active = null;
    clearTimeout(session.timer);
    session.abort.abort();
    session.input?.disconnect();
    if (session.capture) {
      session.capture.port.onmessage = null;
      session.capture.disconnect();
      session.capture.port.close();
    }
    session.microphone?.getTracks().forEach((track) => track.stop());
    stopPlayback(session);
    if (session.socket?.readyState === WebSocket.CONNECTING || session.socket?.readyState === WebSocket.OPEN) {
      session.socket.close(1000);
    }
    if (session.audio && session.audio.state !== "closed") {
      session.audio.close().catch(() => {});
    }
    show(state, message);
    if (restoreFocus && !startButton.disabled &&
      (document.activeElement === stopButton || restoreStartFocus)) {
      startButton.focus();
    }
    restoreStartFocus = false;
  }

  function playAudio(session, encoded) {
    const pcm = atob(encoded);
    const frames = Math.floor(pcm.length / 2);
    if (!frames) return;
    const time = session.audio.currentTime;
    const startAt = Math.max(time + 0.03, session.nextAudioAt);
    if (startAt + frames / playbackRate - time > maxQueuedSeconds) {
      stop("音声の再生が追いつかなくなりました。もう一度お試しください。", "error");
      return;
    }

    const buffer = session.audio.createBuffer(1, frames, playbackRate);
    const output = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      const sample = pcm.charCodeAt(i * 2) | (pcm.charCodeAt(i * 2 + 1) << 8);
      output[i] = (sample >= 32768 ? sample - 65536 : sample) / 32768;
    }
    const source = session.audio.createBufferSource();
    source.buffer = buffer;
    source.connect(session.audio.destination);
    source.onended = () => {
      source.disconnect();
      session.playing.delete(source);
      if (active === session && !session.playing.size && root.dataset.voiceState === "speaking") {
        show("live", "相談中です。日本語でお話しください。");
      }
    };
    session.playing.add(source);
    session.nextAudioAt = startAt + buffer.duration;
    source.start(startAt);
    if (root.dataset.voiceState !== "speaking") show("speaking", "AIが回答しています。");
  }

  function connect(session, config) {
    const url = new URL(socketEndpoint);
    url.searchParams.set("access_token", config.token);
    const socket = session.socket = new WebSocket(url);
    socket.binaryType = "arraybuffer";
    socket.onopen = () => {
      if (active !== session) return;
      socket.send(JSON.stringify({
        setup: {
          model: config.model,
          generationConfig: { responseModalities: ["AUDIO"] },
        },
      }));
    };
    socket.onmessage = ({ data }) => {
      if (active !== session) return;
      try {
        const message = JSON.parse(typeof data === "string" ? data : decoder.decode(data));
        if ("setupComplete" in message && !session.ready) {
          clearTimeout(session.timer);
          session.timer = setTimeout(
            () => stop("利用時間に達したため、音声相談を終了しました。"),
            config.maxSeconds * 1000,
          );
          session.ready = true;
          session.capture.port.postMessage({ enabled: true });
          show("live", "相談中です。日本語でお話しください。");
          return;
        }
        if (message.goAway) {
          stop("音声相談を終了しました。続ける場合はもう一度開始してください。");
          return;
        }
        if (message.error) {
          stop("音声相談に接続できませんでした。時間をおいてお試しください。", "error");
          return;
        }
        if (message.toolCall?.functionCalls) {
          const responses = message.toolCall.functionCalls.map((call) => {
            const result = call.name === "calculate_festa_fee"
              ? calculateVoiceEstimate(call.args, session.pricing)
              : { error: "この機能は利用できません。" };
            return { id: call.id, name: call.name, response: { result } };
          });
          socket.send(JSON.stringify({ toolResponse: { functionResponses: responses } }));
        }
        const content = message.serverContent;
        if (content?.interrupted) stopPlayback(session);
        for (const part of content?.modelTurn?.parts ?? []) {
          const audio = part.inlineData;
          if (audio?.mimeType?.startsWith("audio/pcm") && typeof audio.data === "string") {
            playAudio(session, audio.data);
            if (active !== session) return;
          }
        }
        if (content?.interrupted && !session.playing.size) {
          show("live", "相談中です。日本語でお話しください。");
        }
      } catch {
        stop("音声を受信できませんでした。もう一度お試しください。", "error");
      }
    };
    socket.onclose = ({ code }) => {
      if (active !== session) return;
      if (code === 1000) {
        stop("音声相談を終了しました。");
      } else {
        stop("音声相談の接続が切れました。時間をおいてお試しください。", "error");
      }
    };
    socket.onerror = () => {
      if (active === session) {
        stop("音声相談に接続できませんでした。時間をおいてお試しください。", "error");
      }
    };
  }

  async function start() {
    if (active || !consent.checked) return;
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !AudioContext || !window.AudioWorkletNode) {
      show("error", "このブラウザでは音声相談を利用できません。FAQをご覧ください。");
      return;
    }
    const session = {
      abort: new AbortController(),
      nextAudioAt: 0,
      playing: new Set(),
      ready: false,
    };
    active = session;
    restoreStartFocus = document.activeElement === startButton;
    show("connecting", "マイクを準備しています。許可を求められた場合は、マイクを許可してください。");
    if (restoreStartFocus) stopButton.focus();
    session.timer = setTimeout(
      () => stop("音声相談の準備に時間がかかっています。もう一度お試しください。", "error"),
      startTimeoutMs,
    );
    try {
      // Resume under the Start button's user gesture for mobile Safari.
      session.audio = new AudioContext();
      const resume = session.audio.resume();
      const initializeCapture = session.audio.audioWorklet.addModule(
        new URL("./festa60-voice-worklet.js", import.meta.url),
      );
      const getMicrophone = navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      }).then((stream) => {
        if (active === session) session.microphone = stream;
        else stream.getTracks().forEach((track) => track.stop());
      });
      await Promise.all([resume, initializeCapture, getMicrophone]);
      if (active !== session) return;
      session.input = session.audio.createMediaStreamSource(session.microphone);
      session.capture = new AudioWorkletNode(session.audio, "festa-voice-capture");
      session.capture.port.onmessage = ({ data }) => {
        const socket = session.socket;
        if (active !== session || !session.ready || socket?.readyState !== WebSocket.OPEN) return;
        if (socket.bufferedAmount > maxBufferedBytes) {
          stop("接続が不安定です。時間をおいてお試しください。", "error");
          return;
        }
        const bytes = new Uint8Array(data);
        socket.send(JSON.stringify({
          realtimeInput: {
            audio: { mimeType: microphoneMimeType, data: btoa(String.fromCharCode(...bytes)) },
          },
        }));
      };
      session.capture.onprocessorerror = () => {
        if (active === session) stop("マイクの音声を取得できませんでした。", "error");
      };
      for (const track of session.microphone.getAudioTracks()) {
        track.addEventListener("ended", () => {
          if (active === session) stop("マイクの接続が切れました。もう一度お試しください。", "error");
        });
      }
      session.input.connect(session.capture);
      // The capture node outputs silence, but needs a live audio graph.
      session.capture.connect(session.audio.destination);
      show("connecting", "音声相談に接続しています。");

      const pricingResponse = await fetch("/api/festa60/config", { cache: "no-store", signal: session.abort.signal });
      session.pricing = pricingResponse.ok ? await pricingResponse.json() : null;
      if (active !== session) return;
      const response = await fetch(sessionEndpoint, {
        method: "POST",
        cache: "no-store",
        headers: { accept: "application/json", "X-Festa-Voice-Consent": "accepted" },
        signal: session.abort.signal,
      });
      if (active !== session) return;
      if (response.status === 429) {
        stop("ただいま音声相談の利用上限に達しています。時間をおいてお試しください。", "error");
        return;
      }
      if (!response.ok) {
        stop("ただいま音声相談を利用できません。FAQをご覧ください。", "error");
        return;
      }
      const config = await response.json();
      if (active !== session) return;
      if (typeof config?.token !== "string" || !config.token ||
        typeof config.model !== "string" || !config.model.startsWith("models/") ||
        !Number.isInteger(config.maxSeconds) || config.maxSeconds < 1) {
        throw new Error("Invalid voice session");
      }
      connect(session, config);
    } catch (error) {
      if (active !== session) return;
      const message = error.name === "NotAllowedError"
        ? "マイクが許可されていません。ブラウザの設定でマイクを許可してからお試しください。"
        : "音声相談を開始できませんでした。マイクと接続をご確認ください。";
      stop(message, "error");
    }
  }

  async function discover() {
    try {
      const response = await fetch(sessionEndpoint, {
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      if (response.ok && (await response.json()).available === true) {
        show("idle", "同意にチェックを入れてから、音声相談を開始してください。");
        root.hidden = false;
      }
    } catch {
      // The pilot is hidden wherever the session endpoint isn't available.
    }
  }

  consent.checked = false;
  consent.addEventListener("change", () => {
    if (!consent.checked && active) {
      stop("音声相談を終了しました。");
    } else {
      startButton.disabled = !consent.checked || Boolean(active);
    }
  });
  startButton.addEventListener("click", start);
  stopButton.addEventListener("click", () => stop("音声相談を終了しました。"));
  window.addEventListener("pagehide", () => stop("音声相談を終了しました。", "idle", false));
  discover();
});
