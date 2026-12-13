/**
 * Procedural mountain ambiances on the Web Audio API.
 *
 * Nothing plays until `start`. If the browser has no `AudioContext`, every method is a no-op.
 */

export const SOUNDSCAPE_PRESETS = [
  { id: 'provo-river', label: 'Provo River', detail: 'Water on stone' },
  { id: 'fireside', label: 'Fireside', detail: 'Hearth and ember' },
  { id: 'alpine-breeze', label: 'Pine Wind', detail: 'Soft through the pines' },
] as const;

export type SoundscapePreset = (typeof SOUNDSCAPE_PRESETS)[number]['id'];

/** A quiet default for the slider. Playback itself stays off until `start`. */
export const SOUNDSCAPE_DEFAULT_VOLUME = 0.4;

export type SoundscapeEngine = {
  readonly preset: SoundscapePreset | null;
  readonly playing: boolean;
  start: (preset: SoundscapePreset, volume?: number) => void;
  setVolume: (volume: number) => void;
  stop: () => void;
  dispose: () => void;
};

type NoiseKind = 'pink' | 'brown' | 'white';

type AudioCtor = new () => AudioContext;

type Graph = {
  ctx: AudioContext;
  bus: GainNode;
  master: GainNode;
};

type Ember = {
  src: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  gain: GainNode;
};

function audioCtor(): AudioCtor | null {
  const scope = globalThis as typeof globalThis & { webkitAudioContext?: AudioCtor };
  if (typeof scope.AudioContext === 'function') return scope.AudioContext;
  if (typeof scope.webkitAudioContext === 'function') return scope.webkitAudioContext;
  return null;
}

function clampVolume(volume: number): number {
  if (!Number.isFinite(volume)) return 0;
  if (volume < 0) return 0;
  if (volume > 1) return 1;
  return volume;
}

function isPreset(value: string): value is SoundscapePreset {
  return SOUNDSCAPE_PRESETS.some((preset) => preset.id === value);
}

function makeNoise(ctx: AudioContext, kind: NoiseKind, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  if (kind === 'white') {
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  if (kind === 'brown') {
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, last * 3.2));
    }
    return buffer;
  }
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    const pink = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
    b6 = white * 0.115926;
    data[i] = Math.max(-1, Math.min(1, pink * 0.11));
  }
  return buffer;
}

function releaseEmber(ember: Ember): void {
  try {
    ember.src.stop();
  } catch {
    /* already stopped */
  }
  try {
    ember.src.disconnect();
  } catch {
    /* already disconnected */
  }
  try {
    ember.filter.disconnect();
  } catch {
    /* already disconnected */
  }
  try {
    ember.gain.disconnect();
  } catch {
    /* already disconnected */
  }
}

/**
 * A muted engine. `start` is the only path that constructs an `AudioContext`.
 */
export function createSoundscapeEngine(): SoundscapeEngine {
  const Ctor = audioCtor();
  let graph: Graph | null = null;
  let level = SOUNDSCAPE_DEFAULT_VOLUME;
  let active: SoundscapePreset | null = null;
  let running = false;
  let disposed = false;
  let crackleToken = 0;
  let crackleTimer: ReturnType<typeof setTimeout> | null = null;
  const noiseCache = new Map<string, AudioBuffer>();
  const sources: AudioScheduledSourceNode[] = [];
  const owned: AudioNode[] = [];
  const embers: Ember[] = [];

  function cachedNoise(ctx: AudioContext, kind: NoiseKind, seconds: number): AudioBuffer {
    const key = `${kind}:${seconds}`;
    const hit = noiseCache.get(key);
    if (hit) return hit;
    const made = makeNoise(ctx, kind, seconds);
    noiseCache.set(key, made);
    return made;
  }

  function own<T extends AudioNode>(node: T): T {
    owned.push(node);
    return node;
  }

  function loop(audio: Graph, kind: NoiseKind, seconds = 5): AudioBufferSourceNode {
    const src = audio.ctx.createBufferSource();
    src.buffer = cachedNoise(audio.ctx, kind, seconds);
    src.loop = true;
    sources.push(src);
    src.start();
    return src;
  }

  function glide(target: number, fromZero = false): void {
    if (!graph || graph.ctx.state === 'closed') return;
    const now = graph.ctx.currentTime;
    const gain = graph.master.gain;
    const from = fromZero ? 0 : gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(from, now);
    gain.linearRampToValueAtTime(target, now + 0.16);
  }

  function burst(audio: Graph): void {
    if (!running || audio.ctx.state === 'closed') return;
    const src = audio.ctx.createBufferSource();
    const buffer = cachedNoise(audio.ctx, 'white', 2);
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1400 + Math.random() * 2200;
    const gain = audio.ctx.createGain();
    const now = audio.ctx.currentTime;
    const peak = 0.04 + Math.random() * 0.07;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.004);
    gain.gain.linearRampToValueAtTime(0, now + 0.028 + Math.random() * 0.04);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.bus);
    const ember: Ember = { src, filter, gain };
    embers.push(ember);
    src.onended = () => {
      const index = embers.findIndex((item) => item.src === src);
      if (index >= 0) embers.splice(index, 1);
      releaseEmber(ember);
    };
    const offset = Math.random() * Math.max(0, buffer.duration - 0.08);
    src.start(now, offset, 0.08);
  }

  function armCrackle(audio: Graph): void {
    const token = crackleToken;
    const wait = 90 + Math.random() * 340;
    crackleTimer = setTimeout(() => {
      if (token !== crackleToken || !running) return;
      burst(audio);
      armCrackle(audio);
    }, wait);
  }

  function silence(): void {
    crackleToken += 1;
    if (crackleTimer !== null) {
      clearTimeout(crackleTimer);
      crackleTimer = null;
    }
    for (const ember of embers.splice(0)) releaseEmber(ember);
    for (const node of sources.splice(0)) {
      try {
        node.stop();
      } catch {
        /* already stopped */
      }
      try {
        node.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    for (const node of owned.splice(0)) {
      try {
        node.disconnect();
      } catch {
        /* already disconnected */
      }
    }
  }

  function ensure(): Graph | null {
    if (disposed || !Ctor) return null;
    if (graph) return graph;
    try {
      const ctx = new Ctor();
      const bus = ctx.createGain();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -18;
      compressor.knee.value = 20;
      compressor.ratio.value = 2.2;
      compressor.attack.value = 0.012;
      compressor.release.value = 0.28;
      const master = ctx.createGain();
      master.gain.value = 0;
      bus.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);
      graph = { ctx, bus, master };
      return graph;
    } catch {
      graph = null;
      return null;
    }
  }

  function buildRiver(audio: Graph): void {
    const rush = loop(audio, 'brown');
    const rushFilter = own(audio.ctx.createBiquadFilter());
    rushFilter.type = 'lowpass';
    rushFilter.frequency.value = 360;
    rushFilter.Q.value = 0.7;
    const rushGain = own(audio.ctx.createGain());
    rushGain.gain.value = 0.58;
    const rushLfo = audio.ctx.createOscillator();
    rushLfo.type = 'sine';
    rushLfo.frequency.value = 0.14;
    sources.push(rushLfo);
    const rushDepth = own(audio.ctx.createGain());
    rushDepth.gain.value = 0.06;
    rush.connect(rushFilter);
    rushFilter.connect(rushGain);
    rushGain.connect(audio.bus);
    rushLfo.connect(rushDepth);
    rushDepth.connect(rushGain.gain);
    rushLfo.start();

    const spray = loop(audio, 'pink');
    const sprayFilter = own(audio.ctx.createBiquadFilter());
    sprayFilter.type = 'bandpass';
    sprayFilter.frequency.value = 1500;
    sprayFilter.Q.value = 0.65;
    const sprayGain = own(audio.ctx.createGain());
    sprayGain.gain.value = 0.15;
    spray.connect(sprayFilter);
    sprayFilter.connect(sprayGain);
    sprayGain.connect(audio.bus);

    const brook = loop(audio, 'pink');
    const brookFilter = own(audio.ctx.createBiquadFilter());
    brookFilter.type = 'bandpass';
    brookFilter.frequency.value = 780;
    brookFilter.Q.value = 0.9;
    const brookGain = own(audio.ctx.createGain());
    brookGain.gain.value = 0.12;
    const brookLfo = audio.ctx.createOscillator();
    brookLfo.type = 'sine';
    brookLfo.frequency.value = 0.22;
    sources.push(brookLfo);
    const brookDepth = own(audio.ctx.createGain());
    brookDepth.gain.value = 240;
    brook.connect(brookFilter);
    brookFilter.connect(brookGain);
    brookGain.connect(audio.bus);
    brookLfo.connect(brookDepth);
    brookDepth.connect(brookFilter.frequency);
    brookLfo.start();
  }

  function buildFire(audio: Graph): void {
    const hearth = loop(audio, 'brown');
    const low = own(audio.ctx.createBiquadFilter());
    low.type = 'lowpass';
    low.frequency.value = 130;
    low.Q.value = 0.65;
    const gain = own(audio.ctx.createGain());
    gain.gain.value = 0.8;
    hearth.connect(low);
    low.connect(gain);
    gain.connect(audio.bus);
    armCrackle(audio);
  }

  function buildBreeze(audio: Graph): void {
    const wind = loop(audio, 'pink');
    const filter = own(audio.ctx.createBiquadFilter());
    filter.type = 'bandpass';
    filter.frequency.value = 700;
    filter.Q.value = 3.4;
    const gain = own(audio.ctx.createGain());
    gain.gain.value = 0.2;
    const lfo = audio.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.05;
    sources.push(lfo);
    const depth = own(audio.ctx.createGain());
    depth.gain.value = 460;
    wind.connect(filter);
    filter.connect(gain);
    gain.connect(audio.bus);
    lfo.connect(depth);
    depth.connect(filter.frequency);
    lfo.start();

    const body = loop(audio, 'pink');
    const low = own(audio.ctx.createBiquadFilter());
    low.type = 'lowpass';
    low.frequency.value = 380;
    const bodyGain = own(audio.ctx.createGain());
    bodyGain.gain.value = 0.1;
    body.connect(low);
    low.connect(bodyGain);
    bodyGain.connect(audio.bus);
  }

  function start(preset: SoundscapePreset, volume?: number): void {
    if (disposed || !isPreset(preset)) return;
    if (volume !== undefined) level = clampVolume(volume);
    const audio = ensure();
    if (!audio) {
      running = false;
      active = null;
      return;
    }
    silence();
    try {
      if (preset === 'provo-river') buildRiver(audio);
      else if (preset === 'fireside') buildFire(audio);
      else buildBreeze(audio);
    } catch {
      silence();
      running = false;
      active = null;
      glide(0, true);
      return;
    }
    running = true;
    active = preset;
    glide(level, true);
    void audio.ctx.resume().catch(() => undefined);
  }

  function setVolume(volume: number): void {
    if (disposed) return;
    level = clampVolume(volume);
    if (running) glide(level);
  }

  function stop(): void {
    running = false;
    active = null;
    silence();
    glide(0, true);
  }

  function dispose(): void {
    if (disposed) return;
    stop();
    disposed = true;
    const ctx = graph?.ctx;
    graph = null;
    noiseCache.clear();
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
  }

  return {
    get preset() {
      return active;
    },
    get playing() {
      return running;
    },
    start,
    setVolume,
    stop,
    dispose,
  };
}
