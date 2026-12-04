import type { TeamSide } from "../data/roster";

const skinTones = [
  "#6a392b",
  "#81503b",
  "#583024",
  "#956548",
  "#72432f",
  "#5e382d",
  "#a26e4c",
  "#69402f",
  "#89553e",
  "#633a2b",
  "#9a6447",
  "#754832",
  "#603629",
  "#87543b",
] as const;

const hairstyles = [
  `<path d="M42 39Q41 20 64 18Q88 19 86 42L80 34L75 31L70 35L65 30L59 35L53 31L48 38Z" fill="#171611"/><circle cx="49" cy="27" r="3" fill="#28251d"/><circle cx="59" cy="23" r="3" fill="#28251d"/><circle cx="70" cy="23" r="3" fill="#28251d"/><circle cx="80" cy="28" r="3" fill="#28251d"/>`,
  `<path d="M43 40Q41 18 64 18Q87 19 85 41L79 33Q64 38 49 33Z" fill="#211c17"/><path d="M47 29Q63 23 81 29" fill="none" stroke="#413328" stroke-width="2"/>`,
  `<path d="M41 40Q40 16 64 16Q89 17 87 41L81 35L76 31L70 36L64 30L58 35L52 31L47 38Z" fill="#171612"/><path d="M45 27Q52 19 57 25M61 21Q67 17 71 24M75 23Q82 20 84 29" fill="none" stroke="#302a21" stroke-width="3" stroke-linecap="round"/>`,
  `<path d="M42 39Q42 18 64 18Q86 18 86 40L80 34L74 36L68 31L62 36L56 31L50 37Z" fill="#201a15"/><path d="M49 32L47 43M57 31L56 45M65 32L64 44M73 32L73 44M81 32L82 42" stroke="#34261d" stroke-width="3" stroke-linecap="round"/>`,
  `<path d="M45 35L46 19L82 19L83 36L77 32L72 35L66 30L60 35L54 31L49 37Z" fill="#181713"/><path d="M47 21L80 21" stroke="#3b3428" stroke-width="2"/>`,
  `<path d="M42 40Q40 19 64 18Q88 18 86 41L80 34L74 31L68 36L62 30L56 35L50 32Z" fill="#201c16"/><path d="M47 27L55 23M57 25L65 21M67 24L75 22M76 28L82 26" stroke="#44362a" stroke-width="2" stroke-linecap="round"/>`,
  `<path d="M43 39Q43 20 64 19Q85 19 85 39L78 33L72 35L66 30L60 35L54 31L48 37Z" fill="#1b1915"/><path d="M47 34Q64 29 81 34" fill="none" stroke="#393329" stroke-width="2"/>`,
] as const;

const gaitFrames = [
  { left: 0, right: 0, leftArm: 0, rightArm: 0 },
  { left: -7, right: 7, leftArm: 10, rightArm: -10 },
  { left: 0, right: 0, leftArm: 0, rightArm: 0 },
  { left: 7, right: -7, leftArm: -10, rightArm: 10 },
] as const;

export function createPlayerSpriteDataUri(
  number: number,
  team: TeamSide,
  frame = 0,
  style: "portrait" | "sprite" = "portrait"
): string {
  const safeNumber = Number.isInteger(number) && number >= 1 && number <= 14 ? number : 1;
  const frameIndex = ((Math.trunc(frame) % gaitFrames.length) + gaitFrames.length) % gaitFrames.length;
  const gait = gaitFrames[frameIndex];
  const skin = skinTones[safeNumber - 1];
  const isHomeKit = team === "A";
  const kit = isHomeKit ? "#12643a" : "#ece8da";
  const kitShade = isHomeKit ? "#073b25" : "#c9c5b7";
  const kitHighlight = isHomeKit ? "#46a66c" : "#ffffff";
  const trim = isHomeKit ? "#e5bd53" : "#17613c";
  const id = `p${safeNumber}${team}${frameIndex}`;
  const portraitBackdrop =
    style === "portrait"
      ? `<rect x="4" y="4" width="120" height="152" rx="18" fill="url(#${id}bg)" stroke="#d4af37" stroke-opacity=".28"/>
<path d="M4 118Q33 98 57 112T124 105V156H4Z" fill="#1a5235" opacity=".28"/>
<path d="M9 123H119M9 139H119" stroke="#b8d2b8" stroke-opacity=".12"/>`
      : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="192" viewBox="0 0 128 160">
<defs>
  <linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#173d2b"/><stop offset="1" stop-color="#07110c"/></linearGradient>
  <linearGradient id="${id}skin" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d09a70"/><stop offset=".42" stop-color="${skin}"/><stop offset="1" stop-color="#48271e"/></linearGradient>
  <linearGradient id="${id}shirt" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="${kitHighlight}"/><stop offset=".38" stop-color="${kit}"/><stop offset="1" stop-color="${kitShade}"/></linearGradient>
  <linearGradient id="${id}boot" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f8f6ee"/><stop offset="1" stop-color="#9ca59d"/></linearGradient>
  <filter id="${id}shadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
</defs>
${portraitBackdrop}
<ellipse cx="64" cy="145" rx="29" ry="7" fill="#020604" opacity=".68" filter="url(#${id}shadow)"/>
<ellipse cx="64" cy="144" rx="25" ry="5" fill="#020604" opacity=".48"/>

<g transform="rotate(${gait.leftArm} 43 70)">
  <path d="M45 63Q38 64 34 71L26 95Q25 101 30 103Q35 104 38 97L49 78Z" fill="url(#${id}skin)"/>
  <path d="M43 61L34 68L29 78L39 83L49 73Z" fill="url(#${id}shirt)" stroke="${trim}" stroke-width="1"/>
  <path d="M29 96L34 98" stroke="#e0b58a" stroke-width="2" stroke-linecap="round"/>
</g>
<g transform="rotate(${gait.rightArm} 85 70)">
  <path d="M83 63Q90 64 94 71L102 95Q103 101 98 103Q93 104 90 97L79 78Z" fill="url(#${id}skin)"/>
  <path d="M85 61L94 68L99 78L89 83L79 73Z" fill="url(#${id}shirt)" stroke="${trim}" stroke-width="1"/>
  <path d="M99 96L94 98" stroke="#e0b58a" stroke-width="2" stroke-linecap="round"/>
</g>

<path d="M54 101L76 101L79 119L68 124L50 119Z" fill="${kitShade}" stroke="${trim}" stroke-width="1.5"/>
<path d="M57 104L64 105L62 118L54 117Z" fill="${trim}" opacity=".72"/>
<path d="M70 105L76 104L77 117L70 119Z" fill="${trim}" opacity=".52"/>

<g transform="rotate(${gait.left} 56 119)">
  <path d="M52 116L64 118L61 132L52 132Z" fill="url(#${id}skin)"/>
  <path d="M51 127L62 128L61 143L51 142Z" fill="${isHomeKit ? "#f1eee3" : "#17613c"}"/>
  <path d="M51 132L62 133" stroke="${trim}" stroke-width="2.5"/>
  <path d="M49 141Q54 138 61 142L64 149Q63 153 51 152L45 150Q44 147 49 141Z" fill="url(#${id}boot)" stroke="#29342d" stroke-width="1.4"/>
  <path d="M47 149L62 149" stroke="${trim}" stroke-width="2"/>
  <circle cx="50" cy="153" r="1.3" fill="#d4af37"/><circle cx="57" cy="154" r="1.3" fill="#d4af37"/>
</g>
<g transform="rotate(${gait.right} 72 119)">
  <path d="M64 118L76 116L78 132L68 132Z" fill="url(#${id}skin)"/>
  <path d="M67 128L78 127L79 142L68 143Z" fill="${isHomeKit ? "#f1eee3" : "#17613c"}"/>
  <path d="M67 133L78 132" stroke="${trim}" stroke-width="2.5"/>
  <path d="M67 142Q74 138 80 141L84 149Q83 153 71 152L65 150Q64 147 67 142Z" fill="url(#${id}boot)" stroke="#29342d" stroke-width="1.4"/>
  <path d="M67 149L82 149" stroke="${trim}" stroke-width="2"/>
  <circle cx="71" cy="154" r="1.3" fill="#d4af37"/><circle cx="78" cy="153" r="1.3" fill="#d4af37"/>
</g>

<path d="M46 59Q64 52 82 59L91 101Q80 108 64 107Q48 108 37 101Z" fill="url(#${id}shirt)" stroke="${trim}" stroke-width="1.7"/>
<path d="M49 61Q64 57 78 61L83 99Q65 103 44 99Z" fill="none" stroke="${kitHighlight}" stroke-opacity=".25" stroke-width="2"/>
<path d="M60 58L64 65L68 58" fill="none" stroke="${trim}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M47 76L51 98M81 76L77 98" stroke="${trim}" stroke-opacity=".75" stroke-width="2"/>
<path d="M59 76L69 76L68 89L60 89Z" fill="${isHomeKit ? "#f2e7bc" : "#164d34"}" opacity=".86"/>
<text x="64" y="86" text-anchor="middle" font-family="Arial,sans-serif" font-size="9" font-weight="800" fill="${isHomeKit ? "#17432e" : "#f2d06b"}">${safeNumber}</text>
<path d="M50 69L56 72L55 81L49 78Z" fill="#d4af37" stroke="#f6db86" stroke-width=".8"/>
<path d="M52 72L55 73M51 75L54 76" stroke="#184c32" stroke-width=".8"/>
<path d="M60 96H69" stroke="${kitHighlight}" stroke-opacity=".46" stroke-width="1"/>

<path d="M58 48H70V60Q64 65 58 60Z" fill="url(#${id}skin)"/>
<g transform="translate(64 37) scale(.78 .78) translate(-64 -37)">
<ellipse cx="64" cy="37" rx="20" ry="23" fill="url(#${id}skin)" stroke="#e0b28a" stroke-opacity=".55" stroke-width="1"/>
<path d="M45 38Q45 21 63 19Q83 18 84 38L80 34Q77 32 73 35L68 30L62 35L56 31L50 38Z" fill="#171611"/>
${hairstyles[safeNumber % hairstyles.length]}
<path d="M49 36Q53 34 57 36M71 36Q75 34 79 36" stroke="#38251c" stroke-width="2.1" stroke-linecap="round"/>
<ellipse cx="55" cy="41" rx="2.1" ry="1.6" fill="#171511"/><ellipse cx="73" cy="41" rx="2.1" ry="1.6" fill="#171511"/>
<path d="M64 40L62 47L65 48" fill="none" stroke="#44291f" stroke-width="1.4" stroke-linecap="round"/>
<path d="M59 52Q64 55 69 52" fill="none" stroke="#48271e" stroke-width="1.4" stroke-linecap="round"/>
<path d="M45 42Q43 37 47 35M83 35Q87 37 84 43" fill="none" stroke="#d5a77c" stroke-width="2"/>
</g>
</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
