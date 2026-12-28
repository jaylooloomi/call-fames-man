// Batch render quanta into ~40 ms frames, without routing the mic to speakers.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(Math.ceil((sampleRate * 0.04) / 128) * 128);
    this.offset = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    this.buffer.set(input, this.offset);
    this.offset += input.length;
    if (this.offset === this.buffer.length) {
      this.port.postMessage(this.buffer);
      this.offset = 0;
    }
    return true;
  }
}
registerProcessor("capture", Capture);
