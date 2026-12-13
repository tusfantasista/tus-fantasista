// Buffer audio until the returned transcript matches the intended words.
function normalize(text) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");
}

function wav(chunks, size) {
  const bytes = new Uint8Array(44 + size);
  const view = new DataView(bytes.buffer);
  const write = (offset, text) => [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  write(0, "RIFF"); view.setUint32(4, 36 + size, true); write(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 24000, true); view.setUint32(28, 48000, true); view.setUint16(32, 2, true);
  view.setUint16(34, 16, true); write(36, "data"); view.setUint32(40, size, true);
  let offset = 44;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return bytes;
}

export function generateRealtimeSpeech(socket, text) {
  return new Promise((resolve, reject) => {
    let done = false, size = 0, transcript = "";
    const chunks = [];
    const finish = (error, audio) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { socket.close(); } catch { /* already closed */ }
      if (error) reject(error); else resolve(audio);
    };
    const timer = setTimeout(() => finish(new Error("speech_timeout")), 25000);
    socket.addEventListener("message", ({ data }) => {
      try {
        const event = JSON.parse(data);
        if (event.type === "error") return finish(new Error("speech_error"));
        if (event.type === "session.created") {
          socket.send(JSON.stringify({ type: "session.update", session: { type: "realtime",
            output_modalities: ["audio"], audio: { output: { voice: "marin", format: { type: "audio/pcm", rate: 24000 } } } } }));
        } else if (event.type === "session.updated") {
          socket.send(JSON.stringify({ type: "response.create", response: { output_modalities: ["audio"],
            instructions: `次の文章だけを、内容を変更・追加せず、日本語で自然に正確に読み上げてください。\n${JSON.stringify(text)}` } }));
        } else if (event.type === "response.output_audio.delta") {
          const binary = atob(event.delta);
          size += binary.length;
          if (size > 6_000_000) return finish(new Error("speech_too_long"));
          chunks.push(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
        } else if (event.type === "response.output_audio_transcript.done") {
          transcript = event.transcript || "";
        } else if (event.type === "response.done") {
          if (event.response?.status !== "completed" || !size || normalize(transcript) !== normalize(text)) return finish(new Error("speech_mismatch"));
          finish(null, wav(chunks, size));
        }
      } catch { finish(new Error("speech_error")); }
    });
    socket.addEventListener("error", () => finish(new Error("speech_error")));
    socket.addEventListener("close", () => finish(new Error("speech_closed")));
    socket.accept();
  });
}
