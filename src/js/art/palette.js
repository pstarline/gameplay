// Hand-tuned colour ramps. Every ramp runs dark → light with a slight hue shift
// (shadows lean cool/purple, highlights lean warm) so sprites never look muddy.

export const OUT = '#1a1028';          // universal outline
export const OUT_SOFT = '#2e1c3c';     // inner lines
export const WHITE = '#fffaf0';
export const BLACK = '#0c0814';
export const SHADOW = 'rgba(16,8,28,0.38)';

/** Element ramps: 6 colours (r0 darkest … r5 brightest) + glow + accent ramp (3). */
export const RAMPS = {
  fire:      { r: ['#3d0f24', '#8a1c24', '#d63c1e', '#f7782a', '#ffbd45', '#fff3a6'], glow: '#ffcf4a', acc: ['#7a3d12', '#e0a020', '#ffe680'], hair: ['#7a1e1a', '#c8402a', '#f08040'] },
  ice:       { r: ['#262a5e', '#3d5aa8', '#5d97e0', '#97d0f6', '#d6f2ff', '#ffffff'], glow: '#a8ecff', acc: ['#8a96c8', '#dfe8ff', '#ffffff'], hair: ['#8aa0d0', '#cfe0ff', '#ffffff'] },
  water:     { r: ['#0a1640', '#14327a', '#2456c8', '#3a80ee', '#7ab8ff', '#dcf0ff'], glow: '#9cc8ff', acc: ['#1e7a8a', '#9ef0e0', '#ffffff'], hair: ['#1a3a7a', '#2a70c0', '#50b0f0'] },
  wind:      { r: ['#123b3f', '#226e60', '#3eaa8a', '#7ad8bc', '#c0f6e4', '#f2fffa'], glow: '#d0fff0', acc: ['#c0d8d0', '#ffffff', '#ffffff'], hair: ['#3a6a50', '#70b090', '#c0f0d0'] },
  earth:     { r: ['#2c180f', '#5e3620', '#93602e', '#c49250', '#e8c486', '#fff0c8'], glow: '#f2c46a', acc: ['#3e5a1e', '#6e9a2e', '#a8d058'], hair: ['#3a2010', '#6a4020', '#a06a30'] },
  lightning: { r: ['#3f2712', '#8f5a0e', '#d89c10', '#ffd42a', '#fff27a', '#ffffff'], glow: '#fff36a', acc: ['#26205e', '#4a44b8', '#8c88ff'], hair: ['#c08010', '#ffd030', '#fff090'] },
  light:     { r: ['#4a3424', '#a0743a', '#dcb460', '#fbe9a8', '#fffbe6', '#ffffff'], glow: '#fff4b8', acc: ['#b07a18', '#f0c030', '#fff090'], hair: ['#c0902a', '#f0d060', '#fff4b0'] },
  shadow:    { r: ['#0e0820', '#22143e', '#3c2264', '#62378f', '#9a64c6', '#d8b8ff'], glow: '#b46cff', acc: ['#5e0f2a', '#c0203e', '#ff5a6a'], hair: ['#1a1030', '#3a2460', '#6a48a0'] },
  nature:    { r: ['#16260e', '#1f5a1a', '#3a9a2e', '#5cbc40', '#9be06a', '#e8ffc8'], glow: '#c8f59a', acc: ['#8a2a5a', '#f070a8', '#ffc0dc'], hair: ['#6a3a1a', '#a0602a', '#d09048'] },
  arcane:    { r: ['#1c0e40', '#4a1a78', '#8a2aa8', '#d04fc4', '#f59aeb', '#ffe2ff'], glow: '#ffc2f7', acc: ['#1a6a9a', '#30c8f0', '#b0f6ff'], hair: ['#3a2a8a', '#6a5ad0', '#a0a0ff'] },
};

// Shared neutral ramps (dark → light)
export const SKIN = ['#7a3442', '#c46a5a', '#f2a786', '#ffd6b8'];
export const WOOD = ['#2e1810', '#5a3220', '#8a5a32', '#b8844a', '#e0b070'];
export const STONE = ['#1e1a2c', '#35304a', '#504a68', '#716a8a', '#9a94b0', '#c8c4da'];
export const MOSS = ['#1c2e1a', '#2e5024', '#4c7a2c', '#78a83a', '#b0d860'];
export const BONE = ['#4a3a3a', '#8a7a6e', '#c8bca4', '#eee6cc', '#ffffff'];
export const METAL = ['#1c2030', '#3a4258', '#6a7890', '#a8b6c8', '#e6f0f8'];
export const GOLD = ['#4a2410', '#9a5a14', '#e0a020', '#ffd84a', '#fff6b0'];
export const CLOTH = ['#2a1620', '#5a2a34', '#8e3e46', '#c46058'];
export const RED = ['#3a0a1a', '#7a1028', '#c4203a', '#ff4a5a', '#ffa0a0'];
export const EYE_RED = '#ff3a4a';

export const ELEMENT_LIST = ['fire', 'ice', 'water', 'wind', 'earth', 'lightning', 'light', 'shadow', 'nature', 'arcane'];

/** UI-facing colours, identical to data/elements.js ELEMENT_DATA[el].colors (design team). */
export const UI_COLORS = {
  fire: { main: '#e5532d', light: '#ffa066', dark: '#8a1e12', glow: '#ffd08a' },
  ice: { main: '#8ed9f5', light: '#e3f7ff', dark: '#3b7fa6', glow: '#c8f4ff' },
  water: { main: '#2e6fe0', light: '#6fa8ff', dark: '#14327a', glow: '#9cc8ff' },
  wind: { main: '#a6e8d2', light: '#e6fff6', dark: '#3e8f7a', glow: '#d0fff0' },
  earth: { main: '#a2703a', light: '#d6a866', dark: '#523416', glow: '#e8c890' },
  lightning: { main: '#f5d83a', light: '#fff6a8', dark: '#9a780c', glow: '#fffbd0' },
  light: { main: '#fff0d6', light: '#ffffff', dark: '#c9a24a', glow: '#fffbea' },
  shadow: { main: '#5b3a8c', light: '#9a72d0', dark: '#1e1030', glow: '#b48cff' },
  nature: { main: '#4caf3a', light: '#9be06a', dark: '#1f5a1a', glow: '#c8f59a' },
  arcane: { main: '#d04fc4', light: '#f59aeb', dark: '#6a1a66', glow: '#ffc2f7' },
};

/** Art.palette(el) → {main, light, dark, glow} (+ the 6-step art ramp). Unknown → arcane. */
export function palette(el) {
  const R = RAMPS[el] || RAMPS.arcane, U = UI_COLORS[el] || UI_COLORS.arcane;
  return { main: U.main, light: U.light, dark: U.dark, glow: U.glow, ramp: R.r.slice(), accent: R.acc[1] };
}
export function ramp(el) { return (RAMPS[el] || RAMPS.arcane).r; }

/** '#rrggbb' + alpha → rgba() string (cached). */
const rgbaCache = new Map();
export function rgba(hex, a) {
  const k = hex + a;
  let v = rgbaCache.get(k);
  if (!v) {
    const n = parseInt(hex.slice(1), 16);
    v = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    rgbaCache.set(k, v);
  }
  return v;
}
