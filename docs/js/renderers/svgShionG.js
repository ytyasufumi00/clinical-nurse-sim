// =========================================================
// 紫苑先生・別バージョンの見た目（Gemini 試作の SVG をもとに移植）
// characters/doctor/manifest.json の "looks" に入っていて、症例ごとにランダムで
// 通常版（svgShion.js）とどちらかが出る。口調・声・台詞は共通（manifest と GAS）。
// 描画モジュールの共通仕様は js/renderers/README.md を参照。
// 見た目の切り替えは characters/doctor/style.css の「別バージョン」節（svg#doctorG）で行う。
// 移植時の変更：
//   - 注射器を振りかざす演出は削除（脅しに見えるため。CLAUDE.md の人格の禁止事項に合わせた）
//   - panic 時の背景文字を「監禁・脅し」に読めない言葉に差し替え
//   - id はすべて g 始まりにして、通常版と衝突しないようにした
// =========================================================

// 表情ごとの眉・閉じた口・頬の濃さ
const FACE = {
  normal: { browL: 'M107,100 Q117,96 127,100', browR: 'M153,100 Q163,96 173,100', mouth: 'M131,141 Q140,147 149,141', cheek: 0.32 },
  hint:   { browL: 'M107,102 Q117,96 127,100', browR: 'M153,100 Q163,96 173,102', mouth: 'M131,141 Q140,148 149,140', cheek: 0.52 },
  worry:  { browL: 'M107,101 L127,103',        browR: 'M153,103 L173,101',        mouth: 'M132,143 Q140,142 148,143', cheek: 0.15 },
  panic:  { browL: 'M107,104 Q117,94 127,99',  browR: 'M153,99 Q163,94 173,104',  mouth: 'M126,139 Q140,152 154,139', cheek: 0.45 },
  happy:  { browL: 'M107,99 Q117,93 127,98',   browR: 'M153,98 Q163,93 173,99',   mouth: 'M129,140 Q140,150 151,140', cheek: 0.78 }
};

const SVG = `
<svg id="doctorG" class="char-svg" viewBox="30 40 220 205" aria-label="紫苑先生">
  <defs>
    <linearGradient id="gShadowGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#0b0514" stop-opacity="0.95" />
      <stop offset="55%" stop-color="#1e0b2e" stop-opacity="0.72" />
      <stop offset="100%" stop-color="#1e0b2e" stop-opacity="0" />
    </linearGradient>
    <clipPath id="gFaceClip">
      <path d="M96,104 C96,138 114,162 140,162 C166,162 184,138 184,104 C184,74 166,64 140,64 C114,64 96,74 96,104 Z" />
    </clipPath>
  </defs>

  <!-- 背景の心電図 -->
  <path id="gEcg" d="M0,126 L38,126 L48,118 L56,126 L66,126 L73,92 L81,148 L89,126 L104,126 L116,115 L128,126 L168,126 L178,118 L186,126 L196,126 L203,92 L211,148 L219,126 L236,126 L248,115 L260,126 L280,126"
    fill="none" stroke="#45d19e" stroke-width="2" opacity="0.48" />

  <!-- panic 時の背景文字 -->
  <g id="gWords" font-family="serif" font-weight="bold" fill="#ff3b63">
    <text class="g-whisper" x="8" y="64" font-size="13">許さない</text>
    <text class="g-whisper" x="206" y="76" font-size="14">私だけ見て</text>
    <text class="g-whisper" x="12" y="182" font-size="12">もう一度考えて</text>
  </g>

  <!-- hint / happy 時のハート -->
  <g id="gHearts" fill="#ff6ba1">
    <path class="g-heart" d="M40,86 C40,80 32,78 32,84 C32,89 40,95 40,95 C40,95 48,89 48,84 C48,78 40,80 40,86 Z" />
    <path class="g-heart" d="M236,74 C236,69 229,67 229,72 C229,77 236,82 236,82 C236,82 243,77 243,72 C243,67 236,69 236,74 Z" />
    <path class="g-heart" d="M54,158 C54,154 48,152 48,156 C48,160 54,164 54,164 C54,164 60,160 60,156 C60,152 54,154 54,158 Z" />
  </g>

  <g id="gRoot">
    <!-- 黒髪ロング（後ろ髪） -->
    <g id="gBackHair">
      <path d="M84,74 C66,126 68,188 74,245 L206,245 C212,188 214,126 196,74 Z" fill="#1c1826" stroke="#0e0b14" stroke-width="2" />
      <path d="M86,154 Q80,192 84,234" stroke="#362c4d" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.65" />
      <path d="M194,154 Q200,192 196,234" stroke="#362c4d" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.65" />
    </g>

    <!-- 体：白衣・ワインレッドのインナー・聴診器・名札 -->
    <g>
      <path d="M74,245 C78,186 100,168 140,168 C180,168 202,186 206,245 Z" fill="#f7f8fc" stroke="#b9c2d4" stroke-width="2.4" />
      <path d="M114,168 L140,224 L166,168 Z" fill="#6e1d36" />
      <path d="M126,154 L126,174 Q140,184 154,174 L154,154 Z" fill="#ffe8dc" />
      <polygon points="114,168 100,186 112,196 105,204 140,232 132,192" fill="#ffffff" stroke="#b9c2d4" stroke-width="2" stroke-linejoin="round" />
      <polygon points="166,168 180,186 168,196 175,204 140,232 148,192" fill="#ffffff" stroke="#b9c2d4" stroke-width="2" stroke-linejoin="round" />
      <path d="M112,170 C102,198 116,220 140,220 C164,220 178,198 168,170" fill="none" stroke="#222733" stroke-width="4.5" stroke-linecap="round" />
      <circle cx="164" cy="214" r="7.5" fill="#d4dce6" stroke="#2d3442" stroke-width="2.5" />
      <circle cx="164" cy="214" r="3" fill="#4f5a6e" />
      <rect x="158" y="192" width="26" height="12" rx="2.5" fill="#2c2238" stroke="#c9a45c" stroke-width="1.4" />
      <line x1="162" y1="198" x2="180" y2="198" stroke="#f0d799" stroke-width="2" />
    </g>

    <!-- 頭 -->
    <g id="gHead">
      <ellipse cx="140" cy="96" rx="55" ry="44" fill="#1e1929" stroke="#0e0b14" stroke-width="2" />
      <circle cx="95" cy="116" r="6.5" fill="#ffe4d6" />
      <circle cx="185" cy="116" r="6.5" fill="#ffe4d6" />
      <path d="M96,104 C96,138 114,162 140,162 C166,162 184,138 184,104 C184,74 166,64 140,64 C114,64 96,74 96,104 Z" fill="#ffece2" stroke="#dcb9a8" stroke-width="1.8" />

      <ellipse id="gCheekL" cx="108" cy="128" rx="8.5" ry="4" fill="#ff7d9d" opacity="0.32" />
      <ellipse id="gCheekR" cx="172" cy="128" rx="8.5" ry="4" fill="#ff7d9d" opacity="0.32" />

      <path id="gBrowL" d="${FACE.normal.browL}" stroke="#1e1929" stroke-width="2.2" fill="none" stroke-linecap="round" />
      <path id="gBrowR" d="${FACE.normal.browR}" stroke="#1e1929" stroke-width="2.2" fill="none" stroke-linecap="round" />

      <!-- 目：通常（切れ長・深紅） -->
      <g class="g-eyes" data-expr="normal">
        <ellipse cx="118" cy="114" rx="8.5" ry="7.2" fill="#2c1626" />
        <ellipse cx="118" cy="115.5" rx="6" ry="5" fill="#8f2d52" />
        <circle cx="115" cy="111.5" r="2.4" fill="#ffffff" />
        <circle cx="121" cy="117" r="1.2" fill="#ffffff" />
        <path d="M106,110 Q118,104 129,112" stroke="#140d1c" stroke-width="2.8" fill="none" stroke-linecap="round" />
        <ellipse cx="162" cy="114" rx="8.5" ry="7.2" fill="#2c1626" />
        <ellipse cx="162" cy="115.5" rx="6" ry="5" fill="#8f2d52" />
        <circle cx="159" cy="111.5" r="2.4" fill="#ffffff" />
        <circle cx="165" cy="117" r="1.2" fill="#ffffff" />
        <path d="M151,112 Q162,104 174,110" stroke="#140d1c" stroke-width="2.8" fill="none" stroke-linecap="round" />
      </g>
      <!-- 目：ヒント（流し目） -->
      <g class="g-eyes" data-expr="hint" style="display:none">
        <ellipse cx="118" cy="116" rx="8" ry="5" fill="#2c1626" />
        <ellipse cx="119" cy="116.5" rx="5.2" ry="3.8" fill="#a83260" />
        <circle cx="116.5" cy="114.5" r="1.8" fill="#ffffff" />
        <path d="M106,112 Q118,109 129,114" stroke="#140d1c" stroke-width="3" fill="none" stroke-linecap="round" />
        <ellipse cx="162" cy="116" rx="8" ry="5" fill="#2c1626" />
        <ellipse cx="163" cy="116.5" rx="5.2" ry="3.8" fill="#a83260" />
        <circle cx="160.5" cy="114.5" r="1.8" fill="#ffffff" />
        <path d="M151,114 Q162,109 174,112" stroke="#140d1c" stroke-width="3" fill="none" stroke-linecap="round" />
      </g>
      <!-- 目：圧（ハイライトの消えたジト目） -->
      <g class="g-eyes" data-expr="worry" style="display:none">
        <ellipse cx="118" cy="115" rx="8.2" ry="6.2" fill="#180b14" />
        <ellipse cx="118" cy="116" rx="5.5" ry="4.5" fill="#52162d" />
        <path d="M106,111 L129,112" stroke="#140d1c" stroke-width="3.2" stroke-linecap="round" />
        <ellipse cx="162" cy="115" rx="8.2" ry="6.2" fill="#180b14" />
        <ellipse cx="162" cy="116" rx="5.5" ry="4.5" fill="#52162d" />
        <path d="M151,112 L174,111" stroke="#140d1c" stroke-width="3.2" stroke-linecap="round" />
      </g>
      <!-- 目：激昂（見開き・小さな赤い瞳） -->
      <g class="g-eyes" data-expr="panic" style="display:none">
        <ellipse cx="118" cy="114" rx="10" ry="8.5" fill="#ffffff" stroke="#140d1c" stroke-width="2.4" />
        <circle cx="118" cy="114" r="3.4" fill="#d91644" />
        <circle cx="118" cy="114" r="1.5" fill="#1a050b" />
        <path d="M109,124 Q118,127 127,124" stroke="#7d5c78" stroke-width="1.5" fill="none" />
        <ellipse cx="162" cy="114" rx="10" ry="8.5" fill="#ffffff" stroke="#140d1c" stroke-width="2.4" />
        <circle cx="162" cy="114" r="3.4" fill="#d91644" />
        <circle cx="162" cy="114" r="1.5" fill="#1a050b" />
        <path d="M153,124 Q162,127 171,124" stroke="#7d5c78" stroke-width="1.5" fill="none" />
      </g>
      <!-- 目：恍惚（瞳にハート） -->
      <g class="g-eyes" data-expr="happy" style="display:none">
        <ellipse cx="118" cy="114" rx="9" ry="8" fill="#301228" />
        <ellipse cx="118" cy="115" rx="6.8" ry="5.8" fill="#c2366c" />
        <path d="M118,113.5 C118,111.5 114.5,111 114.5,113.5 C114.5,115.5 118,118 118,118 C118,118 121.5,115.5 121.5,113.5 C121.5,111 118,111.5 118,113.5 Z" fill="#ffd6e8" />
        <path d="M106,110 Q118,104 129,111" stroke="#140d1c" stroke-width="2.8" fill="none" stroke-linecap="round" />
        <ellipse cx="162" cy="114" rx="9" ry="8" fill="#301228" />
        <ellipse cx="162" cy="115" rx="6.8" ry="5.8" fill="#c2366c" />
        <path d="M162,113.5 C162,111.5 158.5,111 158.5,113.5 C158.5,115.5 162,118 162,118 C162,118 165.5,115.5 165.5,113.5 C165.5,111 162,111.5 162,113.5 Z" fill="#ffd6e8" />
        <path d="M151,111 Q162,104 174,110" stroke="#140d1c" stroke-width="2.8" fill="none" stroke-linecap="round" />
      </g>
      <!-- まばたき用のまぶた -->
      <g id="gEyelids" style="display:none">
        <rect x="106" y="104" width="24" height="20" rx="5" fill="#ffece2" />
        <path d="M107,115 Q118,119 128,115" stroke="#140d1c" stroke-width="2.5" fill="none" stroke-linecap="round" />
        <rect x="150" y="104" width="24" height="20" rx="5" fill="#ffece2" />
        <path d="M152,115 Q162,119 173,115" stroke="#140d1c" stroke-width="2.5" fill="none" stroke-linecap="round" />
      </g>

      <!-- 顔の上半分の影（worry / panic） -->
      <g id="gShadow" clip-path="url(#gFaceClip)">
        <rect x="92" y="64" width="96" height="68" fill="url(#gShadowGrad)" />
        <g stroke="#0c0414" stroke-width="1.2" opacity="0.45">
          <line x1="104" y1="68" x2="104" y2="118" /><line x1="112" y1="68" x2="112" y2="122" /><line x1="120" y1="68" x2="120" y2="116" />
          <line x1="160" y1="68" x2="160" y2="116" /><line x1="168" y1="68" x2="168" y2="122" /><line x1="176" y1="68" x2="176" y2="118" />
        </g>
      </g>

      <!-- 鼻・口元のほくろ -->
      <path d="M139,124 Q140,126 141,124" stroke="#cfa18f" stroke-width="1.5" fill="none" />
      <circle cx="154" cy="144" r="1.2" fill="#5e3e36" />

      <!-- アンダーリムの眼鏡 -->
      <g>
        <path d="M105,112 L131,112 C131,123 124,125 118,125 C112,125 105,123 105,112 Z" fill="rgba(255,255,255,0.08)" stroke="#9ea8bf" stroke-width="2" />
        <path d="M149,112 L175,112 C175,123 168,125 162,125 C156,125 149,123 149,112 Z" fill="rgba(255,255,255,0.08)" stroke="#9ea8bf" stroke-width="2" />
        <line x1="131" y1="114" x2="149" y2="114" stroke="#9ea8bf" stroke-width="2" />
        <line x1="96" y1="112" x2="105" y2="113" stroke="#9ea8bf" stroke-width="1.8" />
        <line x1="175" y1="113" x2="184" y2="112" stroke="#9ea8bf" stroke-width="1.8" />
        <g id="gGlint">
          <path d="M108,113 L117,124 M114,113 L123,124" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.82" />
          <path d="M152,113 L161,124 M158,113 L167,124" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.82" />
        </g>
      </g>

      <!-- 口 -->
      <path id="gMouthIdle" d="${FACE.normal.mouth}" stroke="#b5435e" stroke-width="2.4" fill="none" stroke-linecap="round" />
      <g id="gMouthTalk" style="display:none">
        <ellipse id="gMouthOuter" cx="140" cy="142" rx="7" ry="3" fill="#8f243d" />
        <ellipse id="gMouthTongue" cx="140" cy="145" rx="4" ry="2" fill="#f07894" />
      </g>

      <!-- 前髪・おくれ毛 -->
      <path d="M88,108 C88,66 118,58 140,66 C162,58 192,66 192,108 C184,88 176,84 170,104 C162,82 152,78 144,102 C134,80 122,82 114,104 C106,84 96,88 88,108 Z" fill="#1e1929" stroke="#0e0b14" stroke-width="1.6" stroke-linejoin="round" />
      <path d="M88,96 C82,126 86,162 96,184 C98,162 96,132 96,104 Z" fill="#1e1929" />
      <path d="M192,96 C198,126 194,162 184,184 C182,162 184,132 184,104 Z" fill="#1e1929" />
      <path d="M108,76 Q122,71 134,75" stroke="#473a66" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.75" />
      <path d="M148,75 Q160,71 172,76" stroke="#473a66" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.75" />

      <!-- 考え中の「…」 -->
      <g class="g-dots" fill="#e9dcff">
        <circle cx="196" cy="70" r="3" /><circle cx="206" cy="64" r="3" /><circle cx="216" cy="58" r="3" />
      </g>
    </g>
  </g>
</svg>`;

// 母音ごとの口の横幅（rx）
const MOUTH_RX = { a: 7.5, i: 8.5, u: 5, e: 8, o: 6, n: 5.5, '': 5.5 };

export function create() {
  let svg = null;
  let parts = {};
  let current = 'normal';
  let blinkTimer = 0;

  // worry / panic のときはまばたきせず、じっと見つめる
  function scheduleBlink() {
    blinkTimer = setTimeout(() => {
      if (current === 'normal' || current === 'hint' || current === 'happy') {
        parts.lids.style.display = 'inline';
        setTimeout(() => { if (parts.lids) parts.lids.style.display = 'none'; }, 135);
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
        browL: $('gBrowL'), browR: $('gBrowR'), cheekL: $('gCheekL'), cheekR: $('gCheekR'),
        lids: $('gEyelids'), eyes: [...svg.querySelectorAll('.g-eyes')],
        mouthIdle: $('gMouthIdle'), mouthTalk: $('gMouthTalk'),
        mouthOuter: $('gMouthOuter'), mouthTongue: $('gMouthTongue')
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
      parts.eyes.forEach(g => { g.style.display = g.dataset.expr === current ? 'inline' : 'none'; });
      parts.browL.setAttribute('d', face.browL);
      parts.browR.setAttribute('d', face.browR);
      parts.mouthIdle.setAttribute('d', face.mouth);
      parts.cheekL.setAttribute('opacity', face.cheek);
      parts.cheekR.setAttribute('opacity', face.cheek);
    },
    setTalking(on) {
      parts.mouthIdle.style.display = on ? 'none' : 'inline';
      parts.mouthTalk.style.display = on ? 'inline' : 'none';
    },
    setMouth(level, vowel) {
      const ry = 1.5 + level * 6.5;
      parts.mouthOuter.setAttribute('ry', ry.toFixed(1));
      parts.mouthOuter.setAttribute('rx', (MOUTH_RX[vowel] ?? 5.5).toFixed(1));
      parts.mouthTongue.style.display = ry > 4.8 ? 'inline' : 'none';
    }
  };
}
