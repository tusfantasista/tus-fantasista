const targetSampleRate = 16000;
const samplesPerMessage = 640;

class FestaVoiceCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.enabled = false;
    this.sourceSamplesPerTargetSample = sampleRate / targetSampleRate;
    this.samplesUntilTarget = this.sourceSamplesPerTargetSample;
    this.total = 0;
    this.samples = 0;
    this.pcm = new DataView(new ArrayBuffer(samplesPerMessage * 2));
    this.port.onmessage = (event) => {
      this.enabled = event.data.enabled === true;
    };
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!this.enabled || !channel) return true;

    // Average the source samples over each output sample's time interval.
    for (const sample of channel) {
      let remaining = 1;
      while (remaining >= this.samplesUntilTarget) {
        this.total += sample * this.samplesUntilTarget;
        remaining -= this.samplesUntilTarget;
        const value = Math.max(-1, Math.min(1, this.total / this.sourceSamplesPerTargetSample));
        this.pcm.setInt16(this.samples * 2, value * (value < 0 ? 32768 : 32767), true);
        this.samples += 1;
        this.total = 0;
        this.samplesUntilTarget = this.sourceSamplesPerTargetSample;
        if (this.samples === samplesPerMessage) {
          this.port.postMessage(this.pcm.buffer, [this.pcm.buffer]);
          this.pcm = new DataView(new ArrayBuffer(samplesPerMessage * 2));
          this.samples = 0;
        }
      }
      this.total += sample * remaining;
      this.samplesUntilTarget -= remaining;
    }
    return true;
  }
}

registerProcessor("festa-voice-capture", FestaVoiceCapture);
