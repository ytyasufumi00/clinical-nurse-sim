// =========================================================
// ナースちゃん（SVG 版）の描画モジュール
// 描画モジュールの共通仕様は js/renderers/README.md を参照
// 表情の見た目の多くは characters/nurse/style.css が .stage.expr-* で切り替える
// =========================================================

// 表情ごとの眉・閉じた口の形（SVG path）
const FACE = {
  normal: { browL: 'M98,97 Q108,93 117,97', browR: 'M143,97 Q152,93 162,97', mouth: 'M121,137 Q130,144 139,137', eyes: 'eyesNormal' },
  hint:   { browL: 'M98,97 Q108,93 117,97', browR: 'M143,97 Q152,93 162,97', mouth: 'M121,137 Q130,144 139,137', eyes: 'eyesNormal' },
  worry:  { browL: 'M97,99 Q108,92 118,95', browR: 'M142,95 Q152,92 163,99', mouth: 'M122,140 Q130,136 138,140', eyes: 'eyesWorry' },
  panic:  { browL: 'M96,100 Q108,88 118,93', browR: 'M142,93 Q152,88 164,100', mouth: 'M121,141 Q130,133 139,141', eyes: 'eyesPanic' },
  happy:  { browL: 'M98,94 Q108,89 117,94', browR: 'M143,94 Q152,89 162,94', mouth: 'M118,136 Q130,148 142,136', eyes: 'eyesHappy' }
};
const EYE_IDS = ['eyesNormal', 'eyesWorry', 'eyesPanic', 'eyesHappy'];
// 母音ごとの口の横幅（rx）
const MOUTH_RX = { a: 9.5, i: 10.5, u: 6, e: 10, o: 7.2, n: 7, '': 7 };

const SVG = `
<svg id="nurse" class="char-svg" viewBox="0 0 260 225" aria-label="ナースちゃん">
  <!-- 背景の優しい病院パステルモチーフ -->
  <circle cx="34" cy="48" r="10" fill="#ffd9e6" opacity="0.55" />
  <circle cx="226" cy="56" r="14" fill="#d4effa" opacity="0.7" />
  <circle cx="212" cy="158" r="8" fill="#ffe6f0" opacity="0.7" />

  <!-- ひらめき電球（hint時） -->
  <g transform="translate(194, 24)"><g id="hintBulb">
    <circle cx="16" cy="16" r="13" fill="#fff099" stroke="#e09f1f" stroke-width="2" />
    <path d="M11,28 L21,28 L19,34 L13,34 Z" fill="#b8c7d1" stroke="#6d808c" stroke-width="1.5" />
    <line x1="16" y1="-3" x2="16" y2="-9" stroke="#f0ad24" stroke-width="2.5" stroke-linecap="round" />
    <line x1="32" y1="6" x2="37" y2="2" stroke="#f0ad24" stroke-width="2.5" stroke-linecap="round" />
    <line x1="34" y1="20" x2="40" y2="22" stroke="#f0ad24" stroke-width="2.5" stroke-linecap="round" />
  </g></g>

  <!-- クリア時のキラキラ＆ハート（happy時） -->
  <g id="sparkleGroup">
    <path class="sparkle" d="M36,42 L40,52 L50,56 L40,60 L36,70 L32,60 L22,56 L32,52 Z" fill="#ffd24d" />
    <path class="sparkle" d="M220,38 L223,46 L231,49 L223,52 L220,60 L217,52 L209,49 L217,46 Z" fill="#ff7aa2" />
    <path class="sparkle" d="M48,142 L51,148 L57,151 L51,154 L48,160 L45,154 L39,151 L45,148 Z" fill="#35d19b" />
  </g>

  <!-- ナース本体 -->
  <g id="nurseRoot">
    <!-- 後ろ髪＆サイドテール -->
    <g id="sideHair">
      <path d="M174,84 C202,94 206,138 190,164 C180,152 178,136 170,126 Z" fill="#7a4e3b" stroke="#573527" stroke-width="2" />
      <ellipse cx="177" cy="86" rx="8" ry="5" fill="#f2799b" transform="rotate(-25 177 86)" />
    </g>
    <path d="M74,98 C72,144 82,162 94,166 L166,166 C178,162 186,142 184,98 Z" fill="#7a4e3b" />

    <!-- ナース服（白×淡いピンクライン） -->
    <g id="bodyGroup">
      <path d="M74,225 C76,174 96,158 130,158 C164,158 184,174 186,225 Z" fill="#ffffff" stroke="#c3d8e6" stroke-width="2.5" />
      <!-- ピンクの襟＆前立てライン -->
      <path d="M104,160 L130,188 L156,160" fill="#ffe8f0" stroke="#e887a5" stroke-width="2.2" stroke-linejoin="round" />
      <line x1="130" y1="188" x2="130" y2="225" stroke="#f2b3c7" stroke-width="2" />
      <!-- ポケット＆ペン -->
      <rect x="92" y="196" width="24" height="20" rx="4" fill="#f9fcff" stroke="#c3d8e6" stroke-width="1.8" />
      <line x1="98" y1="189" x2="98" y2="198" stroke="#e85d75" stroke-width="3" stroke-linecap="round" />
      <line x1="104" y1="190" x2="104" y2="198" stroke="#2c92c7" stroke-width="3" stroke-linecap="round" />
      <!-- 聴診器 -->
      <path d="M106,162 C98,186 112,202 130,202 C148,202 162,186 154,162" fill="none" stroke="#3c6e85" stroke-width="4" stroke-linecap="round" />
      <circle cx="150" cy="200" r="7" fill="#d9e7ef" stroke="#3c6e85" stroke-width="2.5" />
      <circle cx="150" cy="200" r="2.8" fill="#5e90a8" />
      <!-- 名札 -->
      <rect x="142" y="176" width="24" height="12" rx="3" fill="#fff5f8" stroke="#e887a5" stroke-width="1.5" />
      <line x1="146" y1="182" x2="162" y2="182" stroke="#c96b88" stroke-width="2" />
    </g>

    <!-- 頭部グループ -->
    <g id="headGroup">
      <!-- ナースキャップ -->
      <path d="M88,68 L98,38 Q130,30 162,38 L172,68 Z" fill="#ffffff" stroke="#c3d8e6" stroke-width="2.5" stroke-linejoin="round" />
      <path d="M90,64 Q130,56 170,64" fill="none" stroke="#f08ca9" stroke-width="3" />
      <!-- 赤い十字マーク -->
      <rect x="127" y="42" width="6" height="16" rx="1.5" fill="#e64963" />
      <rect x="122" y="47" width="16" height="6" rx="1.5" fill="#e64963" />

      <!-- 頭の上部ヘア -->
      <ellipse cx="130" cy="96" rx="54" ry="44" fill="#8c5a44" stroke="#5e3a2b" stroke-width="2" />

      <!-- 耳 -->
      <circle cx="83" cy="115" r="7" fill="#ffe4d1" />
      <circle cx="177" cy="115" r="7" fill="#ffe4d1" />

      <!-- 顔（アニメ調のすっきり輪郭） -->
      <path d="M84,104 C84,136 102,158 130,158 C158,158 176,136 176,104 C176,78 156,70 130,70 C104,70 84,78 84,104 Z" fill="#ffe9d9" stroke="#e0bda6" stroke-width="1.8" />

      <!-- 前髪（ふんわり分け） -->
      <path d="M78,104 C80,68 112,62 130,68 C148,62 180,68 182,104 C174,88 164,84 156,98 C148,82 138,80 130,96 C122,80 112,82 104,98 C96,84 86,88 78,104 Z" fill="#8c5a44" stroke="#5e3a2b" stroke-width="1.8" stroke-linejoin="round" />
      <!-- 髪のツヤハイライト -->
      <path d="M100,77 Q112,73 122,76" stroke="#b8846a" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7" />
      <path d="M138,76 Q148,73 160,77" stroke="#b8846a" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.7" />

      <!-- 眉 -->
      <path id="browL" d="M98,97 Q108,93 117,97" stroke="#5e3a2b" stroke-width="2.4" fill="none" stroke-linecap="round" />
      <path id="browR" d="M143,97 Q152,93 162,97" stroke="#5e3a2b" stroke-width="2.4" fill="none" stroke-linecap="round" />

      <!-- 目：通常／ひらめき（大きなキラキラ瞳） -->
      <g id="eyesNormal">
        <ellipse cx="108" cy="114" rx="8.5" ry="10" fill="#2d3b4e" />
        <ellipse cx="108" cy="116" rx="6.5" ry="6.5" fill="#467ca8" />
        <circle cx="105" cy="110" r="3" fill="#ffffff" />
        <circle cx="111.5" cy="118" r="1.5" fill="#ffffff" />
        <path d="M98,107 Q108,101 118,108" stroke="#3b251c" stroke-width="2.6" fill="none" stroke-linecap="round" />

        <ellipse cx="152" cy="114" rx="8.5" ry="10" fill="#2d3b4e" />
        <ellipse cx="152" cy="116" rx="6.5" ry="6.5" fill="#467ca8" />
        <circle cx="149" cy="110" r="3" fill="#ffffff" />
        <circle cx="155.5" cy="118" r="1.5" fill="#ffffff" />
        <path d="M142,108 Q152,101 162,107" stroke="#3b251c" stroke-width="2.6" fill="none" stroke-linecap="round" />
      </g>

      <!-- 目：心配（うるっと少し伏し目） -->
      <g id="eyesWorry" style="display:none;">
        <ellipse cx="108" cy="116" rx="8" ry="8.5" fill="#2d3b4e" />
        <ellipse cx="108" cy="118" rx="6" ry="5.5" fill="#528ab5" />
        <circle cx="105" cy="113" r="2.6" fill="#ffffff" />
        <circle cx="111" cy="120" r="2" fill="#d9f3ff" />
        <path d="M98,110 Q108,107 118,111" stroke="#3b251c" stroke-width="2.4" fill="none" stroke-linecap="round" />

        <ellipse cx="152" cy="116" rx="8" ry="8.5" fill="#2d3b4e" />
        <ellipse cx="152" cy="118" rx="6" ry="5.5" fill="#528ab5" />
        <circle cx="149" cy="113" r="2.6" fill="#ffffff" />
        <circle cx="155" cy="120" r="2" fill="#d9f3ff" />
        <path d="M142,111 Q152,107 162,110" stroke="#3b251c" stroke-width="2.4" fill="none" stroke-linecap="round" />
      </g>

      <!-- 目：パニック（白目拡大） -->
      <g id="eyesPanic" style="display:none;">
        <circle cx="108" cy="114" r="10" fill="#ffffff" stroke="#3b251c" stroke-width="2.3" />
        <circle cx="108" cy="114" r="3.2" fill="#2d3b4e" />
        <circle cx="152" cy="114" r="10" fill="#ffffff" stroke="#3b251c" stroke-width="2.3" />
        <circle cx="152" cy="114" r="3.2" fill="#2d3b4e" />
      </g>

      <!-- 目：クリア祝福（にっこり弧） -->
      <g id="eyesHappy" style="display:none;">
        <path d="M98,116 Q108,104 118,116" stroke="#3b251c" stroke-width="3.2" fill="none" stroke-linecap="round" />
        <path d="M142,116 Q152,104 162,116" stroke="#3b251c" stroke-width="3.2" fill="none" stroke-linecap="round" />
      </g>

      <!-- まばたき用まぶた -->
      <g id="eyelids" style="display:none;">
        <rect x="97" y="102" width="22" height="24" rx="6" fill="#ffe9d9" />
        <path d="M99,115 Q108,120 117,115" stroke="#3b251c" stroke-width="2.6" fill="none" stroke-linecap="round" />
        <rect x="141" y="102" width="22" height="24" rx="6" fill="#ffe9d9" />
        <path d="M143,115 Q152,120 161,115" stroke="#3b251c" stroke-width="2.6" fill="none" stroke-linecap="round" />
      </g>

      <!-- チーク＆小さな鼻 -->
      <ellipse cx="95" cy="127" rx="7.5" ry="4" fill="#ff9bb3" opacity="0.55" />
      <ellipse cx="165" cy="127" rx="7.5" ry="4" fill="#ff9bb3" opacity="0.55" />
      <path d="M129,124 Q130,126 131,124" stroke="#d4a287" stroke-width="1.6" fill="none" stroke-linecap="round" />

      <!-- 口（待機笑顔／心配口／発話アニメ） -->
      <path id="mouthIdle" d="M121,137 Q130,144 139,137" stroke="#d15a6f" stroke-width="2.6" fill="none" stroke-linecap="round" />
      <g id="mouthTalk" style="display:none;">
        <ellipse id="mouthOuter" cx="130" cy="139" rx="7.5" ry="6" fill="#b83b54" />
        <ellipse id="mouthTongue" cx="130" cy="142.5" rx="4.5" ry="2.2" fill="#ff94a8" />
      </g>

      <!-- パニック時の汗 -->
      <g id="sweatGroup">
        <path d="M174,88 C174,88 180,97 180,101 C180,104.5 177.3,107 174,107 C170.7,107 168,104.5 168,101 C168,97 174,88 174,88 Z" fill="#5cd6ff" />
      </g>
    </g>

    <!-- 手元のバインダー（カルテ） -->
    <g transform="translate(174, 166)"><g id="clipboardGroup">
      <rect x="0" y="0" width="44" height="54" rx="5" fill="#5e9ec2" stroke="#3b7394" stroke-width="2" transform="rotate(8)" />
      <rect x="5" y="7" width="34" height="42" rx="2" fill="#ffffff" transform="rotate(8)" />
      <rect x="14" y="-3" width="16" height="8" rx="2" fill="#d9e4ec" stroke="#6c8494" stroke-width="1.5" transform="rotate(8)" />
      <line x1="10" y1="18" x2="32" y2="21" stroke="#8fb3c9" stroke-width="2" />
      <line x1="9" y1="26" x2="31" y2="29" stroke="#8fb3c9" stroke-width="2" />
      <line x1="8" y1="34" x2="25" y2="36.5" stroke="#e887a5" stroke-width="2" />
      <!-- 手 -->
      <circle cx="8" cy="36" r="7.5" fill="#ffe9d9" stroke="#e0bda6" stroke-width="1.5" />
    </g></g>
  </g>
</svg>`;

export function create() {
  let svg = null;
  let parts = {};
  let current = 'normal';
  let blinkTimer = 0;

  function scheduleBlink() {
    blinkTimer = setTimeout(() => {
      if (current !== 'happy' && current !== 'panic') {
        parts.eyelids.style.display = 'inline';
        setTimeout(() => { if (svg) parts.eyelids.style.display = 'none'; }, 125);
      }
      scheduleBlink();
    }, 2300 + Math.random() * 3200);
  }

  return {
    mount(slot) {
      slot.insertAdjacentHTML('beforeend', SVG);
      svg = slot.lastElementChild;
      const $ = id => svg.querySelector(`#${id}`);
      parts = {
        browL: $('browL'), browR: $('browR'), eyelids: $('eyelids'),
        mouthIdle: $('mouthIdle'), mouthTalk: $('mouthTalk'),
        mouthOuter: $('mouthOuter'), mouthTongue: $('mouthTongue'),
        eyes: Object.fromEntries(EYE_IDS.map(id => [id, $(id)]))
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
      EYE_IDS.forEach(id => { parts.eyes[id].style.display = id === face.eyes ? 'inline' : 'none'; });
      parts.browL.setAttribute('d', face.browL);
      parts.browR.setAttribute('d', face.browR);
      parts.mouthIdle.setAttribute('d', face.mouth);
    },
    setTalking(on) {
      parts.mouthIdle.style.display = on ? 'none' : 'inline';
      parts.mouthTalk.style.display = on ? 'inline' : 'none';
    },
    setMouth(level, vowel) {
      const ry = 1.2 + level * 8.5;
      parts.mouthOuter.setAttribute('ry', ry.toFixed(1));
      parts.mouthOuter.setAttribute('rx', (MOUTH_RX[vowel] ?? 7).toFixed(1));
      parts.mouthTongue.style.display = ry > 5 ? 'inline' : 'none';
    }
  };
}
