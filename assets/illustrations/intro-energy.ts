// Companion scenes to public/landing/house.svg, with the same materials and projection.
const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 280" fill="none">${body}</svg>`;
const ground = `
  <ellipse cx="187" cy="235" rx="139" ry="28" fill="#B4C6D1" opacity=".18"/>
  <path d="m27 205 132-53 175 69-133 53L27 205Z" fill="#CFD9C6"/>
  <path d="m27 205 174 62 133-53v8l-133 53-174-63v-7Z" fill="#A9BCA7"/>
  <path d="m47 207 105-41 144 56-99 40-150-55Z" fill="#E7E4D5"/>`;
const plant = `
  <path d="m283 226 17 7 15-6-17-7-15 6Z" fill="#E8CBAA"/>
  <path d="m283 226 17 7-2 20-13-5-2-22Z" fill="#BC967A"/>
  <path d="m300 233 15-6-4 21-13 5 2-20Z" fill="#A47D65"/>
  <path d="M299 226v-38" stroke="#799875" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M299 214c-19-2-26-19-17-24 12-6 21 9 17 24Z" fill="#7A9D7D"/>
  <path d="M299 207c-2-18 13-28 21-19 8 11-6 23-21 19Z" fill="#9BB08C"/>
  <path d="M298 193c-15-5-18-18-10-22 11-4 15 10 10 22Z" fill="#89A582"/>`;

export const introPowerSvg = wrap(`
  <defs><linearGradient id="meter-wall" x1="105" y1="90" x2="211" y2="221" gradientUnits="userSpaceOnUse"><stop stop-color="#FFFAED"/><stop offset="1" stop-color="#EDE0CB"/></linearGradient></defs>
  <circle cx="266" cy="55" r="22" fill="#F3DCA7"/>
  <path d="M45 81c9-12 19-10 27-4 3-16 24-19 34-5 10-5 22 0 24 9H45Z" fill="#DEE7E5"/>
  <path d="m61 190 4-100h4l8 100H61Z" fill="#E9EFF1" stroke="#A8BAC9"/>
  <g fill="#FAFCFC" stroke="#A8BAC9" stroke-width="1.1" stroke-linejoin="round">
    <path d="m66 92-3-12 1-32q0-5 4-3l3 33-2 14h-3Z"/>
    <path d="m67 91 9 2 29 17q4 3 1 5L76 102l-10-8 1-3Z"/>
    <path d="m67 92-2 9-25 23q-4 2-5-1l22-25 9-8 1 2Z"/>
  </g><circle cx="67" cy="92" r="4" fill="#D4DFE6"/>
  ${ground}
  <path d="m129 212 82 32 61-24-83-32-60 24Z" fill="#7F958B" opacity=".16"/>
  <path d="m108 72 42-17 111 44-42 17-111-44Z" fill="#FFF9EB"/>
  <path d="m219 116 42-17v118l-42 17V116Z" fill="#C1C7B6"/>
  <path d="M108 72 219 116v118l-111-44V72Z" fill="url(#meter-wall)"/>
  <path d="m108 184 111 44v6l-111-44v-6Z" fill="#C4B79F"/>
  <path d="m219 228 42-17v6l-42 17v-6Z" fill="#9AA894"/>
  <path d="m120 96 87 34v55l-87-34V96Z" fill="#AABCB8"/>
  <path d="m125 102 77 30v45l-77-30v-45Z" fill="#3D5975"/>
  <g transform="matrix(1 .39 0 1 135 121)">
    <rect y="5" width="7" height="14" rx="1.5" fill="#ADC5B1"/>
    <rect x="13" y="-2" width="7" height="21" rx="1.5" fill="#C8D9C1"/>
    <rect x="26" y="-9" width="7" height="28" rx="1.5" fill="#F3DCA7"/>
    <rect x="39" y="1" width="7" height="18" rx="1.5" fill="#BCD0CD"/>
    <path d="M0 26h48" stroke="#90ACB9" stroke-width="1.5" stroke-linecap="round"/>
  </g>
  <path d="m158 172-12 13 10 4-3 13 17-18-11-4 5-10-6 2Z" fill="#C5A469"/>
  <path d="m122 171 11 4m-11 6 11 4m54 12 9 4m-9 5 9 4" stroke="#D5C9B5" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="238" cy="144" r="3" fill="#E4EFCE"/>
  <path d="M110 167c-27-12-28 13-28 28 0 14-12 17-27 11" stroke="#718C8A" stroke-width="5" stroke-linecap="round"/>
  <path d="m48 201 12 4v10l-12-4v-10Z" fill="#54758A"/>
  ${plant}
  <path d="m67 224 3-9m4 12 4-7m183 22 3-8" stroke="#7B8F73" stroke-width="2" stroke-linecap="round"/>
`);

export const introHeatSvg = wrap(`
  <defs><linearGradient id="heat-wall" x1="111" y1="71" x2="234" y2="192" gradientUnits="userSpaceOnUse"><stop stop-color="#FFFAED"/><stop offset="1" stop-color="#F2E2CA"/></linearGradient></defs>
  <circle cx="281" cy="65" r="21" fill="#F3DCA7"/>
  ${ground}
  <path d="m79 57 21-8 171 66-22 9L79 57Z" fill="#FFF8E8"/>
  <path d="m79 57 170 67v116L79 173V57Z" fill="url(#heat-wall)"/>
  <path d="m249 124 22-9v116l-22 9V124Z" fill="#D6C5AB"/>
  <path d="m79 166 170 67v7L79 173v-7Z" fill="#BAAA92"/>
  <path d="m249 233 22-9v7l-22 9v-7Z" fill="#A69A87"/>
  <path d="m83 89 163 64m-163-34 163 64M115 70v32m80 0v32m-43-14v32m75-2v32" stroke="#DBCEB7" stroke-width="1" opacity=".6"/>
  <path d="M108 180v27l-41 16m157-6v22l43 17" stroke="#B2B6B4" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M108 180v27l-41 16" stroke="#CC8D75" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M224 217v22l43 17" stroke="#82A6BB" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="matrix(1 .39 0 1 100 112)">
    <path d="M0 7h135v49H0Z" fill="#D4C6AF"/>
    ${Array.from({length:7},(_,i)=>`<path d="m${i*19} 4 8-4 12 5-8 4-12-5Z" fill="#FFFCF3"/><path d="m${i*19+12} 9 8-4v55l-8 5V9Z" fill="#C7C6B7"/><rect x="${i*19}" y="4" width="12" height="61" rx="5.5" fill="#F7F3E7"/><path d="M${i*19+4} 15v38" stroke="#E6DFCF" stroke-width="2" stroke-linecap="round"/>`).join('')}
    <path d="M-7 13h7m133 35h7" stroke="#9DAA9D" stroke-width="4"/>
    <rect x="-11" y="7" width="7" height="12" rx="2" fill="#D7C4A7"/>
  </g>
  <g stroke="#CC8D75" stroke-width="2.5" stroke-linecap="round" opacity=".6">
    <path d="M132 108c-9-11 8-13 0-24"/><path d="M162 120c-9-11 8-13 0-24"/><path d="M192 132c-9-11 8-13 0-24"/>
  </g>
  ${plant}
  <path d="m48 211 3-9m4 12 4-7m186 47 3-8" stroke="#7B8F73" stroke-width="2" stroke-linecap="round"/>
`);
