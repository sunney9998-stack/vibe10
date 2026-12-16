/*
 * 사이트 색상 테마
 * - 로그인한 사용자가 좋아하는 색(user_metadata.favorite_color)을 정했다면
 *   그 색을 주컬러로 삼아 서브컬러·포인트컬러 등 전체 팔레트를 만들어 적용한다.
 * - 로그인 안 했거나 색이 없으면 아무것도 하지 않음 → style.css의 기본 색(남색)이 그대로 쓰인다.
 * - <head>에서 바로 실행해서, 화면이 그려지기 전에 색이 바뀌도록 함(깜빡임 방지).
 */
(function () {
  // Supabase가 로그인 정보를 저장하는 localStorage 키 ("sb-<프로젝트ID>-auth-token")
  const STORAGE_KEY = 'sb-mpauhcolcrehtrsvdier-auth-token';

  // ---------- 색 계산 도우미 ----------
  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgbToHex({ r, g, b }) {
    return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  }

  function rgbToHsl({ r, g, b }) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
    }
    return { h, s, l };
  }

  function hslToRgb({ h, s, l }) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
  }

  const hsl = (h, s, l) => rgbToHex(hslToRgb({ h, s, l: Math.min(1, Math.max(0, l)) }));

  // 밝기 대비(WCAG) 계산
  function luminance({ r, g, b }) {
    const ch = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
  }

  function contrast(hexA, hexB) {
    const a = luminance(hexToRgb(hexA)), b = luminance(hexToRgb(hexB));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  // 흰 배경 위 글자로 써도 잘 읽히도록(대비 4.5 이상) 될 때까지 어둡게
  function readableOnWhite(h, s, l) {
    let color = hsl(h, s, l);
    while (contrast(color, '#ffffff') < 4.5 && l > 0) {
      l -= 0.02;
      color = hsl(h, s, l);
    }
    return color;
  }

  // ---------- 좋아하는 색으로 팔레트 만들기 ----------
  function buildPalette(baseHex) {
    const { h, s } = rgbToHsl(hexToRgb(baseHex));
    let { l } = rgbToHsl(hexToRgb(baseHex));
    const softS = Math.min(s, 0.6);

    // 흰색에 가까운 색은 흰 화면에서 버튼이 안 보이므로 조금 어둡게 해서 바탕색으로 씀
    let primary = baseHex;
    if (contrast(baseHex, '#ffffff') < 1.5) {
      l = Math.min(l, 0.72);
      primary = hsl(h, s, l);
    }

    // 주컬러 위에 올릴 글자색: 흰색과 검정 중 더 잘 보이는 쪽
    const onPrimary = contrast(primary, '#ffffff') >= contrast(primary, '#1a1a1a') ? '#ffffff' : '#1a1a1a';
    const primaryText = readableOnWhite(h, s, l);

    // 포인트컬러: 주컬러의 보색. 회색·흑백처럼 색감이 없으면 보색이 없으니 금색으로
    const accent = s < 0.1 ? hsl(45, 0.9, 0.55) : hsl(h + 180, 0.85, 0.55);

    return {
      '--primary': primary,                                   // 주컬러 (버튼·로고 바탕)
      '--primary-hover': hsl(h, s, l < 0.35 ? l + 0.08 : l - 0.08),
      '--on-primary': onPrimary,                              // 주컬러 위 글자색
      '--primary-text': primaryText,                          // 흰 배경 위 주컬러 글자 (읽기 좋게 보정)
      '--primary-light': hsl(h, softS, 0.95),                 // 연한 배경 (카드·포커스 링)
      '--primary-border': hsl(h, Math.min(s, 0.5), 0.85),     // 연한 테두리
      '--primary-rgb': Object.values(hexToRgb(primaryText)).join(', '), // 그림자용
      '--secondary': readableOnWhite(h, Math.min(s, 0.25), 0.42),        // 서브컬러 (보조 글자)
      '--secondary-light': hsl(h, Math.min(s, 0.2), 0.66),               // 더 연한 보조 글자
      '--accent': accent,                                     // 포인트컬러 (강조선)
      '--bg': hsl(h, Math.min(s, 0.3), 0.975),                // 페이지 배경 (아주 옅게 물든 흰색)
      '--border': hsl(h, Math.min(s, 0.2), 0.86),
    };
  }

  function applyTheme(baseHex) {
    if (!hexToRgb(baseHex)) return;
    const palette = buildPalette(baseHex);
    const root = document.documentElement;
    Object.entries(palette).forEach(([name, value]) => root.style.setProperty(name, value));
  }

  // ---------- 저장된 로그인 정보에서 좋아하는 색 읽기 ----------
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    const color = saved && saved.user && saved.user.user_metadata && saved.user.user_metadata.favorite_color;
    if (color) applyTheme(color);
  } catch (e) {
    // 저장소를 못 읽으면 기본 색 그대로 사용
  }

  // 나중에 색을 바로 바꿔야 할 때(예: 마이페이지에서 색 수정) 쓸 수 있게 열어둠
  window.applyTheme = applyTheme;
  window.buildPalette = buildPalette;
})();
