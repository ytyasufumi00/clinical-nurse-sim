// =========================================================
// 相棒キャラの読み込み（docs/characters/<id>/manifest.json）
// 画面の文言・声色・表情の代替表・カットイン台詞は manifest 側に置く
// キャラの口調そのものは GAS 側（Prompt.gs の CHARACTER_PERSONA）が決める
// =========================================================
import { RENDERERS } from './renderers/index.js';

const BASE = new URL('../characters/', import.meta.url);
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
    const load = RENDERERS[m.renderer];
    if (!load) throw new Error(`未登録の描画方式です：${m.renderer}`);
    m.createRenderer = (await load()).create;
    m.dir = dir.href;
    if (m.css) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = new URL(m.css, dir).href;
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

/** 難易度と好みから、実際に担当する相棒の id を決める */
export function resolveCharacter(pref, difficulty, chars) {
  const diff = difficulty || '中級';
  const can = id => chars.get(id)?.difficulties.includes(diff);
  if (pref !== AUTO && can(pref)) return pref;
  if (pref !== AUTO) return 'nurse';
  // おまかせ：その難易度を担当できる中で、いちばん「専門的な」相棒（担当難易度が少ない方）
  const candidates = [...chars.values()].filter(m => m.difficulties.includes(diff));
  candidates.sort((a, b) => a.difficulties.length - b.difficulties.length);
  return candidates[0]?.id || 'nurse';
}
