import {
  DIALOGUE_CUES,
  DialogueCue,
  JUMP_SCARES,
  SOUND_EVENTS,
  SoundEventCue,
  isInDeadSilence,
} from './timeline';

export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private voiceGain: GainNode | null = null;

  private muted = false;
  private volume = 0.85;
  private initialized = false;

  private triggeredCues = new Set<string>();
  private triggeredEvents = new Set<string>();
  private triggeredScares = new Set<string>();

  private audioCache = new Map<string, AudioBuffer>();
  private pendingFetches = new Map<string, Promise<AudioBuffer | null>>();
  private activeVoiceSource: AudioBufferSourceNode | null = null;

  public async unlock(): Promise<void> {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupAmbienceGraph();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume().catch(() => {});
    }
    this.initialized = true;
  }

  private setupAmbienceGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(ctx.destination);

    this.voiceGain = ctx.createGain();
    this.voiceGain.gain.value = 1.15;
    this.voiceGain.connect(this.masterGain);

    // Continuous ominous horror sub-bass drone
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.0001;
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 145;
    this.droneGain.connect(droneFilter);
    droneFilter.connect(this.masterGain);

    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 41.2; // Low E1
    this.droneOsc1.connect(this.droneGain);
    this.droneOsc1.start();

    this.droneOsc2 = ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 43.4; // Unsettling tritone/beating detune
    this.droneOsc2.connect(this.droneGain);
    this.droneOsc2.start();

    // Continuous procedural rain bed (filtered noise)
    const bufferSize = ctx.sampleRate * 3;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.08) * 0.5;
    }
    const rainSource = ctx.createBufferSource();
    rainSource.buffer = noiseBuf;
    rainSource.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1400;
    rainFilter.Q.value = 0.7;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0001;

    rainSource.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSource.start();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
    if (muted) {
      this.stopActiveVoice();
    }
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(
        this.volume,
        this.ctx.currentTime,
        0.04
      );
    }
  }

  public pause(): void {
    this.stopActiveVoice();
    if (this.droneGain && this.ctx) {
      this.droneGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
  }

  public resetTriggersForTime(currentTime: number): void {
    this.stopActiveVoice();
    this.triggeredCues.clear();
    this.triggeredEvents.clear();
    this.triggeredScares.clear();

    // Mark cues/events strictly in the past so seeking triggers only upcoming ones
    for (const cue of DIALOGUE_CUES) {
      if (cue.start < currentTime - 0.5) this.triggeredCues.add(cue.id);
    }
    for (const ev of SOUND_EVENTS) {
      if (ev.time < currentTime - 0.5) this.triggeredEvents.add(ev.id);
    }
    for (const sc of JUMP_SCARES) {
      if (sc.start < currentTime - 0.5) this.triggeredScares.add(sc.id);
    }

    this.prefetchUpcomingDialogue(currentTime);
  }

  private stopActiveVoice(): void {
    if (this.activeVoiceSource) {
      try {
        this.activeVoiceSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.activeVoiceSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public prefetchUpcomingDialogue(currentTime: number): void {
    const upcoming = DIALOGUE_CUES.filter(
      (c) => c.start >= currentTime - 1 && c.start <= currentTime + 28
    ).slice(0, 3);
    for (const cue of upcoming) {
      void this.loadVoiceBuffer(cue);
    }
  }

  private async loadVoiceBuffer(cue: DialogueCue): Promise<AudioBuffer | null> {
    if (!this.ctx) return null;
    const cached = this.audioCache.get(cue.id);
    if (cached) return cached;

    const existingPromise = this.pendingFetches.get(cue.id);
    if (existingPromise) return existingPromise;

    const promise = (async () => {
      try {
        const res = await fetch(`/api/tts/${encodeURIComponent(cue.id)}`);
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        if (!this.ctx || arrayBuf.byteLength < 128) return null;
        const decoded = await this.ctx.decodeAudioData(arrayBuf.slice(0));
        this.audioCache.set(cue.id, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.pendingFetches.delete(cue.id);
      }
    })();

    this.pendingFetches.set(cue.id, promise);
    return promise;
  }

  public update(time: number, playing: boolean): void {
    if (!playing || !this.initialized || !this.ctx) return;

    const now = this.ctx.currentTime;
    const deadSilence = isInDeadSilence(time);

    // 1. Dynamic ambient horror bed (drops to COMPLETE SILENCE during silence windows!)
    if (this.droneGain && this.rainGain && this.droneOsc1 && this.droneOsc2) {
      if (deadSilence || time < 1.2 || (time >= 331.3 && time < 335.0) || time >= 356.0) {
        this.droneGain.gain.setTargetAtTime(0.0001, now, 0.04);
        this.rainGain.gain.setTargetAtTime(0.0001, now, 0.04);
      } else {
        const rainTarget =
          (time >= 8.2 && time < 73) ? 0.16 : time >= 73 && time < 100 ? 0.04 : 0.0001;
        const droneTarget =
          time < 50 ? 0.075 : time < 155 ? 0.095 : time < 285 ? 0.11 : time < 335 ? 0.14 : 0.05;

        this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.25);
        this.droneGain.gain.setTargetAtTime(droneTarget, now, 0.25);
        // Subtle pitch bend for dread tension
        this.droneOsc2.frequency.setTargetAtTime(
          43.2 + Math.sin(time * 0.4) * 1.4,
          now,
          0.2
        );
      }
    }

    // 2. Prefetch upcoming Hindi voiceovers
    this.prefetchUpcomingDialogue(time);

    // 3. Trigger synchronized Hindi voiceover cues
    for (const cue of DIALOGUE_CUES) {
      if (
        !this.triggeredCues.has(cue.id) &&
        time >= cue.start &&
        time <= cue.start + 1.2
      ) {
        this.triggeredCues.add(cue.id);
        void this.playDialogueCue(cue);
      }
    }

    // 4. Trigger horror sound design events
    for (const ev of SOUND_EVENTS) {
      if (
        !this.triggeredEvents.has(ev.id) &&
        time >= ev.time &&
        time <= ev.time + 0.6
      ) {
        this.triggeredEvents.add(ev.id);
        this.playSoundEvent(ev);
      }
    }

    // 5. Trigger major jump scare audio stingers
    for (const scare of JUMP_SCARES) {
      if (
        !this.triggeredScares.has(scare.id) &&
        time >= scare.start &&
        time <= scare.start + 0.4
      ) {
        this.triggeredScares.add(scare.id);
        this.playJumpScareStinger(scare.variant);
      }
    }
  }

  private async playDialogueCue(cue: DialogueCue): Promise<void> {
    if (this.muted || !this.ctx || !this.voiceGain) return;

    const buffer = await this.loadVoiceBuffer(cue);
    if (buffer && this.ctx && this.voiceGain && !this.muted) {
      this.stopActiveVoice();
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;

      // Apply authentic cinema vocal FX per speaker/situation
      if (cue.audioFilter === 'phone') {
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1450;
        bp.Q.value = 1.9;
        source.connect(bp);
        bp.connect(this.voiceGain);
      } else if (cue.audioFilter === 'ghost_whisper') {
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 420;
        const delay = this.ctx.createDelay();
        delay.delayTime.value = 0.17;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.34;

        source.connect(hp);
        hp.connect(this.voiceGain);
        hp.connect(delay);
        delay.connect(fb);
        fb.connect(this.voiceGain);
      } else if (cue.audioFilter === 'echo_reverb') {
        const delay = this.ctx.createDelay();
        delay.delayTime.value = 0.24;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.28;
        source.connect(this.voiceGain);
        source.connect(delay);
        delay.connect(fb);
        fb.connect(this.voiceGain);
      } else {
        source.connect(this.voiceGain);
      }

      this.activeVoiceSource = source;
      source.start();
      return;
    }

    // Fallback to browser Hindi speech synthesis if TTS backend is still warming or unavailable
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && !this.muted) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(cue.hindiText);
        utter.lang = 'hi-IN';
        utter.rate = cue.speaker === 'narrator' ? 0.85 : cue.audioFilter === 'ghost_whisper' ? 0.78 : 0.94;
        utter.pitch =
          cue.voiceName === 'Kore'
            ? 1.25
            : cue.voiceName === 'Charon'
            ? 0.65
            : cue.voiceName === 'Fenrir'
            ? 0.72
            : 0.95;
        const voices = window.speechSynthesis.getVoices();
        const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
        if (hiVoice) utter.voice = hiVoice;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore browser TTS restriction
      }
    }
  }

  private playSoundEvent(ev: SoundEventCue): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    switch (ev.type) {
      case 'phone_ring':
      case 'final_ring': {
        // Authentic eerie dual-tone phone ring bursts
        const rings = ev.type === 'final_ring' ? 1 : 2;
        for (let r = 0; r < rings; r++) {
          const start = now + r * 2.1;
          const dur = ev.type === 'final_ring' ? 1.4 : 1.1;
          for (const freq of [440, 480]) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.001, start);
            gain.gain.linearRampToValueAtTime(0.18, start + 0.04);
            gain.gain.setValueAtTime(0.18, start + dur - 0.08);
            gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(start);
            osc.stop(start + dur + 0.05);
          }
        }
        break;
      }

      case 'scream_recording': {
        // Horrifying distorted female shriek over telephone bandpass
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc2.type = 'square';
        osc.frequency.setValueAtTime(760, now);
        osc.frequency.exponentialRampToValueAtTime(1480, now + 0.45);
        osc.frequency.exponentialRampToValueAtTime(620, now + 2.2);
        osc2.frequency.setValueAtTime(795, now);
        osc2.frequency.exponentialRampToValueAtTime(1520, now + 0.5);
        bp.type = 'bandpass';
        bp.frequency.value = 1400;
        bp.Q.value = 2.4;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.28, now + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
        osc.connect(bp);
        osc2.connect(bp);
        bp.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 2.5);
        osc2.stop(now + 2.5);
        break;
      }

      case 'thunder':
      case 'fire_whoosh': {
        // Low roaring noise swell
        const len = Math.floor(ctx.sampleRate * 3.5);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(ev.type === 'thunder' ? 280 : 520, now);
        lp.frequency.exponentialRampToValueAtTime(75, now + 3.2);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.36, now + 0.15);
        g.gain.exponentialRampToValueAtTime(0.001, now + 3.4);
        src.connect(lp);
        lp.connect(g);
        g.connect(this.masterGain);
        src.start(now);
        break;
      }

      case 'lights_out':
      case 'handprints_slap': {
        // Cascading heavy thud/pop hits
        const hits = ev.type === 'lights_out' ? 5 : 9;
        for (let i = 0; i < hits; i++) {
          const t0 = now + i * (ev.type === 'lights_out' ? 0.35 : 0.65);
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(140, t0);
          osc.frequency.exponentialRampToValueAtTime(32, t0 + 0.14);
          g.gain.setValueAtTime(0.28, t0);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(t0);
          osc.stop(t0 + 0.2);
        }
        break;
      }

      case 'child_laughter': {
        // Eerie reverberating hollow giggle notes descending
        const notes = [880, 820, 740, 690, 620];
        notes.forEach((f, idx) => {
          const t0 = now + idx * 0.26;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t0);
          osc.frequency.exponentialRampToValueAtTime(f * 0.86, t0 + 0.18);
          g.gain.setValueAtTime(0.001, t0);
          g.gain.linearRampToValueAtTime(0.11, t0 + 0.04);
          g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
          osc.connect(g);
          g.connect(this.masterGain!);
          osc.start(t0);
          osc.stop(t0 + 0.28);
        });
        break;
      }

      case 'door_creak': {
        // Eerie rusty hinge creak sweep
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.linearRampToValueAtTime(490, now + 1.4);
        osc.frequency.linearRampToValueAtTime(310, now + 2.8);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 460;
        bp.Q.value = 6;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.15, now + 0.3);
        g.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
        osc.connect(bp);
        bp.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 3.1);
        break;
      }

      case 'tv_static_on': {
        const len = Math.floor(ctx.sampleRate * 1.2);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * 0.6;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 2200;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.24, now);
        g.gain.exponentialRampToValueAtTime(0.02, now + 1.1);
        src.connect(hp);
        hp.connect(g);
        g.connect(this.masterGain);
        src.start(now);
        break;
      }

      case 'heartbeat_rise': {
        // Accelerating deep lub-dub heartbeat pulses
        let offset = 0;
        for (let beat = 0; beat < 14; beat++) {
          const interval = Math.max(0.45, 1.15 - beat * 0.055);
          for (const sub of [0, 0.16]) {
            const t0 = now + offset + sub;
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(sub === 0 ? 68 : 54, t0);
            osc.frequency.exponentialRampToValueAtTime(28, t0 + 0.14);
            g.gain.setValueAtTime(sub === 0 ? 0.32 : 0.22, t0);
            g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
            osc.connect(g);
            g.connect(this.masterGain);
            osc.start(t0);
            osc.stop(t0 + 0.18);
          }
          offset += interval;
        }
        break;
      }

      case 'elevator_crash':
        this.playJumpScareStinger('elevator_slam');
        break;
    }
  }

  private playJumpScareStinger(variant: string): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Massive sub-bass impact slam
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.9);
    subG.gain.setValueAtTime(0.65, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    sub.connect(subG);
    subG.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.4);

    // 2. Dissonant metallic screech cluster tailored to variant
    const freqs =
      variant === 'elevator_slam'
        ? [180, 255, 312, 640]
        : variant === 'shoulder_grab'
        ? [520, 554, 1180]
        : [740, 785, 1480, 2110];

    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + 1.15);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.3);
    }

    // 3. Harsh noise crash / glass shatter burst
    const len = Math.floor(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    src.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }
}
