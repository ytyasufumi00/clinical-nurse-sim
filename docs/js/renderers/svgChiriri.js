// =========================================================
// チリリ（電気ハリネズミの見習いナース・SVG 版）の描画モジュール
// オリジナルデザイン：まんまるのハリネズミ。ラベンダーグレーの針の先が静電気で水色に光る
// 描画モジュールの共通仕様は js/renderers/README.md を参照
// 表情・強さ・単発演出の見た目は characters/chiriri/style.css が切り替える
// =========================================================

// 表情ごとの目・閉じた口（目は SVG 断片を丸ごと差し替える）
const EYES = {
  normal: `
    <circle cx="128" cy="132" r="8.5" fill="#2a2230" /><circle cx="125" cy="128.5" r="3.2" fill="#fff" /><circle cx="131" cy="135.5" r="1.3" fill="#fff" />
    <circle cx="172" cy="132" r="8.5" fill="#2a2230" /><circle cx="169" cy="128.5" r="3.2" fill="#fff" /><circle cx="175" cy="135.5" r="1.3" fill="#fff" />`,
  hint: `
    <circle cx="128" cy="132" r="8.5" fill="#2a2230" /><circle cx="125" cy="128.5" r="3.2" fill="#fff" /><circle cx="131" cy="135.5" r="1.3" fill="#fff" />
    <path d="M163,133 Q172,126 181,133" fill="none" stroke="#2a2230" stroke-width="3.2" stroke-linecap="round" />`,
  worry: `
    <ellipse cx="128" cy="133" rx="8" ry="9" fill="#2a2230" /><circle cx="125" cy="129.5" r="3" fill="#fff" /><ellipse cx="129" cy="139" rx="4" ry="1.6" fill="#bfe9ff" />
    <ellipse cx="172" cy="133" rx="8" ry="9" fill="#2a2230" /><circle cx="169" cy="129.5" r="3" fill="#fff" /><ellipse cx="173" cy="139" rx="4" ry="1.6" fill="#bfe9ff" />
    <path d="M117,119 L134,115 M183,119 L166,115" stroke="#5b4a63" stroke-width="2.4" stroke-linecap="round" />`,
  panic: `
    <path d="M119,125 L135,132 L119,139" fill="none" stroke="#2a2230" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M181,125 L165,132 L181,139" fill="none" stroke="#2a2230" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />`,
  happy: `
    <path d="M119,135 Q128,124 137,135" fill="none" stroke="#2a2230" stroke-width="3.6" stroke-linecap="round" />
    <path d="M163,135 Q172,124 181,135" fill="none" stroke="#2a2230" stroke-width="3.6" stroke-linecap="round" />`
};
const MOUTH = {
  normal: 'M143,157 Q146.5,161 150,157 Q153.5,161 157,157',
  hint:   'M143,157 Q150,163 157,156',
  worry:  'M144,160 Q150,155.5 156,160',
  panic:  'M142,156 Q150,153 158,156 Q157,166 150,167 Q143,166 142,156 Z',
  happy:  'M141,155 Q150,154 159,155 Q158,166 150,167 Q142,166 141,155 Z'
};

// 背中の針（頭の後ろに扇状に並べる）。先端の光る玉つき
const SPINES = (() => {
  const cx = 150, cy = 140, out = [], tips = [];
  const n = 19;
  for (let i = 0; i < n; i++) {
    const a = (-200 + (220 / (n - 1)) * i) * Math.PI / 180;
    const len = 92 + (i % 2 ? 0 : 12);
    const w = 0.2;
    const p = (r, da = 0) => [+(cx + Math.cos(a + da) * r).toFixed(1), +(cy + Math.sin(a + da) * r).toFixed(1)];
    const [l, t, rr] = [p(58, -w), p(len), p(58, w)];
    out.push(`<path d="M${l} L${t} L${rr} Z" />`);
    tips.push(`<circle class="c-tip" cx="${t[0]}" cy="${t[1]}" r="${i % 2 ? 3.2 : 3.8}" style="animation-delay:${(-(i * 0.13) % 1.2).toFixed(2)}s" />`);
  }
  return { spines: out.join(''), tips: tips.join('') };
})();

const BOLT = 'M0,0 L7,-9 L3,-9 L9,-19 L-1,-7 L3,-7 Z';

const SVG = `
<svg id="chiriri" class="char-svg" viewBox="0 0 300 280" aria-label="チリリ">
  <defs>
    <radialGradient id="cFace" cx="0.5" cy="0.4" r="0.65">
      <stop offset="0" stop-color="#fffaf2" />
      <stop offset="1" stop-color="#f3e3d0" />
    </radialGradient>
    <linearGradient id="cSpine" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#cfc2dc" />
      <stop offset="1" stop-color="#8f7fa3" />
    </linearGradient>
    <radialGradient id="cGlow">
      <stop offset="0" stop-color="#e8fbff" stop-opacity="1" />
      <stop offset="0.5" stop-color="#5fd8ff" stop-opacity="0.7" />
      <stop offset="1" stop-color="#5fd8ff" stop-opacity="0" />
    </radialGradient>
    <filter id="cSoft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#4a3a5a" flood-opacity="0.25" />
    </filter>
  </defs>

  <!-- 放電（panic） -->
  <g class="c-sparks" fill="#bff3ff" stroke="#2bb3e6" stroke-width="1.2" stroke-linejoin="round">
    <g transform="translate(40,90) rotate(-20) scale(1.6)"><path d="${BOLT}" /></g>
    <g transform="translate(262,96) rotate(25) scale(1.7)"><path d="${BOLT}" /></g>
    <g transform="translate(70,40) rotate(-35) scale(1.2)"><path d="${BOLT}" /></g>
    <g transform="translate(232,38) rotate(30) scale(1.3)"><path d="${BOLT}" /></g>
    <g transform="translate(30,190) rotate(-60) scale(1.3)"><path d="${BOLT}" /></g>
    <g transform="translate(272,190) rotate(60) scale(1.2)"><path d="${BOLT}" /></g>
  </g>
  <!-- キラキラ（happy） -->
  <g class="c-stars" fill="#7fe0ff">
    <path transform="translate(48,70)" d="M0,-10 L2.5,-2.5 L10,0 L2.5,2.5 L0,10 L-2.5,2.5 L-10,0 L-2.5,-2.5 Z" />
    <path transform="translate(254,64) scale(0.8)" d="M0,-10 L2.5,-2.5 L10,0 L2.5,2.5 L0,10 L-2.5,2.5 L-10,0 L-2.5,-2.5 Z" fill="#ffc6e0" />
    <path transform="translate(258,170) scale(1.1)" d="M0,-10 L2.5,-2.5 L10,0 L2.5,2.5 L0,10 L-2.5,2.5 L-10,0 L-2.5,-2.5 Z" />
    <path transform="translate(40,176) scale(0.7)" d="M0,-10 L2.5,-2.5 L10,0 L2.5,2.5 L0,10 L-2.5,2.5 L-10,0 L-2.5,-2.5 Z" fill="#ffc6e0" />
  </g>

  <g id="cRoot">
    <!-- 背中の針と、先端の静電気 -->
    <g id="cSpines">
      <g fill="url(#cSpine)" stroke="#6f6082" stroke-width="1.4" stroke-linejoin="round">${SPINES.spines}</g>
      <g class="c-tips" fill="url(#cGlow)">${SPINES.tips}</g>
    </g>

    <!-- 体（まんまる）・足 -->
    <g filter="url(#cSoft)">
      <ellipse cx="122" cy="262" rx="18" ry="10" fill="#e9d6c2" stroke="#8a7462" stroke-width="1.6" />
      <ellipse cx="178" cy="262" rx="18" ry="10" fill="#e9d6c2" stroke="#8a7462" stroke-width="1.6" />
      <ellipse cx="150" cy="222" rx="66" ry="46" fill="url(#cSpine)" stroke="#6f6082" stroke-width="1.6" />
      <ellipse cx="150" cy="228" rx="46" ry="38" fill="url(#cFace)" stroke="#c9b39e" stroke-width="1.4" />
      <!-- ナースのエプロン -->
      <path d="M118,214 Q150,206 182,214 L178,258 Q150,266 122,258 Z" fill="#ffffff" stroke="#9fc3d8" stroke-width="1.6" />
      <path d="M144,226 h12 M150,220 v12" stroke="#ff7a9a" stroke-width="3.2" stroke-linecap="round" />
      <!-- 聴診器 -->
      <path d="M126,190 C120,206 130,214 150,214 C170,214 180,206 174,190" fill="none" stroke="#4f86b0" stroke-width="3.4" stroke-linecap="round" />
      <circle cx="168" cy="212" r="5.6" fill="#e8f3fa" stroke="#4f86b0" stroke-width="2" />
    </g>

    <!-- 腕（表情でポーズが変わる） -->
    <g class="c-arm c-arm-rest">
      <ellipse cx="96" cy="222" rx="13" ry="9" transform="rotate(-30 96 222)" fill="#f3e3d0" stroke="#8a7462" stroke-width="1.6" />
      <!-- 体温計を持つ右手 -->
      <g transform="translate(206,214) rotate(-25)">
        <rect x="-3.5" y="-26" width="7" height="30" rx="3.5" fill="#ffffff" stroke="#7aa7c4" stroke-width="1.4" />
        <rect x="-1.4" y="-12" width="2.8" height="14" fill="#ff7a9a" />
        <circle cx="0" cy="4" r="4.6" fill="#ff7a9a" stroke="#7aa7c4" stroke-width="1.2" />
      </g>
      <ellipse cx="204" cy="222" rx="13" ry="9" transform="rotate(30 204 222)" fill="#f3e3d0" stroke="#8a7462" stroke-width="1.6" />
    </g>
    <g class="c-arm c-arm-up">
      <ellipse cx="96" cy="222" rx="13" ry="9" transform="rotate(-30 96 222)" fill="#f3e3d0" stroke="#8a7462" stroke-width="1.6" />
      <ellipse cx="212" cy="176" rx="9" ry="14" transform="rotate(20 212 176)" fill="#f3e3d0" stroke="#8a7462" stroke-width="1.6" />
    </g>
    <g class="c-arm c-arm-cheer">
      <ellipse cx="88" cy="176" rx="9" ry="14" transform="rotate(-24 88 176)" fill="#f3e3d0" stroke="#8a7462" stroke-width="1.6" />
      <ellipse cx="212" cy="176" rx="9" ry="14" transform="rotate(24 212 176)" fill="#f3e3d0" stroke="#8a7462" stroke-width="1.6" />
    </g>

    <!-- 頭 -->
    <g id="cHeadTilt"><g id="cHead">
      <!-- 耳 -->
      <g class="c-earL"><circle cx="104" cy="96" r="14" fill="#e9d6c2" stroke="#8a7462" stroke-width="1.6" /><circle cx="104" cy="97" r="7.5" fill="#f7b9c8" /></g>
      <g class="c-earR"><circle cx="196" cy="96" r="14" fill="#e9d6c2" stroke="#8a7462" stroke-width="1.6" /><circle cx="196" cy="97" r="7.5" fill="#f7b9c8" /></g>
      <!-- 顔 -->
      <path d="M92,140 C92,108 118,90 150,90 C182,90 208,108 208,140 C208,170 182,186 150,186 C118,186 92,170 92,140 Z" fill="url(#cFace)" stroke="#c9b39e" stroke-width="1.8" />
      <!-- 前髪がわりの短い針 -->
      <path d="M112,104 L120,88 L128,101 L138,84 L146,99 L156,83 L163,99 L174,86 L180,102 L190,92 L190,110 Q150,96 110,112 Z" fill="url(#cSpine)" stroke="#6f6082" stroke-width="1.3" stroke-linejoin="round" />
      <!-- ナースキャップ -->
      <g transform="translate(150,82)">
        <path d="M-24,10 L-18,-12 Q0,-20 18,-12 L24,10 Q0,4 -24,10 Z" fill="#ffffff" stroke="#9fc3d8" stroke-width="1.8" stroke-linejoin="round" />
        <path d="M-4,-8 h8 v4 h4 v8 h-4 v4 h-8 v-4 h-4 v-8 h4 Z" fill="#ff7a9a" />
      </g>
      <!-- 頬（小さな桃色） -->
      <ellipse class="c-blush" cx="116" cy="152" rx="9" ry="5" fill="#ffb3c6" opacity="0.65" />
      <ellipse class="c-blush" cx="184" cy="152" rx="9" ry="5" fill="#ffb3c6" opacity="0.65" />
      <!-- 目 -->
      <g id="cEyes">${EYES.normal}</g>
      <g id="cLids" style="display:none">
        <path d="M119,133 Q128,138 137,133 M163,133 Q172,138 181,133" fill="none" stroke="#2a2230" stroke-width="3" stroke-linecap="round" />
      </g>
      <!-- 鼻先（ハリネズミらしい小さな鼻）と口 -->
      <ellipse cx="150" cy="149" rx="5.2" ry="3.8" fill="#3a2c3c" />
      <ellipse cx="148.6" cy="147.8" rx="1.5" ry="0.9" fill="#ffffff" opacity="0.7" />
      <path id="cMouthIdle" d="${MOUTH.normal}" fill="none" stroke="#5b3a48" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <g id="cMouthTalk" style="display:none">
        <ellipse id="cMouthOuter" cx="150" cy="160" rx="5" ry="2" fill="#8a3550" />
        <ellipse id="cMouthTongue" cx="150" cy="163" rx="3" ry="1.4" fill="#ff8fab" />
      </g>
      <!-- 汗（worry） -->
      <path class="c-sweat" transform="translate(206,118)" d="M0,-8 C4.5,-1.5 5.5,3 0,5.5 C-5.5,3 -4.5,-1.5 0,-8 Z" fill="#bfe9ff" stroke="#3a9ccc" stroke-width="1" />
      <!-- ひらめき（hint）：頭上で光る「！」 -->
      <g class="c-idea" transform="translate(226,62)">
        <circle r="15" fill="url(#cGlow)" />
        <rect x="-2.6" y="-10" width="5.2" height="12" rx="2.6" fill="#2bb3e6" />
        <circle cx="0" cy="7" r="2.8" fill="#2bb3e6" />
      </g>
      <!-- 考え中の「…」 -->
      <g class="c-dots" fill="#8f7fa3">
        <circle cx="214" cy="80" r="3.2" /><circle cx="224" cy="73" r="3.2" /><circle cx="234" cy="66" r="3.2" />
      </g>
    </g></g>
  </g>
</svg>`;

const MOUTH_RX = { a: 5.5, i: 6.2, u: 3.6, e: 5.8, o: 4.2, n: 4, '': 4 };

export function create() {
  let svg = null;
  let parts = {};
  let current = 'normal';
  let blinkTimer = 0;

  function scheduleBlink() {
    blinkTimer = setTimeout(() => {
      if (current === 'normal' || current === 'worry') {
        parts.eyes.style.display = 'none';
        parts.lids.style.display = 'inline';
        setTimeout(() => {
          if (!svg) return;
          parts.eyes.style.display = 'inline';
          parts.lids.style.display = 'none';
        }, 120);
      }
      scheduleBlink();
    }, 2200 + Math.random() * 3000);
  }

  return {
    mount(slot) {
      slot.insertAdjacentHTML('beforeend', SVG);
      svg = slot.lastElementChild;
      const $ = id => svg.querySelector(`#${id}`);
      parts = {
        eyes: $('cEyes'), lids: $('cLids'),
        mouthIdle: $('cMouthIdle'), mouthTalk: $('cMouthTalk'),
        mouthOuter: $('cMouthOuter'), mouthTongue: $('cMouthTongue')
      };
      scheduleBlink();
    },
    unmount() {
      clearTimeout(blinkTimer);
      svg?.remove();
      svg = null;
    },
    setExpression(name) {
      current = EYES[name] ? name : 'normal';
      parts.eyes.innerHTML = EYES[current];
      parts.mouthIdle.setAttribute('d', MOUTH[current]);
      const open = current === 'panic' || current === 'happy';
      parts.mouthIdle.setAttribute('fill', open ? '#8a3550' : 'none');
    },
    setTalking(on) {
      parts.mouthIdle.style.display = on ? 'none' : 'inline';
      parts.mouthTalk.style.display = on ? 'inline' : 'none';
    },
    setMouth(level, vowel) {
      const ry = 1.2 + level * 5;
      parts.mouthOuter.setAttribute('ry', ry.toFixed(1));
      parts.mouthOuter.setAttribute('rx', (MOUTH_RX[vowel] ?? 4).toFixed(1));
      parts.mouthTongue.style.display = ry > 3.5 ? 'inline' : 'none';
    }
  };
}
