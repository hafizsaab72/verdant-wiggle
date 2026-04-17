/**
 * Sound Service – synthesises all game sounds at runtime using PCM math.
 * No audio asset files needed.  Sounds are generated once, cached to the
 * Expo temp directory as WAV, then kept in memory as expo-av Sound objects.
 *
 * API:
 *   SoundService.init()          – call once on app start
 *   SoundService.play('slide')   – play a sound by name
 *   SoundService.setEnabled(bool)
 */

import * as FileSystem from 'expo-file-system';
import { Audio }       from 'expo-av';

// ─── PCM helpers ──────────────────────────────────────────────────────

const SR = 22050; // sample rate

/** Build a 44-byte RIFF/WAV header + PCM data into a single Uint8Array. */
function buildWAV(samples: Float32Array): Uint8Array {
  const numSamples = samples.length;
  const dataBytes  = numSamples * 2;          // 16-bit samples
  const totalBytes = 44 + dataBytes;
  const buf = new ArrayBuffer(totalBytes);
  const dv  = new DataView(buf);

  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i));
  };

  str(0,  'RIFF');  dv.setUint32( 4, totalBytes - 8, true);
  str(8,  'WAVE');  str(12, 'fmt ');
  dv.setUint32(16, 16, true);   // fmt chunk size
  dv.setUint16(20,  1, true);   // PCM
  dv.setUint16(22,  1, true);   // mono
  dv.setUint32(24, SR,   true); // sample rate
  dv.setUint32(28, SR*2, true); // byte rate
  dv.setUint16(32,  2,   true); // block align
  dv.setUint16(34, 16,   true); // bits / sample
  str(36, 'data');  dv.setUint32(40, dataBytes, true);

  let off = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    const int16   = Math.round(clamped < 0 ? clamped * 0x8000 : clamped * 0x7FFF);
    dv.setInt16(off, int16, true);
    off += 2;
  }

  return new Uint8Array(buf);
}

function wavToBase64(wav: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < wav.length; i++) bin += String.fromCharCode(wav[i]);
  return btoa(bin);
}

function dur(ms: number) { return Math.floor(SR * ms / 1000); }
function pi2(f: number, t: number) { return Math.sin(2 * Math.PI * f * t); }
function exp(x: number) { return Math.exp(-x); }

// ─── Sound synthesisers ──────────────────────────────────────────────

/** Short whoosh: high→low frequency sweep */
function makeSlide(): Float32Array {
  const n = dur(130);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = i / n;
    const f = 520 - 340 * p;
    s[i] = 0.38 * exp(p * 6) * pi2(f, t);
  }
  return s;
}

/** Pleasant "ding" with harmonics: snake exits the board */
function makePop(): Float32Array {
  const n = dur(280);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = i / n;
    const env = exp(p * 7);
    s[i] = 0.45 * env * (
      0.55 * pi2(880,  t) +
      0.30 * pi2(1760, t) +
      0.15 * pi2(2640, t)
    );
  }
  return s;
}

/** Low "thud" + pitch drop: blocked move */
function makeBump(): Float32Array {
  const n = dur(110);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const p = i / n;
    const f = 160 - 90 * p;
    s[i] = 0.55 * exp(p * 18) * pi2(f, t);
  }
  return s;
}

/** Cheerful ascending C-E-G-C arpeggio: level complete */
function makeWin(): Float32Array {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  const noteN = dur(160);
  const total = notes.length * noteN;
  const s     = new Float32Array(total);
  notes.forEach((freq, ni) => {
    const start = ni * noteN;
    for (let i = 0; i < noteN; i++) {
      const t = i / SR;
      const p = i / noteN;
      const env = exp(p * 3.5);
      s[start + i] = 0.42 * env * (
        0.65 * pi2(freq,     t) +
        0.35 * pi2(freq * 2, t)
      );
    }
  });
  return s;
}

/** Soft click: button press / UI tap */
function makeClick(): Float32Array {
  const n = dur(55);
  const s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i / n;
    s[i] = 0.22 * exp(p * 30) * pi2(1200 - 400 * p, i / SR);
  }
  return s;
}

/** Three-note "heart lost" sting */
function makeHurt(): Float32Array {
  const notes = [440, 330, 220];
  const noteN = dur(100);
  const s     = new Float32Array(notes.length * noteN);
  notes.forEach((freq, ni) => {
    const start = ni * noteN;
    for (let i = 0; i < noteN; i++) {
      const t = i / SR;
      const p = i / noteN;
      s[start + i] = 0.40 * exp(p * 10) * pi2(freq, t);
    }
  });
  return s;
}

// ─── Service class ───────────────────────────────────────────────────

export type SoundName = 'slide' | 'pop' | 'bump' | 'win' | 'click' | 'hurt';

const synthesisers: Record<SoundName, () => Float32Array> = {
  slide: makeSlide,
  pop:   makePop,
  bump:  makeBump,
  win:   makeWin,
  click: makeClick,
  hurt:  makeHurt,
};

class _SoundService {
  private sounds:  Partial<Record<SoundName, Audio.Sound>> = {};
  private enabled  = true;
  private ready    = false;

  async init() {
    if (this.ready) return;
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });
      await Promise.all(
        (Object.keys(synthesisers) as SoundName[]).map(name => this._load(name))
      );
      this.ready = true;
    } catch (e) {
      // Graceful degradation: game works without audio
    }
  }

  private async _load(name: SoundName) {
    try {
      const pcm  = synthesisers[name]();
      const wav  = buildWAV(pcm);
      const b64  = wavToBase64(wav);
      const path = `${FileSystem.cacheDirectory}vw_${name}.wav`;
      await FileSystem.writeAsStringAsync(path, b64, {
        encoding: FileSystem.EncodingType.Base64,
      });
      const { sound } = await Audio.Sound.createAsync(
        { uri: path },
        { shouldPlay: false, volume: 1.0 }
      );
      this.sounds[name] = sound;
    } catch {
      // Missing one sound is not fatal
    }
  }

  setEnabled(v: boolean) { this.enabled = v; }

  async play(name: SoundName) {
    if (!this.enabled) return;
    const sound = this.sounds[name];
    if (!sound) return;
    try {
      await sound.setPositionAsync(0);
      await sound.playAsync();
    } catch {
      // If sound is in a bad state, ignore
    }
  }

  async unload() {
    await Promise.all(
      Object.values(this.sounds).map(s => s?.unloadAsync().catch(() => {}))
    );
    this.sounds = {};
    this.ready  = false;
  }
}

export const SoundService = new _SoundService();
