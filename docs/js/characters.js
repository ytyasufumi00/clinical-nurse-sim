// =========================================================
// 相棒キャラの読み込み（docs/characters/<id>/manifest.json）
// 画面の文言・声色・表情の代替表・カットイン台詞は manifest 側に置く
// キャラの口調そのものは GAS 側（Prompt.gs の CHARACTER_PERSONA）が決める
// =========================================================
import { RENDERERS } from './renderers/index.js';

const BASE = new URL('../characters/', import.meta.url);
// index.html の import map で付いたバージョン（?v=）をキャラの CSS にも引き継ぐ（キャッシュ対策）
const VERSION = new URL(import.meta.url).searchParams.get('v');
export const AUTO = 'auto';

async function getJson(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`キャラ設定を読み込めません（${res.status}）`);
  return res.json();
}

/** すべての相棒の manifest を読み、描画モジュールと CSS も用意する */
export async function loadCharacters() {
  const index = await getJson(new URL('index.json', BASE));
  const list = await Promise.all(index.characters.map(async id => {
    const dir = new URL(`${id}/`, BASE);
    const m = await getJson(new URL('manifest.json', dir));
    // looks：同じキャラの見た目違い（症例ごとにランダムで1つ選ぶ）。無ければ renderer の1種類だけ
    const names = Array.isArray(m.looks) && m.looks.length ? m.looks : [m.renderer];
    m.looks = await Promise.all(names.map(async name => {
      const load = RENDERERS[name];
      if (!load) throw new Error(`未登録の描画方式です：${name}`);
      return (await load()).create;
    }));
    m.lookNames = names;
    m.createRenderer = m.looks[0];
    m.dir = dir.href;
    if (m.css) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      const href = new URL(m.css, dir);
      if (VERSION) href.searchParams.set('v', VERSION);
      link.href = href.href;
      document.head.appendChild(link);
    }
    return m;
  }));
  return new Map(list.map(m => [m.id, m]));
}

/** 「{openingLine}」のような差し込みを埋める */
export function fill(template, vars) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : ''));
}

/**
 * 症例と好みから、実際に担当する相棒の id を決める
 * - 指名した相棒は、症例の難易度に関係なくその相棒
 * - おまかせ：manifest の difficulties にその難易度を持つ相棒の中からランダム
 *   （初級＝ナースちゃん・チリリ、中級・上級＝紫苑先生・獅子堂先生。2026-12-14〜）
 * - keep を渡すと、おまかせでも keep がその難易度の担当ならそのまま（症例の途中で「おまかせ」に戻したとき用）
 * GAS へは決まった相棒の id を送るので、GAS 側の resolveCharacter_ はそれをそのまま使う
 * @param {string} pref 好み（AUTO か id）
 * @param {object|string} c 症例（difficulty を見る）。難易度の文字列だけでもよい
 * @param {string} [keep] 今の相棒の id
 */
export function resolveCharacter(pref, c, chars, keep) {
  const diff = (typeof c === 'string' ? c : c?.difficulty) || '中級';
  if (pref !== AUTO && chars.has(pref)) return pref;
  const pool = [...chars.values()].filter(m => m.difficulties.includes(diff)).map(m => m.id);
  if (keep && pool.includes(keep)) return keep;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : 'nurse';
}
