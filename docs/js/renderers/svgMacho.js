// =========================================================
// 獅子堂先生（熱血マッチョ兄さん上級医・SVG 版）の描画モジュール
// 2026-12-14 にユーザーが Gemini で作ったデザイン（ゴリマッチョ熱血先生 完成版）へ差し替え。
// 描画モジュールの共通仕様は js/renderers/README.md を参照
// 表情・強さ・単発演出の見た目は characters/macho/style.css が
// .stage.expr-* / .stage.int-* / .stage.ev-* で切り替える。
//   normal = 熱血指導（ダンベルをゆっくりカール・胸筋ピクピク）
//   hint   = 筋肥大ヒント（キラキラ星・歯がキラリ・ダンベルで力こぶ）
//   worry  = 筋分解の危機（困り眉・大粒の汗・顔色が悪い）
//   panic  = 禁忌・喝！（背後の炎・集中線・青筋・赤い瞳・激しい震え）
//   happy  = ナイスバルク（金色の後光・弧の目・ガッツポーズ連打）
// =========================================================

// 表情ごとの顔の差分（顔色・頬・眉・閉じた口）
const FACE = {
  normal: { skin: '#e09467', blush: 0.22, browL: 'M126,82 L152,89', browR: 'M194,82 L168,89', mouth: 'M140,117 Q160,122 180,117 C178,129 170,132 160,132 C150,132 142,129 140,117 Z', fill: '#ffffff', teeth: true, eyes: 'Normal' },
  hint:   { skin: '#e09467', blush: 0.22, browL: 'M126,82 L152,89', browR: 'M194,82 L168,89', mouth: 'M140,117 Q160,122 180,117 C178,129 170,132 160,132 C150,132 142,129 140,117 Z', fill: '#ffffff', teeth: true, eyes: 'Normal' },
  worry:  { skin: '#d99873', blush: 0.1,  browL: 'M126,88 L152,81', browR: 'M194,88 L168,81', mouth: 'M144,127 Q160,119 176,127', fill: 'none', teeth: false, eyes: 'Worry' },
  panic:  { skin: '#d96b4e', blush: 0.6,  browL: 'M125,78 L153,91', browR: 'M195,78 L167,91', mouth: 'M138,118 Q160,113 182,118 L178,133 Q160,129 142,133 Z', fill: '#ffffff', teeth: true, eyes: 'Panic' },
  happy:  { skin: '#e09467', blush: 0.45, browL: 'M127,79 Q140,74 152,82', browR: 'M193,79 Q180,74 168,82', mouth: 'M137,116 Q160,122 183,116 C180,132 171,135 160,135 C149,135 140,132 137,116 Z', fill: '#ffffff', teeth: true, eyes: 'Happy' }
};
const EYE_IDS = ['Normal', 'Worry', 'Panic', 'Happy'];

const SVG = `
<svg id="macho" class="char-svg" viewBox="0 0 320 260" aria-label="獅子堂先生">
  <!-- happy：金色の回転後光 -->
  <g class="m-sunburst" transform="translate(160, 130)">
    <g class="m-sunspin" opacity="0.34" fill="#ffd43b">
      <polygon points="0,0 -20,-180 20,-180" />
      <polygon points="0,0 120,-140 155,-105" />
      <polygon points="0,0 185,-20 185,20" />
      <polygon points="0,0 155,105 120,140" />
      <polygon points="0,0 20,180 -20,180" />
      <polygon points="0,0 -120,140 -155,105" />
      <polygon points="0,0 -185,20 -185,-20" />
      <polygon points="0,0 -155,-105 -120,-140" />
    </g>
  </g>

  <!-- panic：背後の炎と集中線 -->
  <g class="m-flames">
    <path class="m-flame" d="M22,260 C12,196 48,156 38,96 C64,132 82,108 92,68 C108,124 124,166 118,260 Z" fill="#ff4500" />
    <path class="m-flame" d="M298,260 C308,196 272,156 282,96 C256,132 238,108 228,68 C212,124 196,166 202,260 Z" fill="#ff4500" />
    <path class="m-flame" d="M62,260 C58,208 98,170 102,130 C128,162 160,124 160,92 C180,136 208,162 218,130 C228,172 262,208 258,260 Z" fill="#ff9e00" opacity="0.8" />
    <g stroke="#ffd000" stroke-width="2" opacity="0.65">
      <line x1="0" y1="22" x2="68" y2="66" />
      <line x1="320" y1="22" x2="252" y2="66" />
      <line x1="0" y1="126" x2="54" y2="128" />
      <line x1="320" y1="126" x2="266" y2="128" />
    </g>
  </g>

  <!-- hint / happy：筋肉のキラメキ星 -->
  <g class="m-sparkles">
    <g transform="translate(46, 64)">
      <path class="m-star" d="M0,-14 L4,-4 L14,0 L4,4 L0,14 L-4,4 L-14,0 L-4,-4 Z" fill="#ffe066" />
    </g>
    <g transform="translate(274, 58)">
      <path class="m-star m-d1" d="M0,-12 L3.5,-3.5 L12,0 L3.5,3.5 L0,12 L-3.5,3.5 L-12,0 L-3.5,-3.5 Z" fill="#ffffff" />
    </g>
    <g transform="translate(24, 138)">
      <path class="m-star m-d2" d="M0,-10 L3,-3 L10,0 L3,3 L0,10 L-3,3 L-10,0 L-3,-3 Z" fill="#ffca28" />
    </g>
  </g>

  <g id="mRoot">
    <!-- 1. 上腕（白衣の袖の後ろ） -->
    <g>
      <path d="M92,182 C70,186 52,202 52,222 C52,234 70,238 84,228 L104,204 Z"
        fill="#d98c5f" stroke="#5c2f16" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M68,204 Q78,210 76,222" stroke="#a65c33" stroke-width="2.2" fill="none" stroke-linecap="round" />
      <path d="M228,182 C250,186 268,202 268,222 C268,234 250,238 236,228 L216,204 Z"
        fill="#d98c5f" stroke="#5c2f16" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M252,204 Q242,210 244,222" stroke="#a65c33" stroke-width="2.2" fill="none" stroke-linecap="round" />
    </g>

    <!-- 2. 体幹・黒タンクトップ・半袖白衣 -->
    <g>
      <path d="M134,140 Q160,135 186,140 L186,156 L134,156 Z"
        fill="#e3eaf2" stroke="#9eb0c4" stroke-width="2.2" stroke-linejoin="round" />
      <path d="M96,156 Q160,148 224,156 L214,210 L206,260 L114,260 L106,210 Z"
        fill="#1f242e" stroke="#0d1017" stroke-width="2.5" />
      <path d="M135,142 L160,174 L185,142 Z" fill="#d98c5f" />
      <path d="M140,152 Q152,158 158,164 M180,152 Q168,158 162,164" stroke="#9e562f" stroke-width="2" fill="none" />

      <!-- 大胸筋（ピクピク） -->
      <g transform="translate(137, 188)">
        <g id="mPecL">
          <path d="M-21,-14 C-18,-22 18,-18 20,-4 C20,12 2,20 -16,14 C-22,11 -22,-2 -21,-14 Z"
            fill="#2c3342" stroke="#11151d" stroke-width="2.2" />
          <path d="M-13,-8 Q2,-11 13,-2" stroke="#4c5870" stroke-width="2.4" fill="none" stroke-linecap="round" />
        </g>
      </g>
      <g transform="translate(183, 188)">
        <g id="mPecR">
          <path d="M21,-14 C18,-22 -18,-18 -20,-4 C-20,12 -2,20 16,14 C22,11 22,-2 21,-14 Z"
            fill="#2c3342" stroke="#11151d" stroke-width="2.2" />
          <path d="M13,-8 Q-2,-11 -13,-2" stroke="#4c5870" stroke-width="2.4" fill="none" stroke-linecap="round" />
        </g>
      </g>

      <!-- 割れた腹筋 -->
      <path d="M134,218 L156,218 M164,218 L186,218 M136,236 L156,236 M164,236 L184,236 M160,208 L160,260"
        stroke="#11151d" stroke-width="2.5" stroke-linecap="round" />

      <!-- 半袖・前開きの白衣（左右）と襟 -->
      <path d="M136,140 Q114,142 94,150 C74,156 64,170 58,192 L94,204 L104,212 L106,260 L126,260 L120,202 L132,178 Z"
        fill="#f7f9fc" stroke="#9eb0c4" stroke-width="2.5" stroke-linejoin="round" />
      <path d="M136,140 L114,166 L126,176 L118,186 L126,208 L132,178 Z"
        fill="#ffffff" stroke="#9eb0c4" stroke-width="2" stroke-linejoin="round" />
      <path d="M184,140 Q206,142 226,150 C246,156 256,170 262,192 L226,204 L216,212 L214,260 L194,260 L200,202 L188,178 Z"
        fill="#f7f9fc" stroke="#9eb0c4" stroke-width="2.5" stroke-linejoin="round" />
      <path d="M184,140 L206,166 L194,176 L202,186 L194,208 L188,178 Z"
        fill="#ffffff" stroke="#9eb0c4" stroke-width="2" stroke-linejoin="round" />

      <!-- 胸ポケットの名札 -->
      <rect x="99" y="212" width="27" height="12" rx="2" fill="#2c1d16" stroke="#ffca28" stroke-width="1.3" />
      <text x="112.5" y="220.6" text-anchor="middle" font-size="7" font-weight="900" fill="#ffe066">獅子堂</text>

      <!-- 赤い聴診器 -->
      <path d="M130,142 C118,176 134,204 160,204 C186,204 202,176 190,142"
        fill="none" stroke="#c92a2a" stroke-width="4.6" stroke-linecap="round" />
      <circle cx="184" cy="198" r="7.5" fill="#e9ecef" stroke="#343a40" stroke-width="2.4" />
      <circle cx="184" cy="198" r="3" fill="#868e96" />
    </g>

    <!-- 3. 頭 -->
    <g id="mHead">
      <rect x="139" y="128" width="42" height="26" rx="8" fill="#cf7f51" stroke="#5c2f16" stroke-width="2.2" />
      <line x1="149" y1="136" x2="147" y2="150" stroke="#995129" stroke-width="2" />
      <line x1="171" y1="136" x2="173" y2="150" stroke="#995129" stroke-width="2" />

      <ellipse cx="117" cy="99" rx="7.5" ry="11" fill="#d98c5f" stroke="#5c2f16" stroke-width="2" />
      <ellipse cx="203" cy="99" rx="7.5" ry="11" fill="#d98c5f" stroke="#5c2f16" stroke-width="2" />

      <path id="mFace" d="M120,76 C120,54 138,48 160,48 C182,48 200,54 200,76 L198,110 L185,134 L160,141 L135,134 L122,110 Z"
        fill="#e09467" stroke="#5c2f16" stroke-width="2.6" stroke-linejoin="round" />

      <!-- 逆立つ熱血ヘア -->
      <path d="M116,84 L110,54 L126,60 L130,32 L145,50 L160,24 L175,50 L190,32 L194,60 L210,54 L204,84 C196,68 182,64 160,64 C138,64 124,68 116,84 Z"
        fill="#1c1c24" stroke="#0b0b0f" stroke-width="2.2" stroke-linejoin="round" />
      <path d="M136,54 L144,44 M160,50 L160,36 M184,54 L176,44" stroke="#47495c" stroke-width="2.5" stroke-linecap="round" />

      <ellipse id="mBlushL" cx="132" cy="108" rx="9" ry="4.5" fill="#ff3b1f" opacity="0.22" />
      <ellipse id="mBlushR" cx="188" cy="108" rx="9" ry="4.5" fill="#ff3b1f" opacity="0.22" />

      <path id="mBrowL" d="M126,82 L152,89" stroke="#18181f" stroke-width="6.2" stroke-linecap="round" />
      <path id="mBrowR" d="M194,82 L168,89" stroke="#18181f" stroke-width="6.2" stroke-linecap="round" />

      <!-- 目：通常・ヒント -->
      <g id="mEyesNormal">
        <rect x="130" y="90" width="21" height="13" rx="4" fill="#ffffff" stroke="#18181f" stroke-width="2.2" />
        <circle cx="141" cy="96.5" r="4.8" fill="#1c1614" />
        <circle cx="139.5" cy="94.5" r="1.8" fill="#ffffff" />
        <rect x="169" y="90" width="21" height="13" rx="4" fill="#ffffff" stroke="#18181f" stroke-width="2.2" />
        <circle cx="179" cy="96.5" r="4.8" fill="#1c1614" />
        <circle cx="177.5" cy="94.5" r="1.8" fill="#ffffff" />
      </g>
      <!-- 目：心配 -->
      <g id="mEyesWorry" style="display:none">
        <ellipse cx="141" cy="97" rx="10" ry="7.5" fill="#ffffff" stroke="#18181f" stroke-width="2.2" />
        <circle cx="141" cy="98" r="3.6" fill="#1c1614" />
        <ellipse cx="179" cy="97" rx="10" ry="7.5" fill="#ffffff" stroke="#18181f" stroke-width="2.2" />
        <circle cx="179" cy="98" r="3.6" fill="#1c1614" />
      </g>
      <!-- 目：喝！ -->
      <g id="mEyesPanic" style="display:none">
        <rect x="128" y="88" width="24" height="16" rx="4" fill="#ffffff" stroke="#18181f" stroke-width="2.5" />
        <circle cx="140" cy="96" r="5" fill="#ff3b00" />
        <circle cx="140" cy="96" r="2.2" fill="#fff066" />
        <rect x="168" y="88" width="24" height="16" rx="4" fill="#ffffff" stroke="#18181f" stroke-width="2.5" />
        <circle cx="180" cy="96" r="5" fill="#ff3b00" />
        <circle cx="180" cy="96" r="2.2" fill="#fff066" />
      </g>
      <!-- 目：ナイスバルク笑顔 -->
      <g id="mEyesHappy" style="display:none">
        <path d="M129,99 Q141,86 152,99" stroke="#18181f" stroke-width="4" fill="none" stroke-linecap="round" />
        <path d="M168,99 Q179,86 191,99" stroke="#18181f" stroke-width="4" fill="none" stroke-linecap="round" />
      </g>
      <!-- まばたき -->
      <g class="m-lids">
        <rect class="m-lid" x="127" y="86" width="26" height="20" rx="4" fill="#e09467" />
        <line x1="129" y1="97" x2="151" y2="97" stroke="#18181f" stroke-width="3.2" stroke-linecap="round" />
        <rect class="m-lid" x="167" y="86" width="26" height="20" rx="4" fill="#e09467" />
        <line x1="169" y1="97" x2="191" y2="97" stroke="#18181f" stroke-width="3.2" stroke-linecap="round" />
      </g>

      <path d="M160,96 L156,110 L164,110" stroke="#7a3e1e" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round" />

      <!-- 閉じた口 -->
      <g id="mMouthIdle">
        <path id="mSmile" d="M140,117 Q160,122 180,117 C178,129 170,132 160,132 C150,132 142,129 140,117 Z"
          fill="#ffffff" stroke="#4a2310" stroke-width="2.2" stroke-linejoin="round" />
        <line id="mTeethLine" x1="146" y1="124" x2="174" y2="124" stroke="#d9e2ec" stroke-width="1.4" />
      </g>
      <!-- 話す口（lipsync が形を変える） -->
      <g id="mMouthTalk" style="display:none">
        <path id="mMouthOpen" d="M140,116 Q160,114 180,116 C180,134 172,137 160,137 C148,137 140,134 140,116 Z"
          fill="#7a1622" stroke="#3b160a" stroke-width="2.2" />
        <rect id="mMouthTeeth" x="145" y="116.5" width="30" height="4.5" rx="1" fill="#ffffff" />
        <ellipse id="mTongue" cx="160" cy="131" rx="9" ry="4" fill="#ff6b7a" />
      </g>

      <!-- 歯のキラリ（hint / happy） -->
      <g transform="translate(177, 119)">
        <path class="m-glint" d="M0,-8 L2,-2 L8,0 L2,2 L0,8 L-2,2 L-8,0 L-2,-2 Z" fill="#fff7b2" />
      </g>
      <!-- 額の青筋（panic） -->
      <g class="m-vein-w" transform="translate(185, 73)">
        <g class="m-vein" stroke="#ff2a00" stroke-width="2.8" fill="none" stroke-linecap="round">
          <path d="M-4,-5 Q0,0 4,-5" />
          <path d="M-4,5 Q0,0 4,5" />
          <path d="M-6,-3 Q-1,0 -6,3" />
          <path d="M6,-3 Q1,0 6,3" />
        </g>
      </g>
      <!-- 大粒の汗（worry。強いときは反対側にも） -->
      <g class="m-sweat-w" transform="translate(195, 76)">
        <g class="m-sweat">
          <path d="M0,-10 C0,-10 7,1 7,6 C7,10 3.8,13 0,13 C-3.8,13 -7,10 -7,6 C-7,1 0,-10 0,-10 Z"
            fill="#74c0fc" stroke="#1c7ed6" stroke-width="1.5" />
        </g>
      </g>
      <g class="m-sweat-w m-sweat2" transform="translate(124, 72) scale(0.8)">
        <g class="m-sweat">
          <path d="M0,-10 C0,-10 7,1 7,6 C7,10 3.8,13 0,13 C-3.8,13 -7,10 -7,6 C-7,1 0,-10 0,-10 Z"
            fill="#74c0fc" stroke="#1c7ed6" stroke-width="1.5" />
        </g>
      </g>
    </g>

    <!-- 4. 前腕・拳・100kg ダンベル（白衣の手前） -->
    <g>
      <!-- 左前腕＋握りこぶし（肘 64,222 を軸に回転） -->
      <g transform="translate(64, 222)">
        <g id="mLeftFore">
          <path d="M-12,0 A12,12 0 1,0 12,0 L4,-46 L-18,-44 Z"
            fill="#e09467" stroke="#5c2f16" stroke-width="2.5" stroke-linejoin="round" />
          <path d="M-7,-12 L-9,-34" stroke="#a65c33" stroke-width="2" fill="none" stroke-linecap="round" />
          <rect x="-21" y="-65" width="28" height="21" rx="7" fill="#e09467" stroke="#5c2f16" stroke-width="2.4" />
          <line x1="-14" y1="-63" x2="-14" y2="-48" stroke="#8c4823" stroke-width="1.8" />
          <line x1="-7" y1="-63" x2="-7" y2="-48" stroke="#8c4823" stroke-width="1.8" />
          <line x1="0" y1="-63" x2="0" y2="-48" stroke="#8c4823" stroke-width="1.8" />
          <path d="M3,-55 C11,-55 12,-46 4,-44 L-10,-44" fill="#e09467" stroke="#5c2f16" stroke-width="2.2" stroke-linecap="round" />
        </g>
      </g>
      <!-- 右前腕＋100kg ダンベル（肘 256,222 を軸にアームカール） -->
      <g transform="translate(256, 222)">
        <g id="mRightFore">
          <path d="M-12,0 A12,12 0 1,0 12,0 L18,-44 L-4,-46 Z"
            fill="#e09467" stroke="#5c2f16" stroke-width="2.5" stroke-linejoin="round" />
          <path d="M7,-12 L9,-34" stroke="#a65c33" stroke-width="2" fill="none" stroke-linecap="round" />
          <g transform="translate(7, -52) rotate(-14)">
            <rect x="-26" y="-4" width="52" height="8" rx="3" fill="#adb5bd" stroke="#343a40" stroke-width="2" />
            <rect x="-32" y="-16" width="11" height="32" rx="3" fill="#343a40" stroke="#121417" stroke-width="2" />
            <rect x="-38" y="-12" width="7" height="24" rx="2" fill="#495057" stroke="#121417" stroke-width="1.8" />
            <rect x="21" y="-16" width="11" height="32" rx="3" fill="#343a40" stroke="#121417" stroke-width="2" />
            <rect x="31" y="-12" width="7" height="24" rx="2" fill="#495057" stroke="#121417" stroke-width="1.8" />
            <text x="0" y="3" text-anchor="middle" font-size="7.5" font-weight="bold" fill="#ffca28" font-family="Consolas, monospace">100kg</text>
          </g>
          <ellipse cx="7" cy="-52" rx="12" ry="9.5" fill="#e09467" stroke="#5c2f16" stroke-width="2.3" />
          <line x1="1" y1="-58" x2="1" y2="-47" stroke="#8c4823" stroke-width="1.7" />
          <line x1="7" y1="-58" x2="7" y2="-47" stroke="#8c4823" stroke-width="1.7" />
          <line x1="13" y1="-58" x2="13" y2="-47" stroke="#8c4823" stroke-width="1.7" />
        </g>
      </g>
    </g>
  </g>

  <!-- 効果音の文字 -->
  <g class="m-sfx" font-weight="900" paint-order="stroke" stroke-linejoin="round">
    <text class="m-sfx-hint"  x="316" y="30" text-anchor="end" font-size="24">グッ！</text>
    <text class="m-sfx-worry" x="4"   y="30" font-size="21">ムムッ…</text>
    <text class="m-sfx-panic" x="2"   y="34" font-size="30">ドンッ！</text>
    <text class="m-sfx-happy" x="318" y="30" text-anchor="end" font-size="26">ムキッ！</text>
  </g>

  <!-- 考え中の「…」 -->
  <g class="m-dots" fill="#ffca28">
    <circle cx="222" cy="44" r="3.6" /><circle cx="234" cy="36" r="3.6" /><circle cx="246" cy="28" r="3.6" />
  </g>
</svg>`;

// 母音ごとの口の半幅（a/e/i は横に広く、u/o はすぼめる）
const MOUTH_W = { a: 20, i: 21, u: 12, e: 20, o: 14, n: 13, '': 14 };

export function create() {
  let svg = null;
  let parts = {};
  let current = 'normal';
  let talking = false;
  let blinkTimer = 0;

  function scheduleBlink() {
    blinkTimer = setTimeout(() => {
      if (current !== 'happy' && current !== 'panic') {
        svg?.classList.add('blink');
        setTimeout(() => svg?.classList.remove('blink'), 120);
      }
      scheduleBlink();
    }, 2600 + Math.random() * 3400);
  }

  return {
    mount(slot) {
      slot.insertAdjacentHTML('beforeend', SVG);
      svg = slot.lastElementChild;
      const $ = id => svg.querySelector(`#${id}`);
      parts = {
        face: $('mFace'), blushL: $('mBlushL'), blushR: $('mBlushR'),
        browL: $('mBrowL'), browR: $('mBrowR'),
        smile: $('mSmile'), teethLine: $('mTeethLine'),
        mouthIdle: $('mMouthIdle'), mouthTalk: $('mMouthTalk'),
        mouthOpen: $('mMouthOpen'), mouthTeeth: $('mMouthTeeth'), tongue: $('mTongue'),
        eyes: Object.fromEntries(EYE_IDS.map(k => [k, $(`mEyes${k}`)])),
        lids: [...svg.querySelectorAll('.m-lid')]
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
      const f = FACE[current];
      parts.face.setAttribute('fill', f.skin);
      parts.lids.forEach(l => l.setAttribute('fill', f.skin));
      parts.blushL.setAttribute('opacity', f.blush);
      parts.blushR.setAttribute('opacity', f.blush);
      parts.browL.setAttribute('d', f.browL);
      parts.browR.setAttribute('d', f.browR);
      parts.smile.setAttribute('d', f.mouth);
      parts.smile.setAttribute('fill', f.fill);
      parts.teethLine.style.display = f.teeth ? 'inline' : 'none';
      EYE_IDS.forEach(k => { parts.eyes[k].style.display = k === f.eyes ? 'inline' : 'none'; });
    },
    setTalking(on) {
      talking = on;
      parts.mouthIdle.style.display = on ? 'none' : 'inline';
      parts.mouthTalk.style.display = on ? 'inline' : 'none';
    },
    setMouth(level, vowel) {
      if (!talking) return;
      const w = MOUTH_W[vowel] ?? 14;
      const L = 160 - w, R = 160 + w;
      const depth = 119 + level * 19; // 閉じ気味 119 〜 全開 138
      parts.mouthOpen.setAttribute('d',
        `M${L},116 Q160,114 ${R},116 C${R},${depth.toFixed(1)} ${R - 8},${(depth + 3).toFixed(1)} 160,${(depth + 3).toFixed(1)} C${L + 8},${(depth + 3).toFixed(1)} ${L},${depth.toFixed(1)} ${L},116 Z`);
      parts.mouthTeeth.setAttribute('x', (L + 5).toFixed(1));
      parts.mouthTeeth.setAttribute('width', Math.max(4, 2 * w - 10).toFixed(1));
      parts.mouthTeeth.setAttribute('height', Math.min(4.5, Math.max(1.2, (depth - 117) * 0.5)).toFixed(1));
      parts.tongue.style.display = depth > 130 ? 'inline' : 'none';
      parts.tongue.setAttribute('rx', Math.max(5, w - 11).toFixed(1));
      parts.tongue.setAttribute('cy', (depth - 5).toFixed(1));
    }
  };
}
