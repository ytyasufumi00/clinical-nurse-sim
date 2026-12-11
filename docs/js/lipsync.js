// =========================================================
// 口パク（リップシンク）
// - 文章から「いつ・どの母音で・どれくらい口を開くか」のタイムラインを作る
// - 読み上げの区切りイベント（onboundary）が来たら、その文字位置に再同期する
//   （来ない声・読み上げOFFのときは、タイムラインだけで動かす）
// - 出力は renderer.setMouth(level 0〜1, vowel 'a'|'i'|'u'|'e'|'o'|'n'|'') だけ
// =========================================================

const KANA_ROWS = {
  a: 'あかさたなはまやらわがざだばぱぁゃゎ',
  i: 'いきしちにひみりぎじぢびぴぃ',
  u: 'うくすつぬふむゆるぐずづぶぷぅゅゔ',
  e: 'えけせてねへめれげぜでべぺぇ',
  o: 'おこそとのほもよろをごぞどぼぽぉょ'
};
const VOWEL_OF = new Map();
for (const [v, chars] of Object.entries(KANA_ROWS)) {
  for (const ch of chars) {
    VOWEL_OF.set(ch, v);
    VOWEL_OF.set(String.fromCharCode(ch.charCodeAt(0) + 0x60), v); // カタカナ
  }
}
const SMALL_YOON = new Set([...'ゃゅょぁぃぅぇぉャュョァィゥェォ']);
const OPEN = { a: 1, o: 0.8, e: 0.7, u: 0.5, i: 0.45, n: 0.15, '': 0 };
const PAUSE_LONG = /[。！？!?…\n]/;
const PAUSE_SHORT = /[、，,・：:；;]/;
const SILENT = /[「」『』（）()【】［］\[\]"'“”〜~\s]/;
const KANJI = /[㐀-鿿豈-﫿]/;
const RANDOM_VOWELS = ['a', 'a', 'o', 'e', 'i', 'u'];
const FRAME_MS = 33;

/** 文章 → [{t, d, level, vowel, idx}]（t, d はミリ秒、idx は元の文字位置） */
export function buildTimeline(text, rate = 1) {
  const unit = 1000 / (8.2 * rate); // 1モーラ ≒ 120ms（話速1.0）
  const out = [];
  let t = 0;
  let prevVowel = 'a';
  const push = (idx, d, vowel, level = OPEN[vowel]) => {
    out.push({ t, d, level, vowel, idx });
    t += d;
  };
  [...text].forEach((ch, idx) => {
    if (PAUSE_LONG.test(ch)) return push(idx, 340 / rate, '', 0);
    if (PAUSE_SHORT.test(ch)) return push(idx, 170 / rate, '', 0);
    if (SILENT.test(ch)) return;
    if (ch === 'っ' || ch === 'ッ') return push(idx, unit * 0.7, '', 0.05);
    if (ch === 'ん' || ch === 'ン') { prevVowel = 'n'; return push(idx, unit, 'n'); }
    if (ch === 'ー') return push(idx, unit, prevVowel);
    if (SMALL_YOON.has(ch) && out.length) {
      // 拗音は直前の音と合わせて1モーラ：直前の母音だけ差し替える
      const last = out[out.length - 1];
      last.vowel = VOWEL_OF.get(ch) || last.vowel;
      last.level = OPEN[last.vowel];
      prevVowel = last.vowel;
      return;
    }
    const v = VOWEL_OF.get(ch);
    if (v) { prevVowel = v; return push(idx, unit, v); }
    // 漢字は平均2モーラ、英数字は1モーラとして母音をばらつかせる
    const n = KANJI.test(ch) ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const rv = RANDOM_VOWELS[(idx * 7 + k * 3) % RANDOM_VOWELS.length];
      prevVowel = rv;
      push(idx, unit, rv, OPEN[rv] * (0.75 + ((idx + k) % 3) * 0.12));
    }
  });
  return out;
}

/**
 * タイムラインを再生して setMouth を呼び続けるプレイヤー
 * @param {(level:number, vowel:string)=>void} setMouth
 */
export function createLipSync(setMouth) {
  let timeline = [];
  let timer = 0;
  let origin = 0;     // performance.now() 基準の再生開始時刻
  let level = 0;
  let running = false;

  function frame() {
    if (!running) return;
    const pos = performance.now() - origin;
    let cur = null;
    // 現在位置の音を探す（タイムラインは短いので線形探索で十分）
    for (let i = 0; i < timeline.length; i++) {
      const u = timeline[i];
      if (pos < u.t + u.d) { cur = u; break; }
    }
    let target;
    let vowel;
    if (cur) {
      // 1音の前半で開き、後半で少し閉じる
      const phase = (pos - cur.t) / cur.d;
      target = cur.level * (phase < 0.6 ? 1 : 0.35);
      vowel = cur.vowel;
    } else {
      // 文章の見積もりより実際の読み上げが長いとき：軽くパクパクさせ続ける
      target = 0.25 + 0.25 * Math.abs(Math.sin(pos / 90));
      vowel = 'a';
    }
    level += (target - level) * 0.45; // なめらかに追従
    setMouth(level, level < 0.08 ? '' : vowel);
  }

  return {
    /** 再生開始。読み上げの話速を渡す */
    start(text, rate = 1) {
      timeline = buildTimeline(text, rate);
      origin = performance.now();
      level = 0;
      running = true;
      clearInterval(timer);
      // 約30fps。requestAnimationFrame は環境によって止まることがあるため interval で回す
      timer = setInterval(frame, FRAME_MS);
    },
    /** onboundary：今読んでいる文字位置にタイムラインを合わせる */
    sync(charIndex) {
      if (!running) return;
      const u = timeline.find(x => x.idx >= charIndex);
      if (u) origin = performance.now() - u.t;
    },
    /** 見積もりの長さ（ミリ秒）。読み上げOFFのときの終了タイミングに使う */
    duration() {
      const last = timeline[timeline.length - 1];
      return last ? last.t + last.d : 0;
    },
    stop() {
      running = false;
      clearInterval(timer);
      setMouth(0, '');
    }
  };
}
