// =========================================================
// マスコットの鳴き声・効果音（Web Audio API で合成。音声ファイルは使わない）
// manifest の "cry" にレシピ名を書いたキャラだけが使う。
// 台詞の読み上げ（voice.js）の直前に短く鳴き、危険オーダーの演出では放電音を鳴らす。
// - スマホは「タップの中で」AudioContext を作り直す必要があるので、最初の操作で準備する
// - 読み上げ OFF のときは鳴らさない（director.js が判断）
// =========================================================

const AC = window.AudioContext || window.webkitAudioContext;
let ctx = null;

function ready() {
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// 最初の操作で準備（iPhone の Safari は操作の中でないと音が出ない）
['pointerdown', 'touchend', 'keydown'].forEach(t =>
  document.addEventListener(t, function prime() {
    ready();
    document.removeEventListener(t, prime, true);
  }, true));

// 1音 = { f: [開始Hz, 終了Hz], d: 秒, gap: 次の音までの間, wave, trill: ビブラートの速さ, buzz: ノイズ量 0〜1 }
const RECIPES = {
  // チリリ：静電気がはじけるような高い「チリッ」
  chiriri: {
    normal: [
      { f: [1700, 2300], d: 0.05, gap: 0.03 },
      { f: [1900, 2600], d: 0.13, gap: 0, trill: 38 }
    ],
    hint: [
      { f: [1500, 1800], d: 0.05, gap: 0.03 },
      { f: [1800, 2200], d: 0.05, gap: 0.03 },
      { f: [2200, 2900], d: 0.12, gap: 0, trill: 30 }
    ],
    worry: [
      { f: [1500, 1300], d: 0.07, gap: 0.05 },
      { f: [1400, 900], d: 0.2, gap: 0, trill: 9 }
    ],
    panic: [
      { f: [900, 1400], d: 0.07, gap: 0.02, wave: 'sawtooth', buzz: 0.6 },
      { f: [1000, 1500], d: 0.07, gap: 0.02, wave: 'sawtooth', buzz: 0.6 },
      { f: [1300, 700], d: 0.18, gap: 0, wave: 'sawtooth', buzz: 0.8, trill: 45 }
    ],
    happy: [
      { f: [1600, 2000], d: 0.05, gap: 0.02 },
      { f: [2000, 2400], d: 0.05, gap: 0.02 },
      { f: [2300, 3200], d: 0.2, gap: 0, trill: 26 }
    ]
  },
  // 獅子堂先生：鳴き声ではなく熱血効果音。喝！は低いうなり、ヒント・正解はキラッとした2音。ふだんと心配は鳴らさない
  macho: {
    normal: [],
    worry: [],
    hint: [
      { f: [1174, 1174], d: 0.24, gap: -0.17 },
      { f: [1760, 1760], d: 0.24, gap: 0 }
    ],
    panic: [
      { f: [160, 38], d: 0.34, gap: 0, wave: 'sawtooth' }
    ],
    happy: [
      { f: [1174, 1174], d: 0.24, gap: -0.17 },
      { f: [1760, 1760], d: 0.24, gap: 0 }
    ]
  }
};

// 危険オーダーの演出（pitfall）で鳴らす音。レシピごと
const EVENT_SOUNDS = {
  chiriri: [0, 0.1, 0.2].map((o, i) => ({ at: o, n: { f: [1500 + i * 250, 260], d: 0.09, gap: 0, wave: 'sawtooth', buzz: 0.9 } })),
  macho: [
    { at: 0, n: { f: [130, 34], d: 0.42, gap: 0, wave: 'sawtooth' } },
    { at: 0.16, n: { f: [180, 40], d: 0.36, gap: 0, wave: 'square' } }
  ]
};

const VOLUME = 0.14;

/** 短いノイズ（パチパチ感）。buzz の量だけ混ぜる */
function noiseBurst(c, t, d, amount) {
  const len = Math.max(1, Math.floor(c.sampleRate * d));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.3 ? 1 : 0.2);
  const src = c.createBufferSource();
  src.buffer = buf;
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2500;
  const g = c.createGain();
  g.gain.setValueAtTime(VOLUME * amount, t);
  g.gain.exponentialRampToValueAtTime(0.0005, t + d);
  src.connect(hp).connect(g).connect(c.destination);
  src.start(t);
  src.stop(t + d);
}

/** 1音を鳴らす */
function tone(c, t, n) {
  const osc = c.createOscillator();
  osc.type = n.wave || 'triangle';
  osc.frequency.setValueAtTime(n.f[0], t);
  osc.frequency.exponentialRampToValueAtTime(n.f[1], t + n.d);
  if (n.trill) { // ビブラートで機械っぽさを減らす
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = n.trill;
    depth.gain.value = n.f[1] * 0.04;
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + n.d + 0.02);
  }
  const g = c.createGain();
  g.gain.setValueAtTime(0.0005, t);
  g.gain.linearRampToValueAtTime(VOLUME, t + 0.012);
  g.gain.setValueAtTime(VOLUME * 0.85, t + Math.max(0.02, n.d - 0.03));
  g.gain.exponentialRampToValueAtTime(0.0005, t + n.d);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + n.d + 0.02);
  if (n.buzz) noiseBurst(c, t, n.d, n.buzz);
}

/**
 * 鳴き声を鳴らし、鳴き終わるまでのミリ秒を返す（鳴らせなければ 0）
 * @param {string} recipe manifest の "cry"
 * @param {string} emotion normal / hint / worry / panic / happy
 */
export function playCry(recipe, emotion) {
  const notes = RECIPES[recipe]?.[emotion] || RECIPES[recipe]?.normal;
  const c = notes?.length && ready();
  if (!c || c.state !== 'running') return 0;
  let t = c.currentTime + 0.02;
  for (const n of notes) {
    tone(c, t, n);
    t += n.d + n.gap;
  }
  return Math.round((t - c.currentTime) * 1000);
}

/** 危険オーダーの演出音（チリリ＝放電音、獅子堂先生＝「ドンッ」という低音） */
export function playZap(recipe = 'chiriri') {
  const list = EVENT_SOUNDS[recipe];
  const c = list && ready();
  if (!c || c.state !== 'running') return;
  const now = c.currentTime;
  list.forEach(({ at, n }) => tone(c, now + at, n));
}
