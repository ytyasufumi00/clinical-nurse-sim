// =========================================================
// 紫苑先生（ヤンデレ上級女医）描画（SVG 版）
// createNurse() と同じメソッドを持つ。main.js は相棒に応じて使い分ける。
// 表情の見た目は css/doctor.css が .stage.expr-* と .stage.char-doctor で切り替える
// =========================================================
import { EXPRESSIONS } from './nurse.js';

// 表情ごとの眉・閉じた口（SVG path）
const FACE = {
  normal: { browL: 'M119,93 Q130,88.5 143,91.5', browR: 'M157,91.5 Q170,88.5 181,93', mouth: 'M143,141 Q150,145.5 157,141', fill: 'none' },
  hint:   { browL: 'M119,90.5 Q130,85.5 143,89', browR: 'M157,92.5 Q170,90.5 181,93.5', mouth: 'M143,142 Q151,144.5 158,138.5', fill: 'none' },
  worry:  { browL: 'M119,92 Q131,90 143,93.5', browR: 'M157,93.5 Q169,90 181,92', mouth: 'M139,139.5 Q150,148.5 161,139.5', fill: 'none' },
  panic:  { browL: 'M119,87.5 Q132,89.5 144,95.5', browR: 'M156,95.5 Q168,89.5 181,87.5', mouth: 'M141.5,144.5 Q150,137.5 158.5,144.5', fill: 'none' },
  happy:  { browL: 'M119,91 Q130,86.5 143,90', browR: 'M157,90 Q170,86.5 181,91', mouth: 'M141,139.5 Q150,151 159,139.5 Q150,143 141,139.5 Z', fill: '#b8355a' }
};

const HEART = 'M0,3.2 C-5.6,-0.6 -3.6,-5.6 0,-2.6 C3.6,-5.6 5.6,-0.6 0,3.2 Z';

// 片目ぶん（左目のローカル座標）。右目は左右反転した <g> の中に同じものを置く
const EYE = `
  <g class="d-eye">
    <path d="M117,108 Q120,99 131,98.5 Q141,98.5 145,105 Q143,117 131,119.5 Q120,118 117,108 Z" fill="#fffafc" />
    <g clip-path="url(#dEyeClip)">
      <ellipse class="d-iris" cx="132" cy="110" rx="8.8" ry="10.8" fill="url(#dIris)" />
      <ellipse cx="132" cy="110" rx="8.8" ry="10.8" fill="none" stroke="#3a0a26" stroke-width="1.1" />
      <ellipse class="d-iris-dim" cx="132" cy="110" rx="8.8" ry="10.8" fill="#12060f" />
      <ellipse class="d-pupil" cx="132" cy="110.5" rx="3.5" ry="5.2" fill="#15030d" />
      <path class="d-heart" transform="translate(132,110.5) scale(1.45)" d="${HEART}" fill="#ff4f88" stroke="#ffd1e0" stroke-width="0.5" />
      <path d="M117,103 Q131,95 146,103 L146,108.5 Q131,101.5 117,108.5 Z" fill="#5a2a48" opacity="0.32" />
      <g class="d-hl">
        <ellipse cx="128.8" cy="105.2" rx="2.9" ry="3.3" fill="#ffffff" />
        <circle cx="135.4" cy="114.2" r="1.4" fill="#ffffff" opacity="0.85" />
      </g>
    </g>
    <path d="M145.5,104.5 Q141.5,96.8 130.5,96.6 Q119.5,96.8 114.3,105.3" fill="none" stroke="#1a0f1e" stroke-width="3.4" stroke-linecap="round" />
    <path d="M116.2,102.6 L111,99.6" stroke="#1a0f1e" stroke-width="1.8" stroke-linecap="round" />
    <path d="M118.4,100.6 L114.6,96.9" stroke="#1a0f1e" stroke-width="1.1" stroke-linecap="round" />
    <path d="M121,117.2 Q131,121.2 140.5,116" fill="none" stroke="#6a3550" stroke-width="1" opacity="0.7" />
    <path d="M120,97.6 Q130,92.2 142,95.6" fill="none" stroke="#8a5268" stroke-width="0.9" opacity="0.55" />
  </g>`;

// 髪の毛先の流れ（ツヤ線）
const STRANDS_BANGS = [
  'M128,50 Q125,70 132,86', 'M150,42 Q149,66 150,86', 'M172,50 Q175,70 168,86',
  'M115,62 Q111,77 118,87', 'M185,62 Q189,77 182,87', 'M139,46 Q136,66 141,87', 'M161,46 Q164,66 159,87'
].map(d => `<path d="${d}" />`).join('');

const SVG = `
<svg id="doctor" viewBox="0 0 300 280" aria-label="紫苑先生">
  <defs>
    <linearGradient id="dHair" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3d2d5c" />
      <stop offset="0.4" stop-color="#1f1733" />
      <stop offset="1" stop-color="#110b1c" />
    </linearGradient>
    <linearGradient id="dHairFront" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4d3a75" />
      <stop offset="0.55" stop-color="#271c40" />
      <stop offset="1" stop-color="#18112a" />
    </linearGradient>
    <linearGradient id="dShine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#c3b2ff" stop-opacity="0" />
      <stop offset="0.5" stop-color="#d6caff" stop-opacity="0.8" />
      <stop offset="1" stop-color="#c3b2ff" stop-opacity="0" />
    </linearGradient>
    <radialGradient id="dSkin" cx="0.5" cy="0.42" r="0.62">
      <stop offset="0" stop-color="#fff5ee" />
      <stop offset="0.72" stop-color="#fce4d8" />
      <stop offset="1" stop-color="#efc9b9" />
    </radialGradient>
    <linearGradient id="dIris" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a0822" />
      <stop offset="0.42" stop-color="#7d1b4b" />
      <stop offset="0.82" stop-color="#e2507e" />
      <stop offset="1" stop-color="#ffa3be" />
    </linearGradient>
    <radialGradient id="dBlush">
      <stop offset="0" stop-color="#ff6f96" stop-opacity="0.7" />
      <stop offset="1" stop-color="#ff6f96" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="dCoat" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" />
      <stop offset="1" stop-color="#dbe2ee" />
    </linearGradient>
    <linearGradient id="dBlouse" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5c2442" />
      <stop offset="1" stop-color="#2c1121" />
    </linearGradient>
    <linearGradient id="dSilver" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6f8fb" />
      <stop offset="1" stop-color="#8d97aa" />
    </linearGradient>
    <linearGradient id="dShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#16061f" stop-opacity="0.9" />
      <stop offset="0.7" stop-color="#2a0d33" stop-opacity="0.5" />
      <stop offset="1" stop-color="#2a0d33" stop-opacity="0" />
    </linearGradient>
    <radialGradient id="dAuraDark" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#7b2bbf" stop-opacity="0.65" />
      <stop offset="0.6" stop-color="#3b0f5c" stop-opacity="0.35" />
      <stop offset="1" stop-color="#3b0f5c" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="dAuraRed" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff2d55" stop-opacity="0.7" />
      <stop offset="0.6" stop-color="#8a0b2a" stop-opacity="0.4" />
      <stop offset="1" stop-color="#8a0b2a" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="dAuraPink" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff8fc0" stop-opacity="0.55" />
      <stop offset="1" stop-color="#ff8fc0" stop-opacity="0" />
    </radialGradient>
    <clipPath id="dEyeClip" clipPathUnits="userSpaceOnUse">
      <path d="M117,108 Q120,99 131,98.5 Q141,98.5 145,105 Q143,117 131,119.5 Q120,118 117,108 Z" />
    </clipPath>
    <clipPath id="dFaceClip" clipPathUnits="userSpaceOnUse">
      <path d="M106,88 C105,120 120,146 150,159 C180,146 195,120 194,88 C194,60 174,44 150,44 C126,44 106,60 106,88 Z" />
    </clipPath>
    <clipPath id="dLensClip" clipPathUnits="userSpaceOnUse">
      <rect x="112" y="98" width="36" height="25" rx="8" />
      <rect x="152" y="98" width="36" height="25" rx="8" />
    </clipPath>
    <filter id="dSoft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#0a0410" flood-opacity="0.35" />
    </filter>
    <filter id="dGlow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="1.6" result="b" />
      <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
    </filter>
  </defs>

  <!-- 背景にただようハート -->
  <g class="d-bg">
    <g transform="translate(34,210)"><path class="d-bgheart" transform="scale(2.2)" d="${HEART}" /></g>
    <g transform="translate(62,120)"><path class="d-bgheart" transform="scale(1.4)" d="${HEART}" /></g>
    <g transform="translate(250,190)"><path class="d-bgheart" transform="scale(2.6)" d="${HEART}" /></g>
    <g transform="translate(236,92)"><path class="d-bgheart" transform="scale(1.6)" d="${HEART}" /></g>
    <g transform="translate(272,240)"><path class="d-bgheart" transform="scale(1.2)" d="${HEART}" /></g>
  </g>

  <!-- オーラ（ヤンデレ時：紫／激昂時：赤／恍惚時：ピンク） -->
  <ellipse class="d-aura d-aura-dark" cx="150" cy="150" rx="150" ry="140" fill="url(#dAuraDark)" />
  <ellipse class="d-aura d-aura-red" cx="150" cy="150" rx="150" ry="140" fill="url(#dAuraRed)" />
  <ellipse class="d-aura d-aura-pink" cx="150" cy="130" rx="140" ry="120" fill="url(#dAuraPink)" />

  <g id="dRoot">
    <!-- 後ろ髪（ロング） -->
    <g id="dHairBack">
      <path d="M101,84 C96,130 86,190 58,272 Q150,284 242,272 C214,190 204,130 199,84 Z" fill="url(#dHair)" />
      <path d="M86,150 C80,200 72,240 66,268 M214,150 C220,200 228,240 234,268 M96,170 C92,215 88,245 86,272 M204,170 C208,215 212,245 214,272" fill="none" stroke="#4b3a70" stroke-width="1.2" opacity="0.55" />
    </g>

    <!-- 体：首・タートルネック・白衣・聴診器 -->
    <g id="dBody" filter="url(#dSoft)">
      <path d="M139,144 L139,168 Q150,174 161,168 L161,144 Z" fill="#f7d9ca" />
      <path d="M139,148 Q150,160 161,148 L161,157 Q150,167 139,157 Z" fill="#d79f8d" opacity="0.45" />
      <path d="M128,174 L172,174 L170,280 L130,280 Z" fill="url(#dBlouse)" />
      <path d="M135,162 Q150,170 165,162 L166,178 Q150,186 134,178 Z" fill="url(#dBlouse)" />
      <path d="M137,168 Q150,174 163,168 M136,173 Q150,180 164,173" fill="none" stroke="#7a3558" stroke-width="0.9" opacity="0.7" />
      <!-- 白衣 -->
      <path d="M132,172 Q104,176 92,200 Q85,240 82,280 L142,280 L141,230 L134,200 Z" fill="url(#dCoat)" stroke="#aeb9cb" stroke-width="1" />
      <path d="M168,172 Q196,176 208,200 Q215,240 218,280 L158,280 L159,230 L166,200 Z" fill="url(#dCoat)" stroke="#aeb9cb" stroke-width="1" />
      <path d="M132,172 L121,185 L129,191 L123,197 L141,226 L134,200 Z" fill="#f3f6fb" stroke="#aeb9cb" stroke-width="1" />
      <path d="M168,172 L179,185 L171,191 L177,197 L159,226 L166,200 Z" fill="#f3f6fb" stroke="#aeb9cb" stroke-width="1" />
      <path d="M103,208 Q96,242 98,280 M197,208 Q204,242 202,280" fill="none" stroke="#bcc6d6" stroke-width="1.3" />
      <!-- 胸ポケットとペン -->
      <path d="M172,226 L198,226" stroke="#aeb9cb" stroke-width="1.2" />
      <rect x="180" y="211" width="3.4" height="16" rx="1.2" fill="#3b2440" />
      <rect x="180" y="211" width="3.4" height="4" rx="1" fill="url(#dSilver)" />
      <!-- 名札 -->
      <g>
        <rect x="95" y="214" width="26" height="32" rx="3" fill="#ffffff" stroke="#9fb0c6" stroke-width="1" />
        <rect x="95" y="214" width="26" height="7" rx="3" fill="#5c2442" />
        <rect x="98" y="224" width="8" height="10" rx="1" fill="#d9c8e6" />
        <text x="113.5" y="231.5" font-size="6" font-weight="700" fill="#3b2440" text-anchor="middle">氷室</text>
        <text x="108" y="242" font-size="3.6" fill="#6c5a78" text-anchor="middle">総合内科 指導医</text>
      </g>
      <!-- 聴診器 -->
      <path d="M136,176 C125,197 123,222 130,244" fill="none" stroke="#6b2f55" stroke-width="3.2" stroke-linecap="round" />
      <path d="M164,176 C176,198 176,226 170,249" fill="none" stroke="#6b2f55" stroke-width="3.2" stroke-linecap="round" />
      <circle cx="130" cy="246" r="2.8" fill="url(#dSilver)" />
      <circle cx="170" cy="256" r="7.6" fill="url(#dSilver)" stroke="#78829a" stroke-width="1" />
      <circle cx="170" cy="256" r="4.4" fill="#eef1f6" />
    </g>

    <!-- 頭：状態ごとの首かしげ（外側）と発話中の揺れ（内側）を分ける -->
    <g id="dHeadTilt"><g id="dHead">
      <!-- 頭頂部の髪（首かしげで頭と一緒に動く） -->
      <path d="M94,96 C88,52 118,30 150,30 C182,30 212,52 206,96 C208,124 205,148 199,168 L101,168 C95,148 92,124 94,96 Z" fill="url(#dHair)" />
      <path d="M106,88 C105,120 120,146 150,159 C180,146 195,120 194,88 C194,60 174,44 150,44 C126,44 106,60 106,88 Z" fill="url(#dSkin)" />
      <path d="M108,112 C112,134 126,150 150,159 C132,148 118,132 112,108 Z" fill="#e8b9a8" opacity="0.35" />

      <!-- 頬 -->
      <ellipse class="d-blush" cx="120" cy="128" rx="11" ry="6" fill="url(#dBlush)" />
      <ellipse class="d-blush" cx="180" cy="128" rx="11" ry="6" fill="url(#dBlush)" />
      <g class="d-blushlines" stroke="#e0507a" stroke-width="1" stroke-linecap="round">
        <path d="M114,126 L111,130 M119,126 L116,130 M124,126 L121,130" />
        <path d="M176,126 L173,130 M181,126 L178,130 M186,126 L183,130" />
      </g>

      <!-- ヤンデレ時の顔の影 -->
      <rect class="d-shade" x="100" y="40" width="100" height="88" fill="url(#dShade)" clip-path="url(#dFaceClip)" />

      <!-- 鼻・ほくろ・口 -->
      <path d="M151,120 Q149.4,125 147.4,126.6" fill="none" stroke="#d29a89" stroke-width="1.2" stroke-linecap="round" />
      <circle cx="178.5" cy="129.5" r="1" fill="#5a3040" />
      <path id="dMouthIdle" d="${FACE.normal.mouth}" fill="none" stroke="#9a3d57" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
      <g id="dMouthTalk" style="display:none">
        <ellipse id="dMouthOuter" cx="150" cy="142.5" rx="5" ry="3" fill="#6e1c38" stroke="#9a3d57" stroke-width="1" />
        <ellipse id="dMouthTongue" cx="150" cy="145" rx="3.2" ry="1.6" fill="#e2768f" />
      </g>

      <!-- 目（左はそのまま、右は左右反転） -->
      <g class="d-eyeL">${EYE}</g>
      <g transform="matrix(-1 0 0 1 300 0)">
        <g class="d-eyeR">${EYE}</g>
        <path class="d-wink" d="M116,108 Q131,101 145.5,107" fill="none" stroke="#1a0f1e" stroke-width="3" stroke-linecap="round" />
      </g>

      <!-- 眼鏡のつる（横髪の下） -->
      <path d="M112,103 L103,100.5 M188,103 L197,100.5" stroke="#3b2440" stroke-width="1.4" stroke-linecap="round" />

      <!-- 横髪（姫カット） -->
      <path class="d-sideL" d="M103,78 C99,104 99,136 101,168 L115.5,168 C112,140 111,114 113,86 Z" fill="url(#dHairFront)" />
      <path class="d-sideR" d="M197,78 C201,104 201,136 199,168 L184.5,168 C188,140 189,114 187,86 Z" fill="url(#dHairFront)" />

      <!-- 前髪 -->
      <path d="M102,96 C98,58 122,37 150,37 C178,37 202,58 198,96 L194,92 Q188,86 182,87.5 Q174,88.5 167,85.5 Q158,89.5 150,86.5 Q142,89.5 133,85.5 Q126,88.5 118,87.5 Q112,86 106,92 Z" fill="url(#dHairFront)" />
      <g fill="none" stroke="#0f0a18" stroke-width="0.9" opacity="0.55">${STRANDS_BANGS}</g>
      <path d="M116,60 Q150,47 184,60 Q150,53 116,65 Z" fill="url(#dShine)" />

      <!-- ハートの髪留め -->
      <g transform="translate(186,66) scale(2.3)">
        <path d="${HEART}" fill="#d8345f" stroke="#8a1638" stroke-width="0.5" />
        <ellipse cx="-1.6" cy="-1.6" rx="0.9" ry="0.6" fill="#ffd1df" />
      </g>

      <!-- 眉（前髪の上に重ねる） -->
      <path id="dBrowL" d="${FACE.normal.browL}" fill="none" stroke="#2a1a2e" stroke-width="1.7" stroke-linecap="round" />
      <path id="dBrowR" d="${FACE.normal.browR}" fill="none" stroke="#2a1a2e" stroke-width="1.7" stroke-linecap="round" />

      <!-- 眼鏡 -->
      <g>
        <rect x="112" y="98" width="36" height="25" rx="8" fill="#e4ecff" opacity="0.1" />
        <rect x="152" y="98" width="36" height="25" rx="8" fill="#e4ecff" opacity="0.1" />
        <g clip-path="url(#dLensClip)">
          <g class="d-glint">
            <path d="M96,92 L108,92 L96,128 L84,128 Z" fill="#ffffff" opacity="0.7" />
            <path d="M112,92 L116,92 L104,128 L100,128 Z" fill="#ffffff" opacity="0.5" />
          </g>
        </g>
        <rect x="112" y="98" width="36" height="25" rx="8" fill="none" stroke="#3b2440" stroke-width="1.2" />
        <rect x="152" y="98" width="36" height="25" rx="8" fill="none" stroke="#3b2440" stroke-width="1.2" />
        <path d="M114,99.5 Q130,96.5 146,99.5 M154,99.5 Q170,96.5 186,99.5" fill="none" stroke="#3b2440" stroke-width="2.2" stroke-linecap="round" />
        <path d="M148,104 Q150,101.5 152,104" fill="none" stroke="#3b2440" stroke-width="1.4" />
      </g>

      <!-- 考え中の「…」 -->
      <g class="d-dots" fill="#e9dcff">
        <circle cx="206" cy="58" r="3" /><circle cx="216" cy="52" r="3" /><circle cx="226" cy="46" r="3" />
      </g>
    </g></g>
  </g>

  <!-- 恍惚：ハートが舞う -->
  <g class="d-hearts" filter="url(#dGlow)">
    <g transform="translate(70,90)"><path transform="scale(2.4)" d="${HEART}" fill="#ff5c93" /></g>
    <g transform="translate(232,70)"><path transform="scale(3)" d="${HEART}" fill="#ff7aa8" /></g>
    <g transform="translate(244,150)"><path transform="scale(2)" d="${HEART}" fill="#ff4f88" /></g>
    <g transform="translate(52,170)"><path transform="scale(2.8)" d="${HEART}" fill="#ff8fb8" /></g>
  </g>

  <!-- ヤンデレ・激昂：ゴゴゴ -->
  <g class="d-gogo" font-size="22" font-weight="900">
    <text x="16" y="72">ゴ</text><text x="32" y="112">ゴ</text><text x="14" y="152">ゴ</text>
    <text x="262" y="80">ゴ</text><text x="246" y="120">ゴ</text><text x="264" y="160">ゴ</text>
  </g>
</svg>`;

export function createDoctor(stage) {
  stage.querySelector('#nurse').insertAdjacentHTML('afterend', SVG);
  const svg = stage.querySelector('#doctor');
  const $ = id => svg.querySelector(`#${id}`);
  const browL = $('dBrowL');
  const browR = $('dBrowR');
  const mouthIdle = $('dMouthIdle');
  const mouthTalk = $('dMouthTalk');
  const mouthOuter = $('dMouthOuter');
  const mouthTongue = $('dMouthTongue');
  const hud = stage.querySelector('#hudState');
  const PREFIX = 'DR.SHION // ';

  let current = 'normal';
  let mouthTimer = null;
  let idleHud = PREFIX + '待機中';
  const isActive = () => stage.classList.contains('char-doctor');

  // まばたき（目を縦に潰す。激昂・ウインク中はしない）
  (function scheduleBlink() {
    setTimeout(() => {
      if (isActive() && current !== 'panic' && current !== 'hint') {
        svg.classList.add('blink');
        setTimeout(() => svg.classList.remove('blink'), 130);
        // ときどき二度まばたき
        if (Math.random() < 0.25) {
          setTimeout(() => svg.classList.add('blink'), 260);
          setTimeout(() => svg.classList.remove('blink'), 390);
        }
      }
      scheduleBlink();
    }, 2600 + Math.random() * 3400);
  })();

  function setExpression(expr) {
    current = EXPRESSIONS.includes(expr) ? expr : 'normal';
    EXPRESSIONS.forEach(e => stage.classList.remove(`expr-${e}`));
    stage.classList.add(`expr-${current}`);
    const face = FACE[current];
    browL.setAttribute('d', face.browL);
    browR.setAttribute('d', face.browR);
    mouthIdle.setAttribute('d', face.mouth);
    mouthIdle.setAttribute('fill', face.fill);
  }

  function startTalking() {
    stage.classList.add('speaking');
    hud.textContent = PREFIX + '指導中';
    mouthIdle.style.display = 'none';
    mouthTalk.style.display = 'inline';
    clearInterval(mouthTimer);
    mouthTimer = setInterval(() => {
      // 大人っぽく、口の開きは控えめ
      const ry = 1.6 + Math.random() * 4.6;
      const rx = 4.2 + Math.random() * 3;
      mouthOuter.setAttribute('ry', ry.toFixed(1));
      mouthOuter.setAttribute('rx', rx.toFixed(1));
      mouthTongue.style.display = ry > 3.6 ? 'inline' : 'none';
    }, 105);
  }

  function stopTalking() {
    clearInterval(mouthTimer);
    mouthTimer = null;
    stage.classList.remove('speaking');
    mouthTalk.style.display = 'none';
    mouthIdle.style.display = 'inline';
    hud.textContent = idleHud;
  }

  function setThinking(on) {
    stage.classList.toggle('thinking', on);
    if (on) hud.textContent = PREFIX + '確認中…';
    else if (!stage.classList.contains('speaking')) hud.textContent = idleHud;
  }

  function setIdleLabel(text) {
    idleHud = PREFIX + text;
    if (!stage.classList.contains('speaking') && !stage.classList.contains('thinking')) {
      hud.textContent = idleHud;
    }
  }

  return { setExpression, startTalking, stopTalking, setThinking, setIdleLabel };
}
