// =========================================================
// 描画モジュールの登録表
// manifest.json の "renderer" の値 → 読み込むモジュール
// 新しい描画方式（差分画像・Live2D など）はここに1行足す
// =========================================================
export const RENDERERS = {
  'svg-nurse': () => import('./svgNurse.js'),
  'svg-shion': () => import('./svgShion.js'),
  'svg-shion-g': () => import('./svgShionG.js'), // 紫苑先生の別バージョン（Gemini 試作から移植）
  'svg-macho': () => import('./svgMacho.js'),
  'svg-chiriri': () => import('./svgChiriri.js')
};
