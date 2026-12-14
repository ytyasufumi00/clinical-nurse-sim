// =========================================================
// 演出の司令塔（ステージ上の相棒キャラを4層で管理する）
//   1. 常時ループ   … 呼吸・髪揺れ・まばたき（各 renderer と CSS が自前で動かす）
//   2. 表情         … expr-* / int-*（AI の emotion ＋ 強さ）
//   3. 発話・確認中 … speaking / thinking ＋ 口パク（lipsync.js）
//   4. 単発演出     … ev-*（登場・警告・クリア・失敗・ギブアップ）とカットイン。数秒で自動的に外れる
// main.js はキャラの絵の中身を知らなくてよい（このファイルと renderer が受け持つ）
// =========================================================
import { createLipSync } from './lipsync.js';
import { speak, cancelSpeech, speechAvailable, effectiveRate } from './voice.js';
import { playCry, playZap } from './cry.js';

const EVENT_MS = { enter: 1100, pitfall: 1500, clear: 1900, fail: 2100, giveup: 1900 };
const START_TIMEOUT_MS = 1500;   // 読み上げの onstart が来ないブラウザ対策
const END_MARGIN_MS = 3000;

export function createDirector(stage) {
  const slot = stage.querySelector('#charSlot');
  const hud = stage.querySelector('#hudState');
  const cutin = stage.querySelector('#cutin');

  let ch = null;        // 表示中のキャラの manifest
  let r = null;         // 表示中のキャラの renderer
  let expr = 'normal';
  let intensity = 0;
  let talking = false;
  let thinking = false;
  let idleText = '待機中';
  let speechToken = 0;
  const timers = { event: 0, cutin: 0, start: 0, end: 0, cry: 0 };
  const lip = createLipSync((level, vowel) => r?.setMouth(level, vowel));

  function swapClass(prefix, next) {
    [...stage.classList].filter(c => c.startsWith(prefix)).forEach(c => stage.classList.remove(c));
    if (next) stage.classList.add(prefix + next);
  }

  function renderHud() {
    if (!ch) return;
    const label = thinking ? ch.ui.hudThinking : talking ? ch.ui.hudTalking : idleText;
    hud.textContent = `${ch.hud} // ${label}`;
  }

  /** manifest にない表情は fallback → normal の順に代用する */
  function resolveExpr(name) {
    if (ch.expressions.includes(name)) return name;
    const fb = ch.fallback?.[name];
    return fb && ch.expressions.includes(fb) ? fb : 'normal';
  }

  function endTalking() {
    clearTimeout(timers.start);
    clearTimeout(timers.end);
    lip.stop();
    if (talking) r?.setTalking(false);
    talking = false;
    stage.classList.remove('speaking');
    renderHud();
  }

  function stopSpeech() {
    speechToken++;
    clearTimeout(timers.cry);
    stage.classList.remove('crying');
    cancelSpeech();
    endTalking();
  }

  function clearEvent() {
    clearTimeout(timers.event);
    clearTimeout(timers.cutin);
    swapClass('ev-', null);
    cutin.classList.remove('show');
  }

  const api = {
    get character() { return ch; },

    /**
     * 相棒を切り替える（同じ相棒なら何もしない）
     * reroll：見た目違い（manifest.looks）があれば、同じ相棒でも選び直す（症例ごとに呼ぶ）
     * look：見た目の番号を指定（キャラ確認ページ用）。省略時はランダム
     */
    use(manifest, { reroll = false, look } = {}) {
      const looks = manifest.looks?.length ? manifest.looks : [manifest.createRenderer];
      if (ch?.id === manifest.id && look == null && !(reroll && looks.length > 1)) return;
      stopSpeech();
      clearEvent();
      r?.unmount();
      ch = manifest;
      const idx = look != null ? Number(look) % looks.length : Math.floor(Math.random() * looks.length);
      r = looks[idx]();
      r.mount(slot);
      swapClass('char-', ch.id);
      api.setExpression('normal');
      renderHud();
    },

    setExpression(name, level = 0) {
      expr = resolveExpr(name);
      intensity = Math.max(0, Math.min(2, level | 0));
      swapClass('expr-', expr);
      swapClass('int-', String(intensity));
      r.setExpression(expr, intensity);
    },

    setThinking(on) {
      thinking = on;
      stage.classList.toggle('thinking', on);
      renderHud();
    },

    setIdleLabel(text) {
      idleText = text;
      renderHud();
    },

    /** 台詞を表示中のキャラの声色で読み上げ、口パクを同期させる */
    say(text, emotion, { tts = true } = {}) {
      stopSpeech();
      const token = speechToken;
      const base = ch.voice?.[emotion] || ch.voice?.normal || { rate: 1, pitch: 1 };
      const tone = { rate: effectiveRate(base.rate), pitch: base.pitch, prefer: ch.voicePrefer }; // prefer：キャラに合う声の名前（あれば優先） // 画面の速度スライダーを反映
      const alive = () => token === speechToken;

      const begin = () => {
        if (!alive()) return;
        clearTimeout(timers.start);
        talking = true;
        stage.classList.add('speaking');
        r.setTalking(true);
        lip.start(text, tone.rate);
        renderHud();
        // onend が来ない場合の保険
        clearTimeout(timers.end);
        timers.end = setTimeout(() => alive() && endTalking(), lip.duration() + END_MARGIN_MS);
      };
      const finish = () => { if (alive()) endTalking(); };

      const go = () => {
        if (!alive()) return;
        stage.classList.remove('crying');
        const spoken = tts && speechAvailable && speak(text, tone, {
          onStart: begin,
          onEnd: finish,
          onBoundary: i => alive() && lip.sync(i)
        });
        if (spoken) {
          timers.start = setTimeout(begin, START_TIMEOUT_MS);
        } else {
          // 読み上げなし：見積もった長さだけ口パクする
          begin();
          clearTimeout(timers.end);
          timers.end = setTimeout(finish, lip.duration() + 150);
        }
      };

      // マスコット（manifest の cry あり）は、台詞の前に短く鳴いてから話す（読み上げ ON のときだけ）
      const cryMs = tts && ch.cry ? playCry(ch.cry, resolveExpr(emotion)) : 0;
      if (cryMs > 0) {
        stage.classList.add('crying');
        timers.cry = setTimeout(go, cryMs + 40);
      } else {
        go();
      }
    },

    stopSpeech,

    /** 単発演出（enter / pitfall / clear / fail / giveup）。manifest.cutin に台詞があればカットインも出す */
    playEvent(name) {
      const ms = EVENT_MS[name];
      if (!ms || !ch) return;
      clearEvent();
      void stage.offsetWidth; // 同じ演出の連続でもアニメーションを最初から再生させる
      stage.classList.add(`ev-${name}`);
      timers.event = setTimeout(() => stage.classList.remove(`ev-${name}`), ms);
      r.playEvent?.(name);
      if (name === 'pitfall' && ch.cry) playZap(ch.cry); // cry のあるキャラは専用の演出音

      const line = ch.cutin?.[name];
      if (line && name !== 'enter') {
        cutin.className = `cutin ${name}`;
        cutin.style.setProperty('--cutin-ms', `${ms}ms`);
        cutin.querySelector('.cutin-name').textContent = ch.name;
        cutin.querySelector('.cutin-line').textContent = line;
        void cutin.offsetWidth;
        cutin.classList.add('show');
        timers.cutin = setTimeout(() => cutin.classList.remove('show'), ms);
      }
    }
  };
  return api;
}
