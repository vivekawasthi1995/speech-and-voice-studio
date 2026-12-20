/**
 * 100% client-side acoustic DSP analysis (₹0 cost, works offline, zero upload).
 * Mirrors analyzer/acoustics.py using normalized first-peak autocorrelation
 * for pitch (F0) + Kharaj floor + RMS envelope for sustain, pauses & trailing volume drop.
 */

export interface AcousticMetrics {
  duration_sec: number;
  voiced_sec: number;
  pitch_median_hz: number | null;
  kharaj_floor_hz: number | null;
  pitch_delta_semitones: number | null;
  pitch_stability_st: number | null;
  longest_sustain_sec: number;
  pause_count: number;
  end_volume_drop_db: number;
  estimated_wpm: number | null;
  acoustics_engine: string;
}

function hzToSemitones(hz: number, ref = 100): number {
  return 12 * Math.log2(Math.max(hz, 1e-3) / ref);
}

function estimateFrameF0(samples: Float32Array, start: number, len: number, sr: number, fmin = 65, fmax = 420): number | null {
  let energy = 0;
  for (let i = 0; i < len; i++) {
    const v = samples[start + i];
    energy += v * v;
  }
  if (energy / len < 1e-4) return null;

  const minLag = Math.max(1, Math.floor(sr / fmax));
  const maxLag = Math.min(len - 2, Math.floor(sr / fmin));
  const lags: number[] = [];
  const corrs: number[] = [];

  for (let lag = minLag; lag < maxLag; lag++) {
    let num = 0;
    let den1 = 0;
    let den2 = 0;
    const limit = len - lag;
    for (let i = 0; i < limit; i++) {
      const a = samples[start + i];
      const b = samples[start + i + lag];
      num += a * b;
      den1 += a * a;
      den2 += b * b;
    }
    const c = num / (Math.sqrt(den1 * den2) + 1e-9);
    lags.push(lag);
    corrs.push(c);
  }

  if (corrs.length < 3) return null;
  let bestOverall = -1;
  let bestIdx = 0;
  for (let k = 0; k < corrs.length; k++) {
    if (corrs[k] > bestOverall) {
      bestOverall = corrs[k];
      bestIdx = k;
    }
  }
  if (bestOverall < 0.55) return null;

  // Pick FIRST strong local peak to avoid octave-halving at 2*period
  const thresh = Math.max(0.55, bestOverall * 0.9);
  for (let k = 1; k < corrs.length - 1; k++) {
    if (corrs[k] >= thresh && corrs[k] >= corrs[k - 1] && corrs[k] >= corrs[k + 1]) {
      return sr / lags[k];
    }
  }
  return sr / lags[bestIdx];
}

/** Downsample high-rate audio (e.g. 48kHz -> 16kHz) so pitch correlation runs fast in JS. */
function downsample(samples: Float32Array, sr: number, targetSr = 16000): { data: Float32Array; sr: number } {
  if (sr <= targetSr + 1000) return { data: samples, sr };
  const ratio = sr / targetSr;
  const outLen = Math.floor(samples.length / ratio);
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    out[i] = samples[Math.floor(i * ratio)];
  }
  return { data: out, sr: targetSr };
}

export function analyzePcm(rawSamples: Float32Array, rawSr: number, wordCount = 0): AcousticMetrics {
  const { data: samples, sr } = downsample(rawSamples, rawSr, 16000);
  const duration = samples.length / Math.max(1, sr);

  const frameSec = 0.03;
  const hopSec = 0.02;
  const frameLen = Math.max(160, Math.floor(sr * frameSec));
  const hopLen = Math.max(80, Math.floor(sr * hopSec));

  const rmsVals: number[] = [];
  for (let start = 0; start + frameLen <= samples.length; start += hopLen) {
    let sumSq = 0;
    for (let i = 0; i < frameLen; i++) {
      const v = samples[start + i];
      sumSq += v * v;
    }
    rmsVals.push(Math.sqrt(sumSq / frameLen));
  }

  let peakRms = 1e-6;
  for (const r of rmsVals) if (r > peakRms) peakRms = r;
  const voicedThresh = Math.max(0.012, peakRms * 0.14);
  const active = rmsVals.map((r) => r >= voicedThresh);

  let longestFrames = 0;
  let curV = 0;
  let pauses = 0;
  let curS = 0;
  const pauseMinFrames = Math.max(1, Math.floor(0.25 / hopSec));
  let seenVoice = false;

  for (const isV of active) {
    if (isV) {
      seenVoice = true;
      curV++;
      if (curV > longestFrames) longestFrames = curV;
      if (curS >= pauseMinFrames) pauses++;
      curS = 0;
    } else {
      curV = 0;
      if (seenVoice) curS++;
    }
  }

  const voicedRms = rmsVals.filter((_, i) => active[i]);
  let endDropDb = 0;
  if (voicedRms.length >= 10) {
    const n = voicedRms.length;
    const mid = voicedRms.slice(Math.floor(n * 0.2), Math.floor(n * 0.8));
    const tail = voicedRms.slice(Math.floor(n * 0.8));
    const midAvg = mid.reduce((a, b) => a + b, 0) / Math.max(1, mid.length);
    const tailAvg = tail.reduce((a, b) => a + b, 0) / Math.max(1, tail.length);
    endDropDb = Math.round(20 * Math.log10((tailAvg + 1e-6) / (midAvg + 1e-6)) * 10) / 10;
  }

  // Sample every 2nd active frame for pitch (fast even on 2-min recordings)
  const f0Vals: number[] = [];
  for (let idx = 0; idx < rmsVals.length; idx += 2) {
    if (!active[idx]) continue;
    const f0 = estimateFrameF0(samples, idx * hopLen, frameLen, sr);
    if (f0) f0Vals.push(f0);
  }

  let pitchMedian: number | null = null;
  let kharajFloor: number | null = null;
  let pitchDelta: number | null = null;
  let pitchStability: number | null = null;

  if (f0Vals.length >= 3) {
    f0Vals.sort((a, b) => a - b);
    pitchMedian = Math.round(f0Vals[Math.floor(f0Vals.length / 2)] * 10) / 10;
    kharajFloor = Math.round(f0Vals[Math.max(0, Math.floor(f0Vals.length * 0.1))] * 10) / 10;
    pitchDelta = Math.round(hzToSemitones(pitchMedian, kharajFloor) * 10) / 10;
    const sts = f0Vals.map((v) => hzToSemitones(v, pitchMedian!));
    const meanSt = sts.reduce((a, b) => a + b, 0) / sts.length;
    const variance = sts.reduce((a, s) => a + (s - meanSt) ** 2, 0) / sts.length;
    pitchStability = Math.round(Math.sqrt(variance) * 100) / 100;
  }

  const voicedSec = active.filter(Boolean).length * hopSec;
  const wpm = wordCount > 0 && duration > 1 ? Math.round((wordCount / duration) * 60) : null;

  return {
    duration_sec: Math.round(duration * 100) / 100,
    voiced_sec: Math.round(voicedSec * 100) / 100,
    pitch_median_hz: pitchMedian,
    kharaj_floor_hz: kharajFloor,
    pitch_delta_semitones: pitchDelta,
    pitch_stability_st: pitchStability,
    longest_sustain_sec: Math.round(longestFrames * hopSec * 100) / 100,
    pause_count: pauses,
    end_volume_drop_db: endDropDb,
    estimated_wpm: wpm,
    acoustics_engine: "browser-dsp",
  };
}

export async function analyzeAudioBlob(blob: Blob, wordCount = 0): Promise<AcousticMetrics> {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) throw new Error("Web Audio API is not available in this browser.");
  const ctx = new AC();
  try {
    const arr = await blob.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arr);
    const ch0 = audioBuf.getChannelData(0);
    return analyzePcm(ch0, audioBuf.sampleRate, wordCount);
  } finally {
    ctx.close().catch(() => {});
  }
}

/**
 * Fast live single-frame pitch (Hz) + RMS dB estimation for real-time voice tools.
 */
export function estimateLiveFrame(samples: Float32Array, sr: number): { hz: number | null; rms: number; db: number } {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) sumSq += samples[i] * samples[i];
  const rms = Math.sqrt(sumSq / Math.max(1, samples.length));
  const dbfs = 20 * Math.log10(Math.max(rms, 1e-5));
  // Intuitive vocal projection scale (~30 dB quiet room → ~95 dB strong stage shout)
  const db = Math.round(Math.max(25, Math.min(100, dbfs + 92)));
  if (rms < 0.012) return { hz: null, rms, db };
  const ds = downsample(samples, sr, 16000);
  const hz = estimateFrameF0(ds.data, 0, Math.min(ds.data.length, 640), ds.sr, 60, 480);
  return { hz: hz ? Math.round(hz * 10) / 10 : null, rms, db };
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function hzToMusicalNote(hz: number | null): string {
  if (!hz || hz < 40) return "—";
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

export function voiceArchetype(medianHz: number | null): { title: string; detail: string } {
  if (!medianHz) return { title: "Speak to measure", detail: "Speak naturally for 5–10 seconds to classify your vocal register." };
  if (medianHz < 105) return { title: "Deep Bass · Kharaj Authority", detail: "Rich, chest-anchored low frequency — iconic for narration, cinema & bass presence." };
  if (medianHz < 135) return { title: "Warm Baritone", detail: "Commanding, resonant speaking register — ideal for podcasts, leadership & stage." };
  if (medianHz < 175) return { title: "Clear Tenor / Low Alto", detail: "Balanced, agile mid-register with effortless clarity and dynamic range." };
  if (medianHz < 225) return { title: "Expressive Alto / Mezzo", detail: "Warm, articulate register with strong emotional nuance and projection." };
  return { title: "Bright Soprano", detail: "Crisp, high-clarity tone — pair with lower chest resonance for extra vocal warmth." };
}
