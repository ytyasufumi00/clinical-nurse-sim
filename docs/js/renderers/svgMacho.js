// =========================================================
// 獅子堂先生（熱血マッチョ兄さん上級医・SVG 版）の描画モジュール
// 描画モジュールの共通仕様は js/renderers/README.md を参照
// 表情・強さ・単発演出の見た目は characters/macho/style.css が
// .stage.expr-* / .stage.int-* / .stage.ev-* で切り替える。
// 表情ごとに「ポーズ」（腕の形）ごと入れ替えるのがこのキャラの特徴：
//   normal / worry = 腕組み、hint = サムズアップ、panic = 両手で「待て！」、
//   happy = ダブルバイセップス、考え中 = あごに拳
// =========================================================

const SKIN = '#d9976a';
const SKIN_LIGHT = '#f0b98d';
const LINE = '#5b351f';
const SCRUB = '#1f5fa8';
const SCRUB_DARK = '#163f73';

// 表情ごとの眉（太い）・閉じた口・歯を見せるか
const FACE = {
  normal: { browL: 'M124,90 Q135,84 147,89', browR: 'M153,89 Q165,84 176,90', mouth: 'M136,127 Q150,139 164,127 Q150,132 136,127 Z', fill: '#ffffff', teeth: false },
  hint:   { browL: 'M124,87 Q135,80 147,85', browR: 'M153,91 Q165,89 176,93', mouth: 'M137,129 Q153,137 166,124 Q152,131 137,129 Z', fill: '#ffffff', teeth: false },
  worry:  { browL: 'M124,94 Q135,90 147,86', browR: 'M153,86 Q165,90 176,94', mouth: 'M138,131 L142.5,128 L147,131 L151.5,128 L156,131 L160.5,128 L163,130', fill: 'none', teeth: false },
  panic:  { browL: 'M123,84 Q135,88 147,96', browR: 'M153,96 Q165,88 177,84', mouth: 'M136,124 Q150,121 164,124 Q163,147 150,148 Q137,147 136,124 Z', fill: '#4a0d0d', teeth: true },
  happy:  { browL: 'M123,88 Q135,77 147,85', browR: 'M153,85 Q165,77 177,88', mouth: 'M133,124 Q150,122 167,124 Q165,148 150,150 Q135,148 133,124 Z', fill: '#4a0d0d', teeth: true }
};

// ---- 腕を描く小道具（太い線を「縁取り → 肌」の2回描きにして筋肉っぽい腕にする） ----
const P = ([x, y]) => `${x},${y}`;
const seg = (a, b, w, color) =>
  `<path d="M${P(a)} L${P(b)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" fill="none" />`;
function along(a, b, len) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const d = Math.hypot(dx, dy) || 1;
  return [+(a[0] + dx / d * len).toFixed(1), +(a[1] + dy / d * len).toFixed(1)];
}
// 上腕（袖つき）
function upperArm(s, e) {
  const sleeve = along(s, e, 22);
  const mid = [(s[0] + e[0]) / 2, (s[1] + e[1]) / 2];
  return seg(s, e, 44, LINE) + seg(s, e, 40, SKIN) +
    `<ellipse cx="${mid[0] + 2}" cy="${mid[1] - 2}" rx="9" ry="6" fill="${SKIN_LIGHT}" opacity="0.55" />` +
    seg(s, sleeve, 52, SCRUB_DARK) + seg(s, sleeve, 48, SCRUB);
}
// 前腕
function forearm(e, h) {
  return seg(e, h, 36, LINE) + seg(e, h, 32, SKIN) + seg(along(e, h, 10), along(e, h, 40), 8, SKIN_LIGHT).replace('fill="none"', 'fill="none" opacity="0.45"');
}
// 握りこぶし
function fist([x, y]) {
  return `<circle cx="${x}" cy="${y}" r="17" fill="${SKIN}" stroke="${LINE}" stroke-width="2" />` +
    `<path d="M${x - 9},${y - 5} Q${x},${y - 9} ${x + 9},${y - 5} M${x - 10},${y + 1} Q${x},${y - 2} ${x + 10},${y + 1}" fill="none" stroke="${LINE}" stroke-width="1.3" opacity="0.7" />`;
}
// サムズアップ（親指を立てたこぶし）
function thumbsUp([x, y]) {
  return `<rect x="${x - 6}" y="${y - 36}" width="12" height="26" rx="6" fill="${SKIN}" stroke="${LINE}" stroke-width="2" />` +
    `<rect x="${x - 16}" y="${y - 14}" width="32" height="30" rx="11" fill="${SKIN}" stroke="${LINE}" stroke-width="2" />` +
    `<path d="M${x - 16},${y - 4} H${x + 6} M${x - 16},${y + 5} H${x + 6}" stroke="${LINE}" stroke-width="1.3" opacity="0.7" />`;
}
// 開いた手のひら（「待て！」）
function palm([x, y]) {
  const fingers = [-12, -4, 4, 12].map((dx, i) =>
    seg([x + dx, y - 4], [x + dx * 1.15, y - (i === 1 || i === 2 ? 30 : 26)], 10, LINE) +
    seg([x + dx, y - 4], [x + dx * 1.15, y - (i === 1 || i === 2 ? 30 : 26)], 7, SKIN)).join('');
  return fingers +
    seg([x - 14, y + 6], [x - 26, y - 6], 11, LINE) + seg([x - 14, y + 6], [x - 26, y - 6], 8, SKIN) +
    `<rect x="${x - 17}" y="${y - 8}" width="34" height="30" rx="12" fill="${SKIN}" stroke="${LINE}" stroke-width="2" />` +
    `<path d="M${x - 8},${y + 4} Q${x},${y + 10} ${x + 9},${y + 3}" fill="none" stroke="${LINE}" stroke-width="1.1" opacity="0.6" />`;
}
// 力こぶ（ダブルバイセップスのときに上腕の上へ盛る）
function biceps([x, y]) {
  return `<ellipse cx="${x}" cy="${y}" rx="19" ry="15" fill="${SKIN}" stroke="${LINE}" stroke-width="2" />` +
    `<ellipse cx="${x - 3}" cy="${y - 5}" rx="8" ry="5" fill="${SKIN_LIGHT}" opacity="0.7" />`;
}

const SL = [72, 188], SR = [228, 188]; // 肩
const POSES = {
  // 腕組み：左の前腕を下に、右の前腕を上に重ねる
  cross:
    upperArm(SL, [64, 248]) + forearm([64, 248], [214, 224]) + fist([214, 224]) +
    upperArm(SR, [236, 248]) + forearm([236, 248], [88, 228]) + fist([88, 228]),
  // サムズアップ：左手は腰、右手で「グッ！」
  point:
    upperArm(SL, [46, 238]) + forearm([46, 238], [86, 266]) + fist([86, 266]) +
    upperArm(SR, [258, 228]) + forearm([258, 228], [246, 172]) + thumbsUp([246, 164]),
  // 両手を突き出して「待てッ！」
  stop:
    upperArm(SL, [38, 216]) + forearm([38, 216], [52, 160]) + palm([52, 150]) +
    upperArm(SR, [262, 216]) + forearm([262, 216], [248, 160]) + palm([248, 150]),
  // ダブルバイセップス
  flex:
    upperArm(SL, [24, 180]) + biceps([46, 168]) + forearm([24, 180], [40, 120]) + fist([40, 114]) +
    upperArm(SR, [276, 180]) + biceps([254, 168]) + forearm([276, 180], [260, 120]) + fist([260, 114]),
  // 考え中：右の拳をあごに
  chin:
    upperArm(SL, [62, 248]) + forearm([62, 248], [196, 236]) + fist([196, 236]) +
    upperArm(SR, [238, 246]) + forearm([238, 246], [172, 160]) + fist([168, 154])
};

// 背景の集中線・炎（JS で並べて作る）
const LINES = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  const r1 = 118, r2 = 190, cx = 150, cy = 140;
  const p = r => [+(cx + Math.cos(a) * r).toFixed(1), +(cy + Math.sin(a) * r).toFixed(1)];
  const w = i % 2 ? 2 : 3.6;
  return `<path d="M${P(p(r1))} L${P(p(r2))}" stroke-width="${w}" />`;
}).join('');
const FLAMES = [
  [34, 150], [62, 190], [92, 215], [124, 200], [150, 230], [176, 200], [208, 215], [238, 190], [266, 150]
].map(([x, h], i) =>
  `<g transform="translate(${x},282)"><path class="m-flame" style="animation-delay:${(-i * 0.17).toFixed(2)}s" d="M0,0 C-26,-${h * 0.18} -22,-${h * 0.55} 0,-${h} C22,-${h * 0.55} 26,-${h * 0.18} 0,0 Z" /></g>`
).join('');

const STAR = 'M0,-9 L2.2,-2.2 L9,0 L2.2,2.2 L0,9 L-2.2,2.2 L-9,0 L-2.2,-2.2 Z';
const DROP = 'M0,-8 C4.5,-1.5 5.5,3 0,5.5 C-5.5,3 -4.5,-1.5 0,-8 Z';

// 片目ぶん（左目の座標）。右目は左右反転した <g> の中に同じものを置く
const EYE = `
  <g class="m-eye">
    <path d="M126.5,102 Q136,94.5 146,101 Q137.5,108.5 126.5,102 Z" fill="#ffffff" />
    <g class="m-irisg">
      <circle class="m-iris" cx="137" cy="101.6" r="4.4" fill="#3a2414" />
      <circle cx="137" cy="101.6" r="2" fill="#0e0704" />
      <circle class="m-hl" cx="138.6" cy="100" r="1.4" fill="#ffffff" />
    </g>
    <path class="m-flameeye" d="M137,95.5 C141,99 142,103.5 137,107 C132,103.5 133,99 137,95.5 Z" fill="#ff8a1a" stroke="#ffe066" stroke-width="0.8" />
    <path d="M125.5,101.5 Q136,92.5 147,100" fill="none" stroke="#1d120b" stroke-width="2.8" stroke-linecap="round" />
  </g>`;

const SVG = `
<svg id="macho" class="char-svg" viewBox="0 0 300 280" aria-label="獅子堂先生">
  <defs>
    <radialGradient id="mSkin" cx="0.5" cy="0.4" r="0.65">
      <stop offset="0" stop-color="#f0b98d" />
      <stop offset="0.7" stop-color="#dc9a6c" />
      <stop offset="1" stop-color="#c07f55" />
    </radialGradient>
    <linearGradient id="mScrub" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2a73c4" />
      <stop offset="1" stop-color="#174a86" />
    </linearGradient>
    <linearGradient id="mFlameGrad" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#ffe066" stop-opacity="0.95" />
      <stop offset="0.45" stop-color="#ff8a1a" stop-opacity="0.85" />
      <stop offset="1" stop-color="#e8261b" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="mBand" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff3b3b" />
      <stop offset="1" stop-color="#c01622" />
    </linearGradient>
    <filter id="mSoft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#3a1a05" flood-opacity="0.35" />
    </filter>
  </defs>

  <!-- 集中線（熱いとき） -->
  <g class="m-lines" stroke="#ffffff" stroke-linecap="round">${LINES}</g>
  <!-- 背中の炎（happy=オレンジ／panic=赤） -->
  <g class="m-flames">${FLAMES}</g>

  <g id="mRoot">
    <!-- 体：首・僧帽筋・スクラブ（パツパツ） -->
    <g id="mBody" filter="url(#mSoft)">
      <path d="M130,144 C118,160 94,164 72,170 C50,176 40,196 42,222 L40,282 L260,282 L258,222 C260,196 250,176 228,170 C206,164 182,160 170,144 Z" fill="${SKIN}" stroke="${LINE}" stroke-width="2" />
      <g id="mChest">
        <path d="M74,172 C96,166 118,164 133,166 L150,202 L167,166 C182,164 204,166 226,172 C248,180 258,200 258,224 L260,282 L40,282 L42,224 C42,200 52,180 74,172 Z" fill="url(#mScrub)" stroke="${SCRUB_DARK}" stroke-width="2" />
        <path d="M84,222 Q116,240 148,228 M152,228 Q184,240 216,222" fill="none" stroke="${SCRUB_DARK}" stroke-width="2.2" />
        <path d="M118,250 Q120,262 118,276 M182,250 Q180,262 182,276 M150,234 L150,280" fill="none" stroke="${SCRUB_DARK}" stroke-width="1.4" opacity="0.6" />
        <path d="M96,196 Q120,190 138,196 M162,196 Q180,190 204,196" fill="none" stroke="#8fc0f0" stroke-width="2" opacity="0.45" />
        <!-- 名札 -->
        <g>
          <rect x="178" y="190" width="34" height="20" rx="3" fill="#ffffff" stroke="#9fb0c6" stroke-width="1" />
          <rect x="178" y="190" width="34" height="5.5" rx="2" fill="#e0262f" />
          <text x="195" y="204.5" font-size="7" font-weight="900" fill="#2a1a10" text-anchor="middle">獅子堂</text>
        </g>
      </g>
      <!-- 首（太い）と胸元 -->
      <path d="M131,128 L129,166 Q150,178 171,166 L169,128 Z" fill="url(#mSkin)" stroke="${LINE}" stroke-width="1.6" />
      <path d="M136,140 L146,170 M164,140 L154,170" fill="none" stroke="${LINE}" stroke-width="1.2" opacity="0.5" />
      <path d="M140,184 Q150,192 160,184" fill="none" stroke="${LINE}" stroke-width="1.2" opacity="0.5" />
      <!-- 聴診器 -->
      <path d="M128,170 C118,192 116,214 124,238 M172,170 C182,192 184,214 178,240" fill="none" stroke="#2b2b33" stroke-width="3.4" stroke-linecap="round" />
      <circle cx="178" cy="246" r="8" fill="#d7dde6" stroke="#6d7787" stroke-width="1.2" />
    </g>

    <!-- 頭：状態ごとの傾き（外側）と発話中の揺れ（内側） -->
    <g id="mHeadTilt"><g id="mHead">
      <!-- はちまきの結び目の尾（風になびく） -->
      <g class="m-tails" fill="url(#mBand)" stroke="#8a0c14" stroke-width="1">
        <path class="m-tail1" d="M182,68 Q206,58 230,66 Q214,72 184,77 Z" />
        <path class="m-tail2" d="M182,73 Q204,82 222,98 Q204,90 184,80 Z" />
      </g>
      <!-- 耳 -->
      <ellipse cx="117" cy="104" rx="6.5" ry="10" fill="${SKIN}" stroke="${LINE}" stroke-width="1.6" />
      <ellipse cx="183" cy="104" rx="6.5" ry="10" fill="${SKIN}" stroke="${LINE}" stroke-width="1.6" />
      <!-- 顔（四角いあご） -->
      <path d="M118,80 C117,110 121,130 132,142 Q150,154 168,142 C179,130 183,110 182,80 C182,56 168,44 150,44 C132,44 118,56 118,80 Z" fill="url(#mSkin)" stroke="${LINE}" stroke-width="2" />
      <path d="M124,126 Q130,140 150,148 Q170,140 176,126" fill="none" stroke="#6b4a36" stroke-width="5" opacity="0.13" />
      <!-- 短いツンツン頭ともみあげ -->
      <path d="M114,86 L112,62 L103,56 L117,51 L113,33 L130,41 L134,20 L148,35 L158,16 L166,37 L183,27 L182,47 L197,50 L186,62 L186,86 Q184,66 150,64 Q116,66 114,86 Z" fill="#1d1b24" stroke="#0b0a10" stroke-width="1.4" stroke-linejoin="round" />
      <path d="M118,78 L118,98 L122.5,95 L122.5,78 Z M182,78 L182,98 L177.5,95 L177.5,78 Z" fill="#1d1b24" />
      <path d="M128,40 L136,30 M152,33 L157,22 M170,38 L180,31" stroke="#5a5870" stroke-width="1.5" stroke-linecap="round" opacity="0.7" />
      <!-- はちまき -->
      <path d="M115,70 Q150,58 185,70 L185,80 Q150,69 115,80 Z" fill="url(#mBand)" stroke="#8a0c14" stroke-width="1.2" />
      <circle cx="150" cy="70.5" r="6.4" fill="#ffffff" />
      <text x="150" y="73.6" font-size="8.4" font-weight="900" fill="#c01622" text-anchor="middle">熱</text>

      <!-- 怒りマーク（panic） -->
      <g class="m-vein" stroke="#e0262f" stroke-width="2.2" fill="none" stroke-linecap="round" transform="translate(200,44) scale(1.4)">
        <path d="M-7,-2 Q-2,-2 -2,-7 M2,-7 Q2,-2 7,-2 M7,2 Q2,2 2,7 M-2,7 Q-2,2 -7,2" />
      </g>

      <!-- 目（左はそのまま、右は左右反転） -->
      <g class="m-eyeL">${EYE}</g>
      <g transform="matrix(-1 0 0 1 300 0)">
        <g class="m-eyeR">${EYE}</g>
        <path class="m-wink" d="M126,102 Q136,96 147,101" fill="none" stroke="#1d120b" stroke-width="3" stroke-linecap="round" />
      </g>

      <!-- 太い眉 -->
      <path id="mBrowL" d="${FACE.normal.browL}" fill="none" stroke="#17120e" stroke-width="5.6" stroke-linecap="round" />
      <path id="mBrowR" d="${FACE.normal.browR}" fill="none" stroke="#17120e" stroke-width="5.6" stroke-linecap="round" />

      <!-- 鼻・ほうれい線・あごの割れ -->
      <path d="M150,106 L146.6,119 Q150,121.5 154,119" fill="none" stroke="${LINE}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      <path d="M138,121 Q134.5,127 137,133 M162,121 Q165.5,127 163,133" fill="none" stroke="${LINE}" stroke-width="1.2" opacity="0.55" />
      <path d="M150,143 L150,147.5" stroke="${LINE}" stroke-width="1.3" opacity="0.6" />

      <!-- 口 -->
      <path id="mMouthIdle" d="${FACE.normal.mouth}" fill="#ffffff" stroke="#3a1a0e" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" />
      <path id="mTeeth" d="M137.5,125.2 Q150,123 162.5,125.2 L161.5,129.5 Q150,127.6 138.5,129.5 Z" fill="#ffffff" style="display:none" />
      <g id="mMouthTalk" style="display:none">
        <ellipse id="mMouthOuter" cx="150" cy="133" rx="8" ry="3" fill="#4a0d0d" stroke="#3a1a0e" stroke-width="1.4" />
        <rect id="mMouthTeeth" x="142" y="130" width="16" height="3" rx="1.2" fill="#ffffff" />
        <ellipse id="mMouthTongue" cx="150" cy="137" rx="5" ry="2" fill="#d9595f" />
      </g>

      <!-- 汗（worry） -->
      <g class="m-sweat" fill="#8fd3ff" stroke="#2a7fbf" stroke-width="1">
        <g transform="translate(192,86)"><path d="${DROP}" transform="scale(1.4)" /></g>
        <g transform="translate(108,96)"><path d="${DROP}" /></g>
      </g>
      <!-- 歯のキラリ（hint / happy） -->
      <g class="m-spark" transform="translate(168,122)"><path d="${STAR}" fill="#ffffff" stroke="#ffe066" stroke-width="0.8" /></g>
      <!-- 考え中の「…」 -->
      <g class="m-dots" fill="#7a3d12">
        <circle cx="204" cy="52" r="3.4" /><circle cx="215" cy="45" r="3.4" /><circle cx="226" cy="38" r="3.4" />
      </g>
    </g></g>

    <!-- ポーズ（表情に応じて CSS で1つだけ表示） -->
    <g class="m-pose m-cross">${POSES.cross}</g>
    <g class="m-pose m-point">${POSES.point}</g>
    <g class="m-pose m-stop">${POSES.stop}</g>
    <g class="m-pose m-flex">${POSES.flex}</g>
    <g class="m-pose m-chin">${POSES.chin}</g>
  </g>

  <!-- 頭から湯気（panic・強い worry） -->
  <g class="m-steam" fill="#ffffff">
    <circle cx="126" cy="14" r="7" /><circle cx="150" cy="4" r="9" /><circle cx="174" cy="14" r="7" />
  </g>
  <!-- 効果音の文字 -->
  <g class="m-sfx" font-weight="900" paint-order="stroke" stroke-linejoin="round">
    <text class="m-sfx-hint"  x="304" y="30" text-anchor="end" font-size="26">グッ！</text>
    <text class="m-sfx-worry" x="-4"  y="30" font-size="22">ムムッ…</text>
    <text class="m-sfx-panic" x="-6"  y="34" font-size="32">ドンッ！</text>
    <text class="m-sfx-happy" x="306" y="30" text-anchor="end" font-size="27">ムキッ！</text>
  </g>
</svg>`;

// 母音ごとの口の横幅（rx）。大きく開けて叫ぶ
const MOUTH_RX = { a: 10.5, i: 11.5, u: 6, e: 10.5, o: 7.6, n: 7, '': 7 };

export function create() {
  let svg = null;
  let parts = {};
  let current = 'normal';
  let blinkTimer = 0;

  function scheduleBlink() {
    blinkTimer = setTimeout(() => {
      if (current !== 'panic' && current !== 'hint' && current !== 'happy') {
        svg?.classList.add('blink');
        setTimeout(() => svg?.classList.remove('blink'), 120);
      }
      scheduleBlink();
    }, 2400 + Math.random() * 3200);
  }

  return {
    mount(slot) {
      slot.insertAdjacentHTML('beforeend', SVG);
      svg = slot.lastElementChild;
      const $ = id => svg.querySelector(`#${id}`);
      parts = {
        browL: $('mBrowL'), browR: $('mBrowR'), teeth: $('mTeeth'),
        mouthIdle: $('mMouthIdle'), mouthTalk: $('mMouthTalk'),
        mouthOuter: $('mMouthOuter'), mouthTeeth: $('mMouthTeeth'), mouthTongue: $('mMouthTongue')
      };
      scheduleBlink();
    },
    unmount() {
      clearTimeout(blinkTimer);
      svg?.remove();
      svg = null;
    },
    setExpression(name) {
      current = FACE[name] ? name : 'normal';
      const face = FACE[current];
      parts.browL.setAttribute('d', face.browL);
      parts.browR.setAttribute('d', face.browR);
      parts.mouthIdle.setAttribute('d', face.mouth);
      parts.mouthIdle.setAttribute('fill', face.fill);
      parts.idleTeeth = face.teeth;
      if (parts.mouthIdle.style.display !== 'none') parts.teeth.style.display = face.teeth ? 'inline' : 'none';
    },
    setTalking(on) {
      parts.mouthIdle.style.display = on ? 'none' : 'inline';
      parts.teeth.style.display = !on && parts.idleTeeth ? 'inline' : 'none';
      parts.mouthTalk.style.display = on ? 'inline' : 'none';
    },
    setMouth(level, vowel) {
      const ry = 1.5 + level * 8.5;
      const rx = MOUTH_RX[vowel] ?? 7;
      parts.mouthOuter.setAttribute('ry', ry.toFixed(1));
      parts.mouthOuter.setAttribute('rx', rx.toFixed(1));
      // 上の歯：口の上端に沿わせる
      parts.mouthTeeth.setAttribute('x', (150 - rx * 0.75).toFixed(1));
      parts.mouthTeeth.setAttribute('width', (rx * 1.5).toFixed(1));
      parts.mouthTeeth.setAttribute('y', (133 - ry + 0.6).toFixed(1));
      parts.mouthTeeth.setAttribute('height', Math.min(3.2, ry * 0.6).toFixed(1));
      parts.mouthTongue.style.display = ry > 5 ? 'inline' : 'none';
      parts.mouthTongue.setAttribute('cy', (133 + ry * 0.55).toFixed(1));
    }
  };
}
