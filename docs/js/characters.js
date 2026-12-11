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

/** 症例タイトルの「Case 12：…」から症例番号を取り出す（無ければ null） */
export function caseNoOf(c) {
  const m = String(c?.title || '').match(/Case\s*(\d+)/i);
  return m ? Number(m[1]) : null;
}

/** manifest の appearWhen（出現条件）を満たすか。条件が無ければ常に true */
function appears(m, c) {
  const every = m.appearWhen?.caseNoMultipleOf;
  if (!every) return true;
  const no = caseNoOf(c);
  return no != null && no % every === 0;
}

/**
 * 症例と好みから、実際に担当する相棒の id を決める（GAS の resolveCharacter_ と同じ規則）
 * - 指名した相棒がその難易度を担当できればその相棒（出現条件は「おまかせ」のときだけ見る）
 * - おまかせ（または担当外）のとき：出現条件つきの相棒が条件を満たせば最優先。
 *   それ以外は、条件なしの中で担当難易度がいちばん少ない（＝専門的な）相棒
 * @param {string} pref 好み（AUTO か id）
 * @param {object|string} c 症例（title と difficulty を見る）。難易度の文字列だけでもよい
 */
export function resolveCharacter(pref, c, chars) {
  const cs = typeof c === 'string' ? { difficulty: c } : (c || {});
  const diff = cs.difficulty || '中級';
  const can = m => !!m && m.difficulties.includes(diff);
  if (pref !== AUTO && can(chars.get(pref))) return pref;
  const all = [...chars.values()].filter(can);
  const special = all.find(m => m.appearWhen && appears(m, cs));
  if (special) return special.id;
  const plain = all.filter(m => !m.appearWhen).sort((a, b) => a.difficulties.length - b.difficulties.length);
  return plain[0]?.id || 'nurse';
}
