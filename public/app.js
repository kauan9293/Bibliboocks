'use strict';
/* Biblibooks — frontend (SPA em português, sem build) */
const app = document.getElementById('app');
let me = null;
const STATUS = { 'quero-ler':'Quero ler', 'lendo':'Lendo', 'lidos':'Lidos', 'quero-reler':'Quero reler',
  'em-pausa':'Em pausa', 'abandonados':'Abandonados' };
const STATUS_ICONS = { 'quero-ler':'bookmark', 'lendo':'book', 'lidos':'check',
  'quero-reler':'repost', 'em-pausa':'clock', 'abandonados':'ban' };
const EMOTIONS = [['face-happy','Felicidade'],['face-sad','Tristeza'],['face-angry','Raiva'],['heart','Amor'],['face-anxious','Ansiedade'],['face-surprise','Surpresa'],['face-fear','Medo'],['face-tear','Saudade'],['face-star','Empolgação'],['face-frustrated','Frustração']];
const MOODS = [['face-calm','Tranquilo'],['face-star','Empolgado'],['face-tear','Emocionado'],['face-anxious','Ansioso'],['face-sleepy','Cansado'],['flame','Viciado na leitura'],['thought','Reflexivo']];
/* remove emoji de valores antigos salvos (emoções/humor) e devolve o ícone monocromático correspondente */
const cleanLabel = s => String(s ?? '').replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '').trim();
const labelIcon = s => { const l = cleanLabel(s); const f = [...EMOTIONS, ...MOODS].find(([, n]) => n === l); return f ? icon(f[0], 'icon icon-sm') + ' ' : ''; };


/* Ícones minimalistas monocromáticos (SVG de traço, cor única via currentColor) */
const ICON_PATHS = {
  home:'<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10v9h12v-9"/><path d="M10 19v-5h4v5"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  shelf:'<path d="M5 4v16"/><path d="M9.5 4v16"/><path d="m14 5 3.2 14.4"/><path d="M3 20h18"/>',
  diary:'<path d="M6 3h13v18H6z"/><path d="M6 3v18"/><path d="M10 8h5M10 12h5"/>',
  users:'<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5S13.9 16 14.5 19"/><path d="M15.5 5.4a3.2 3.2 0 0 1 0 5.9M17.6 14.8c1.7.6 2.6 1.9 2.9 4.2"/>',
  club:'<path d="M12 6c-1.8-1.4-4.2-2-7-1.8v13.6c2.8-.2 5.2.4 7 1.8 1.8-1.4 4.2-2 7-1.8V4.2C16.2 4 13.8 4.6 12 6Z"/><path d="M12 6v13.6"/>',
  message:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  back:'<path d="m14.5 5.5-6 6.5 6 6.5"/>',
  send:'<path d="M21 3 10.5 13.5"/><path d="M21 3 14 21l-3.5-7.5L3 10z"/>',
  smile:'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/><path d="M8.5 14.5a5 5 0 0 0 7 0"/>',
  radar:'<circle cx="12" cy="12" r="2"/><path d="M12 12 18 6"/><path d="M7.5 16.5a6.4 6.4 0 1 1 9 0"/><path d="M4.8 19.2a10.2 10.2 0 1 1 14.4 0"/>',
  star:'<path d="m12 4 2.2 4.8 5.3.7-3.9 3.6 1 5.2-4.6-2.6-4.6 2.6 1-5.2L4.5 9.5l5.3-.7z"/>',
  book:'<path d="M5 4h13a1 1 0 0 1 1 1v15H6a1 1 0 0 1-1-1z"/><path d="M5 19a1 1 0 0 1 1-1h13"/><path d="M9 8h6"/>',
  bell:'<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 3h-15z"/><path d="M10 21a2.2 2.2 0 0 0 4 0"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  heart:'<path d="M12 20s-7-4.3-9-9a5 5 0 0 1 9-3.4A5 5 0 0 1 21 11c-2 4.7-9 9-9 9Z"/>',
  comment:'<path d="M4 5h16v11H9l-5 4z"/>',
  repost:'<path d="m17 3 3 3-3 3"/><path d="M20 6H8a4 4 0 0 0-4 4v1"/><path d="m7 21-3-3 3-3"/><path d="M4 18h12a4 4 0 0 0 4-4v-1"/>',
  bookmark:'<path d="M7 4h10v16l-5-3.5L7 20z"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>',
  play:'<path d="M7 5v14l11-7z"/>',
  flame:'<path d="M12 3c1 3-2 4.5-2 7a2.5 2.5 0 0 0 5 0c0-1-.5-1.8-1-2.5 2 1.2 3.5 3.4 3.5 6A5.5 5.5 0 0 1 6.5 13C6.5 8.5 11 6.5 12 3Z"/>',
  sparkle:'<path d="M12 4l1.6 4.9L18.5 10l-4.9 1.6L12 16.5l-1.6-4.9L5.5 10l4.9-1.1z"/><path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  x:'<path d="m6 6 12 12M18 6 6 18"/>',
  lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.4"/>',
  megaphone:'<path d="m4 11 13-5v12L4 13z"/><path d="M7 13v5a2 2 0 0 0 4 0v-3.5"/>',
  palette:'<path d="M12 4a8 8 0 1 0 0 16c1.2 0 1.8-.9 1.8-1.8 0-.8-.6-1.3-.6-2.1 0-1 .8-1.6 2-1.6H17a4.5 4.5 0 0 0 4.5-4.5C21.5 6.2 17.2 4 12 4Z"/><circle cx="7.5" cy="10" r="1.1"/><circle cx="11" cy="7.5" r="1.1"/><circle cx="15.5" cy="9" r="1.1"/>',
  calendar:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M4 10.5h16M8.5 3.5V7M15.5 3.5V7"/>',
  universe:'<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-18 12 12)"/><circle cx="19.5" cy="6.5" r="1"/>',
  museum:'<path d="M4 20h16M5 20v-8M9.5 20v-8M14.5 20v-8M19 20v-8"/><path d="m3 12 9-7 9 7z"/>',
  thought:'<path d="M8 18a4 4 0 1 1 .8-7.9A5.5 5.5 0 0 1 19.5 12 3.8 3.8 0 0 1 17 18.5H9"/><circle cx="8" cy="20.5" r=".6"/><circle cx="5.5" cy="22" r=".6"/>',
  lifebuoy:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m6 6 3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/>',
  gift:'<rect x="4" y="10" width="16" height="4"/><path d="M6 14v6h12v-6M12 10v10"/><path d="M12 10a3 3 0 1 1 3-3c0 2-3 3-3 3Zm0 0a3 3 0 1 0-3-3c0 2 3 3 3 3Z"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  passport:'<rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="11" r="3.2"/><path d="M8.8 11h6.4M12 7.8c1.4 1 1.4 5.4 0 6.4-1.4-1-1.4-5.4 0-6.4ZM9.5 17.5h5"/>',
  gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
  pen:'<path d="m5 19 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L9 18z"/><path d="m14.5 6.5 3 3"/>',
  shield:'<path d="M12 3l7 2.5V11c0 4.8-3 8.2-7 10-4-1.8-7-5.2-7-10V5.5z"/><path d="m9 11.5 2.2 2.2L15.5 9.5"/>',
  inbox:'<path d="M4 5h16v11h-5l-1.5 2.5h-3L9 16H4z"/><path d="M12 4v7M9 8.5 12 11l3-2.5"/>',
  speaker:'<path d="m4 10 4-1 9-5v16l-9-5-4-1z"/><path d="M8 15v4a2 2 0 0 0 4 0v-2.5"/>',
  match:'<path d="M12 20s-7-4.3-9-9a5 5 0 0 1 9-3.4A5 5 0 0 1 21 11c-2 4.7-9 9-9 9Z"/><path d="M3 3l4 4M7 3v4H3"/>',
  map:'<path d="m4 5 5-2 6 2 5-2v16l-5 2-6-2-5 2z"/><path d="M9 3v16M15 5v16"/>',
  briefcase:'<rect x="3.5" y="8" width="17" height="11" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M3.5 13h17"/>',
  cart:'<path d="M3 4h2.5L8 16h10l2-8H6"/><circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/>',
  dice:'<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.2"/><circle cx="15" cy="15" r="1.2"/><circle cx="15" cy="9" r="1.2"/><circle cx="9" cy="15" r="1.2"/>',
  folder:'<path d="M3.5 7a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
  page:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  idcard:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 17c.5-1.6 1.6-2.4 3-2.4s2.5.8 3 2.4M14.5 9.5h4M14.5 13h4"/>',
  owl:'<path d="M6 4c1.5 1 3.5 1.5 6 1.5S16.5 5 18 4c.8 2.5 1 5 .6 7.6C17.8 17 15.2 20.5 12 20.5S6.2 17 5.4 11.6C5 9 5.2 6.5 6 4Z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="m11 14.5 1 1.2 1-1.2"/>',
  pin:'<path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.3"/>',
  arc:'<path d="M4 19a8 8 0 0 1 16 0"/><path d="M7.5 19a4.5 4.5 0 0 1 9 0"/><path d="M2.5 19h19"/>',
  music:'<path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/>',
  newspaper:'<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 8h2.5a.5.5 0 0 1 .5.5V17a2 2 0 0 1-2 2"/><path d="M7.5 9h6M7.5 12.5h6M7.5 16h4"/>',
  ban:'<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>',
  save:'<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>',
  bulb:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 1 3.5 10.9c-.7.5-1 1.2-1 2.1h-5c0-.9-.3-1.6-1-2.1A6 6 0 0 1 12 3Z"/>',
  party:'<path d="m5 19 3.5-10L19 5.5 15.5 16z"/><path d="M5 19c-1 1-1 2.5.5 2.5S7 20 6.5 19M14 3.5c.8.8.8 2 0 3M18.5 8c1 .3 1.7 1.2 1.7 2.3"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/>',
  cookie:'<path d="M20 12.5A8 8 0 1 1 11.5 4c.3 1.7 1.6 2.7 3.2 2.6-.2 1.7.9 3 2.6 3.2 1 .1 1.9.8 2.7 2.7Z"/><circle cx="9" cy="10" r=".8"/><circle cx="13" cy="15" r=".8"/><circle cx="8.5" cy="15.5" r=".8"/>',
  plane:'<path d="M3 11.5 21 4l-6 17-3.5-7z"/><path d="M11.5 14 21 4"/>',
  image:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 18 5-5 3.5 3.5L17 13l2.5 2.5"/>',
  camera:'<path d="M4 8.5h2.8L9 5.5h6l2.2 3H20V19H4z"/><circle cx="12" cy="13.5" r="3.6"/>',
  masks:'<path d="M4 5c2.7 1 5.3 1 8 0v5c0 3.5-1.8 6-4 6s-4-2.5-4-6z"/><path d="M12 8c2.7 1 5.3 1 8 0v5c0 3.5-1.8 6-4 6-1 0-1.9-.5-2.6-1.4"/><circle cx="6.8" cy="9.5" r=".7"/><circle cx="9.2" cy="9.5" r=".7"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  warning:'<path d="M12 4 21 20H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".7"/>',
  trophy:'<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 5H4.5a2.5 2.5 0 0 0 2.6 4.5M17 5h2.5a2.5 2.5 0 0 1-2.6 4.5M12 14v3M8.5 20h7M12 17a3 3 0 0 1 2 3H10a3 3 0 0 1 2-3Z"/>',
  fox:'<path d="m5 4 4 3h6l4-3-1 8-6 7-6-7z"/><path d="m9 7 3 5 3-5"/>',
  cat:'<path d="m5.5 10-.8-5L9 7.5a7.5 7.5 0 0 1 6 0L19.3 5l-.8 5A7.5 7.5 0 1 1 5.5 10Z"/><circle cx="9.5" cy="13" r=".7"/><circle cx="14.5" cy="13" r=".7"/><path d="M11 16h2"/>',
  octopus:'<path d="M6 15v-3a6 6 0 0 1 12 0v3"/><path d="M6 15c-1.5.5-2 2-.8 3M10 16.5c-.8 1.2-.5 2.5.7 3M14 16.5c.8 1.2.5 2.5-.7 3M18 15c1.5.5 2 2 .8 3"/><circle cx="9.5" cy="11.5" r=".7"/><circle cx="14.5" cy="11.5" r=".7"/>',
  dragon:'<path d="M6 20c6 0 12-4 12-11l3-4-5 1.5A9 9 0 0 0 8 4l2 4a8 8 0 0 0-4 12Z"/><circle cx="14.5" cy="9.5" r=".8"/><path d="M6 20c-1.5.5-2.5 0-3-1.5 1.5.2 2.5-.3 3-1.5"/>',
  dog:'<path d="M7 5C5 5 4 7 4.5 10L6 13M17 5c2 0 3 2 2.5 5L18 13"/><path d="M7 5a7 7 0 0 1 10 0v6a5 5 0 0 1-10 0z"/><circle cx="9.5" cy="10.5" r=".7"/><circle cx="14.5" cy="10.5" r=".7"/><path d="M11 14h2l-1 1.2z"/>',
  butterfly:'<path d="M12 8v9"/><path d="M12 10C9 5.5 4.5 4.5 4 7c-.4 2 2 3.5 4.5 3.8C6 11.5 5 13 5.8 14.8c.9 2 3.7 1.4 6.2-1.6M12 10c3-4.5 7.5-5.5 8-3 .4 2-2 3.5-4.5 3.8 2.5.7 3.5 2.2 2.7 4-.9 2-3.7 1.4-6.2-1.6"/><path d="M12 8C11 6 9.5 5 8 5M12 8c1-2 2.5-3 4-3"/>',
  'face-happy':'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/><path d="M8.5 14.5a5 5 0 0 0 7 0"/>',
  'face-sad':'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/>',
  'face-angry':'<circle cx="12" cy="12" r="9"/><path d="m7.5 8.5 2.5 1.2M16.5 8.5 14 9.7"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/>',
  'face-anxious':'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/><path d="M9 16.5c1-1 2 1 3 0s2 1 3 0"/>',
  'face-surprise':'<circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r=".8"/><circle cx="15" cy="10" r=".8"/><circle cx="12" cy="15.5" r="1.8"/>',
  'face-fear':'<circle cx="12" cy="12" r="9"/><path d="M7.5 8.5c.8-.8 1.8-.8 2.6 0M13.9 8.5c.8-.8 1.8-.8 2.6 0"/><path d="M9.5 16.5c1.5-1 3.5-1 5 0"/>',
  'face-tear':'<circle cx="12" cy="12" r="9"/><path d="M7.5 10.5c.8.8 1.8.8 2.6 0M13.9 10.5c.8.8 1.8.8 2.6 0"/><path d="M8.5 15a5 5 0 0 0 7 0"/><path d="M17.5 13.5c.7 1 .7 2 0 2.6-.7-.6-.7-1.6 0-2.6Z"/>',
  'face-star':'<circle cx="12" cy="12" r="9"/><path d="m9 8 .7 1.6 1.7.2-1.3 1.2.4 1.7L9 11.8l-1.5.9.4-1.7-1.3-1.2 1.7-.2zM15 8l.7 1.6 1.7.2-1.3 1.2.4 1.7-1.5-.9-1.5.9.4-1.7-1.3-1.2 1.7-.2z"/><path d="M8.5 15.5a5 5 0 0 0 7 0"/>',
  'face-frustrated':'<circle cx="12" cy="12" r="9"/><path d="m8 9.5 2 2M10 9.5l-2 2M14 9.5l2 2M16 9.5l-2 2"/><path d="M9 16.5h6"/>',
  'face-calm':'<circle cx="12" cy="12" r="9"/><path d="M7.5 10.5c.8.8 1.8.8 2.6 0M13.9 10.5c.8.8 1.8.8 2.6 0"/><path d="M9.5 15a4 4 0 0 0 5 0"/>',
  user:'<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.8-3.6 3.4-5.4 7-5.4s6.2 1.8 7 5.4"/>',
  swap:'<path d="m7 4-3 3 3 3"/><path d="M4 7h13a4 4 0 0 1 4 4M17 20l3-3-3-3"/><path d="M20 17H7a4 4 0 0 1-4-4"/>',
  logout:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="m10 8-4 4 4 4M6 12h10"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5 5l1.8 1.8M17.2 17.2 19 19M19 5l-1.8 1.8M6.8 17.2 5 19"/>',
  moon:'<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5Z"/>',
  contrast:'<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
  chevron:'<path d="m6 9.5 6 6 6-6"/>',
  trash:'<path d="M4.5 6.5h15M9.5 6V4h5v2M6.5 6.5l1 13h9l1-13"/><path d="M10 10.5v5M14 10.5v5"/>',
  download:'<path d="M12 4v10M7.5 10.5 12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>',
  share:'<path d="M12 15V4M7.5 8 12 3.5 16.5 8"/><path d="M5 13v7h14v-7"/>',
  phone:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  ebook:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7.5h6M9 11h6M11 17.5h2"/>',
  barcode:'<path d="M4 5v14M7.5 5v14M11 5v14M14 5v14M17.5 5v14M20 5v14"/><path d="M3 3.5h3M18 3.5h3M3 20.5h3M18 20.5h3"/>',
  'face-sleepy':'<circle cx="12" cy="12" r="9"/><path d="M7.5 10.5c.8.8 1.8.8 2.6 0M13.9 10.5c.8.8 1.8.8 2.6 0"/><circle cx="12" cy="15.5" r="1.3"/><path d="M17 4.5h3l-3 3h3"/>',
  paw:'<circle cx="7" cy="8" r="1.8"/><circle cx="12" cy="6" r="1.9"/><circle cx="17" cy="8" r="1.8"/><path d="M12 11c3.2 0 5.8 2.4 5.8 5.1 0 2-1.5 3.4-3.6 3.4-1.4 0-2.9-.5-4.4 0C7.7 20 6.2 18.1 6.2 16.1 6.2 13.4 8.8 11 12 11Z"/>',
  bird:'<path d="M4 15c5 .5 9-1 11-5l4-3-1 4c1.5 1 2.5 2.5 2.5 4.5C20.5 19 17 21 13 21c-3.5 0-6.5-1.5-8-4l-2 1 1.5-3.5C4 14.8 4 14.9 4 15Z"/><circle cx="15.5" cy="9.5" r=".8"/><path d="M8 15c2.5.5 5-.5 6.5-2.5"/>',
  fish:'<path d="M3 12c3-4.5 7-7 11-7 3 0 5.5 1.5 7 3.5L21 12l-.5 3.5C19 17.5 16.5 19 13.5 19c-4 0-7.5-2.5-10.5-7Z"/><circle cx="16.5" cy="10.5" r=".8"/><path d="M8 8.5c1.5 2 1.5 5 0 7"/>',
  snake:'<path d="M7 20c-2.5 0-4-1.6-4-3.6C3 13.8 5.4 12 8.5 12h6c2.2 0 3.5-1.3 3.5-3.2C18 6.6 16.4 5 14.3 5c-1.6 0-2.8.9-3.3 2.3"/><circle cx="13.5" cy="6.5" r=".7"/><path d="M18.5 4.5 21 3M20 6.5l1.8-.5"/>',
  bug:'<ellipse cx="12" cy="13.5" rx="4.5" ry="6"/><path d="M12 7.5v12M8 10 4.5 7M16 10l3.5-3M7.8 14H3.5M16.2 14h4.3M8.5 18l-3 3M15.5 18l3 3M10 5.5C9 4 7.5 3.5 6 3.5M14 5.5c1-1.5 2.5-2 4-2"/>',
  temple:'<path d="m3 9 9-5.5L21 9z"/><path d="M5 9v9M9.5 9v9M14.5 9v9M19 9v9M3.5 20.5h17M3.5 17.5h17"/>',
  snow:'<path d="M12 3v18M5 7l14 10M19 7L5 17M12 3l-2.5 2.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5"/>',
  lotus:'<path d="M12 20c-3.5 0-6.5-2-8-5.5 2.5-.5 5 0 6.8 1.5C10.3 12.5 11 9 12 6c1 3 1.7 6.5 1.2 10 1.8-1.5 4.3-2 6.8-1.5C18.5 18 15.5 20 12 20Z"/><path d="M5 20.5c4.5 1.2 9.5 1.2 14 0"/>',
  leaf:'<path d="M5 19C5 11 10 5.5 19.5 4.5c.8 9.5-3.7 15-11.5 15"/><path d="M5 19c2-5 5.5-8.5 10-11"/>',

};
const icon = (name, cls = 'icon') =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

const COMPANION_ICONS = { '\u{1F989}':'owl','\u{1F98A}':'fox','\u{1F431}':'cat','\u{1F419}':'octopus','\u{1F525}':'flame','\u{1F409}':'dragon','\u{1F436}':'dog','\u{1F98B}':'butterfly', owl:'owl', fox:'fox', cat:'cat', octopus:'octopus', flame:'flame', dragon:'dragon', dog:'dog', butterfly:'butterfly' };
const companionIcon = (c, cls = 'icon companion-ic') => icon(ICON_PATHS[c?.emoji] ? c.emoji : (COMPANION_ICONS[c?.emoji] || 'owl'), cls);

/* ---------- aparência: tema, cor, fonte, densidade ---------- */
const APPEARANCE_KEY = 'biblibooks-appearance';
const THEME_COLORS = [
  ['azul','Azul Biblibooks','#0284c7'],['roxo','Roxo','#7c3aed'],['verde','Verde','#059669'],
  ['rosa','Rosa','#db2777'],['ambar','Âmbar','#d97706'],['grafite','Grafite','#64748b'],
  ['salvia','Verde Sálvia','#c9e2c2']];
const DEFAULT_APPEARANCE = { theme:'dark', color:'azul', font:'padrao', density:'confortavel' };
let appearance = { ...DEFAULT_APPEARANCE };
try { appearance = { ...DEFAULT_APPEARANCE, ...JSON.parse(localStorage.getItem(APPEARANCE_KEY) || '{}') }; } catch {}
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
function resolvedTheme() {
  return appearance.theme === 'auto' ? (darkQuery.matches ? 'dark' : 'light') : appearance.theme;
}
function applyAppearance() {
  const el = document.documentElement;
  el.dataset.theme = resolvedTheme();
  el.dataset.color = appearance.color;
  el.dataset.font = appearance.font;
  el.dataset.density = appearance.density;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = resolvedTheme() === 'dark' ? '#0a1120'
    : (THEME_COLORS.find(([k]) => k === appearance.color)?.[2] || '#0284c7');
}
async function setAppearance(patch) {
  appearance = { ...appearance, ...patch };
  applyAppearance();
  try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance)); } catch {}
  if (me) { try { await api('/me/prefs', { method:'PUT', body:{ appearance } }); } catch {} }
}
darkQuery.addEventListener?.('change', () => { if (appearance.theme === 'auto') applyAppearance(); });
applyAppearance();
function myPrefs() { try { return JSON.parse(me?.prefs || '{}'); } catch { return {}; } }
function adoptAccountAppearance(user) {
  try {
    const prefs = JSON.parse(user?.prefs || '{}');
    if (prefs.appearance) { appearance = { ...DEFAULT_APPEARANCE, ...prefs.appearance }; applyAppearance();
      localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance)); }
    const savedBg = prefs.pageBg || prefs.kindle?.pageBg;
    if (PAGE_BGS.some(([k]) => k === savedBg)) {
      pageBg = savedBg; applyPageBg();
      try { localStorage.setItem(PAGE_BG_KEY, pageBg); } catch {}
    }
  } catch {}
}
/* ---------- fundo/cor das páginas de leitura ----------
   Um módulo só para os dois modos (livro aberto/folheio e Kindle):
   branco, creme, amarelado (papel envelhecido, o padrão), sépia,
   cinza e escuro. Vale na hora, fica salvo no aparelho e na conta,
   e o texto muda junto para continuar legível em cada fundo. */
const PAGE_BGS = [
  ['branco','Branco','#ffffff'], ['creme','Creme','#faf3e1'],
  ['amarelado','Amarelado','#f6e7bd'], ['sepia','Sépia','#e7d3ac'],
  ['cinza','Cinza','#e8e8e6'], ['escuro','Escuro','#191919']];
const PAGE_BG_KEY = 'bb-page-bg';
let pageBg = 'amarelado';
try {
  const savedBg = localStorage.getItem(PAGE_BG_KEY);
  if (PAGE_BGS.some(([k]) => k === savedBg)) pageBg = savedBg;
} catch {}
function applyPageBg() {
  document.documentElement.dataset.pageBg = pageBg;
  document.querySelectorAll('[data-page-bg-option]').forEach(btn => {
    const on = btn.dataset.pageBgOption === pageBg;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const swatch = PAGE_BGS.find(([k]) => k === pageBg)?.[2] || '#f6e7bd';
  document.querySelectorAll('.page-bg-current-dot')
    .forEach(dot => { dot.style.background = swatch; });
}
async function setPageBg(key) {
  if (!PAGE_BGS.some(([k]) => k === key)) return;
  pageBg = key; applyPageBg();
  try { localStorage.setItem(PAGE_BG_KEY, pageBg); } catch {}
  if (me) {
    me.prefs = JSON.stringify({ ...myPrefs(), pageBg });
    try { await api('/me/prefs', { method:'PUT', body:{ pageBg } }); } catch {}
  }
}
function pageBgSwatchesHtml() {
  return PAGE_BGS.map(([k, label, swatch]) =>
    `<button type="button" class="page-bg-swatch" data-page-bg-option="${k}"
      aria-pressed="false" aria-label="Fundo ${label}" title="Fundo ${label}">
      <span class="page-bg-dot" style="background:${swatch}"></span><span>${label}</span>
    </button>`).join('');
}
function bindPageBgSwatches(root, onPick) {
  root.querySelectorAll('[data-page-bg-option]').forEach(btn => {
    btn.onclick = () => { setPageBg(btn.dataset.pageBgOption); onPick?.(); };
  });
  applyPageBg();
}
applyPageBg();
/* contas recentes neste aparelho (só nome/@usuário, nunca senha) */
const ACCOUNTS_KEY = 'biblibooks-accounts';
function recentAccounts() { try { return JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]'); } catch { return []; } }
const LAST_USER_KEY = 'bb-last-user';
function saveLastUser(user) {
  if (!user || user.offline) return;
  try {
    localStorage.setItem(LAST_USER_KEY, JSON.stringify({
      id: user.id, name: user.name, username: user.username, role: user.role,
      is_admin: user.is_admin, is_chief_admin: user.is_chief_admin || 0,
      is_founder: user.is_founder || 0, is_verified: user.is_verified || 0, prefs: user.prefs, age: user.age,
      avatar_kind: user.avatar_kind || null, avatar_biblo_key: user.avatar_biblo_key || '',
      avatar_biblo_name: user.avatar_biblo_name || '',
      avatar_biblo_rarity: user.avatar_biblo_rarity || '',
      avatar_version: user.avatar_version || 0,
      needs_birthdate: false, offline: true }));
  } catch {}
}
function lastUserSnapshot() {
  try { return JSON.parse(localStorage.getItem(LAST_USER_KEY) || 'null'); } catch { return null; }
}
function rememberAccount(user) {
  if (!user) return;
  saveLastUser(user);
  const list = [{ id:user.id, name:user.name, username:user.username,
      avatar_kind:user.avatar_kind || null, avatar_biblo_key:user.avatar_biblo_key || '',
      avatar_biblo_name:user.avatar_biblo_name || '',
      avatar_biblo_rarity:user.avatar_biblo_rarity || '',
      avatar_version:user.avatar_version || 0 },
    ...recentAccounts().filter(a => a.username !== user.username)].slice(0, 5);
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); } catch {}
}
async function doLogout(switching = false) {
  try { await api('/auth/logout', { method:'POST' }); } catch {}
  try { localStorage.removeItem(LAST_USER_KEY); } catch {}
  me = null; closeProfileMenu(); document.getElementById('birthdateGate')?.remove();
  location.hash = switching ? '#/entrar?trocar=1' : '#/inicio';
  render();
}
function closeProfileMenu() { document.getElementById('profileMenu')?.remove(); }
document.addEventListener('click', e => {
  if (!e.target.closest('.profile-wrap')) closeProfileMenu();
});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const linkify = s => esc(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
function toast(msg) { const t = document.getElementById('toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 3200); }
/* Missões de leitura dos Biblos (v61): quando um capítulo concluído
   completa uma missão, o aviso é discreto, sem interromper a leitura. */
function announceMissionUnlock(r) {
  const unlocked = r?.newly_unlocked || [];
  if (!unlocked.length) return;
  const names = unlocked.map(c => c.name || c.species).join(', ');
  toast(unlocked.length === 1
    ? `Missão cumprida: ${names} desbloqueado. Veja em Meu Amigo Literário.`
    : `Missões cumpridas: ${names} desbloqueados. Veja em Meu Amigo Literário.`);
}
/* ---------- compartilhamento (v59) ----------
   O link compartilhado é a rota bonita /livro/... ou /biblo/... (com
   prévia Open Graph no WhatsApp/redes), nunca a rota hash interna.
   navigator.share quando o aparelho oferece; senão copia o link e
   confirma na tela ("Link copiado"). */
const slugify = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
const bookShareUrl = b => location.origin + '/livro/' + b.id + '-' + slugify(b.title);
const bibloShareUrl = c => location.origin + '/biblo/' + c.catalog_key;
async function shareLink({ title, text, url }) {
  if (navigator.share) {
    try { await navigator.share({ title, text, url }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; /* senão, copia */ }
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copiado');
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    ta.remove();
    toast(ok ? 'Link copiado' : 'Copie o link: ' + url);
  }
}
const shareBtnHtml = (url, title, text, cls = 'btn small secondary') =>
  `<button type="button" class="${cls}" data-share-url="${esc(url)}"
     data-share-title="${esc(title)}" data-share-text="${esc(text)}"
     aria-label="Compartilhar ${esc(title)}">${icon('share', 'icon icon-sm')} Compartilhar</button>`;
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-share-url]');
  if (!btn) return;
  shareLink({ title: btn.dataset.shareTitle, text: btn.dataset.shareText,
              url: btn.dataset.shareUrl });
});
/* Aprovar/recusar da fila (v68): delegação no documento, NÃO onclick
   no botão. Antes os botões eram ligados e depois o painel fazia
   app.innerHTML += ... para acrescentar as filas extras — isso
   reconstrói o DOM e apagava os cliques, deixando Aprovar/Recusar
   mortos sem nenhum erro na tela. Delegação sobrevive a qualquer
   reconstrução da tela. */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-mod-decide]');
  if (!b || b.disabled) return;
  const [kind, id, decision] = b.dataset.modDecide.split(':');
  const item = b.closest('.mod-item');
  const buttons = item ? item.querySelectorAll('[data-mod-decide]') : [b];
  buttons.forEach(x => { x.disabled = true; });
  try {
    const r = await api('/admin/moderation', { method: 'POST',
      body: { kind, id: +id, decision } });
    setBadges(undefined, undefined, r.pending);
    toast(decision === 'aprovado' ? 'Aprovado e publicado!' : 'Recusado. O autor foi avisado.');
    if (item) item.remove();
    if (!document.querySelector('.mod-item')) render();
  } catch (err) {
    toast('Não deu para ' + (decision === 'aprovado' ? 'aprovar' : 'recusar') + ': ' + err.message);
    buttons.forEach(x => { x.disabled = false; });
  }
});
/* Aprovar tudo (v69): confirma com a quantidade, aprova a fila
   inteira no servidor e mostra o resultado sem mentir o estado. */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-mod-approve-all]');
  if (!b || b.disabled) return;
  const n = +b.dataset.modApproveAll || 0;
  if (!n) return;
  if (!confirm(`Aprovar ${n} ${n === 1 ? 'requisição' : 'requisições'} de uma vez? Tudo entra no ar para os leitores.`)) return;
  b.disabled = true; const old = b.innerHTML; b.textContent = 'Aprovando…';
  try {
    const r = await api('/admin/moderation/approve-all', { method: 'POST', body: {} });
    setBadges(undefined, undefined, r.pending);
    toast(r.failed
      ? `${r.approved} aprovadas. ${r.failed} não deu para aprovar e continuam na fila.`
      : `${r.approved} ${r.approved === 1 ? 'requisição aprovada' : 'requisições aprovadas'}! Fila limpa.`);
    render();
  } catch (err) {
    toast('Não deu para aprovar tudo: ' + err.message);
    b.disabled = false; b.innerHTML = old;
  }
});
/* Cache curto no aparelho (v66): trocar de tela e voltar não espera o
   servidor de novo. 45s, só leitura, fora chat/notificações/sessão/admin;
   qualquer escrita limpa (menos ações pequenas que não mudam listas). */
const apiCache = new Map(), apiInflight = new Map();
const API_NO_CACHE = /^\/(notifications|conversations|me|admin|push|clubs)\b|after_id|\/messages|\/leitura\//;
const API_KEEP_CACHE = /\/(like|follow|read|posicao|prefs|react)/;
async function api(path, opts = {}) {
  const method = opts.method || 'GET';
  if (method === 'GET' && !API_NO_CACHE.test(path)) {
    const hit = apiCache.get(path);
    if (hit && Date.now() - hit.at < 45000)
      return JSON.parse(JSON.stringify(hit.data));
    if (apiInflight.has(path)) return apiInflight.get(path);
    const promise = apiFetch(path, opts).then(data => {
      apiCache.set(path, { at: Date.now(), data });
      return JSON.parse(JSON.stringify(data));
    }).finally(() => apiInflight.delete(path));
    apiInflight.set(path, promise);
    return promise;
  }
  if (method !== 'GET' && !API_KEEP_CACHE.test(path)) apiCache.clear();
  return apiFetch(path, opts);
}
async function apiFetch(path, opts = {}) {
  const method = opts.method || 'GET';
  // sem internet, livro baixado responde direto do aparelho
  if (method === 'GET' && !navigator.onLine) {
    const off = await offlineApi(path).catch(() => null);
    if (off) return off;
  }
  let res;
  try {
    res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined });
  } catch (e) {
    if (method === 'GET') {
      const off = await offlineApi(path).catch(() => null);
      if (off) return off;
    }
    const err = new Error('Sem conexão com o Biblibooks agora. Confira sua internet e tente de novo.');
    err.network = true;
    throw err;
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Algo deu errado. Tente de novo.');
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ============================================================
   PWA + leitura offline (assets v57, mantido na v63)
   - Instalável (manifest + convite discreto, dispensável)
   - Service worker network-first: versão nova chega sozinha,
     com aviso discreto para atualizar; nunca prende em versão velha
   - Livros em domínio público baixados pelo usuário ficam no
     IndexedDB deste aparelho e abrem sem internet nos dois modos
   - "Continuar lendo" retoma na posição salva (conta + aparelho)
     no modo que a pessoa usa (folheio ou Kindle)
   ============================================================ */
const APP_VERSION = 'v85';
window.__BB_VERSION = APP_VERSION;
const READER_MODE_KEY = 'bb-reader-mode';
function readerModePref() {
  const fromAccount = myPrefs().readerMode;
  if (fromAccount === 'kindle' || fromAccount === 'folheio') return fromAccount;
  try {
    const local = localStorage.getItem(READER_MODE_KEY);
    if (local === 'kindle' || local === 'folheio') return local;
  } catch {}
  return 'folheio';
}
function setReaderMode(mode) {
  if (mode !== 'kindle' && mode !== 'folheio') return;
  try { localStorage.setItem(READER_MODE_KEY, mode); } catch {}
  if (me && !me.offline && myPrefs().readerMode !== mode) {
    me.prefs = JSON.stringify({ ...myPrefs(), readerMode: mode });
    api('/me/prefs', { method: 'PUT', body: { readerMode: mode } }).catch(() => {});
  }
}
const readerModeLabel = mode => mode === 'kindle' ? 'modo Kindle' : 'folheio';
function openReaderInMode(b, mode) {
  if (mode === 'kindle') openKindleReader(b);
  else openBookReader(b, { startAtSaved: true });
}

/* ---------- IndexedDB: livros baixados neste aparelho ---------- */
let bbIdbPromise = null;
function bbIdb() {
  if (!window.indexedDB) return Promise.reject(new Error('Este navegador não guarda livros offline.'));
  if (!bbIdbPromise) bbIdbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open('biblibooks-offline', 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('books'))
        db.createObjectStore('books', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('chapters')) {
        const st = db.createObjectStore('chapters', { keyPath: ['bookId', 'idx'] });
        st.createIndex('bookId', 'bookId');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { bbIdbPromise = null; reject(req.error); };
  });
  return bbIdbPromise;
}
async function idbGet(store, key) {
  const db = await bbIdb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}
async function idbGetAll(store) {
  const db = await bbIdb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(store, 'readonly').objectStore(store).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
async function idbPut(store, value) {
  const db = await bbIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Não foi possível guardar no aparelho.'));
  });
}
async function idbDelete(store, key) {
  const db = await bbIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
async function idbChapterKeys(bookId) {
  const db = await bbIdb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('chapters', 'readonly')
      .objectStore('chapters').index('bookId').getAllKeys(bookId);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}
const offlineBookRecord = id => idbGet('books', +id).catch(() => null);
async function offlineBooks() {
  const all = await idbGetAll('books').catch(() => []);
  return all.filter(b => b && b.complete)
    .sort((a, b) => String(b.downloadedAt || '').localeCompare(String(a.downloadedAt || '')));
}
const fmtMB = bytes => {
  const mb = (bytes || 0) / 1000000;
  return mb < 0.1 ? 'menos de 0,1 MB' : '≈ ' + mb.toFixed(1).replace('.', ',') + ' MB';
};
const bookRegistry = new Map(); // id -> objeto do livro (para botões offline/continuar)
function registerBook(b) { if (b && b.id != null) bookRegistry.set(+b.id, b); return b; }

const downloadingBooks = new Map(); // id -> {done,total}
async function downloadBookOffline(b) {
  if (downloadingBooks.has(+b.id)) return;
  registerBook(b);
  const state = { done: 0, total: 0 };
  downloadingBooks.set(+b.id, state);
  refreshOfflineUi(b.id);
  try {
    const meta = await api(`/books/${b.id}/leitura`);
    if (!meta.available || !meta.chapters?.length)
      throw new Error('O texto completo deste livro não está disponível para baixar.');
    state.total = meta.chapters.length;
    const record = {
      id: +b.id, title: b.title, author: b.author, cover_url: b.cover_url || '',
      year: b.year || '', pages: b.pages || '', genre: b.genre || '',
      synopsis: b.synopsis || '', isbn: b.isbn || '', publisher: b.publisher || '',
      age_rating: b.age_rating || 'Livre', public_domain: true,
      text_lang: b.text_lang || meta.lang || '', text_lang_label: b.text_lang_label || meta.lang_label || '',
      meta: { available: true, lang: meta.lang, lang_label: meta.lang_label,
        source_label: meta.source_label, source_url: meta.source_url, note: meta.note,
        chapters: meta.chapters },
      chapterCount: meta.chapters.length,
      bytes: meta.chapters.reduce((s, c) => s + (c.chars || 0), 0),
      downloadedAt: new Date().toISOString(), complete: false,
    };
    await idbPut('books', record);
    // baixa capítulo a capítulo (mesma API da leitura), 4 por vez
    let next = 0, bytes = 0;
    const worker = async () => {
      while (next < meta.chapters.length) {
        const ch = meta.chapters[next++];
        const { chapter } = await api(`/books/${b.id}/leitura/${ch.idx}`);
        bytes += JSON.stringify(chapter.paragraphs).length;
        await idbPut('chapters', { bookId: +b.id, idx: chapter.idx,
          title: chapter.title, page_count: chapter.page_count,
          paragraphs: chapter.paragraphs });
        state.done++;
        refreshOfflineUi(b.id);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    // capa guardada junto (melhor esforço), para aparecer offline
    if (b.cover_url && window.caches) {
      try {
        const cache = await caches.open('biblibooks-covers');
        try { await cache.add(new Request(b.cover_url, { mode: 'cors' })); }
        catch { await cache.add(new Request(b.cover_url, { mode: 'no-cors' })); }
      } catch {}
    }
    record.bytes = bytes || record.bytes;
    record.complete = true;
    record.downloadedAt = new Date().toISOString();
    await idbPut('books', record);
    try { await navigator.storage?.persist?.(); } catch {}
    toast(`“${b.title}” baixado. Agora dá para ler sem internet neste aparelho.`);
  } catch (err) {
    // download incompleto não fica fingindo que está pronto
    await removeDownloadOffline(b.id, true).catch(() => {});
    toast(err.message || 'Não foi possível baixar o livro agora.');
  } finally {
    downloadingBooks.delete(+b.id);
    refreshOfflineUi(b.id);
    document.dispatchEvent(new CustomEvent('bb-downloads-changed'));
  }
}
async function removeDownloadOffline(id, silent = false) {
  const record = await offlineBookRecord(id);
  const keys = await idbChapterKeys(+id).catch(() => []);
  for (const key of keys) await idbDelete('chapters', key);
  await idbDelete('books', +id);
  if (record?.cover_url && window.caches) {
    try { (await caches.open('biblibooks-covers')).delete(record.cover_url); } catch {}
  }
  if (!silent) {
    toast('Download removido deste aparelho.');
    refreshOfflineUi(id);
    document.dispatchEvent(new CustomEvent('bb-downloads-changed'));
  }
}

/* Sem rede, a leitura responde do aparelho: mesma forma das respostas
   da API, então folheio e Kindle funcionam offline sem mudar nada. */
async function offlineApi(path) {
  let m = path.match(/^\/books\/(\d+)\/leitura(?:\/(\d+))?$/);
  if (m) {
    const record = await offlineBookRecord(m[1]);
    if (!record || !record.complete) return null;
    if (m[2] === undefined) {
      let position = null;
      try { position = JSON.parse(localStorage.getItem('bb-pos-' + m[1]) || 'null'); } catch {}
      return { ...record.meta, position };
    }
    const chapter = await idbGet('chapters', [+m[1], +m[2]]).catch(() => null);
    if (!chapter) return null;
    return { chapter: { idx: chapter.idx, title: chapter.title,
      page_count: chapter.page_count, paragraphs: chapter.paragraphs } };
  }
  m = path.match(/^\/books\/(\d+)\/folhear$/);
  if (m) {
    const record = await offlineBookRecord(m[1]);
    if (!record || !record.complete) return null;
    return { book: record, editions: [], quotes: [], reviews: [],
      otherBooks: [], myDiary: [], myLibrary: null };
  }
  m = path.match(/^\/books\/(\d+)$/);
  if (m) {
    const record = await offlineBookRecord(m[1]);
    if (!record || !record.complete) return null;
    return { book: record, reviews: [], similar: [] };
  }
  return null;
}

/* ---------- caixa "Baixar para ler offline" ---------- */
function offlineBoxHtml(b, peek = false) {
  registerBook(b);
  return `<div class="offline-box" data-offline-box="${b.id}" ${peek ? 'data-offline-peek="1"' : ''}>
    <span class="muted small">Verificando o download neste aparelho…</span></div>`;
}
async function renderOfflineBox(el) {
  const id = +el.dataset.offlineBox;
  const b = bookRegistry.get(id) || { id };
  const state = downloadingBooks.get(id);
  if (state) {
    const pct = state.total ? Math.round(state.done / state.total * 100) : 0;
    el.innerHTML = `<div class="offline-progress" role="progressbar" aria-valuenow="${pct}"
        aria-valuemin="0" aria-valuemax="100" aria-label="Baixando o livro">
        <i style="width:${pct}%"></i></div>
      <span class="small">Baixando para ler offline… ${state.total
        ? `${state.done} de ${state.total} capítulos (${pct}%)` : 'preparando…'}</span>`;
    return;
  }
  const record = await offlineBookRecord(id);
  if (!document.body.contains(el)) return;
  if (record && record.complete) {
    el.innerHTML = `<span class="offline-done">${icon('check', 'icon icon-sm')}
        Baixado neste aparelho · ${fmtMB(record.bytes)} · ${record.chapterCount} capítulos</span>
      <button type="button" class="btn small secondary" data-offline-remove="${id}">
        ${icon('trash', 'icon icon-sm')} Remover download</button>`;
    return;
  }
  el.innerHTML = `<button type="button" class="btn small secondary" data-offline-download="${id}">
      ${icon('download', 'icon icon-sm')} Baixar para ler offline</button>
    <span class="muted small" data-offline-size>Fica só neste aparelho, sem gastar nada.</span>`;
  // na página do livro, mostra o tamanho aproximado antes de baixar
  if (el.dataset.offlinePeek && navigator.onLine) {
    try {
      const meta = await api(`/books/${id}/leitura`);
      const chars = (meta.chapters || []).reduce((s, c) => s + (c.chars || 0), 0);
      const sizeEl = el.querySelector('[data-offline-size]');
      if (sizeEl && chars) sizeEl.textContent =
        `${meta.chapters.length} capítulos · ${fmtMB(chars)} · fica só neste aparelho.`;
    } catch {}
  }
}
function refreshOfflineUi(id) {
  document.querySelectorAll(`[data-offline-box="${id}"]`)
    .forEach(el => renderOfflineBox(el));
}
function bindOfflineBoxes(root = document) {
  root.querySelectorAll('[data-offline-box]').forEach(el => renderOfflineBox(el));
}
document.addEventListener('click', async e => {
  const dl = e.target.closest('[data-offline-download]');
  if (dl) {
    const b = bookRegistry.get(+dl.dataset.offlineDownload);
    if (b) downloadBookOffline(b);
    return;
  }
  const rm = e.target.closest('[data-offline-remove]');
  if (rm) {
    const record = await offlineBookRecord(rm.dataset.offlineRemove);
    if (confirm(`Remover o download de “${record?.title || 'este livro'}” deste aparelho? Você pode baixar de novo quando quiser.`))
      removeDownloadOffline(rm.dataset.offlineRemove);
  }
});

/* ---------- continuar lendo (um toque retoma onde parou) ---------- */
function localReadingPos(id) {
  try { return JSON.parse(localStorage.getItem('bb-pos-' + id) || 'null'); } catch { return null; }
}
function continueProgress(b) {
  // posição da conta (servidor) ou, sem ela, a deste aparelho
  let chapter = b.pos_chapter, page = b.pos_page;
  let total = +b.text_total_pages || 0, before = +b.text_pages_before || 0;
  let chapterTitle = b.pos_chapter_title || '';
  if (chapter == null) {
    const local = localReadingPos(b.id);
    if (local && (local.chapter > 0 || local.page > 0)) {
      chapter = local.chapter; page = local.page;
      const chapters = b.meta?.chapters || [];
      if (chapters.length) {
        total = chapters.reduce((s, c) => s + (c.page_count || 0), 0);
        before = chapters.slice(0, chapter).reduce((s, c) => s + (c.page_count || 0), 0);
        chapterTitle = chapters[chapter]?.title || '';
      }
    }
  }
  if (chapter == null || !total) return null;
  const pageNow = Math.min(total, before + (page || 0) + 1);
  const pct = Math.min(100, Math.max(0, Math.round((before + (page || 0)) / total * 100)));
  return { chapter, page: page || 0, pageNow, total, pct, chapterTitle };
}
function continueCardHtml(b, big = false) {
  registerBook(b);
  const prog = b.public_domain ? continueProgress(b) : null;
  const mode = readerModePref();
  const other = mode === 'kindle' ? 'folheio' : 'kindle';
  const mainLabel = !b.public_domain ? 'Ver o livro'
    : prog ? `Continuar no ${readerModeLabel(mode)}` : `Ler agora no ${readerModeLabel(mode)}`;
  return `<article class="card continue-card${big ? ' continue-big' : ''}">
    <a class="continue-cover" href="#/livro/${b.id}" aria-label="Página de ${esc(b.title)}">${coverImg(b)}</a>
    <div class="continue-body">
      <h3><a href="#/livro/${b.id}">${esc(b.title)}</a></h3>
      <div class="muted small">${esc(b.author)}${b.public_domain ? ' · domínio público' : ''}</div>
      ${prog ? `<div class="continue-meta small">${prog.chapterTitle ? esc(prog.chapterTitle) + ' · ' : ''}Página ${prog.pageNow} de ${prog.total} · ${prog.pct}% lido</div>
        <div class="continue-bar" role="progressbar" aria-valuenow="${prog.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso de leitura"><i style="width:${prog.pct}%"></i></div>`
        : b.public_domain ? '<div class="continue-meta small">Texto completo para ler aqui dentro.</div>'
        : '<div class="continue-meta small">Você está lendo este livro.</div>'}
      <div class="continue-actions">
        ${b.public_domain
          ? `<button type="button" class="btn${big ? '' : ' small'}" data-continue-book="${b.id}" data-continue-mode="${mode}">${icon('play', 'icon icon-sm')} ${mainLabel}</button>
             <button type="button" class="btn small secondary" data-continue-book="${b.id}" data-continue-mode="${other}">${readerModeLabel(other)}</button>`
          : `<a class="btn small" href="#/livro/${b.id}">${icon('book', 'icon icon-sm')} ${mainLabel}</a>`}
      </div>
    </div></article>`;
}
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-continue-book]');
  if (!btn) return;
  const b = bookRegistry.get(+btn.dataset.continueBook);
  if (b) openReaderInMode(b, btn.dataset.continueMode || readerModePref());
});
function downloadedRowHtml(record) {
  registerBook(record);
  const prog = continueProgress(record);
  const mode = readerModePref();
  return `<article class="card continue-card">
    <a class="continue-cover" href="#/livro/${record.id}" aria-label="Página de ${esc(record.title)}">${coverImg(record)}</a>
    <div class="continue-body">
      <h3><a href="#/livro/${record.id}">${esc(record.title)}</a></h3>
      <div class="muted small">${esc(record.author)} · ${fmtMB(record.bytes)} neste aparelho</div>
      ${prog ? `<div class="continue-meta small">Página ${prog.pageNow} de ${prog.total} · ${prog.pct}% lido</div>
        <div class="continue-bar" role="progressbar" aria-valuenow="${prog.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso de leitura"><i style="width:${prog.pct}%"></i></div>` : ''}
      <div class="continue-actions">
        <button type="button" class="btn small" data-continue-book="${record.id}" data-continue-mode="${mode}">${icon('play', 'icon icon-sm')} Ler${navigator.onLine ? '' : ' offline'}</button>
        <button type="button" class="btn small secondary" data-offline-remove="${record.id}">${icon('trash', 'icon icon-sm')} Remover</button>
      </div>
    </div></article>`;
}

/* ---------- instalar o aplicativo (convite discreto) ---------- */
let deferredInstallPrompt = null;
const INSTALL_DISMISSED_KEY = 'bb-install-dismissed';
const INSTALL_DONE_KEY = 'bb-install-done';
const isStandaloneApp = () =>
  matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
const isIosDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installDismissedRecently() {
  try {
    if (localStorage.getItem(INSTALL_DONE_KEY)) return true;
    const at = +localStorage.getItem(INSTALL_DISMISSED_KEY) || 0;
    return at && Date.now() - at < 45 * 24 * 3600 * 1000;
  } catch { return false; }
}
function dismissInstallBanner() {
  try { localStorage.setItem(INSTALL_DISMISSED_KEY, String(Date.now())); } catch {}
  document.getElementById('installBanner')?.remove();
}
async function promptInstall() {
  if (isStandaloneApp()) { toast('O Biblibooks já está instalado neste aparelho.'); return true; }
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice.catch(() => null);
    deferredInstallPrompt = null;
    document.getElementById('installBanner')?.remove();
    if (choice?.outcome === 'accepted') {
      try { localStorage.setItem(INSTALL_DONE_KEY, '1'); } catch {}
      return true;
    }
    dismissInstallBanner();
    return false;
  }
  if (isIosDevice()) {
    toast('No iPhone/iPad: toque em Compartilhar e depois em “Adicionar à Tela de Início”.');
    return false;
  }
  toast('Para instalar: abra o menu do navegador e toque em “Instalar aplicativo” ou “Adicionar à tela inicial”.');
  return false;
}
function maybeShowInstallBanner() {
  if (isStandaloneApp() || installDismissedRecently()) return;
  if (!deferredInstallPrompt && !isIosDevice()) return;
  if (document.getElementById('installBanner')) return;
  if (document.querySelector('.reader-overlay, .kindle-overlay, .book360-overlay')) {
    setTimeout(maybeShowInstallBanner, 15000);
    return;
  }
  const ios = !deferredInstallPrompt && isIosDevice();
  document.body.insertAdjacentHTML('beforeend', `
  <div class="pwa-banner" id="installBanner" role="region" aria-label="Instalar o Biblibooks">
    <img class="pwa-banner-logo" src="/icons/icon-192.png" alt="">
    <div class="pwa-banner-text"><strong>Instalar o Biblibooks</strong>
      <span>${ios
        ? 'Toque em Compartilhar e depois em “Adicionar à Tela de Início” para abrir como aplicativo e ler offline.'
        : 'Abra como aplicativo, direto da tela inicial, e leia seus livros baixados sem internet.'}</span></div>
    ${ios ? '' : `<button type="button" class="btn small" id="installBannerBtn">${icon('download', 'icon icon-sm')} Instalar</button>`}
    <button type="button" class="pwa-banner-close" id="installBannerClose" aria-label="Agora não">✕</button>
  </div>`);
  document.getElementById('installBannerClose').onclick = dismissInstallBanner;
  const btn = document.getElementById('installBannerBtn');
  if (btn) btn.onclick = promptInstall;
}
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  setTimeout(maybeShowInstallBanner, 2500);
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  try { localStorage.setItem(INSTALL_DONE_KEY, '1'); } catch {}
  document.getElementById('installBanner')?.remove();
  toast('Biblibooks instalado. Boa leitura!');
});

/* ---------- service worker: atualização sem prender em versão velha ---------- */
function showUpdateBanner() {
  if (document.getElementById('updateBanner')) return;
  document.body.insertAdjacentHTML('beforeend', `
  <div class="pwa-banner pwa-banner-update" id="updateBanner" role="region" aria-label="Nova versão do Biblibooks">
    <img class="pwa-banner-logo" src="/icons/icon-192.png" alt="">
    <div class="pwa-banner-text"><strong>Nova versão disponível</strong>
      <span>Toque para atualizar o Biblibooks. Sua leitura e seus downloads ficam como estão.</span></div>
    <button type="button" class="btn small" id="updateBannerBtn">${icon('repost', 'icon icon-sm')} Atualizar</button>
    <button type="button" class="pwa-banner-close" id="updateBannerClose" aria-label="Depois">✕</button>
  </div>`);
  document.getElementById('updateBannerBtn').onclick = () => location.reload();
  document.getElementById('updateBannerClose').onclick = () =>
    document.getElementById('updateBanner')?.remove();
}
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:'
      && !['localhost', '127.0.0.1'].includes(location.hostname)) return;
  navigator.serviceWorker.register('/sw.js').then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60 * 1000);
    reg.addEventListener('updatefound', () => {
      const fresh = reg.installing;
      if (!fresh) return;
      fresh.addEventListener('statechange', () => {
        // só avisa se já havia uma versão rodando (não na 1ª instalação)
        if (fresh.state === 'installed' && navigator.serviceWorker.controller)
          showUpdateBanner();
      });
    });
  }).catch(() => { /* sem SW o site segue normal, só sem offline */ });
}

/* ---------- conexão: sincroniza posições lidas offline ---------- */
async function syncReadingPositions() {
  if (!me || me.offline) return;
  const jobs = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      const m = key && key.match(/^bb-pos-(\d+)$/);
      if (!m) continue;
      const pos = JSON.parse(localStorage.getItem(key) || 'null');
      if (pos) jobs.push(api(`/books/${m[1]}/leitura/posicao`,
        { method: 'PUT', body: { chapter: pos.chapter || 0, page: pos.page || 0 } })
        .then(announceMissionUnlock).catch(() => {}));
    }
  } catch {}
  await Promise.all(jobs);
}
window.addEventListener('online', async () => {
  toast('Conexão de volta.');
  if (me?.offline) {
    try {
      const { user } = await api('/me');
      if (user) { me = user; rememberAccount(me); adoptAccountAppearance(me); render(); }
    } catch {}
  }
  syncReadingPositions();
});
window.addEventListener('offline', () => {
  toast('Sem conexão. Seus livros baixados continuam disponíveis para ler.');
});

/* Data de nascimento obrigatória (define as restrições por faixa etária) */
function birthdateError(value) {
  const s = String(value || '').trim();
  if (!s) return 'Informe sua data de nascimento. Ela é obrigatória para aplicar as restrições por faixa etária.';
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return 'Data de nascimento inválida. Use o formato dia/mês/ano.';
  const y = +m[1], mo = +m[2], d = +m[3], b = new Date(y, mo - 1, d);
  if (b.getFullYear() !== y || b.getMonth() !== mo - 1 || b.getDate() !== d)
    return 'Data de nascimento inválida. Confira o dia, o mês e o ano.';
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (b > today) return 'A data de nascimento não pode estar no futuro.';
  let age = today.getFullYear() - y;
  if (today < new Date(today.getFullYear(), mo - 1, d)) age--;
  if (age < 5 || age > 120) return 'Confira sua data de nascimento: a idade precisa estar entre 5 e 120 anos.';
  return '';
}
function birthdateLimits() {
  const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  return { min: fmt(new Date(now.getFullYear() - 120, now.getMonth(), now.getDate())),
           max: fmt(new Date(now.getFullYear() - 5, now.getMonth(), now.getDate())) };
}
function checkBirthdateInput(input) {
  const err = birthdateError(input.value);
  input.setCustomValidity(err);
  if (err) { input.reportValidity(); input.focus(); }
  return !err;
}
function needsBirthdate() { return !!me && !me.offline && (me.needs_birthdate || !!birthdateError(me.birthdate)); }
function showBirthdateGate() {
  if (!needsBirthdate() || document.getElementById('birthdateGate')) return;
  const lim = birthdateLimits();
  document.body.insertAdjacentHTML('beforeend', `<div class="birthdate-overlay" id="birthdateGate" role="dialog" aria-modal="true" aria-labelledby="birthdateGateTitle">
    <div class="card birthdate-card">
      <img class="logo-img auth-logo" alt="Logo do Biblibooks">
      <h2 id="birthdateGateTitle">Complete sua data de nascimento</h2>
      <p class="muted">Sua conta foi criada antes dessa informação ser obrigatória. Ela define as restrições por faixa etária do Biblibooks, então precisamos dela para você continuar.</p>
      <form id="birthdateGateForm">
        <div class="field"><label>Data de nascimento*</label>
          <input name="birthdate" type="date" required min="${lim.min}" max="${lim.max}" autocomplete="bday"></div>
        <button class="btn">Salvar e continuar</button>
      </form>
      <button type="button" class="btn secondary" id="birthdateGateLogout" style="margin-top:.7rem">Sair / trocar de conta</button>
    </div></div>`);
  const gate = document.getElementById('birthdateGate');
  gate.querySelector('input').focus({ preventScroll: true });
  document.getElementById('birthdateGateLogout').onclick = async () => { gate.remove(); await doLogout(true); };
  document.getElementById('birthdateGateForm').onsubmit = async e => {
    e.preventDefault();
    const input = e.target.birthdate;
    if (!checkBirthdateInput(input)) return;
    try {
      const { user } = await api('/me', { method: 'PUT', body: { birthdate: input.value } });
      me = user; gate.remove(); toast('Data de nascimento salva. Boa leitura!');
      render();
    } catch (err) { toast(err.message); }
  };
}
const initials = name => esc(String(name || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase());
/* Foto de perfil (v62): componente único de avatar. Sem foto (ou se a
   imagem falhar) caem as iniciais; upload vem de /api/avatar/<id>?v=…;
   Biblo usa a foto recortada do mascote sobre fundo/anel da raridade. */
const rarityClassOf = r => ({ 'comum':'comum', 'raro':'raro', 'épico':'epico', 'lendário':'lendario' }[r] || 'comum');
function avatarHtml(person, size, opts = {}) {
  const p = person || {};
  const id = p.user_id ?? p.id;
  const style = size ? ` style="width:${size}px;height:${size}px;font-size:${Math.max(10, Math.round(size * .34))}px"` : '';
  const label = p.avatar_kind === 'biblo' && p.avatar_biblo_name
    ? `Foto de perfil de ${p.name || ''}: Biblo ${p.avatar_biblo_name}` : `Foto de perfil de ${p.name || ''}`;
  let img = '', cls = 'avatar';
  if (p.avatar_kind === 'biblo' && p.avatar_biblo_key) {
    cls += ' avatar-biblo avatar-rarity-' + rarityClassOf(p.avatar_biblo_rarity);
    img = `<img src="/api/biblos/photo/${esc(p.avatar_biblo_key)}/0?v=67" alt="" loading="lazy" onerror="this.remove()">`;
  } else if (p.avatar_kind === 'upload' && id) {
    cls += ' avatar-photo';
    img = `<img src="/api/avatar/${id}?v=${p.avatar_version || 1}" alt="" loading="lazy" onerror="this.remove()">`;
  }
  const inner = `<span class="${cls}"${style} role="img" aria-label="${esc(label)}"><span class="avatar-initials" aria-hidden="true">${initials(p.name)}</span>${img}</span>`;
  /* Tocar na foto abre o perfil (v65) — menos onde já está dentro de
     botão/link (opts.link === false) ou quando não é uma pessoa. */
  if (opts.link !== false && id && p.username)
    return `<a class="avatar-link" href="#/perfil/${id}" aria-label="Ver perfil de ${esc(p.name || '')}">${inner}</a>`;
  return inner;
}
const personId = p => p?.user_id ?? p?.id;
function userLink(person, label) {
  const id = personId(person);
  const text = esc(label ?? person?.name ?? '');
  return id && person?.username
    ? `<a class="user-link" href="#/perfil/${id}">${text}</a>` : text;
}
const pendingBadge = item => (item?.mod_status === 'pendente' || item?.status === 'pendente'
  || item?.review_status === 'pendente')
  ? ` <span class="badge gold pending-badge">${icon('clock','icon icon-sm')} Aguardando aprovação</span>` : '';
const adminBadge = u => u?.is_chief_admin
  ? ` <span class="badge gold">${icon('shield','icon icon-sm')} Admin-chefe</span>`
  : u?.is_admin
    ? ` <span class="badge gold">${icon('shield','icon icon-sm')} Admin</span>` : '';
/* ---------- selos de perfil (v74) ----------
   Referência enviada por Kauan: seis selos circulares coloridos
   com brilho ao lado do nome (exceção pedida à regra de ícones
   monocromáticos, só nos selos). Ordem: Fundador, Verificado,
   selo do tipo de perfil. Tocar abre a explicação do selo. */
const PROFILE_BADGES = {
  fundador: { name: 'Fundador', cls: 'fundador',
    desc: 'Reconhecimento máximo. Exclusividade, origem e história da plataforma.',
    origin: 'Selo permanente para quem já estava no Biblibooks na chegada dos selos.',
    svg: '<path d="M4 18h16M4.5 18 3.6 8.8 8.4 12 12 5.6 15.6 12l4.8-3.2L19.5 18Z"/><circle cx="3.6" cy="7" r="1.15"/><circle cx="12" cy="4.4" r="1.15"/><circle cx="20.4" cy="7" r="1.15"/><path d="M5 21h14"/>' },
  verificado: { name: 'Perfil Verificado', cls: 'verificado',
    desc: 'Autenticidade e credibilidade do perfil.',
    origin: 'Selo concedido pela equipe do Biblibooks.',
    svg: '<path d="M12 3.2 19 5.8v5.4c0 4.7-2.9 7.9-7 9.8-4.1-1.9-7-5.1-7-9.8V5.8Z"/><path d="m8.7 11.8 2.3 2.3 4.4-4.7"/>' },
  oficial: { name: 'Perfil Oficial', cls: 'oficial',
    desc: 'Representação institucional de empresas, editoras e organizações.',
    origin: 'De acordo com o tipo de perfil: editora.',
    svg: '<path d="M12 3.4 3.2 8h17.6Z"/><path d="M5.2 21h13.6M6.4 17.8h11.2M7 17.8v-6.4M10.3 17.8v-6.4M13.7 17.8v-6.4M17 17.8v-6.4M4.6 11.4h14.8"/>' },
  autor: { name: 'Autor', cls: 'autor',
    desc: 'Identidade profissional e literária.',
    origin: 'De acordo com o tipo de perfil: autor.',
    svg: '<path d="M12 6.2C10 4.7 7 4.2 4 4.2v13.6c3 0 6 .5 8 2 2-1.5 5-2 8-2V4.2c-3 0-6 .5-8 2Z"/><path d="M12 6.2v13.6"/>' },
  influenciador: { name: 'Influenciador Literário', cls: 'influenciador',
    desc: 'Criadores de conteúdo e divulgação literária.',
    origin: 'De acordo com o tipo de perfil: influenciador.',
    svg: '<path d="M4 10.2v3.6h2.8L16 19V5L6.8 10.2Z"/><path d="M6.8 13.8V18a1.8 1.8 0 0 0 3.6 0v-2.2M18.6 9.2a4.2 4.2 0 0 1 0 5.6"/>' },
  parceiro: { name: 'Parceiro Oficial', cls: 'parceiro',
    desc: 'Parcerias comerciais, institucionais e colaborações.',
    origin: 'De acordo com o tipo de perfil: parceiro.',
    svg: '<path d="M2.8 9.2 7 5.4l5 3.8 5-3.8 4.2 3.8-3.6 4.8-2.2-2-2 2.7a2 2 0 0 1-3 0l-.4-.5-.4.5a2 2 0 0 1-3 0L2.8 9.2Z"/><path d="m8.6 13.2 2.2 2.2M11.8 12.4l2 2"/>' },
};
const ROLE_BADGE = { editora: 'oficial', autor: 'autor',
  influenciador: 'influenciador', parceiro: 'parceiro' };
const ROLE_LABEL = { leitor: 'Leitor(a)', autor: 'Autor(a)', editora: 'Editora',
  influenciador: 'Influenciador(a)', parceiro: 'Parceiro(a)' };
const roleLabel = r => ROLE_LABEL[r] || r || 'leitor';
function profileBadgeKeys(person) {
  if (!person) return [];
  const keys = [];
  if (person.is_founder) keys.push('fundador');
  if (person.is_verified) keys.push('verificado');
  if (ROLE_BADGE[person.role]) keys.push(ROLE_BADGE[person.role]);
  return keys;
}
const profileBadgeIcon = key => {
  const b = PROFILE_BADGES[key];
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b.svg}</svg>`;
};
function profileBadgesHtml(person, opts = {}) {
  const keys = opts.keys || profileBadgeKeys(person);
  if (!keys.length) return '';
  const size = opts.size || 'sm';
  const interactive = opts.interactive !== false;
  return `<span class="profile-badges profile-badges-${size}">` + keys.map(key => {
    const b = PROFILE_BADGES[key];
    const inner = profileBadgeIcon(key);
    return interactive
      ? `<button type="button" class="profile-badge profile-badge-${b.cls}" data-profile-badge="${key}"
          aria-label="Selo ${b.name}. Toque para saber o que é." title="Selo ${b.name}">${inner}</button>`
      : `<span class="profile-badge profile-badge-${b.cls}" title="Selo ${b.name}"
          aria-label="Selo ${b.name}">${inner}</span>`;
  }).join('') + '</span>';
}
let badgeReturnFocus = null;
function closeProfileBadge() {
  document.getElementById('profileBadgeOverlay')?.remove();
  document.removeEventListener('keydown', profileBadgeKeysHandler, true);
  badgeReturnFocus?.focus?.();
  badgeReturnFocus = null;
}
function profileBadgeKeysHandler(e) {
  if (e.key === 'Escape') { e.preventDefault(); closeProfileBadge(); }
  if (e.key === 'Tab') {
    const box = document.getElementById('profileBadgeOverlay');
    const focusables = box ? [...box.querySelectorAll('button')] : [];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}
function openProfileBadge(key, trigger) {
  const b = PROFILE_BADGES[key];
  if (!b) return;
  closeProfileBadge();
  badgeReturnFocus = trigger || document.activeElement;
  const overlay = document.createElement('div');
  overlay.id = 'profileBadgeOverlay';
  overlay.className = 'profile-badge-overlay';
  overlay.innerHTML = `<div class="card profile-badge-card" role="dialog" aria-modal="true"
      aria-labelledby="profileBadgeTitle">
    <button type="button" class="icon-btn profile-badge-close" data-badge-close
      aria-label="Fechar explicação do selo">${icon('x')}</button>
    <span class="profile-badge profile-badge-xl profile-badge-${b.cls}" aria-hidden="true">${profileBadgeIcon(key)}</span>
    <h2 id="profileBadgeTitle">${b.name}</h2>
    <p>${b.desc}</p>
    <p class="profile-badge-origin">${b.origin}</p>
    <button type="button" class="btn" data-badge-close>Entendi</button>
  </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => {
    if (e.target === overlay || e.target.closest('[data-badge-close]')) closeProfileBadge();
  });
  document.addEventListener('keydown', profileBadgeKeysHandler, true);
  overlay.querySelector('[data-badge-close]')?.focus();
}
/* Delegação no documento: o selo pode estar dentro de link/botão e
   as telas são reconstruídas — o clique nunca navega por acidente. */
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-profile-badge]');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  openProfileBadge(btn.dataset.profileBadge, btn);
}, true);
const bibloAvatarPerson = c => ({ name: c.name || c.species, avatar_kind: 'biblo',
  avatar_biblo_key: c.catalog_key, avatar_biblo_name: c.name || c.species,
  avatar_biblo_rarity: c.rarity });
function coverImg(b, cls = 'cover') {
  /* capa média (-M) nas grades: a grande (-L) pesa várias vezes mais
     e na tela do celular não se vê diferença */
  const src = String(b.cover_url || '').replace(/-L\.jpg/, '-M.jpg');
  if (b.cover_url) return `<img class="${cls}" src="${esc(src)}" alt="Capa de ${esc(b.title)}" loading="lazy"
    onerror="this.outerHTML='<div class=\\'${cls} cover-fallback\\'>${esc(b.title).replace(/'/g, '')}</div>'">`;
  return `<div class="${cls} cover-fallback">${esc(b.title)}</div>`;
}
const isEbook = b => String(b?.format || '').toLowerCase() === 'e-book';
const ebookBadge = b => isEbook(b)
  ? `<span class="badge ebook-badge">${icon('ebook','icon icon-sm')} E-book</span>` : '';
const formatSelectHtml = (name = 'format') => `<select name="${name}" aria-label="Formato">
  <option value="físico" selected>Físico</option><option value="e-book">E-book</option></select>`;
const asinLinkHtml = asin => asin
  ? `<a href="https://www.amazon.com.br/dp/${esc(asin)}" target="_blank" rel="noopener noreferrer">ASIN ${esc(asin)} ↗</a>` : '';

/* ---------- escanear ou digitar o código (v73) ----------
   Pedido do Kauan: ao escanear, também dá para colocar o código
   por escrito. A tela abre com as DUAS opções visíveis desde o
   início — câmera (permissão só ao tocar em ativar) e o campo
   "Digitar o código" sempre na tela, aceitando ISBN com ou sem
   hífens, ASIN ou link da Amazon. Sem BarcodeDetector ou sem
   câmera, o campo escrito continua funcionando (nada de tela
   morta, sem biblioteca externa pesada). Código lido/digitado
   passa por confirmação antes de importar e reaproveita a
   importação existente (ISBN/Open Library, ASIN/Amazon,
   deduplicação no servidor). */
const scanBtnHtml = (cls = 'btn secondary') =>
  `<button type="button" class="${cls}" data-scan-code>${icon('barcode','icon icon-sm')} Escanear código</button>`;
function parseBookCode(raw) {
  const text = String(raw || '').trim();
  if (!text) return { error: 'Digite ou escaneie um código primeiro.' };
  const link = text.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Za-z0-9]{10})(?:[/?#]|$)/);
  const compact = (link ? link[1] : text).toUpperCase().replace(/[\s-]/g, '');
  if (/^B[0-9A-Z]{9}$/.test(compact))
    return { kind: 'asin', code: compact, label: 'ASIN (e-book Kindle)', format: 'e-book' };
  if (/^\d{13}$/.test(compact)) {
    if (!/^(978|979)/.test(compact))
      return { error: 'Esse código de barras não parece ISBN de livro (ISBN começa com 978 ou 979). Confira e tente de novo.' };
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += (+compact[i]) * (i % 2 ? 3 : 1);
    if ((10 - (sum % 10)) % 10 !== +compact[12])
      return { error: 'Esse ISBN não confere (dígito verificador). Confira os números e tente de novo.' };
    return { kind: 'isbn', code: compact, label: 'ISBN', format: 'físico' };
  }
  if (/^\d{9}[\dX]$/.test(compact)) {
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (+compact[i]) * (10 - i);
    const check = (11 - (sum % 11)) % 11;
    if ((check === 10 ? 'X' : String(check)) !== compact[9])
      return { error: 'Esse ISBN não confere (dígito verificador). Confira os números e tente de novo.' };
    return { kind: 'isbn', code: compact, label: 'ISBN', format: 'físico' };
  }
  return { error: 'Código não reconhecido. Digite o ISBN (com ou sem hífens), o ASIN do Kindle ou cole o link da Amazon.' };
}
function openCodeScanner() {
  if (!me) { toast('Entre na sua conta para adicionar um livro pelo código.'); return; }
  document.getElementById('scanOverlay')?.remove();
  const supported = 'BarcodeDetector' in window
    && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  document.body.insertAdjacentHTML('beforeend', `
  <div class="scan-overlay" id="scanOverlay" role="dialog" aria-modal="true" aria-labelledby="scanTitle">
    <div class="card scan-card">
      <div class="scan-head"><h2 id="scanTitle">${icon('barcode','icon icon-sm')} Adicionar pelo código</h2>
        <button type="button" class="btn small secondary scan-close" data-scan-close aria-label="Fechar">Fechar</button></div>
      <p class="muted small scan-intro">Escaneie o código de barras do livro <strong>ou digite o código por escrito</strong> — os dois jeitos estão aqui.</p>
      <section class="scan-option" aria-label="Escanear com a câmera">
        <h3>${icon('camera','icon icon-sm')} Escanear com a câmera</h3>
        <div class="scan-stage" id="scanStage">
          <video id="scanVideo" playsinline muted hidden></video>
          <div class="scan-frame" aria-hidden="true"></div>
          <p class="scan-stage-msg" id="scanStageMsg">${supported
            ? 'Aponte para o código de barras da contracapa.'
            : 'Este navegador não escaneia código de barras. Sem problema: digite o código abaixo.'}</p>
        </div>
        <button type="button" class="btn secondary scan-cam-btn" id="scanCamBtn" ${supported ? '' : 'disabled'}>
          ${icon('camera','icon icon-sm')} Ativar câmera</button>
        <p class="muted small" id="scanCamStatus" role="status"></p>
      </section>
      <div class="scan-or" aria-hidden="true"><span>ou</span></div>
      <form id="scanTypedForm" class="scan-option" aria-label="Digitar o código">
        <h3>${icon('pen','icon icon-sm')} Digitar o código</h3>
        <div class="field"><label for="scanTypedInput">ISBN, ASIN ou link da Amazon</label>
          <input id="scanTypedInput" name="code" inputmode="text" autocomplete="off"
            placeholder="978… ou B0… ou link da Amazon"></div>
        <button class="btn scan-typed-btn">Conferir código</button>
      </form>
      <section class="scan-confirm" id="scanConfirm" hidden aria-label="Confirmar código">
        <h3>${icon('check','icon icon-sm')} Confira o código</h3>
        <p class="scan-code-read"><span id="scanCodeKind"></span><strong id="scanCodeValue"></strong></p>
        <div class="field"><label for="scanFormat">Formato</label>
          <select id="scanFormat"><option value="físico">Físico</option><option value="e-book">E-book</option></select></div>
        <div class="scan-confirm-actions">
          <button type="button" class="btn" id="scanImportBtn">Importar livro</button>
          <button type="button" class="btn secondary" id="scanFixBtn">Corrigir código</button>
        </div>
      </section>
      <p class="scan-msg" id="scanMsg" role="alert" hidden></p>
      <button type="button" class="btn secondary scan-manual-btn" id="scanManualBtn" hidden>
        Cadastrar manualmente com este código</button>
    </div>
  </div>`);
  const overlay = document.getElementById('scanOverlay');
  const video = overlay.querySelector('#scanVideo');
  const stageMsg = overlay.querySelector('#scanStageMsg');
  const camBtn = overlay.querySelector('#scanCamBtn');
  const camStatus = overlay.querySelector('#scanCamStatus');
  const typedForm = overlay.querySelector('#scanTypedForm');
  const typedInput = overlay.querySelector('#scanTypedInput');
  const confirmBox = overlay.querySelector('#scanConfirm');
  const formatSel = overlay.querySelector('#scanFormat');
  const importBtn = overlay.querySelector('#scanImportBtn');
  const msg = overlay.querySelector('#scanMsg');
  const manualBtn = overlay.querySelector('#scanManualBtn');
  let stream = null, raf = 0, busy = false, current = null, closed = false;
  const showMsg = text => { msg.textContent = text || ''; msg.hidden = !text;
    if (!text) manualBtn.hidden = true; };
  const stopCamera = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
    video.srcObject = null; video.hidden = true;
    if (supported && !closed) camBtn.disabled = false;
  };
  const close = () => { closed = true; stopCamera(); overlay.remove();
    document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape' && !busy) close(); };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('pointerdown', e => { if (e.target === overlay && !busy) close(); });
  overlay.querySelector('[data-scan-close]').onclick = () => { if (!busy) close(); };
  const offerCode = parsed => {
    current = parsed;
    showMsg('');
    overlay.querySelector('#scanCodeKind').textContent = parsed.label;
    overlay.querySelector('#scanCodeValue').textContent = parsed.code;
    formatSel.value = parsed.format;
    formatSel.disabled = parsed.kind === 'asin';
    confirmBox.hidden = false;
    confirmBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    importBtn.focus();
  };
  typedForm.onsubmit = e => {
    e.preventDefault();
    if (busy) return;
    const parsed = parseBookCode(typedInput.value);
    if (parsed.error) { confirmBox.hidden = true; current = null; showMsg(parsed.error); typedInput.focus(); return; }
    offerCode(parsed);
  };
  overlay.querySelector('#scanFixBtn').onclick = () => {
    if (busy) return;
    confirmBox.hidden = true; current = null; showMsg('');
    typedInput.focus(); typedInput.select();
  };
  importBtn.onclick = async () => {
    if (busy || !current) return;
    busy = true;
    importBtn.disabled = true;
    const old = importBtn.textContent;
    importBtn.textContent = 'Importando…';
    overlay.querySelectorAll('button, input, select').forEach(el => {
      if (el !== importBtn) el.disabled = true;
    });
    showMsg('');
    try {
      const body = current.kind === 'asin'
        ? { asin: current.code, format: 'e-book' }
        : { isbn: current.code, format: formatSel.value };
      const r = await api('/catalog/import-isbn', { method: 'POST', body });
      close();
      if (r.pending && !r.book) { toast(r.note || 'Livro enviado para aprovação.'); render(); }
      else {
        toast(r.note || (r.already ? 'Esse livro já está no catálogo.' : 'Livro importado!'));
        maybeShowTermReview(r, () => {
          if (r.book) location.hash = '#/livro/' + r.book.id; else render();
        });
      }
    } catch (err) {
      busy = false;
      importBtn.disabled = false;
      importBtn.textContent = old;
      overlay.querySelectorAll('button, input, select').forEach(el => { el.disabled = false; });
      if (!supported) camBtn.disabled = true;
      if (current && current.kind === 'asin') formatSel.disabled = true;
      showMsg(err.message + ' Você pode corrigir o código, tentar de novo ou cadastrar manualmente.');
      manualBtn.hidden = false;
    }
  };
  manualBtn.onclick = () => {
    if (busy || !current) return;
    const code = current;
    close();
    const fill = () => {
      const form = document.getElementById('newBook');
      if (!form) return false;
      if (code.kind === 'asin') { form.asin.value = code.code; form.format.value = 'e-book'; }
      else { form.isbn.value = code.code; form.format.value = formatSel.value; }
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      form.title.focus();
      toast('Código preenchido. Complete título e autor para cadastrar.');
      return true;
    };
    if (location.hash.startsWith('#/explorar') && fill()) return;
    location.hash = '#/explorar';
    let tries = 0;
    const iv = setInterval(() => { if (fill() || ++tries > 20) clearInterval(iv); }, 300);
  };
  camBtn.onclick = async () => {
    if (busy || stream) return;
    camBtn.disabled = true;
    camStatus.textContent = 'Pedindo permissão da câmera…';
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (err) {
      camBtn.disabled = false;
      camStatus.textContent = err && err.name === 'NotAllowedError'
        ? 'Câmera não autorizada. Sem problema: digite o código por escrito abaixo.'
        : 'Não consegui abrir a câmera neste aparelho. Digite o código por escrito abaixo.';
      typedInput.focus();
      return;
    }
    if (closed) { stopCamera(); return; }
    video.srcObject = stream;
    video.hidden = false;
    stageMsg.textContent = 'Procurando o código de barras…';
    camStatus.textContent = 'Câmera ligada. Aponte para o código de barras da contracapa.';
    try { await video.play(); } catch {}
    let detector;
    try {
      const formats = await window.BarcodeDetector.getSupportedFormats().catch(() => []);
      const wanted = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter(f => !formats.length || formats.includes(f));
      detector = new window.BarcodeDetector(wanted.length ? { formats: wanted } : undefined);
    } catch { detector = new window.BarcodeDetector(); }
    let lastTry = 0;
    const tick = async now => {
      if (closed || !stream) return;
      if (now - lastTry > 220 && video.readyState >= 2) {
        lastTry = now;
        try {
          const codes = await detector.detect(video);
          for (const c of codes || []) {
            const parsed = parseBookCode(c.rawValue);
            if (!parsed.error) {
              typedInput.value = parsed.code;
              camStatus.textContent = 'Código lido. Confira abaixo antes de importar.';
              stopCamera();
              offerCode(parsed);
              return;
            }
          }
        } catch { /* quadro ruim: continua tentando */ }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };
  typedInput.focus();
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-scan-code]')) openCodeScanner();
});
const pdBadge = b => b.public_domain
  ? `<div><span class="badge pd-badge">${icon('book','icon icon-sm')} Ler agora · domínio público${b.text_lang && b.text_lang !== 'pt' ? ' · ' + esc(b.text_lang_label) : ''}</span></div>` : '';
function bookCard(b) {
  return `<article class="card book-card"><a href="#/livro/${b.id}">${coverImg(b)}</a>
    <h3><a href="#/livro/${b.id}">${esc(b.title)}</a></h3>
    <div class="muted small">${esc(b.author)}</div>
    ${isEbook(b) ? `<div>${ebookBadge(b)}</div>` : ''}
    ${pdBadge(b)}
    ${bookTropeChipsHtml(b)}
    <div class="small">${b.avg_rating ? `${icon('star','icon icon-sm star-ic')} ${b.avg_rating} (${b.ratings_count})` : '<span class="muted">sem avaliações</span>'}
    ${b.my_status ? ` · <span class="badge">${STATUS[b.my_status]}</span>` : ''}${b.my_favorite ? ` <span class="fav-ic">${icon('heart','icon icon-sm')}</span>` : ''}</div></article>`;
}
/* ---------- recomendação por tempo + humor (v60) ----------
   "Tenho 10 minutos, quero algo leve": tempo e humor geram capítulos
   reais que cabem no tempo (contagem do servidor), e um toque abre
   direto naquele capítulo, no modo de leitura que a pessoa usa. */
const MOOD_TIMES = [[5, '5 min'], [10, '10 min'], [20, '20 min'], [30, '30+ min']];
const MOOD_OPTIONS = [['leve', 'Leve'], ['emocionante', 'Emocionante'], ['engracado', 'Engraçado'],
  ['profundo', 'Profundo'], ['aventura', 'Aventura']];
function openReaderAtChapter(b, chapterIdx) {
  registerBook(b);
  if (readerModePref() === 'kindle') openKindleReader(b, { startChapter: chapterIdx });
  else openBookReader(b, { startChapter: chapterIdx });
}
function moodPickerHtml() {
  return `<section class="card mood-picker" data-mood-picker aria-label="Recomendação por tempo e humor">
    <h2>${icon('clock', 'icon icon-sm')} Quanto tempo você tem?</h2>
    <p class="muted small">Escolha o tempo e o humor: a gente sugere um capítulo de verdade, de um clássico com texto completo, que cabe nesse tempo.</p>
    <div class="mood-row"><span class="mood-label">Tempo</span>
      <span class="chips mood-chips">${MOOD_TIMES.map(([v, l]) =>
        `<button type="button" class="chip${v === 10 ? ' active' : ''}" data-mood-time="${v}" aria-pressed="${v === 10}">${l}</button>`).join('')}</span></div>
    <div class="mood-row"><span class="mood-label">Humor</span>
      <span class="chips mood-chips">${MOOD_OPTIONS.map(([v, l]) =>
        `<button type="button" class="chip${v === 'leve' ? ' active' : ''}" data-mood="${v}" aria-pressed="${v === 'leve'}">${l}</button>`).join('')}</span></div>
    <div class="mood-results" data-mood-results aria-live="polite">
      <p class="muted small">Procurando um capítulo de uns 10 minutos, bem leve…</p></div>
  </section>`;
}
function moodResultCard(item) {
  const b = item.book; registerBook(b);
  return `<article class="mood-result">
    <a class="mood-cover" href="#/livro/${b.id}" aria-label="Página de ${esc(b.title)}">${coverImg(b)}</a>
    <div class="mood-result-body">
      <h3><a href="#/livro/${b.id}">${esc(b.title)}</a></h3>
      <div class="muted small">${esc(b.author)}${b.year ? ' · ' + b.year : ''}</div>
      <div class="small"><strong>${esc(item.chapter.title)}</strong></div>
      <div class="muted small">${icon('clock', 'icon icon-sm')} ≈ ${item.chapter.minutes_est} min · ≈ ${item.chapter.words_est.toLocaleString('pt-BR')} palavras · ${esc(item.reason)}</div>
      <div class="mood-result-actions">
        <button type="button" class="btn small" data-mood-read="${b.id}" data-mood-chapter="${item.chapter.idx}">${icon('play', 'icon icon-sm')} Ler este capítulo</button>
        <a class="btn small secondary" href="#/livro/${b.id}">Ver o livro</a>
      </div>
    </div></article>`;
}
function bindMoodPicker(root = document) {
  root.querySelectorAll('[data-mood-picker]').forEach(box => {
    if (box.dataset.bound) return;
    box.dataset.bound = '1';
    let minutos = 10, humor = 'leve', seq = 0;
    const results = box.querySelector('[data-mood-results]');
    const load = async () => {
      const mine = ++seq;
      results.innerHTML = '<p class="muted small">Procurando capítulos que cabem no seu tempo…</p>';
      try {
        const d = await api(`/recomendacao?minutos=${minutos}&humor=${humor}`);
        if (mine !== seq || !document.body.contains(box)) return;
        if (!d.items.length) {
          results.innerHTML = `<p class="muted small">Nenhum capítulo ${esc(d.humor_label)} coube em ${minutos === 30 ? '30+ min' : minutos + ' min'} agora. Tente um pouco mais de tempo ou outro humor.</p>`;
          return;
        }
        const whole = (d.books || []).length
          ? `<p class="mood-whole small"><strong>Para continuar depois, o livro inteiro:</strong> ${d.books.map(x => {
              registerBook(x.book);
              const h = Math.floor(x.total_minutes_est / 60), m = x.total_minutes_est % 60;
              return `<a href="#/livro/${x.book.id}">${esc(x.book.title)}</a> <span class="muted">(≈ ${h ? h + 'h' + (m ? String(m).padStart(2, '0') : '') : m + ' min'} · ${x.total_chapters} capítulos)</span>`;
            }).join(' · ')}</p>` : '';
        results.innerHTML = `<div class="mood-grid">${d.items.map(moodResultCard).join('')}</div>${whole}
          <p class="muted small mood-note">Tempo estimado a 200 palavras por minuto, pela contagem real de cada capítulo. A posição fica salva, como em qualquer leitura.</p>`;
        results.querySelectorAll('[data-mood-read]').forEach(btn => btn.onclick = () => {
          const b = bookRegistry.get(+btn.dataset.moodRead);
          if (b) openReaderAtChapter(b, +btn.dataset.moodChapter);
        });
      } catch (e) {
        if (mine !== seq) return;
        results.innerHTML = `<p class="muted small">Não foi possível buscar sugestões agora. ${esc(e.message || '')}</p>`;
      }
    };
    box.querySelectorAll('[data-mood-time]').forEach(btn => btn.onclick = () => {
      minutos = +btn.dataset.moodTime;
      box.querySelectorAll('[data-mood-time]').forEach(x => {
        x.classList.toggle('active', x === btn); x.setAttribute('aria-pressed', x === btn); });
      load();
    });
    box.querySelectorAll('[data-mood]').forEach(btn => btn.onclick = () => {
      humor = btn.dataset.mood;
      box.querySelectorAll('[data-mood]').forEach(x => {
        x.classList.toggle('active', x === btn); x.setAttribute('aria-pressed', x === btn); });
      load();
    });
    load();
  });
}
function postCard(p) {
  return `<article class="card post"><div class="post-head">${avatarHtml(p)}
    <div class="post-head-main"><span class="name-with-badges"><strong>${userLink(p)}</strong>${profileBadgesHtml(p)}${adminBadge(p)}</span> <span class="muted">@${esc(p.username)}</span>
    <div class="muted small">${esc(p.kind)} · ${esc((p.created_at || '').slice(0, 16))}</div></div></div>
    <p>${linkify(p.text)}</p>
    ${p.book ? `<p class="small book-ref">${icon('book','icon icon-sm')} <a href="#/livro/${p.book.id}">${esc(p.book.title)}</a> — ${esc(p.book.author)}</p>` : ''}
    <div class="actions">
      <button class="btn small secondary${p.liked ? ' liked' : ''}" data-like="${p.id}">${icon('heart','icon icon-sm')} ${p.likes}</button>
      <button class="btn small secondary" data-comments="${p.id}">${icon('comment','icon icon-sm')} ${p.comments_count}</button>
      ${me && me.is_admin ? `<button class="btn small secondary" data-repost="${p.id}">${icon('repost','icon icon-sm')} Repostar</button>` : ''}
      ${me ? `
      <button class="btn small secondary" data-save-post="${p.id}">${icon('bookmark','icon icon-sm')} Salvar</button>
      <button class="btn small secondary" data-report="${p.id}">${icon('flag','icon icon-sm')} Denunciar</button>` : ''}
      ${me && (me.id === p.user_id || me.is_admin) ? `<button class="btn small danger" data-del-post="${p.id}">Excluir</button>` : ''}
    </div><div id="comments-${p.id}"></div></article>`;
}
/* Seguir/deixar de seguir otimista (v66): muda na hora, sem recarregar */
async function toggleFollow(btn) {
  const wasFollowing = btn.textContent.trim() === 'Seguindo';
  const paint = following => { btn.textContent = following ? 'Seguindo' : 'Seguir';
    btn.classList.toggle('secondary', following); };
  paint(!wasFollowing);
  try { const r = await api(`/users/${btn.dataset.follow}/follow`, { method: 'POST' });
    paint(!!r.following);
  } catch (e) { paint(wasFollowing); toast(e.message); }
}
function bindPosts(root = document) {
  root.querySelectorAll('[data-like]').forEach(btn => btn.onclick = async () => {
    if (!me) return location.hash = '#/entrar';
    /* otimista (v66): responde na hora, sem recarregar a tela */
    const wasLiked = btn.classList.contains('liked');
    const count = parseInt(btn.textContent.replace(/\D/g, ''), 10) || 0;
    const paint = liked => { btn.classList.toggle('liked', liked);
      btn.innerHTML = `${icon('heart','icon icon-sm')} ${count + (liked === wasLiked ? 0 : liked ? 1 : -1)}`; };
    paint(!wasLiked);
    try { const r = await api(`/posts/${btn.dataset.like}/like`, { method: 'POST' });
      if (r.liked === wasLiked) paint(wasLiked);
    } catch (e) { paint(wasLiked); toast(e.message); } });
  root.querySelectorAll('[data-comments]').forEach(btn => btn.onclick = async () => {
    const box = document.getElementById('comments-' + btn.dataset.comments);
    const { comments } = await api(`/posts/${btn.dataset.comments}/comments`);
    box.innerHTML = comments.map(c => `<div class="comment-row">${avatarHtml(c, 30)}<p class="small"><span class="name-with-badges"><strong>${userLink(c)}</strong>${profileBadgesHtml(c)}</span> <span class="muted">@${esc(c.username)}</span>${pendingBadge(c)}<br>${linkify(c.text)}${me ? `<br><span class="comment-actions">${me.id !== c.user_id ? `<button type="button" class="link-btn" data-report-comment="${c.id}">Denunciar</button>` : ''}${me.id === c.user_id || me.is_admin ? `<button type="button" class="link-btn danger" data-del-comment="${btn.dataset.comments}:${c.id}">Apagar</button>` : ''}</span>` : ''}</p></div>`).join('')
      + (me ? `<form data-comment-form="${btn.dataset.comments}" class="row" style="margin-top:.5rem">
          <input name="text" placeholder="Escreva um comentário…" required><button class="btn small" style="flex:none">Comentar</button></form>` : '');
    box.querySelectorAll('[data-del-comment]').forEach(b => b.onclick = async () => {
      if (!confirm('Apagar este comentário?')) return;
      const [pid, cid] = b.dataset.delComment.split(':');
      try { await api(`/posts/${pid}/comments/${cid}`, { method: 'DELETE' }); toast('Comentário apagado.'); render(); }
      catch (e) { toast(e.message); } });
    box.querySelectorAll('[data-report-comment]').forEach(b => b.onclick = async () => {
      const reason = prompt('Motivo da denúncia:'); if (!reason) return;
      await api('/reports', { method: 'POST', body: { target_kind: 'comentario', target_id: +b.dataset.reportComment, reason } });
      toast('Denúncia enviada para a moderação. Obrigado!'); });
    const form = box.querySelector('form');
    if (form) form.onsubmit = async ev => { ev.preventDefault();
      try { const r = await api(`/posts/${btn.dataset.comments}/comments`, { method: 'POST', body: { text: form.text.value } });
        toast(r.note || 'Comentário publicado!'); render();
      } catch (e) { toast(e.message); } };
  });
  root.querySelectorAll('[data-repost]').forEach(btn => btn.onclick = async () => {
    const text = prompt('Repostar com um comentário seu:'); if (text === null) return;
    try { await api('/posts', { method: 'POST', body: { text: text || 'Repost', repost_of: +btn.dataset.repost } });
      toast('Repostado!'); render(); } catch (e) { toast(e.message); } });
  root.querySelectorAll('[data-save-post]').forEach(btn => btn.onclick = async () => {
    const r = await api('/saved', { method: 'POST', body: { kind: 'post', ref_id: +btn.dataset.savePost } });
    toast(r.saved ? 'Salvo nos seus itens' : 'Removido dos salvos'); });
  root.querySelectorAll('[data-report]').forEach(btn => btn.onclick = async () => {
    const reason = prompt('Motivo da denúncia:'); if (!reason) return;
    await api('/reports', { method: 'POST', body: { target_kind: 'post', target_id: +btn.dataset.report, reason } });
    toast('Denúncia enviada para a moderação. Obrigado!'); });
  root.querySelectorAll('[data-del-post]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Excluir esta publicação?')) return;
    await api(`/posts/${btn.dataset.delPost}`, { method: 'DELETE' }); render(); });
}
function nav() {
  const links = [['#/inicio','home','Início'],['#/explorar','compass','Explorar'],['#/biblioteca','shelf','Minha Biblioteca'],
    ['#/diario','diary','Diário'],['#/comunidade','users','Comunidade'],['#/clubes','club','Clubes'],['#/mensagens','message','Mensagens'],
    ['#/radar','radar','Radar'],['#/universo','star','Universo'],['#/enciclopedia','book','Enciclopédia']];
  if (me?.is_admin) links.push(['#/admin','shield','Administração']);
  const html = links.map(([h, ic, t]) =>
    `<a href="${h}" class="${location.hash.startsWith(h) ? 'active' : ''}"><span class="nav-icon" aria-hidden="true">${icon(ic)}${h === '#/mensagens' ? '<span class="nav-badge" data-chat-badge></span>' : ''}${h === '#/admin' ? '<span class="nav-badge" data-mod-badge></span>' : ''}</span><span class="nav-label">${t}</span></a>`).join('');
  document.getElementById('mainNav').innerHTML = html;
  const mobile = document.getElementById('mobileNav');
  if (mobile) mobile.innerHTML = html;
  document.getElementById('userArea').innerHTML = me
    ? `<a class="icon-btn" href="#/mensagens" aria-label="Chat — suas conversas">${icon('message')}<span class="top-badge" data-chat-badge></span></a>
       <a class="icon-btn" href="#/notificacoes" aria-label="Notificações">${icon('bell')}<span class="top-badge" id="unreadBadge"></span></a>
       <span class="profile-wrap"><button class="user-chip" id="profileBtn" aria-haspopup="menu" aria-expanded="false">
         ${avatarHtml(me, 34, { link: false })}@${esc(me.username)} ${icon('chevron','icon icon-sm')}</button></span>`
    : `<a class="btn small" href="#/entrar">Entrar</a>`;
  const pbtn = document.getElementById('profileBtn');
  if (pbtn) pbtn.onclick = e => {
    e.stopPropagation();
    const wrap = pbtn.parentElement;
    if (document.getElementById('profileMenu')) { closeProfileMenu(); pbtn.setAttribute('aria-expanded','false'); return; }
    pbtn.setAttribute('aria-expanded','true');
    wrap.insertAdjacentHTML('beforeend', `<div class="profile-menu" id="profileMenu" role="menu">
      <div class="pm-head">${avatarHtml(me, undefined, { link: false })}
        <div><strong>${esc(me.name)}</strong><span class="muted small">@${esc(me.username)} · ${esc(me.role)}${me.is_chief_admin ? ' · admin-chefe' : me.is_admin ? ' · admin' : ''}</span></div></div>
      <a href="#/perfil/${me.id}">${icon('user','icon icon-sm')} Meu perfil</a>
      ${me.is_admin ? `<a href="#/admin">${icon('shield','icon icon-sm')} Administração<span class="pm-badge" data-mod-badge></span></a>` : ''}
      <a href="#/configuracoes?foto=1">${icon('camera','icon icon-sm')} Foto de perfil</a>
      <a href="#/configuracoes">${icon('gear','icon icon-sm')} Configurações</a>
      <button id="pmSwitch">${icon('swap','icon icon-sm')} Trocar de conta</button>
      <button id="pmLogout">${icon('logout','icon icon-sm')} Sair</button></div>`);
    paintBadges();
    document.getElementById('pmSwitch').onclick = () => doLogout(true);
    document.getElementById('pmLogout').onclick = () => doLogout(false);
    wrap.querySelectorAll('a').forEach(a => a.onclick = closeProfileMenu);
  };
}
/* ---------- selos de não lidas (chat + sino) ---------- */
const badgeState = { notif: 0, chat: 0, mod: 0 };
function paintBadges() {
  const fmt = n => n > 99 ? '99+' : n ? String(n) : '';
  document.querySelectorAll('[data-chat-badge]').forEach(el => el.textContent = fmt(badgeState.chat));
  document.querySelectorAll('[data-mod-badge]').forEach(el => el.textContent = fmt(badgeState.mod));
  const bell = document.getElementById('unreadBadge');
  if (bell) bell.textContent = fmt(badgeState.notif);
}
function setBadges(notif, chat, mod) {
  if (Number.isFinite(notif)) badgeState.notif = notif;
  if (Number.isFinite(chat)) badgeState.chat = chat;
  if (Number.isFinite(mod)) badgeState.mod = mod;
  paintBadges();
}

/* ---------- aviso na tela + polling de notificações (v64) ----------
   Polling leve (12s, só com a aba visível) buscando só o que chegou
   depois do último id visto: cada aviso aparece uma vez só, nunca
   duplicado, e nunca para a conversa que já está aberta. */
let notifLastId = 0, notifPollTimer = null, notifPollBusy = false;
let chatOpenConvId = 0; // conversa aberta na tela agora (sem aviso dela)
function showNotifBanner(n) {
  document.getElementById('notifBanner')?.remove();
  const actor = n.actor_name
    ? { id: n.actor_id, name: n.actor_name, avatar_kind: n.avatar_kind,
        avatar_biblo_key: n.avatar_biblo_key, avatar_biblo_name: n.avatar_biblo_name,
        avatar_biblo_rarity: n.avatar_biblo_rarity, avatar_version: n.avatar_version }
    : null;
  const el = document.createElement('button');
  el.type = 'button'; el.id = 'notifBanner'; el.className = 'notif-banner';
  el.setAttribute('aria-label', 'Abrir notificação');
  el.innerHTML = `${actor ? avatarHtml({ ...actor, username: n.actor_username }, 42, { link: false }) : `<span class="notif-banner-ic">${icon('bell')}</span>`}
    <span class="notif-banner-text"><strong>${esc(n.actor_name || 'Biblibooks')}</strong>
    <span>${esc(String(n.text || '').replace(/^[^:]{1,60} te mandou mensagem: /, ''))}</span></span>
    <span class="notif-banner-close" aria-hidden="true">✕</span>`;
  el.onclick = async e => {
    el.remove();
    api(`/notifications/${n.id}/read`, { method: 'POST' }).catch(() => {});
    if (n.link) location.hash = n.link;
  };
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 350); }, 6500);
}
async function pollNotifications(first = false) {
  if (!me || me.offline || notifPollBusy || document.hidden) return;
  notifPollBusy = true;
  try {
    const d = await api('/notifications?after_id=' + notifLastId);
    setBadges(d.unread, d.chat_unread, d.mod_pending);
    const fresh = (d.notifications || []).filter(n => n.id > notifLastId);
    if (fresh.length) notifLastId = Math.max(notifLastId, ...fresh.map(n => n.id));
    if (!first) {
      const visible = fresh.filter(n => !(n.conv_id && n.conv_id === chatOpenConvId));
      if (visible.length) showNotifBanner(visible[visible.length - 1]);
      if (fresh.some(n => n.conv_id) && typeof refreshChatList === 'function') refreshChatList();
    }
  } catch { /* sem rede: tenta no próximo ciclo */ }
  finally { notifPollBusy = false; }
}
function startNotifPolling() {
  if (notifPollTimer || !me || me.offline) return;
  pollNotifications(true);
  notifPollTimer = setInterval(() => pollNotifications(false), 12000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pollNotifications(false);
  });
}

/* ---------- Web Push: notificação na barra do PC/celular (v64) ----------
   Ativação só por toque no botão (nunca popup automático). A
   assinatura deste aparelho fica guardada no servidor; com o
   Biblibooks fechado, o aviso chega na barra de notificações. */
/* Crédito do criador: rodapé global em public/index.html (v84). */
/* Permissão de notificação negada (v83): a instrução certa vem primeiro
   conforme o modo — no app instalado não existe cadeado. */
const pushDeniedHelp = () => isStandaloneApp()
  ? 'segure o ícone do Biblibooks na tela inicial → Informações do app → Notificações → Permitir (ou Configurações do celular → Aplicativos → Biblibooks → Notificações). Se estiver no navegador: cadeado ao lado do endereço → Permissões → Notificações → Permitir.'
  : 'toque no cadeado (ou nos ajustes) ao lado do endereço → Permissões → Notificações → Permitir. Se estiver no aplicativo instalado: segure o ícone do Biblibooks → Informações do app → Notificações → Permitir.';
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window
  && 'Notification' in window;
if ('serviceWorker' in navigator)
  navigator.serviceWorker.addEventListener('message', e => {
    if (e.data?.type === 'OPEN_ROUTE' && e.data.route) location.hash = e.data.route;
  });
const urlB64ToUint8 = s => {
  const pad = '='.repeat((4 - s.length % 4) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
};
async function pushSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.ready.catch(() => null);
  return reg ? reg.pushManager.getSubscription().catch(() => null) : null;
}
async function enablePush() {
  if (!pushSupported()) {
    toast(isIosDevice() && !isStandaloneApp()
      ? 'No iPhone, adicione o Biblibooks à Tela de Início primeiro; aí as notificações funcionam.'
      : 'Este navegador não suporta notificações do Biblibooks.');
    return false;
  }
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    toast('Permissão negada. Para liberar: ' + pushDeniedHelp() + ' Depois volte aqui e toque em Ativar.');
    return false;
  }
  try {
    const reg = await navigator.serviceWorker.ready;
    const { public_key } = await api('/push/key');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({
      userVisibleOnly: true, applicationServerKey: urlB64ToUint8(public_key) });
    await api('/push/subscribe', { method: 'POST', body: sub.toJSON() });
    toast('Notificações ativadas neste aparelho.');
    return true;
  } catch (e) { toast(e.message || 'Não foi possível ativar as notificações.'); return false; }
}
async function disablePush() {
  const sub = await pushSubscription();
  if (sub) {
    await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  toast('Notificações desativadas neste aparelho.');
}
/* Caixa de ativação reutilizável (Configurações e chat). */
async function paintPushBox(box) {
  if (!box) return;
  if (!pushSupported()) {
    box.innerHTML = `<p class="muted small">${icon('bell','icon icon-sm')} ${isIosDevice() && !isStandaloneApp()
      ? 'No iPhone/iPad, as notificações na barra só funcionam com o Biblibooks adicionado à <strong>Tela de Início</strong> (Compartilhar → Adicionar à Tela de Início). Depois abra pelo ícone e ative aqui.'
      : 'Este navegador não suporta notificações na barra. No PC, use Chrome ou Edge; no Android, o Chrome ou o aplicativo instalado.'}</p>`;
    return;
  }
  if (Notification.permission === 'denied') {
    box.innerHTML = `<p class="muted small">${icon('bell','icon icon-sm')} As notificações estão <strong>bloqueadas neste aparelho</strong>. Para liberar: ${pushDeniedHelp()} Depois volte aqui e toque em <strong>Ativar</strong>.</p>`;
    return;
  }
  const sub = await pushSubscription();
  box.innerHTML = sub
    ? `<p class="small">${icon('check','icon icon-sm')} <strong>Notificações ativadas neste aparelho</strong> — mensagem nova aparece na barra de notificações, mesmo com o Biblibooks fechado.</p>
       <div class="actions"><button type="button" class="btn small secondary" data-push-test>${icon('bell','icon icon-sm')} Enviar teste</button>
       <button type="button" class="btn small secondary" data-push-off>Desativar neste aparelho</button></div>`
    : `<p class="muted small">Receba mensagem nova na <strong>barra de notificações do PC ou celular</strong>, mesmo com o Biblibooks fechado.</p>
       <button type="button" class="btn small" data-push-on>${icon('bell','icon icon-sm')} Ativar notificações</button>`;
  box.querySelector('[data-push-on]')?.addEventListener('click', async () => {
    if (await enablePush()) paintPushBox(box);
  });
  box.querySelector('[data-push-off]')?.addEventListener('click', async () => {
    await disablePush(); paintPushBox(box);
  });
  box.querySelector('[data-push-test]')?.addEventListener('click', async () => {
    const r = await api('/push/test', { method: 'POST' }).catch(e => ({ sent: 0, err: e }));
    toast(r.sent ? 'Teste enviado — olhe a barra de notificações.'
      : 'O teste não saiu. Confira se as notificações seguem permitidas neste aparelho.');
  });
}
async function openConversationWith(userId) {
  try {
    const r = await api('/conversations', { method: 'POST', body: { member_ids: [userId] } });
    location.hash = '#/mensagens/' + r.id;
  } catch (e) { toast(e.message); }
}
document.getElementById('searchForm').onsubmit = e => { e.preventDefault();
  location.hash = '#/busca/' + encodeURIComponent(document.getElementById('searchInput').value.trim()); };

/* ---------- telas ---------- */
async function viewHomeOffline() {
  const downloads = await offlineBooks();
  app.innerHTML = `<section class="hero"><div class="orbit"></div>
    <div class="hero-text"><img class="logo-img hero-logo" alt="Logo do Biblibooks">
    <p class="badge">${icon('moon','icon icon-sm')} Sem conexão</p>
    <h1>${me ? 'Oi, ' + esc(String(me.name || '').split(' ')[0]) + '. ' : ''}Você está offline.</h1>
    <p>Sua biblioteca e sua posição de leitura estão guardadas. ${downloads.length
      ? 'Estes livros foram baixados neste aparelho e abrem sem internet, no folheio ou no modo Kindle.'
      : 'Quando voltar a internet, baixe um clássico em domínio público para ler offline.'}</p>
    <div class="hero-actions"><button type="button" class="btn" onclick="location.reload()">${icon('repost','icon icon-sm')} Tentar de novo</button></div>
    </div></section>
    ${downloads.length ? `<h2 class="section">${icon('play','icon section-ic')} Continuar lendo offline</h2>
      <div class="continue-list">${downloads.map((r, i) => continueCardHtml(r, i === 0)).join('')}</div>`
      : `<div class="empty"><img class="logo-img empty-logo" alt="">Nenhum livro baixado neste aparelho ainda.</div>`}`;
}
async function viewHome() {
  let d;
  try { d = await api('/home'); }
  catch (e) {
    if (e.network || !navigator.onLine) return viewHomeOffline();
    throw e;
  }
  const downloads = await offlineBooks();
  const continuing = me ? (d.continuing || []) : [];
  const heroCovers = d.trending.filter(b => b.cover_url).slice(0, 3);
  const heroHtml = `<section class="hero"><div class="orbit"></div>
    <div class="hero-text"><img class="logo-img hero-logo" alt="Logo do Biblibooks">
    <p class="badge">${icon('heart','icon icon-sm')} Biblibooks</p><h1>Seu universo literário em um só lugar.</h1>
    <p>Organize sua biblioteca, registre leituras, descubra livros, participe de clubes e conecte-se com leitores, autores e editoras.</p>
    <div class="hero-actions">${me
      ? `<a class="btn" href="#/biblioteca">${icon('shelf','icon icon-sm')} Minha Biblioteca</a><a class="btn secondary" href="#/explorar">${icon('compass','icon icon-sm')} Explorar livros</a>`
      : `<a class="btn" href="#/entrar">Criar minha conta grátis</a><a class="btn secondary" href="#/explorar">${icon('compass','icon icon-sm')} Explorar livros</a>`}</div>
    </div>
    ${heroCovers.length ? `<div class="hero-covers" aria-hidden="true">${heroCovers.map(b =>
      `<a href="#/livro/${b.id}" tabindex="-1">${coverImg(b)}</a>`).join('')}</div>` : ''}
    </section>`;
  /* Logado e com leitura em andamento: continuar lendo vem primeiro,
     em destaque, retomando em um toque no modo que a pessoa usa. */
  const continueHtml = continuing.length
    ? `<h2 class="section continue-title">${icon('play','icon section-ic')} Continuar lendo</h2>
       <div class="continue-list">${continuing.map((b, i) => continueCardHtml(b, i === 0)).join('')}</div>`
    : me ? `<div class="card continue-invite">
        <span>${icon('book','icon icon-sm')} <strong>Comece um clássico agora:</strong>
        livros em domínio público têm o texto completo aqui dentro e podem ser baixados para ler offline.</span>
        <a class="btn small secondary" href="#/explorar?ler=1">Ver clássicos para ler</a></div>` : '';
  const downloadsHtml = downloads.length
    ? `<h2 class="section">${icon('download','icon section-ic')} Baixados neste aparelho</h2>
       <div class="continue-list">${downloads.map(downloadedRowHtml).join('')}</div>` : '';
  app.innerHTML = `${continuing.length ? continueHtml + heroHtml : heroHtml + continueHtml}
    ${moodPickerHtml()}
    ${downloadsHtml}
    <h2 class="section">${icon('flame','icon section-ic')} Em alta no Biblibooks</h2><div class="grid">${d.trending.map(bookCard).join('')}</div>
    <h2 class="section">${icon('sparkle','icon section-ic')} Atividades recentes da comunidade</h2>
    ${d.activity.length ? d.activity.map(postCard).join('') : `<div class="empty"><img class="logo-img empty-logo" alt="">Ainda não há publicações. Seja a primeira pessoa a compartilhar uma leitura! ${icon('heart','icon icon-sm')}</div>`}`;
  bindPosts();
  bindMoodPicker(app);
  setBadges(d.unread, undefined);
}

/* ---------- tropes + gatilhos (v75) ----------
   Catálogo padronizado com página própria, seletor com busca e
   chips (sem texto livre duplicando), favoritar trope, ocultação
   pessoal de gatilhos, pesquisa combinada e revisão das sugestões
   automáticas pós-importação (palavras-chave locais, sem IA). */
const normSearch = s => String(s || '').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const canSuggestTerms = () => !!me && (['autor', 'editora'].includes(me.role) || me.is_admin);
const termHref = t => `#/${t.kind === 'trope' ? 'trope' : 'gatilho'}/${t.slug}`;
function bookTropeChipsHtml(b, max = 3) {
  const tropes = (b.tropes || []).slice(0, max);
  if (!tropes.length) return '';
  return `<div class="term-chip-row">${tropes.map(t =>
    `<a class="term-chip term-chip-link" href="${termHref(t)}">${esc(t.name)}</a>`).join('')}</div>`;
}
const AGE_RATING_OPTIONS = ['Livre', '10', '12', '14', '16', '18'];
function ageRatingSelectHtml(current) {
  const cur = String(current || 'Livre');
  const opts = AGE_RATING_OPTIONS.includes(cur) ? AGE_RATING_OPTIONS : [...AGE_RATING_OPTIONS, cur];
  return `<select name="age_rating" aria-label="Classificação indicativa">${opts.map(o =>
    `<option value="${esc(o)}" ${o === cur ? 'selected' : ''}>${o === 'Livre' ? 'Livre' : o + (['10','12','14','16','18'].includes(o) ? ' anos' : '')}</option>`).join('')}</select>`;
}
function termPickerHtml(id, kind, label, hint) {
  return `<div class="field term-picker-field"><label>${label}</label>
    <div class="term-picker" id="${id}" data-kind="${kind}"></div>
    ${hint ? `<span class="muted small">${hint}</span>` : ''}</div>`;
}
const termCatalogCache = {};
function loadTermCatalog(kind) {
  if (!termCatalogCache[kind])
    termCatalogCache[kind] = api('/terms?kind=' + kind).then(d => d.terms)
      .catch(() => { delete termCatalogCache[kind]; return []; });
  return termCatalogCache[kind];
}
const pickerValue = id => document.getElementById(id)?._getSelected?.() || [];
async function bindTermPicker(el, selectedIds = [], onChange) {
  if (!el) return () => [];
  const kind = el.dataset.kind;
  const kindLabel = kind === 'trope' ? 'trope' : 'gatilho';
  const selected = new Set((selectedIds || []).map(Number));
  el._getSelected = () => [...selected];
  el.innerHTML = `<div class="term-selected" aria-live="polite"></div>
    <input type="search" class="term-search" placeholder="Buscar ${kindLabel} no catálogo…"
      aria-label="Buscar ${kindLabel} no catálogo">
    <div class="term-options" role="group" aria-label="Catálogo de ${kindLabel}s">
      <p class="muted small">Carregando catálogo…</p></div>
    ${canSuggestTerms() ? `<div class="term-suggest">
      <button type="button" class="btn small secondary" data-suggest-toggle>
        ${icon('plus','icon icon-sm')} Sugerir nova ${kindLabel}</button>
      <div class="term-suggest-form" data-suggest-form hidden>
        <div class="field"><label>Nome da nova ${kindLabel}</label>
          <input data-suggest-name maxlength="60" placeholder="Ex.: ${kind === 'trope' ? 'Amor de verão' : 'Perda de memória'}"></div>
        <div class="field"><label>Descrição curta (para a equipe avaliar)</label>
          <textarea data-suggest-desc rows="2" maxlength="500"></textarea></div>
        <button type="button" class="btn small" data-suggest-send>Enviar sugestão</button>
        <p class="muted small">Só entra no catálogo depois da aprovação da equipe.</p>
      </div></div>` : ''}`;
  const terms = await loadTermCatalog(kind);
  const byId = new Map(terms.map(t => [t.id, t]));
  const selBox = el.querySelector('.term-selected');
  const optBox = el.querySelector('.term-options');
  const search = el.querySelector('.term-search');
  const paintSelected = () => {
    selBox.innerHTML = selected.size
      ? [...selected].map(id => { const t = byId.get(id); return t
          ? `<span class="term-chip">${esc(t.name)}<button type="button" data-remove-term="${id}"
              aria-label="Remover ${esc(t.name)}">${icon('x','icon icon-sm')}</button></span>` : ''; }).join('')
      : '<span class="muted small">Nenhum selecionado.</span>';
    selBox.querySelectorAll('[data-remove-term]').forEach(b => b.onclick = () => {
      selected.delete(+b.dataset.removeTerm); paint(); onChange?.([...selected]);
    });
  };
  const paintOptions = () => {
    const q = normSearch(search.value.trim());
    const list = terms.filter(t => !q || normSearch(t.name + ' ' + t.description).includes(q));
    optBox.innerHTML = list.length ? list.map(t =>
      `<label class="term-option"><input type="checkbox" value="${t.id}" ${selected.has(t.id) ? 'checked' : ''}>
        <span class="term-option-main"><strong>${esc(t.name)}</strong><small class="term-desc">${esc(t.description)}</small></span>
        <span class="badge" title="Livros no catálogo">${t.book_count}</span></label>`).join('')
      : '<p class="muted small">Nada no catálogo com esse nome.</p>';
    optBox.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.onchange = () => {
      if (cb.checked) selected.add(+cb.value); else selected.delete(+cb.value);
      paintSelected(); onChange?.([...selected]);
    });
  };
  const paint = () => { paintSelected(); paintOptions(); };
  search.oninput = paintOptions;
  paint();
  const toggle = el.querySelector('[data-suggest-toggle]');
  if (toggle) {
    const form = el.querySelector('[data-suggest-form]');
    toggle.onclick = () => { form.hidden = !form.hidden;
      if (!form.hidden) form.querySelector('[data-suggest-name]').focus(); };
    const sendBtn = el.querySelector('[data-suggest-send]');
    sendBtn.onclick = async () => {
      if (sendBtn.disabled) return;
      const name = el.querySelector('[data-suggest-name]').value.trim();
      const description = el.querySelector('[data-suggest-desc]').value.trim();
      sendBtn.disabled = true; const old = sendBtn.textContent;
      sendBtn.textContent = 'Enviando…';
      try {
        const r = await api('/terms/suggest', { method: 'POST', body: { kind, name, description } });
        toast(r.note || 'Sugestão enviada!');
        form.hidden = true;
        el.querySelector('[data-suggest-name]').value = '';
        el.querySelector('[data-suggest-desc]').value = '';
        if (!r.pending && r.term) { // admin: já entrou no catálogo
          delete termCatalogCache[kind];
          await bindTermPicker(el, [...selected, r.term.id], onChange);
          onChange?.(el._getSelected());
        }
      } catch (err) { toast(err.message); }
      finally { sendBtn.disabled = false; sendBtn.textContent = old; }
    };
  }
  return el._getSelected;
}
/* Revisão pós-importação/cadastro: sugestões automáticas por
   palavras-chave da sinopse, rotuladas com honestidade. Confirmar
   vincula; ignorar não vincula nada e não trava o fluxo. */
function maybeShowTermReview(result, onDone) {
  const sug = result?.term_suggestions, book = result?.book;
  const has = sug && book && ((sug.tropes || []).length || (sug.gatilhos || []).length);
  if (!has) { onDone?.(); return; }
  document.getElementById('termReviewOverlay')?.remove();
  const sugGroup = (title, items, kind) => items?.length ? `
    <h3>${title}</h3>
    ${items.map(t => `<label class="term-option">
      <input type="checkbox" data-sug-kind="${kind}" value="${t.id}" checked>
      <span class="term-option-main"><strong>${esc(t.name)}</strong>
      <small>palavra-chave na sinopse: “${esc(t.matched)}”</small></span></label>`).join('')}` : '';
  document.body.insertAdjacentHTML('beforeend', `
  <div class="scan-overlay" id="termReviewOverlay" role="dialog" aria-modal="true"
      aria-labelledby="termReviewTitle">
    <div class="card scan-card term-review-card">
      <div class="scan-head"><h2 id="termReviewTitle">${icon('sparkle','icon icon-sm')} Revisar tropes e gatilhos</h2>
        <button type="button" class="btn small secondary scan-close" data-review-skip>Agora não</button></div>
      <p class="small"><strong>${esc(book.title)}</strong>, de ${esc(book.author)}</p>
      <p class="muted small">${esc(sug.label)}</p>
      ${sugGroup('Tropes sugeridas', sug.tropes, 'trope')}
      ${sugGroup('Gatilhos sugeridos', sug.gatilhos, 'gatilho')}
      <details class="term-review-add"><summary>Adicionar outras do catálogo</summary>
        ${termPickerHtml('reviewTropes', 'trope', 'Tropes')}
        ${termPickerHtml('reviewGatilhos', 'gatilho', 'Gatilhos')}
      </details>
      <div class="scan-confirm-actions" style="margin-top:1rem">
        <button type="button" class="btn" data-review-confirm>${icon('check','icon icon-sm')} Confirmar selecionados</button>
        <button type="button" class="btn secondary" data-review-skip>Ignorar sugestões</button>
      </div>
    </div>
  </div>`);
  const overlay = document.getElementById('termReviewOverlay');
  bindTermPicker(document.getElementById('reviewTropes'), []);
  bindTermPicker(document.getElementById('reviewGatilhos'), []);
  const close = () => { overlay.remove(); onDone?.(); };
  overlay.querySelectorAll('[data-review-skip]').forEach(b => b.onclick = close);
  overlay.addEventListener('pointerdown', e => { if (e.target === overlay) close(); });
  const confirmBtn = overlay.querySelector('[data-review-confirm]');
  confirmBtn.onclick = async () => {
    if (confirmBtn.disabled) return;
    confirmBtn.disabled = true; const old = confirmBtn.innerHTML;
    confirmBtn.textContent = 'Salvando…';
    const checked = kind => [...overlay.querySelectorAll(`[data-sug-kind="${kind}"]:checked`)]
      .map(cb => +cb.value);
    const tropeIds = [...new Set([...(book.tropes || []).map(t => t.id),
      ...checked('trope'), ...pickerValue('reviewTropes')])];
    const triggerIds = [...new Set([...(book.gatilhos || []).map(t => t.id),
      ...checked('gatilho'), ...pickerValue('reviewGatilhos')])];
    try {
      await api('/books/' + book.id, { method: 'PUT',
        body: { trope_ids: tropeIds, trigger_ids: triggerIds } });
      toast('Tropes e gatilhos salvos no livro!');
      close();
    } catch (err) {
      toast(err.message);
      confirmBtn.disabled = false; confirmBtn.innerHTML = old;
    }
  };
  confirmBtn.focus();
}
/* Índice de tropes e gatilhos */
async function viewTermsIndex() {
  const [tropesD, gatilhosD] = await Promise.all([
    api('/terms?kind=trope'), api('/terms?kind=gatilho')]);
  const termCard = t => `<article class="card term-card">
    <h3><a href="${termHref(t)}">${esc(t.name)}</a>
      ${t.is_favorite ? `<span class="fav-ic" title="Você acompanha esta trope">${icon('heart','icon icon-sm')}</span>` : ''}
      ${t.is_hidden ? `<span class="badge gold" title="Oculto nas suas preferências">${icon('ban','icon icon-sm')} oculto p/ você</span>` : ''}</h3>
    <p class="muted small term-desc">${esc(t.description)}</p>
    <p class="small"><strong>${t.book_count}</strong> ${t.book_count === 1 ? 'livro' : 'livros'} no catálogo</p>
  </article>`;
  app.innerHTML = `<h1 class="page-title">${icon('heart','icon title-ic')} Tropes e gatilhos</h1>
    <p class="muted">Descubra livros pelas tropes que você ama — e proteja sua leitura
      escolhendo quais gatilhos ocultar em <a href="#/configuracoes">Configurações</a>.</p>
    <div class="actions"><a class="btn" href="#/descobrir">${icon('search','icon icon-sm')} Encontre sua próxima leitura</a></div>
    <h2 class="section">${icon('heart','icon icon-sm')} Tropes</h2>
    <div class="grid term-grid">${tropesD.terms.map(termCard).join('')}</div>
    <h2 class="section">${icon('warning','icon icon-sm')} Gatilhos e avisos de conteúdo</h2>
    <div class="grid term-grid">${gatilhosD.terms.map(termCard).join('')}</div>`;
}
/* Página de uma trope ou de um gatilho */
async function viewTermPage(kind, slug, params) {
  const qs = new URLSearchParams();
  for (const k of ['genre', 'pages', 'rating']) if (params.get(k)) qs.set(k, params.get(k));
  const d = await api(`/terms/${kind}/${encodeURIComponent(slug)}` + (qs.toString() ? '?' + qs : ''));
  const t = d.term;
  const isTrope = kind === 'trope';
  const base = `#/${isTrope ? 'trope' : 'gatilho'}/${slug}`;
  const filterHash = patch => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    return base + (next.toString() ? '?' + next : '');
  };
  const section = (title, books) => books?.length
    ? `<h2 class="section">${title}</h2><div class="grid">${books.map(bookCard).join('')}</div>` : '';
  const hasFilters = !!(d.filters.genre || d.filters.pages || d.filters.rating);
  app.innerHTML = `<p><a class="btn small secondary" href="#/tropes">${icon('back','icon icon-sm')} Tropes e gatilhos</a></p>
    <h1 class="page-title">${icon(isTrope ? 'heart' : 'warning','icon title-ic')} ${esc(t.name)}</h1>
    <p class="term-desc">${esc(t.description)}</p>
    <p class="muted"><strong>${t.book_count}</strong> ${t.book_count === 1 ? 'livro' : 'livros'} no catálogo
      ${isTrope ? 'com esta trope' : 'com este aviso de conteúdo'}.</p>
    <div class="actions">
      ${isTrope && me ? `<button type="button" class="btn ${t.is_favorite ? 'liked' : ''}" id="favTropeBtn"
          aria-pressed="${!!t.is_favorite}">${icon('heart','icon icon-sm')}
          ${t.is_favorite ? 'Acompanhando — toque para parar' : 'Favoritar e acompanhar novos livros'}</button>` : ''}
      ${isTrope && !me ? `<a class="btn secondary" href="#/entrar">Entre para acompanhar esta trope</a>` : ''}
      ${!isTrope && me ? `<button type="button" class="btn ${t.is_hidden ? 'liked' : 'secondary'}" id="hideTriggerBtn"
          aria-pressed="${!!t.is_hidden}">${icon('ban','icon icon-sm')}
          ${t.is_hidden ? 'Oculto para você — toque para mostrar' : 'Ocultar livros com este gatilho para mim'}</button>` : ''}
      <a class="btn secondary" href="#/descobrir">${icon('search','icon icon-sm')} Encontre sua próxima leitura</a>
    </div>
    <div class="card term-filters"><h2 style="margin-top:0">${icon('search','icon icon-sm')} Filtrar livros</h2>
      <div class="row">
        <div class="field"><label>Gênero</label><select id="termGenreFilter">
          <option value="">Todos os gêneros</option>
          ${d.genres.map(g => `<option value="${esc(g.genre)}" ${d.filters.genre === g.genre ? 'selected' : ''}>${esc(g.genre)} (${g.c})</option>`).join('')}
        </select></div>
        <div class="field"><label>Páginas</label><select id="termPagesFilter">
          <option value="" ${!d.filters.pages ? 'selected' : ''}>Qualquer tamanho</option>
          <option value="curtos" ${d.filters.pages === 'curtos' ? 'selected' : ''}>Curtos (até 200)</option>
          <option value="medios" ${d.filters.pages === 'medios' ? 'selected' : ''}>Médios (201–400)</option>
          <option value="longos" ${d.filters.pages === 'longos' ? 'selected' : ''}>Longos (mais de 400)</option>
        </select></div>
        <div class="field"><label>Avaliação mínima</label><select id="termRatingFilter">
          <option value="" ${!d.filters.rating ? 'selected' : ''}>Qualquer avaliação</option>
          ${[3, 4, 4.5].map(r => `<option value="${r}" ${+d.filters.rating === r ? 'selected' : ''}>${String(r).replace('.', ',')} ou mais</option>`).join('')}
        </select></div>
      </div>
      ${hasFilters ? `<p class="small"><a href="${base}">Limpar filtros</a></p>` : ''}
    </div>
    ${hasFilters ? '' : section(`${icon('flame','icon icon-sm')} Mais populares`, d.popular)
      + section(`${icon('sparkle','icon icon-sm')} Lançamentos recentes`, d.recent)
      + section(`${icon('pin','icon icon-sm')} Nacionais`, d.nacionais)}
    <h2 class="section">${icon('shelf','icon icon-sm')} ${hasFilters ? 'Livros com esses filtros' : 'Todos os livros'} (${d.books.length})</h2>
    ${d.books.length ? `<div class="grid">${d.books.map(bookCard).join('')}</div>`
      : `<div class="empty">Nenhum livro ${hasFilters ? 'com esses filtros' : 'aqui ainda'}. ${hasFilters ? `<a href="${base}">Limpar filtros</a>` : 'Quando um livro entrar, ele aparece nesta página.'}</div>`}`;
  const bindFilter = (id, key) => {
    const el = document.getElementById(id);
    if (el) el.onchange = () => { location.hash = filterHash({ [key]: el.value }); };
  };
  bindFilter('termGenreFilter', 'genre');
  bindFilter('termPagesFilter', 'pages');
  bindFilter('termRatingFilter', 'rating');
  const favBtn = document.getElementById('favTropeBtn');
  if (favBtn) favBtn.onclick = async () => {
    if (favBtn.disabled) return;
    favBtn.disabled = true;
    try {
      const r = await api(`/terms/${t.id}/favorite`, { method: 'POST', body: {} });
      toast(r.note);
      render();
    } catch (err) { toast(err.message); favBtn.disabled = false; }
  };
  const hideBtn = document.getElementById('hideTriggerBtn');
  if (hideBtn) hideBtn.onclick = async () => {
    if (hideBtn.disabled) return;
    hideBtn.disabled = true;
    try {
      const prefs = await api('/me/content-prefs');
      const ids = new Set(prefs.hidden.map(h => h.id));
      if (ids.has(t.id)) ids.delete(t.id); else ids.add(t.id);
      const r = await api('/me/content-prefs', { method: 'PUT', body: { trigger_ids: [...ids] } });
      toast(r.note);
      render();
    } catch (err) { toast(err.message); hideBtn.disabled = false; }
  };
}
/* Pesquisa combinada */
async function viewDiscover(params) {
  const meta = await api('/discover/meta').catch(() => ({ genres: [], nationalities: [] }));
  const presetAuthor = params.get('autor') || '';
  app.innerHTML = `<h1 class="page-title">${icon('search','icon title-ic')} Encontre sua próxima leitura</h1>
    <p class="muted">Combine as tropes que você quer (o livro precisa ter <strong>todas</strong>),
      os gatilhos que prefere evitar, gênero, nacionalidade e tamanho.
      Suas preferências de ocultação também valem aqui.</p>
    <div class="card">
      ${termPickerHtml('discoverTropes', 'trope', 'Tropes desejadas', 'O livro precisa ter todas as tropes selecionadas.')}
      ${termPickerHtml('discoverAvoid', 'gatilho', 'Gatilhos a evitar', 'Livros com qualquer um destes ficam fora do resultado.')}
      <div class="row">
        <div class="field"><label>Gênero</label><select id="discoverGenre">
          <option value="">Todos os gêneros</option>
          ${meta.genres.map(g => `<option value="${esc(g.genre)}">${esc(g.genre)} (${g.c})</option>`).join('')}
        </select></div>
        <div class="field"><label>Nacionalidade do autor(a)</label><select id="discoverNationality">
          <option value="">Todas</option>
          ${meta.nationalities.map(n => `<option value="${esc(n.nationality)}">${esc(n.nationality)} (${n.c})</option>`).join('')}
        </select></div>
        <div class="field"><label>Autor(a)</label>
          <input id="discoverAuthor" value="${esc(presetAuthor)}" placeholder="Nome do autor ou autora"></div>
      </div>
      <div class="row">
        <div class="field"><label>Páginas — mínimo</label>
          <input id="discoverPagesMin" type="number" min="0" placeholder="Ex.: 150"></div>
        <div class="field"><label>Páginas — máximo</label>
          <input id="discoverPagesMax" type="number" min="0" placeholder="Ex.: 400"></div>
      </div>
      <div class="actions">
        <button type="button" class="btn" id="discoverBtn">${icon('search','icon icon-sm')} Buscar livros</button>
        <a class="btn secondary" href="#/tropes">Ver todas as tropes e gatilhos</a>
      </div>
    </div>
    <div id="discoverResults" aria-live="polite"></div>`;
  await Promise.all([
    bindTermPicker(document.getElementById('discoverTropes'), []),
    bindTermPicker(document.getElementById('discoverAvoid'), []),
  ]);
  const btn = document.getElementById('discoverBtn');
  const results = document.getElementById('discoverResults');
  const run = async () => {
    if (btn.disabled) return;
    btn.disabled = true; const old = btn.innerHTML;
    btn.textContent = 'Buscando…';
    const qs = new URLSearchParams();
    const tropes = pickerValue('discoverTropes');
    const avoid = pickerValue('discoverAvoid');
    if (tropes.length) qs.set('tropes', tropes.join(','));
    if (avoid.length) qs.set('avoid', avoid.join(','));
    const genre = document.getElementById('discoverGenre').value;
    const nationality = document.getElementById('discoverNationality').value;
    const author = document.getElementById('discoverAuthor').value.trim();
    const pMin = document.getElementById('discoverPagesMin').value;
    const pMax = document.getElementById('discoverPagesMax').value;
    if (genre) qs.set('genre', genre);
    if (nationality) qs.set('nationality', nationality);
    if (author) qs.set('author', author);
    if (pMin) qs.set('pages_min', pMin);
    if (pMax) qs.set('pages_max', pMax);
    try {
      const d = await api('/discover' + (qs.toString() ? '?' + qs : ''));
      results.innerHTML = `<h2 class="section">${icon('shelf','icon icon-sm')} ${d.count} ${d.count === 1 ? 'livro encontrado' : 'livros encontrados'}</h2>`
        + (d.books.length ? `<div class="grid">${d.books.map(bookCard).join('')}</div>`
          : '<div class="empty">Nenhum livro com essa combinação ainda. Tente tirar uma trope ou um filtro.</div>');
      results.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      results.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
    } finally { btn.disabled = false; btn.innerHTML = old; }
  };
  btn.onclick = run;
  if (presetAuthor) run();
}

async function viewExplore(params) {
  const genre = params.get('genre') || '';
  const onlyPd = params.get('ler') === '1';
  const format = params.get('formato') || '';
  const qs = new URLSearchParams();
  if (genre) qs.set('genre', genre);
  if (format) qs.set('format', format);
  const { books: allBooks } = await api('/books' + (qs.toString() ? '?' + qs : ''));
  /* gêneros do catálogo inteiro, para o filtro de formato não esconder chips */
  const { books: catalog } = format || genre ? await api('/books') : { books: allBooks };
  const genres = [...new Set(catalog.map(b => b.genre).filter(Boolean))];
  const books = onlyPd ? allBooks.filter(b => b.public_domain) : allBooks;
  const exploreHash = patch => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    return '#/explorar' + (next.toString() ? '?' + next : '');
  };
  app.innerHTML = `<h1 class="page-title">${icon('compass','icon title-ic')} Explorar livros</h1>
    <div class="actions explore-actions">
      <a class="btn" href="#/descobrir">${icon('search','icon icon-sm')} Encontre sua próxima leitura</a>
      <a class="btn secondary" href="#/tropes">${icon('heart','icon icon-sm')} Tropes e gatilhos</a>
    </div>
    <div class="chips" role="group" aria-label="Formato">
    <button class="chip ${!format ? 'active' : ''}" data-format="">Todos</button>
    <button class="chip ${format === 'físico' ? 'active' : ''}" data-format="físico">${icon('book','icon icon-sm')} Físicos</button>
    <button class="chip ${format === 'e-book' ? 'active' : ''}" data-format="e-book">${icon('ebook','icon icon-sm')} E-books</button></div>
    <div class="chips"><button class="chip ${!genre && !onlyPd ? 'active' : ''}" data-genre="">Todos os gêneros</button>
    <button class="chip ${onlyPd ? 'active' : ''}" data-pd="1">${icon('book','icon icon-sm')} Ler agora · domínio público</button>
    ${genres.map(g => `<button class="chip ${genre === g ? 'active' : ''}" data-genre="${esc(g)}">${esc(g)}</button>`).join('')}</div>
    ${moodPickerHtml()}
    <div class="grid">${books.map(bookCard).join('') || '<div class="empty">Nenhum livro encontrado.</div>'}</div>
    ${me ? `<div class="card"><h2>${icon('plus','icon icon-sm')} Cadastrar livro no catálogo</h2>
      <div class="scan-entry">${scanBtnHtml()}
        <p class="muted small">Escaneie o código de barras ou digite o ISBN/ASIN por escrito — a gente busca os dados e a capa.</p></div>
      <form id="newBook"><div class="row"><div class="field"><label>Título*</label><input name="title" required></div>
      <div class="field"><label>Autor(a)*</label><input name="author" required></div></div>
      <div class="row"><div class="field"><label>Gênero</label><input name="genre"></div>
      <div class="field"><label>Formato</label>${formatSelectHtml()}</div>
      <div class="field"><label>ISBN (busca a capa oficial)</label><input name="isbn" placeholder="978…"></div>
      <div class="field"><label>ASIN (Kindle, busca a capa)</label><input name="asin" placeholder="B0… ou link da Amazon"></div></div>
      <div class="row"><div class="field"><label>Páginas</label><input name="pages" type="number" min="0"></div>
      <div class="field"><label>Ano</label><input name="year" type="number"></div>
      <div class="field"><label>Classificação indicativa</label>${ageRatingSelectHtml('Livre')}</div>
      <div class="field"><label>Nacionalidade do autor(a)</label><input name="nationality" placeholder="ex.: brasileira"></div></div>
      <div class="field"><label>Sinopse</label><textarea name="synopsis"></textarea></div>
      <div class="field"><label>URL da capa (opcional)</label><input name="cover_url"></div>
      ${termPickerHtml('newBookTropes', 'trope', 'Tropes do livro', 'Escolha do catálogo padronizado; pode marcar várias.')}
      ${termPickerHtml('newBookGatilhos', 'gatilho', 'Avisos de gatilhos', 'Escolha do catálogo padronizado; ajuda quem prefere evitar certos conteúdos.')}
      <button class="btn">Cadastrar livro</button></form></div>` : ''}`;
  app.querySelectorAll('[data-format]').forEach(c => c.onclick = () =>
    location.hash = exploreHash({ formato: c.dataset.format }));
  app.querySelectorAll('[data-genre]').forEach(c => c.onclick = () =>
    location.hash = exploreHash({ genre: c.dataset.genre, ler: '' }));
  app.querySelectorAll('[data-pd]').forEach(c => c.onclick = () =>
    location.hash = exploreHash({ ler: onlyPd ? '' : '1', genre: '' }));
  bindMoodPicker(app);
  const form = document.getElementById('newBook');
  if (form) {
    bindTermPicker(document.getElementById('newBookTropes'), []);
    bindTermPicker(document.getElementById('newBookGatilhos'), []);
    form.onsubmit = async e => { e.preventDefault();
      const submitBtn = form.querySelector('button[type="submit"], button.btn');
      if (submitBtn?.disabled) return;
      if (submitBtn) submitBtn.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      body.trope_ids = pickerValue('newBookTropes');
      body.trigger_ids = pickerValue('newBookGatilhos');
      try { const r = await api('/books', { method: 'POST', body });
        toast(r.note || 'Livro cadastrado!');
        maybeShowTermReview(r, () => {
          if (r.book) location.hash = '#/livro/' + r.book.id; else render();
        });
      } catch (err) { toast(err.message); if (submitBtn) submitBtn.disabled = false; } };
  }
}
async function viewBook(id) {
  const { book: b, reviews, similar, gallery: fanGallery = [], gallery_total: fanGalleryTotal = 0 } = await api('/books/' + id);
  registerGalleryItems(fanGallery);
  const [{links:buyLinks},{editions},{history},contentPrefs] = await Promise.all([
    api(`/books/${id}/purchase-links`).catch(()=>({links:[]})),
    api(`/books/${id}/editions`).catch(()=>({editions:[]})),
    api(`/books/${id}/history`).catch(()=>({history:[]})),
    me ? api('/me/content-prefs').catch(()=>({hidden:[]})) : Promise.resolve({hidden:[]})]);
  const hiddenIds = new Set((contentPrefs.hidden || []).map(h => h.id));
  const bookHiddenTriggers = (b.gatilhos || []).filter(t => hiddenIds.has(t.id));
  app.innerHTML = `<div class="detail"><div>${coverImg(b)}
    ${me ? `<div class="card" style="margin-top:1rem"><label>Minha estante</label>
      <select id="statusSel"><option value="">— não está na minha biblioteca —</option>
      ${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${b.my_status === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <label style="margin-top:.6rem"><input type="checkbox" id="favChk" ${b.my_favorite ? 'checked' : ''} style="width:auto"> ${icon('heart','icon icon-sm')} Favorito</label>
      <div class="actions"><button class="btn small" id="saveLib">Salvar na biblioteca</button>
      <a class="btn small secondary" href="#/diario?book=${b.id}">${icon('diary','icon icon-sm')} Registrar no diário</a></div></div>` : ''}
    </div><div><h1 style="margin-top:0">${esc(b.title)}</h1>
    <p class="muted">por <strong>${esc(b.author)}</strong>${b.year ? ' · ' + b.year : ''}${b.pages ? ' · ' + b.pages + ' páginas' : ''}
    ${b.genre ? ' · ' + esc(b.genre) : ''} · Classificação: ${esc(b.age_rating || 'Livre')}</p>
    ${isEbook(b) ? `<p>${ebookBadge(b)}</p>` : ''}
    <p>${b.avg_rating ? `${icon('star','icon icon-sm')} <strong>${b.avg_rating}</strong> (${b.ratings_count} avaliações)` : 'Ainda sem avaliações — seja a primeira pessoa a avaliar!'}</p>
    ${(b.tropes || []).length ? `<div class="book-terms"><strong>${icon('heart','icon icon-sm')} Tropes:</strong>
      <span class="term-chip-row">${b.tropes.map(t =>
        `<a class="term-chip term-chip-link" href="${termHref(t)}">${esc(t.name)}</a>`).join('')}</span></div>` : ''}
    ${((b.gatilhos || []).length || b.triggers) ? `<details class="content-warnings">
      <summary>${icon('warning','icon icon-sm')} Avisos de conteúdo (${(b.gatilhos || []).length + (b.triggers ? 1 : 0)}) — ver detalhes</summary>
      ${bookHiddenTriggers.length ? `<p class="small"><span class="badge gold">${icon('ban','icon icon-sm')}
        Este livro tem ${bookHiddenTriggers.length === 1 ? 'um conteúdo' : 'conteúdos'} que você escolheu ocultar
        nas suas <a href="#/configuracoes">preferências</a>. Os detalhes estão logo abaixo, só porque você pediu para ver.</span></p>` : ''}
      ${(b.gatilhos || []).map(t => `<p class="small"><a class="term-chip term-chip-link term-chip-warning"
          href="${termHref(t)}">${icon('warning','icon icon-sm')} ${esc(t.name)}</a>
          <span class="muted term-desc">${esc(t.description)}</span></p>`).join('')}
      ${b.triggers ? `<p class="small"><span class="badge gold">Outros avisos (texto livre antigo):</span> ${esc(b.triggers)}</p>` : ''}
    </details>` : ''}
    <p>${esc(b.synopsis || 'Sem sinopse cadastrada.')}</p>
    ${me && (me.is_admin || me.id === b.created_by) ? `<details class="synopsis-edit">
      <summary>${icon('pen','icon icon-sm')} Editar livro (sinopse, classificação, tropes e gatilhos)</summary>
      <form id="bookEditForm">
        <div class="field"><label>Sinopse</label><textarea name="synopsis" rows="5"
          placeholder="Sinopse do livro…">${esc(b.synopsis || '')}</textarea></div>
        <div class="row">
          <div class="field"><label>Classificação indicativa</label>${ageRatingSelectHtml(b.age_rating)}</div>
          <div class="field"><label>Gênero</label><input name="genre" value="${esc(b.genre || '')}"></div>
          <div class="field"><label>Nacionalidade do autor(a)</label>
            <input name="nationality" value="${esc(b.nationality || '')}" placeholder="ex.: brasileira"></div>
        </div>
        ${termPickerHtml('editBookTropes', 'trope', 'Tropes do livro')}
        ${termPickerHtml('editBookGatilhos', 'gatilho', 'Avisos de gatilhos')}
        <div class="actions"><button class="btn small">Salvar alterações</button></div>
      </form></details>` : ''}
    ${me && me.is_admin ? `<div class="card danger-zone">
      <strong>${icon('shield','icon icon-sm')} Administração</strong>
      <p class="muted small">Excluir remove o livro do catálogo, das bibliotecas e estantes,
        das edições e do texto de leitura. Não dá para desfazer.</p>
      <button type="button" class="btn small danger" id="deleteBookBtn">${icon('trash','icon icon-sm')} Excluir livro</button>
    </div>` : ''}
    <div class="actions share-actions">${shareBtnHtml(bookShareUrl(b),
      b.title + ', de ' + b.author,
      '“' + b.title + '”, de ' + b.author + ' — veja no Biblibooks')}</div>
    ${b.public_domain ? `<div class="pd-box">${pdBadge(b)}
      <p class="small">Texto completo dentro do Biblibooks, para folhear e ler capítulo a capítulo${b.text_lang !== 'pt' ? ` — em <strong>${esc(b.text_lang_label)}</strong>, porque a tradução em português ainda tem direitos do tradutor` : ''}. Sua posição de leitura fica salva.</p>
      <button type="button" class="btn" id="readNowBtn">${icon('book','icon icon-sm')} Ler agora</button>
      <button type="button" class="btn secondary" id="kindleBtn">${icon('diary','icon icon-sm')} Ler no modo Kindle</button>
      ${offlineBoxHtml(b, true)}</div>` : ''}
    ${b.isbn || b.asin ? `<p class="muted small">${b.isbn ? 'ISBN ' + esc(b.isbn) : ''}${b.isbn && b.asin ? ' · ' : ''}${asinLinkHtml(b.asin)}</p>` : ''}
    <h2 class="section">${icon('palette','icon icon-sm')} Ilustrações de fãs${fanGalleryTotal ? ` (${fanGalleryTotal})` : ''}</h2>
    ${fanGallery.length ? `<div class="fan-gallery-grid">${fanGallery.map(g => galleryThumbHtml(g)).join('')}</div>
      <p class="small"><a href="#/galeria">${icon('palette','icon icon-sm')} Ver a galeria completa</a>${fanGalleryTotal > fanGallery.length ? ` <span class="muted">· mostrando ${fanGallery.length} de ${fanGalleryTotal}</span>` : ''}</p>`
      : `<p class="muted small">Ainda não há ilustrações de fãs aprovadas para este livro.
        <a href="#/galeria">Enviar uma ilustração na galeria</a> — ela aparece aqui automaticamente depois da aprovação.</p>`}
    <h2 class="section">${icon('message','icon icon-sm')} Resenhas dos leitores</h2>
    ${reviews.length ? reviews.map(r => `<div class="card" style="margin-bottom:.7rem">
      <div class="post-head">${avatarHtml(r, 38)}<div class="post-head-main"><span class="name-with-badges"><strong>${userLink(r)}</strong>${profileBadgesHtml(r)}</span> <span class="muted">@${esc(r.username)}</span>${pendingBadge(r)}
      ${r.rating ? '<div class="small">' + icon('star','icon icon-sm star-ic') + ' ' + r.rating + '</div>' : ''}</div></div>
      <p>${linkify(r.review)}</p></div>`).join('') : '<div class="empty">Nenhuma resenha ainda.</div>'}
    <h2 class="section">${icon('cart','icon icon-sm')} Onde comprar</h2>
    ${buyLinks.length?buyLinks.map(l=>`<p><a class="btn small secondary" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer ${l.is_affiliate?'sponsored':''}" data-buy-click="${l.id}">${esc(l.store)}${l.price?' · '+esc(l.price):''} ↗</a>
      ${l.is_affiliate?'<span class="badge gold">link afiliado</span>':''}${pendingBadge(l)}</p>`).join('')
      :'<p class="muted small">Nenhum link de compra cadastrado. Links afiliados são sempre identificados.</p>'}
    ${me?`<form id="buyForm" class="row"><input name="store" placeholder="Loja" required>
      <input name="url" placeholder="https://…" required><input name="price" placeholder="R$">
      <label style="flex:none"><input type="checkbox" name="is_affiliate" style="width:auto"> afiliado</label>
      <button class="btn small" style="flex:none">Adicionar link</button></form>`:''}
    <h2 class="section">${icon('shelf','icon icon-sm')} Edições</h2>
    ${editions.length?editions.map(e=>`<div class="edition-row">
      ${e.cover_url?`<img class="edition-cover" src="${esc(String(e.cover_url).replace(/-L\.jpg/,'-M.jpg'))}" alt="Capa da edição ${esc(e.format||'')}" loading="lazy" onerror="this.remove()">`:''}
      <div class="small"><strong>${esc(e.publisher||'Editora')}</strong> ${e.year?'· '+e.year:''}
      · ${isEbook(e)?ebookBadge(e):esc(e.format||'físico')}${e.pages?' · '+e.pages+' págs':''}
      ${e.isbn?'<br>ISBN '+esc(e.isbn):''}${e.asin?'<br>'+asinLinkHtml(e.asin):''}${pendingBadge(e)}</div></div>`).join('')
      :'<p class="muted small">Nenhuma edição cadastrada além da principal.</p>'}
    ${me?`<form id="edForm" class="edition-form">
      <input name="publisher" placeholder="Editora" aria-label="Editora">
      <input name="year" type="number" placeholder="Ano" aria-label="Ano">
      ${formatSelectHtml()}
      <input name="isbn" placeholder="ISBN da edição" aria-label="ISBN da edição">
      <input name="asin" placeholder="ASIN (Kindle) ou link da Amazon" aria-label="ASIN da edição">
      <input name="cover_url" placeholder="URL da capa (opcional)" aria-label="URL da capa da edição">
      <button class="btn small secondary">Adicionar edição</button></form>`:''}
    ${history.length?`<h2 class="section">${icon('clock','icon icon-sm')} Histórico do catálogo</h2>${history.map(h=>
      `<p class="small muted">${esc((h.created_at||'').slice(0,16))} · ${esc(h.action)} ${esc(h.details)} ${h.username?'por @'+esc(h.username):''}</p>`).join('')}`:''}
    ${similar.length ? `<h2 class="section">${icon('universe','icon icon-sm')} Livros semelhantes</h2><div class="grid">${similar.map(bookCard).join('')}</div>` : ''}
    </div></div>`;
  const readNow = document.getElementById('readNowBtn');
  if (readNow) readNow.onclick = () => openBookReader(b, { startAtSaved: true });
  const kindleBtn = document.getElementById('kindleBtn');
  if (kindleBtn) kindleBtn.onclick = () => openKindleReader(b);
  bindOfflineBoxes(app);
  app.querySelectorAll('[data-buy-click]').forEach(a=>a.onclick=()=>{fetch('/api/purchase-links/'+a.dataset.buyClick+'/click',{method:'POST'}).catch(()=>{});});
  const bf=document.getElementById('buyForm');if(bf)bf.onsubmit=async e=>{e.preventDefault();
    const body=Object.fromEntries(new FormData(bf));body.is_affiliate=!!body.is_affiliate;
    try{const r=await api(`/books/${b.id}/purchase-links`,{method:'POST',body});toast(r.note||'Link adicionado!');render();}
    catch(err){toast(err.message);}};
  const ef2=document.getElementById('edForm');if(ef2)ef2.onsubmit=async e=>{e.preventDefault();
    try{const r=await api(`/books/${b.id}/editions`,{method:'POST',body:Object.fromEntries(new FormData(ef2))});
     toast(r.note||'Edição cadastrada!');render();}catch(err){toast(err.message);}};
  const editForm = document.getElementById('bookEditForm');
  if (editForm) {
    bindTermPicker(document.getElementById('editBookTropes'), (b.tropes || []).map(t => t.id));
    bindTermPicker(document.getElementById('editBookGatilhos'), (b.gatilhos || []).map(t => t.id));
    editForm.onsubmit = async e => { e.preventDefault();
      const submitBtn = editForm.querySelector('button.btn');
      if (submitBtn?.disabled) return;
      if (submitBtn) submitBtn.disabled = true;
      const body = Object.fromEntries(new FormData(editForm));
      body.trope_ids = pickerValue('editBookTropes');
      body.trigger_ids = pickerValue('editBookGatilhos');
      try { const r = await api('/books/' + b.id, { method: 'PUT', body });
        toast(r.note || 'Livro atualizado!'); render();
      } catch (err) { toast(err.message); if (submitBtn) submitBtn.disabled = false; } };
  }
  const delBook = document.getElementById('deleteBookBtn');
  if (delBook) delBook.onclick = async () => {
    if (!confirm(`Excluir o livro “${b.title}”, de ${b.author}?\n\nEle sai do catálogo, das bibliotecas e estantes dos leitores, das edições e do texto de leitura. Isso é irreversível.`)) return;
    delBook.disabled = true;
    try {
      const r = await api('/books/' + b.id, { method: 'DELETE' });
      toast(r.note || 'Livro excluído.');
      location.hash = '#/explorar';
    } catch (err) { toast(err.message); delBook.disabled = false; }
  };
  const save = document.getElementById('saveLib');
  if (save) save.onclick = async () => {
    const status = document.getElementById('statusSel').value;
    try {
      if (!status) { await api('/library/' + b.id, { method: 'DELETE' }); toast('Removido da biblioteca'); }
      else { await api('/library', { method: 'POST', body: { book_id: b.id, status,
        favorite: document.getElementById('favChk').checked } }); toast('Salvo em ' + STATUS[status] + ''); }
      render();
    } catch (e) { toast(e.message); } };
}

/* ---------- Estante 3D: lombadas à mostra + vista 360° (CSS 3D puro) ----------
   Lombada e contracapa são compostas a partir da edição oficial do catálogo:
   a arte/cores vêm da própria capa oficial (faixa da capa na lombada e capa
   desfocada como fundo da contracapa) e os textos são os dados reais do
   livro (título, autor, editora quando cadastrada, sinopse, ISBN). */
function spineHue(b) { let h = 0; for (const c of String(b.title || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
function spineWidth(b) { return Math.max(30, Math.min(58, Math.round(22 + (b.pages || 280) / 16))); }
function spineStyle(b) {
  const cover = b.cover_url ? `background-image:linear-gradient(90deg,rgba(0,0,0,.42),rgba(0,0,0,.08) 30%,rgba(255,255,255,.16) 50%,rgba(0,0,0,.14) 72%,rgba(0,0,0,.5)),url('${esc(b.cover_url)}');` : '';
  const seed = spineHue(b);
  // inclinação e profundidade naturais, estáveis por livro (como numa estante real)
  const lean = (((seed % 13) - 6) / 10).toFixed(2);        // -0,6° a +0,6°
  const pull = (seed % 5 === 0) ? -3 : (seed % 7 === 0) ? 2 : 0; // alguns levemente puxados/recuados
  return `--sw:${spineWidth(b)}px;--hue:${seed};--hs:${(0.93 + (seed % 8) / 100).toFixed(2)};--lean:${lean}deg;--pull:${pull}px;${cover}`;
}
function shelf3dBook(b) {
  return `<button type="button" class="spine-book" style="${spineStyle(b)}" data-book-id="${b.id}"
      data-title="${esc(b.title)}" data-author="${esc(b.author)}"
      aria-label="Selecionar ${esc(b.title)}, de ${esc(b.author)}, para ver em 360 graus">
    <span class="spine-publisher">${esc(b.publisher || '')}</span>
    <span class="spine-title">${esc(b.title)}</span>
    <span class="spine-author">${esc(b.author)}</span>
  </button>`;
}
function shelf3dHtml(library, emptyText) {
  const perRow = innerWidth < 640 ? 8 : innerWidth < 1050 ? 12 : 16;
  const rows = [];
  if (library.length) { for (let i = 0; i < library.length; i += perRow) rows.push(library.slice(i, i + perRow)); }
  else rows.push([], []);
  return `<div class="shelf3d" id="shelf3d">
    <div class="shelf3d-scene" id="shelf3dScene" role="group"
      aria-label="Estante com as lombadas dos seus livros. Toque em um livro para selecioná-lo e vê-lo em 360 graus.">
      <div class="shelf3d-back" aria-hidden="true"></div>
      ${rows.map(row => `<div class="shelf3d-row">
        <div class="shelf3d-books">${row.map(shelf3dBook).join('')}</div>
        <div class="shelf3d-plank" aria-hidden="true"><i class="plank-top"></i><i class="plank-front"></i></div>
      </div>`).join('')}
      ${library.length ? '' : `<div class="shelf3d-empty">
        <img class="logo-img empty-logo" alt="">
        <p><strong>${esc(emptyText || 'Sua estante está esperando os primeiros livros.')}</strong></p>
        <a class="btn small" href="#/explorar">Explorar o catálogo</a></div>`}
    </div>
    <div class="shelf3d-bar">
      <span class="shelf3d-caption" id="shelf3dCaption">${library.length
        ? 'Lombadas à mostra, como numa estante de verdade · toque em um livro para ver em 360°'
        : esc(emptyText || 'Adicione livros para encher a estante')}</span>
    </div></div>`;
}
function barcodeHtml(isbn) {
  const digits = String(isbn || '').replace(/[^0-9Xx]/g, '');
  if (digits.length < 10) return '';
  let bars = '';
  for (const ch of digits) {
    const n = ch.toUpperCase() === 'X' ? 10 : +ch;
    bars += `<i style="width:${1 + (n % 3)}px"></i><i class="gap" style="width:${1 + ((n * 7) % 3)}px"></i>`;
  }
  return `<div class="book360-barcode" aria-label="ISBN ${esc(digits)}"><div class="barcode-bars" aria-hidden="true">${bars}</div><span>ISBN ${esc(digits)}</span></div>`;
}
function book360Html(b) {
  const depth = Math.max(34, Math.min(72, Math.round(26 + (b.pages || 280) / 11)));
  const meta = [b.publisher, b.year || '', b.pages ? b.pages + ' páginas' : '', b.genre].filter(Boolean).join(' · ');
  /* Sem cartão/página: o livro fica SOLTO, flutuando sobre a biblioteca
     desfocada atrás, só com controles discretos flutuando. */
  return `<div class="book360-overlay" id="book360Overlay" role="dialog" aria-modal="true"
      aria-label="Vista 360 graus de ${esc(b.title)}">
      <div class="book360-top">
        <div class="book360-title"><strong>${esc(b.title)}</strong><span>${esc(b.author)}</span></div>
        <button type="button" class="book360-close" id="book360Close" aria-label="Voltar à estante">✕</button>
      </div>
      <div class="book360-stage" id="book360Stage" tabindex="0"
        aria-label="Arraste para girar o livro e ver todos os lados. Toque no livro ou pressione Enter para abri-lo e folhear as páginas">
        <div class="book360-shadow" aria-hidden="true"></div>
        <div class="book360" id="book360" style="--bd:${depth}px;--hue:${spineHue(b)}">
          <div class="b360-face b360-front">
            <span class="book3d-fallback"><strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></span>
            ${b.cover_url ? `<img src="${esc(b.cover_url)}" alt="Capa oficial de ${esc(b.title)}" onerror="this.remove()">` : ''}
          </div>
          <div class="b360-face b360-back">
            ${b.cover_url ? `<img class="b360-back-bg" src="${esc(b.cover_url)}" alt="" aria-hidden="true" onerror="this.remove()">` : ''}
            <div class="b360-back-content">
              <strong class="b360-back-title">${esc(b.title)}</strong>
              <span class="b360-back-author">${esc(b.author)}</span>
              <p>${esc(b.synopsis || 'Sem sinopse cadastrada para esta edição.')}</p>
              ${meta ? `<p class="b360-back-meta">${esc(meta)}</p>` : ''}
              <div class="b360-back-foot">
                <span class="b360-back-brand"><img class="logo-img b360-back-logo" alt=""> Biblibooks</span>
                ${barcodeHtml(b.isbn)}
              </div>
            </div>
          </div>
          <div class="b360-face b360-spine" style="${b.cover_url ? `background-image:linear-gradient(90deg,rgba(0,0,0,.45),rgba(0,0,0,.08) 30%,rgba(255,255,255,.16) 50%,rgba(0,0,0,.14) 72%,rgba(0,0,0,.52)),url('${esc(b.cover_url)}')` : ''}">
            <span class="spine-publisher">${esc(b.publisher || '')}</span>
            <span class="spine-title">${esc(b.title)}</span>
            <span class="spine-author">${esc(b.author)}</span>
          </div>
          <div class="b360-face b360-pages" aria-hidden="true"></div>
          <div class="b360-face b360-top" aria-hidden="true"></div>
          <div class="b360-face b360-bottom" aria-hidden="true"></div>
        </div>
      </div>
      <div class="book360-controls">
        <p class="book360-hint">Arraste para girar · toque no livro para abrir</p>
        <div class="book360-views" role="group" aria-label="Ver um lado do livro">
          <button type="button" class="book360-chip" data-view="0">Capa</button>
          <button type="button" class="book360-chip" data-view="90">Lombada</button>
          <button type="button" class="book360-chip" data-view="180">Contracapa</button>
          <button type="button" class="book360-chip" data-view="-90">Páginas</button>
        </div>
        <div class="book360-actions">
          <button type="button" class="book360-ghost" id="book360Back">Voltar à estante</button>
          <a class="book360-ghost" href="#/livro/${b.id}" id="book360Open">Página do livro</a>
        </div>
      </div>
    </div>`;
}
function openBook360(b, opts = {}) {
  document.getElementById('book360Overlay')?.remove();
  document.body.insertAdjacentHTML('beforeend', book360Html(b));
  const overlay = document.getElementById('book360Overlay');
  const stage = document.getElementById('book360Stage');
  const book = document.getElementById('book360');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // vindo da estante, o livro já chega solto mostrando a capa (igual ao clone
  // que saiu da prateleira) e só se acomoda com um giro leve — sem troca de página
  let rx = opts.fromShelf && !reduced ? -12 : -8;
  let ry = opts.fromShelf && !reduced ? -10 : -24;
  let drag = null, vel = 0, raf = null, bookScale = 1, bookX = 0, bookY = 0, opening = false;
  /* Pré-carrega o folheio enquanto o livro gira: ao tocar, o livro aberto
     final já nasce com as páginas certas, sem trocar de visual depois. */
  let readerData = null, readerDataError = null;
  const readerDataPromise = api(`/books/${b.id}/folhear`)
    .then(d => { readerData = d; return d; })
    .catch(err => { readerDataError = err; throw err; });
  readerDataPromise.catch(() => {});
  const lightCache = {};
  const shadow = overlay.querySelector('.book360-shadow');
  const apply = () => {
    book.style.transform = `translate(${bookX.toFixed(1)}px,${bookY.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${bookScale.toFixed(4)})`;
    // luz dinâmica FORTE e visível: faixa de brilho varre a capa, o lado oposto
    // escurece, a face clareia/escurece com o ângulo e a sombra no chão acompanha
    const rad = ry * Math.PI / 180;
    const facing = Math.abs(Math.cos(rad));            // 1 = capa/contracapa de frente, 0 = lombada/páginas
    // luz quantizada em passos de 2%: mudar variável CSS repinta os
    // gradientes grandes da capa; em passos, o giro fica leve no celular
    const setLight = (name, value) => {
      if (lightCache[name] === value) return;
      lightCache[name] = value; book.style.setProperty(name, value);
    };
    const gloss = Math.round((50 + Math.sin(rad) * 62) / 2) * 2;
    setLight('--gloss-x', gloss + '%');
    setLight('--shade-x', (100 - gloss) + '%');
    setLight('--face-light', (Math.round((0.62 + facing * 0.5) * 50) / 50).toFixed(2));
    if (shadow) {
      const w = 0.32 + facing * 0.78;
      shadow.style.transform = `translateX(calc(-50% + ${(bookX - Math.sin(rad) * 48 * bookScale).toFixed(1)}px)) scaleX(${(w * bookScale * 1.08).toFixed(3)})`;
      shadow.style.opacity = ((0.28 + facing * 0.72) * (opening ? 0.82 : 1)).toFixed(3);
    }
  };
  const clampRx = v => Math.max(-62, Math.min(62, v));
  apply();
  if (opts.fromShelf && !reduced) {
    overlay.classList.add('book360-enter');
    const t0 = performance.now(), fromRy = ry, fromRx = rx;
    const step = now => {
      const p = Math.min(1, (now - t0) / 780), e = 1 - Math.pow(1 - p, 3);
      ry = fromRy + (-24 - fromRy) * e; rx = fromRx + (-8 - fromRx) * e; apply();
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  const close = () => { if (opening) return; cancelAnimationFrame(raf); overlay.remove();
    document.removeEventListener('keydown', onKey); };
  /* Geometria atual do livro solto, para o folheio nascer exatamente
     sobre ele e, ao fechar, pousar de volta no mesmo lugar. */
  const looseGeometry = () => {
    const r = book.getBoundingClientRect();
    return { centerX: r.left + r.width / 2, centerY: r.top + r.height / 2,
      width: book.offsetWidth || r.width, height: book.offsetHeight || r.height, rx, ry };
  };
  /* Fechar o folheio devolve o livro solto já fechado e alinhado: a capa
     fecha dentro do próprio folheio, então aqui só reaparece o 360°. */
  function restoreAfterReader() {
    if (!opening) return;
    opening = false;
    overlay.classList.remove('book360-handoff');
    stage.removeAttribute('aria-busy');
    bookScale = 1; bookX = 0; bookY = 0;
    rx = -8; ry = Math.round(ry / 360) * 360 - 24;
    apply(); stage.focus();
  }
  function prepareCloseGeometry() {
    bookScale = 1; bookX = 0; bookY = 0;
    rx = -8; ry = Math.round(ry / 360) * 360 - 24;
    apply();
    return looseGeometry();
  }
  /* Ao tocar, quem abre é o PRÓPRIO livro do folheio, já no tamanho,
     posição, mesa e controles finais. Não existe um livro "da animação"
     para trocar depois: a capa gira sobre as páginas reais e, ao pousar,
     já está no jeito certo para folhear. */
  function startOpening() {
    if (opening) return;
    opening = true;
    cancelAnimationFrame(raf); vel = 0;
    book.classList.remove('book360-anim');
    stage.setAttribute('aria-busy', 'true');
    openBookReader(b, {
      fromLoose: reduced ? null : looseGeometry(),
      data: readerData,
      dataPromise: readerData || readerDataError ? null : readerDataPromise,
      prepareCloseGeometry,
      onError: err => {
        restoreAfterReader();
        toast('Não foi possível abrir o livro agora. ' + (err.message || ''));
      },
      onCloseStart: () => restoreAfterReader()
    });
    /* O folheio já foi inserido e pintado no estado inicial alinhado;
       esconder o 360° no mesmo quadro não muda o que está na tela. */
    overlay.classList.add('book360-handoff');
  }
  const onKey = e => {
    if (document.getElementById('readerOverlay')) return;
    if (opening) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target === stage) { e.preventDefault(); startOpening(); }
    else if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') { ry -= 18; apply(); }
    else if (e.key === 'ArrowRight') { ry += 18; apply(); }
    else if (e.key === 'ArrowUp') { rx = clampRx(rx - 10); apply(); }
    else if (e.key === 'ArrowDown') { rx = clampRx(rx + 10); apply(); }
  };
  document.addEventListener('keydown', onKey);
  document.getElementById('book360Close').onclick = close;
  document.getElementById('book360Back').onclick = close;
  document.getElementById('book360Open').onclick = close;
  overlay.addEventListener('pointerdown', e => { if (e.target === overlay) close(); });
  overlay.querySelectorAll('[data-view]').forEach(btn => btn.onclick = () => {
    if (opening) return;
    const target = +btn.dataset.view;
    const base = Math.round((ry - target) / 360) * 360 + target;
    book.classList.add('book360-anim'); ry = base; rx = -8; apply();
    setTimeout(() => book.classList.remove('book360-anim'), 650);
  });
  stage.addEventListener('pointerdown', e => {
    if (opening) return;
    cancelAnimationFrame(raf); vel = 0;
    drag = { x: e.clientX, y: e.clientY, rx, ry, t: performance.now(), start: performance.now(),
      moved: 0, onBook: !!e.target.closest('.book360') };
    stage.classList.add('dragging'); stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    const now = performance.now(), dt = Math.max(1, now - drag.t);
    const nextRy = drag.ry + (e.clientX - drag.x) * 0.55;
    vel = (nextRy - ry) / dt * 16;
    ry = nextRy; rx = clampRx(drag.rx - (e.clientY - drag.y) * 0.35);
    drag.t = now; apply();
  });
  const end = e => {
    if (!drag) return;
    // toque no livro (sem arrastar) abre direto para o folheio; arrasto só gira
    const tap = e.type === 'pointerup' && drag.onBook && drag.moved < 10 &&
      performance.now() - drag.start < 600;
    drag = null; stage.classList.remove('dragging');
    if (tap) { startOpening(); return; }
    const spin = () => { if (Math.abs(vel) < 0.08) return;
      ry += vel; vel *= 0.94; apply(); raf = requestAnimationFrame(spin); };
    spin();
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.focus();
}

/* ---------- Abrir e folhear: livro aberto em 3D (CSS 3D puro) ----------
   As páginas usam só dados reais do catálogo/comunidade/leitor — nada do
   miolo protegido da obra e nenhum capítulo inventado. */
function readerPages(d) {
  const b = d.book;
  const meta = [b.publisher, b.year || '', b.pages ? b.pages + ' páginas' : '', b.genre].filter(Boolean).join(' · ');
  const pg = (cls, inner) => `<div class="reader-page-inner ${cls}">${inner}</div>`;
  const pages = [];
  const editionRows = [
    ['Título', b.title], ['Autor(a)', b.author], ['Editora', b.publisher], ['Ano', b.year || ''],
    ['Páginas', b.pages || ''], ['Gênero', b.genre], ['ISBN', b.isbn],
    ['Classificação', b.age_rating || 'Livre'], ['Avisos de conteúdo', b.triggers]
  ].filter(([, v]) => v !== '' && v != null);
  /* Ao abrir, as informações já aparecem direto (referência em vídeo):
     esquerda = título, autor e dados principais; direita = sinopse. */
  pages.push(pg('rp-info-left', `
    <p class="rp-author-top">${esc(b.author)}</p>
    <h2>${esc(b.title)}</h2>
    <div class="rp-ornament" aria-hidden="true">✦ ✦ ✦</div>
    <dl>${editionRows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${b.avg_rating ? `<p class="rp-rating">★ <strong>${b.avg_rating}</strong> · ${b.ratings_count} avaliação(ões) dos leitores</p>` : ''}`));
  pages.push(pg('rp-info-right rp-synopsis', `
    <h3>Sinopse</h3>
    <p class="rp-dropcap">${esc(b.synopsis || 'Sem sinopse cadastrada para esta edição.')}</p>
    ${meta ? `<p class="rp-meta">${esc(meta)}</p>` : ''}`));
  /* Outras edições ficam depois da primeira abertura: assim as duas
     páginas reveladas pela capa já nascem definitivas, sem mudar quando
     os dados completos chegam. */
  if (d.editions.length) pages.push(pg('rp-editions', `
    <h3>Outras edições no catálogo</h3>
    <ul class="rp-list">${d.editions.map(e =>
      `<li>${esc(e.publisher || 'Editora')}${e.year ? ' · ' + e.year : ''} · ${esc(e.format || 'físico')}${e.pages ? ' · ' + e.pages + ' págs' : ''}${e.isbn ? ' · ISBN ' + esc(e.isbn) : ''}</li>`).join('')}</ul>`));
  if (d.otherBooks.length) pages.push(pg('rp-author', `
    <h3>De ${esc(b.author)} no catálogo</h3>
    <ul class="rp-list rp-books">${d.otherBooks.map(o =>
      `<li><strong>${esc(o.title)}</strong>${o.year ? ' · ' + o.year : ''}${o.genre ? '<br><span>' + esc(o.genre) + (o.pages ? ' · ' + o.pages + ' páginas' : '') + '</span>' : ''}</li>`).join('')}</ul>`));
  // Paginação por tamanho do texto: quanto mais registros, mais folhas.
  const paginate = (items, weight, budget = 720) => {
    const groups = []; let cur = [], used = 0;
    for (const item of items) {
      const w = Math.max(140, weight(item));
      if (cur.length && used + w > budget) { groups.push(cur); cur = []; used = 0; }
      cur.push(item); used += w;
    }
    if (cur.length) groups.push(cur);
    return groups;
  };
  const contTitle = (title, i, total) => total > 1 ? `${title} <span class="rp-cont">${i + 1}/${total}</span>` : title;
  if (d.quotes.length) {
    const groups = paginate(d.quotes, q => 110 + (q.text || '').length);
    groups.forEach((g, i) => pages.push(pg('rp-quotes', `
      <h3>${contTitle('Citações dos leitores', i, groups.length)}</h3>
      ${g.map(q => `<blockquote>“${esc(q.text)}”<cite>${esc(q.name)} · @${esc(q.username)}</cite></blockquote>`).join('')}`)));
  }
  if (d.reviews.length) {
    const groups = paginate(d.reviews, r => 120 + (r.review || '').length);
    groups.forEach((g, i) => pages.push(pg('rp-reviews', `
      <h3>${contTitle('O que dizem os leitores', i, groups.length)}</h3>
      ${g.map(r => `<div class="rp-review"><strong>${esc(r.name)}</strong> <span>@${esc(r.username)}</span>${r.rating ? ' · ★ ' + r.rating : ''}<p>${esc(r.review)}</p></div>`).join('')}`)));
  }
  const diary = d.myDiary || [], lib = d.myLibrary;
  const latest = diary[0];
  const progress = latest && b.pages ? Math.min(100, Math.round((latest.progress_pages || 0) / b.pages * 100)) : 0;
  pages.push(pg('rp-mine', `
    <h3>Meu espaço de leitor</h3>
    ${lib ? `<p class="rp-status">${esc(STATUS[lib.status] || lib.status)}${lib.favorite ? ' · ★ favorito' : ''}</p>` : '<p>Ainda não está na sua biblioteca.</p>'}
    ${latest ? `
      ${latest.progress_pages ? `<p>Progresso: <strong>${latest.progress_pages}${b.pages ? ' de ' + b.pages : ''} páginas</strong>${b.pages ? ' (' + progress + '%)' : ''}</p>
      <div class="rp-progress"><i style="width:${progress}%"></i></div>` : ''}
      ${latest.rating ? `<p>Sua avaliação: <strong>★ ${latest.rating}</strong></p>` : ''}
      ${latest.started_at ? `<p>Começou em ${esc(latest.started_at)}</p>` : ''}
      ${latest.finished_at ? `<p>Terminou em ${esc(latest.finished_at)}</p>` : ''}
      ${latest.emotions && latest.emotions.length ? `<p>Emoções: ${esc(latest.emotions.join(', '))}</p>` : ''}
      ${latest.favorite_character ? `<p>Personagem favorito: ${esc(latest.favorite_character)}</p>` : ''}
      ${latest.favorite_moment ? `<p>Momento favorito: ${esc(latest.favorite_moment)}</p>` : ''}
      ${latest.song ? `<p>Trilha da leitura: ${esc(latest.song)}</p>` : ''}`
    : '<p>Registre esta leitura no seu diário para ver progresso, avaliação e emoções aqui.</p>'}`));
  // Todos os registros do diário entram, do mais antigo ao mais novo:
  // cada novo registro faz o livro ganhar páginas.
  const records = [...diary].reverse();
  if (!records.length) {
    pages.push(pg('rp-notes', `
      <h3>Minhas anotações</h3>
      <p class="rp-empty-note">Página em branco, esperando suas anotações do diário de leitura.</p><div class="rp-lines" aria-hidden="true"></div>`));
  } else {
    const fmtDate = v => {
      if (!v) return '';
      const dt = new Date(String(v).replace(' ', 'T'));
      return isNaN(dt) ? String(v).slice(0, 10) : dt.toLocaleDateString('pt-BR');
    };
    const recordHtml = e => {
      const metaBits = [
        fmtDate(e.created_at || e.finished_at || e.started_at),
        e.progress_pages ? `página ${e.progress_pages}${b.pages ? ' de ' + b.pages : ''}` : '',
        e.rating ? '★ ' + e.rating : '',
        e.emotions && e.emotions.length ? e.emotions.join(', ') : ''
      ].filter(Boolean).join(' · ');
      return `<div class="rp-note">
        ${metaBits ? `<p class="rp-note-meta">${esc(metaBits)}</p>` : ''}
        ${e.review ? `<p><strong>Resenha:</strong> ${esc(e.review)}</p>` : ''}
        ${e.notes ? `<p>${esc(e.notes)}</p>` : ''}
        ${e.favorite_character ? `<p>Personagem favorito: ${esc(e.favorite_character)}</p>` : ''}
        ${e.favorite_moment ? `<p>Momento favorito: ${esc(e.favorite_moment)}</p>` : ''}
        ${e.song ? `<p>Trilha da leitura: ${esc(e.song)}</p>` : ''}
        ${!e.review && !e.notes && !e.favorite_character && !e.favorite_moment && !e.song ? '<p class="rp-empty-note">Registro de leitura salvo no diário.</p>' : ''}
      </div>`;
    };
    const groups = paginate(records, e =>
      150 + (e.notes || '').length + (e.review || '').length +
      (e.favorite_moment || '').length + (e.favorite_character || '').length + (e.song || '').length);
    groups.forEach((g, i) => pages.push(pg('rp-notes', `
      <h3>${contTitle('Minhas anotações', i, groups.length)}</h3>
      ${g.map(recordHtml).join('')}`)));
  }
  if (pages.length % 2) pages.push(pg('rp-blank', `<div class="rp-ornament rp-center" aria-hidden="true">✦</div>`));
  pages.push(pg('rp-back-inside', `
    <img class="logo-img rp-logo" alt="">
    <h3>${esc(b.title)}</h3>
    <p>${esc(b.author)}</p>
    ${meta ? `<p class="rp-meta">${esc(meta)}</p>` : ''}
    <div class="rp-back-foot"><span>Biblibooks · Seu universo literário em um só lugar</span>${barcodeHtml(b.isbn)}</div>`));
  pages.push(pg('rp-end', `
    <div class="rp-ornament rp-center" aria-hidden="true">✦ ✦ ✦</div>
    <p class="rp-end-text">Fim desta folheada.<br>Boa leitura!</p>`));
  return pages;
}
function openBookReader(b, opts = {}) {
  if (b.public_domain) setReaderMode('folheio');
  registerBook(b);
  document.getElementById('readerOverlay')?.remove();
  document.body.insertAdjacentHTML('beforeend', `
  <div class="reader-overlay${opts.fromLoose ? ' reader-from-loose' : ''}" id="readerOverlay" role="dialog" aria-modal="true" aria-label="Folhear ${esc(b.title)}">
    <div class="reader-card">
      <div class="reader-head">
        <button type="button" class="btn small reader-back-btn" id="readerClose" aria-label="Voltar">← Voltar</button>
        <div class="reader-head-title"><strong>${esc(b.title)}</strong><span class="muted"> — ${esc(b.author)}</span></div>
        <span class="reader-head-spacer" aria-hidden="true"></span>
      </div>
      <div class="reader-stage" id="readerStage" tabindex="0"
        aria-label="Livro aberto. Arraste ou toque nas bordas para virar as páginas."></div>
      <p class="reader-hint">Arraste a página ou toque nas bordas para folhear<span class="reader-rotate-hint"> · vire o celular para ver o livro maior</span></p>
      <div class="reader-controls">
        <button type="button" class="btn small secondary" id="readerPrev">← Página anterior</button>
        <span class="reader-indicator" id="readerIndicator" aria-live="polite"></span>
        <button type="button" class="btn small secondary" id="readerNext">Próxima página →</button>
      </div>
      <div class="reader-actions">
        <button type="button" class="btn small secondary" id="readerContinue" hidden></button>
        <button type="button" class="btn small secondary" id="readerToc" hidden>Sumário</button>
        <span class="reader-font" id="readerFont" hidden>
          <button type="button" class="btn small secondary" id="readerFontMinus" aria-label="Diminuir a fonte">A−</button>
          <button type="button" class="btn small secondary" id="readerFontPlus" aria-label="Aumentar a fonte">A+</button>
        </span>
        <span class="reader-bg-wrap">
          <button type="button" class="btn small secondary" id="readerBgBtn"
            aria-haspopup="true" aria-expanded="false" aria-label="Trocar o fundo da página">
            <span class="page-bg-current-dot" aria-hidden="true"></span>Fundo</button>
          <span class="reader-bg-panel" id="readerBgPanel" hidden>
            <strong>Fundo da página</strong>
            <span class="page-bg-swatches">${pageBgSwatchesHtml()}</span>
          </span>
        </span>
        ${b.public_domain ? `<button type="button" class="btn small secondary" id="readerKindle">${icon('diary','icon icon-sm')} Modo Kindle</button>
        ${offlineBoxHtml(b)}` : ''}
        <button type="button" class="btn" id="readerBack">Fechar o livro</button>
      </div>
    </div></div>`);
  const overlay = document.getElementById('readerOverlay');
  bindOfflineBoxes(overlay);
  const stage = document.getElementById('readerStage');
  const indicator = document.getElementById('readerIndicator');
  const prevBtn = document.getElementById('readerPrev');
  const nextBtn = document.getElementById('readerNext');
  const closeBtn = document.getElementById('readerClose');
  const backBtn = document.getElementById('readerBack');
  const kindleBtn = document.getElementById('readerKindle');
  const bgBtn = document.getElementById('readerBgBtn');
  const bgPanel = document.getElementById('readerBgPanel');
  const closeBgPanel = () => {
    bgPanel.hidden = true; bgBtn.setAttribute('aria-expanded', 'false');
  };
  bindPageBgSwatches(overlay, closeBgPanel);
  bgBtn.onclick = () => {
    bgPanel.hidden = !bgPanel.hidden;
    bgBtn.setAttribute('aria-expanded', bgPanel.hidden ? 'false' : 'true');
  };
  overlay.addEventListener('pointerdown', e => {
    if (!bgPanel.hidden && !e.target.closest('.reader-bg-wrap')) closeBgPanel();
  });
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fromLoose = !reducedMotion && opts.fromLoose ? opts.fromLoose : null;
  /* A primeira abertura só depende dos dados do próprio livro. Ela nasce
     definitiva; quando o restante chega, só entram as páginas seguintes
     e o total do indicador — nada do que já está aberto muda. */
  const firstData = opts.data || { book: b, editions: [], quotes: [], reviews: [],
    otherBooks: [], myDiary: [], myLibrary: null };
  let basePages = readerPages(firstData);
  let leituraPages = [];
  let pages = basePages;
  let spread = 0, flipping = false, closing = false;
  let openingLive = !!fromLoose, closingLive = false, dataReady = !!opts.data, cancelled = false;
  /* Leitura completa (domínio público): sumário + páginas do texto entram
     depois das informações iniciais. Cada capítulo só é buscado quando a
     página dele aparece (cache pequeno), para não pesar no celular. */
  const READER_PAGE_CHARS = 1150;
  const paginateParagraphs = paragraphs => {
    const out = []; let cur = [], used = 0;
    const flush = () => { if (cur.length) { out.push(cur); cur = []; used = 0; } };
    for (const p of paragraphs) {
      let rest = p;
      while (rest.length > READER_PAGE_CHARS) {
        flush();
        let cut = rest.lastIndexOf(' ', READER_PAGE_CHARS);
        if (cut < 600) cut = READER_PAGE_CHARS;
        out.push([rest.slice(0, cut).trim()]);
        rest = rest.slice(cut).trim();
      }
      if (!rest) continue;
      if (used > 0 && used + rest.length > READER_PAGE_CHARS) flush();
      cur.push(rest); used += rest.length + 2;
    }
    flush();
    return out.length ? out : [[]];
  };
  let leitura = null, savedPos = null;
  const chapterCache = new Map(); // idx -> páginas paginadas do capítulo
  const chapterLoading = new Set();
  const tocBtn = document.getElementById('readerToc');
  const continueBtn = document.getElementById('readerContinue');
  const fontBox = document.getElementById('readerFont');
  let fontScale = Math.min(1.3, Math.max(0.85, parseFloat(localStorage.getItem('bb-reader-font')) || 1));
  const applyFont = () => overlay.style.setProperty('--rp-scale', fontScale);
  applyFont();
  document.getElementById('readerFontMinus').onclick = () => {
    fontScale = Math.max(0.85, Math.round((fontScale - 0.1) * 10) / 10);
    localStorage.setItem('bb-reader-font', fontScale); applyFont(); };
  document.getElementById('readerFontPlus').onclick = () => {
    fontScale = Math.min(1.3, Math.round((fontScale + 0.1) * 10) / 10);
    localStorage.setItem('bb-reader-font', fontScale); applyFont(); };
  const rebuildPages = () => {
    pages = leituraPages.length
      ? [...basePages.slice(0, 2), ...leituraPages, ...basePages.slice(2)]
      : basePages;
    if (pages.length % 2) pages = [...pages, '<div class="reader-page-inner rp-blank"><div class="rp-ornament rp-center" aria-hidden="true">✦</div></div>'];
  };
  const chapterPageIndex = (chapter, page) => {
    let idx = 2 + (leitura ? leitura.tocPages : 0);
    for (const ch of leitura.chapters) {
      if (ch.idx === chapter) return idx + Math.min(page, ch.page_count - 1);
      idx += ch.page_count;
    }
    return 2;
  };
  const jumpToPage = pageIdx => {
    spread = Math.max(0, Math.min(totalSpreads() - 1, Math.floor(pageIdx / 2)));
    render();
  };
  tocBtn.onclick = () => { if (!flipping && !openingLive) jumpToPage(2); };
  continueBtn.onclick = () => {
    if (!savedPos || flipping || openingLive) return;
    jumpToPage(chapterPageIndex(savedPos.chapter, savedPos.page));
  };
  let saveTimer = null, lastSentPos = '';
  const savePosition = entry => {
    savedPos = { chapter: entry.chapter, page: entry.page, ts: Date.now() };
    localStorage.setItem('bb-pos-' + b.id, JSON.stringify(savedPos));
    if (!me) return;
    const sendPos = () => {
      const key = savedPos.chapter + ':' + savedPos.page;
      if (key === lastSentPos) return;
      lastSentPos = key;
      api(`/books/${b.id}/leitura/posicao`, { method: 'PUT', body: savedPos })
        .then(announceMissionUnlock).catch(() => {});
    };
    clearTimeout(saveTimer);
    /* no fim do capítulo salva na hora: é esse registro que faz o
       capítulo contar para as missões dos Biblos ao avançar */
    const pc = leitura?.chapters[entry.chapter]?.page_count || 0;
    if (pc && entry.page >= pc - 2) sendPos();
    else saveTimer = setTimeout(sendPos, 700);
  };
  function ensureChapter(idx) {
    if (chapterCache.has(idx) || chapterLoading.has(idx)) return;
    chapterLoading.add(idx);
    api(`/books/${b.id}/leitura/${idx}`).then(({ chapter }) => {
      chapterLoading.delete(idx);
      chapterCache.set(idx, { title: chapter.title, pages: paginateParagraphs(chapter.paragraphs) });
      // cache pequeno: mantém no máximo 4 capítulos na memória
      while (chapterCache.size > 4) {
        const oldest = chapterCache.keys().next().value;
        if (oldest === idx) break;
        chapterCache.delete(oldest);
      }
      if (!document.getElementById('readerOverlay') || flipping || closing) return;
      const cur = [pages[spread * 2], pages[spread * 2 + 1]];
      if (cur.some(e => e && typeof e === 'object' && e.chapter === idx)) render();
    }).catch(() => { chapterLoading.delete(idx); });
  }
  const totalSpreads = () => Math.ceil(pages.length / 2);
  const entryHtml = entry => {
    if (typeof entry === 'string') return entry;
    const cached = chapterCache.get(entry.chapter);
    if (!cached) {
      ensureChapter(entry.chapter);
      return `<div class="reader-page-inner rp-text"><p class="rp-loading">Carregando o capítulo…</p></div>`;
    }
    if (entry.page === cached.pages.length - 1 && leitura &&
        entry.chapter + 1 < leitura.chapters.length)
      setTimeout(() => ensureChapter(entry.chapter + 1), 400);
    const paras = cached.pages[Math.min(entry.page, cached.pages.length - 1)] || [];
    return `<div class="reader-page-inner rp-text">
      ${entry.page === 0 ? `<h3>${esc(cached.title)}</h3>` : ''}
      ${paras.map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
  };
  const pageHtml = i => pages[i] != null
    ? entryHtml(pages[i]) + `<span class="reader-pagenum">${i + 1}</span>` : '';
  const updateIndicator = () => {
    const left = spread * 2, right = left + 1;
    const entry = [pages[left], pages[right]].find(e => e && typeof e === 'object');
    const chTitle = entry && leitura ? leitura.chapters[entry.chapter]?.title : '';
    indicator.textContent = `Páginas ${left + 1}–${Math.min(right + 1, pages.length)} de ${pages.length}` +
      (chTitle ? ` · ${chTitle}` : '');
  };
  const setControls = () => {
    const busy = openingLive || closingLive || closing;
    prevBtn.disabled = busy || spread <= 0;
    nextBtn.disabled = busy || spread >= totalSpreads() - 1;
    closeBtn.disabled = closing || closingLive;
    backBtn.disabled = closing || closingLive;
    tocBtn.disabled = busy || flipping;
    continueBtn.disabled = busy || flipping;
    if (kindleBtn) kindleBtn.disabled = busy || flipping;
    bgBtn.disabled = busy || flipping;
    overlay.setAttribute('aria-busy', busy ? 'true' : 'false');
  };
  function render(leafFront, leafBack, dir) {
    const left = spread * 2, right = left + 1;
    const coverLeft = dir < 0 && leafBack != null ? left - 2 : left;
    stage.innerHTML = `<div class="reader-book" id="readerBook">
      <div class="reader-floor-shadow" aria-hidden="true"></div>
      <div class="reader-cover" aria-hidden="true"></div>
      <div class="reader-block reader-block-left" aria-hidden="true"></div>
      <div class="reader-block reader-block-right" aria-hidden="true"></div>
      <div class="reader-bottom-block reader-bottom-left" aria-hidden="true"></div>
      <div class="reader-bottom-block reader-bottom-right" aria-hidden="true"></div>
      <div class="reader-gutter" aria-hidden="true"></div>
      <div class="reader-page reader-left">${pageHtml(left)}</div>
      <div class="reader-page reader-right">${pageHtml(dir > 0 && leafFront != null ? right + 2 : right)}</div>
      ${leafFront != null ? `<div class="reader-leaf" id="readerLeaf">
        <div class="reader-leaf-face reader-leaf-front">${pageHtml(leafFront)}</div>
        <div class="reader-leaf-face reader-leaf-back">${pageHtml(leafBack)}</div></div>` : ''}
      <div class="reader-open-cover" id="readerOpenCover" aria-hidden="true">
        <div class="reader-open-face reader-open-front">
          ${b.cover_url ? `<img src="${esc(b.cover_url)}" alt="" onerror="this.remove()">` : ''}
        </div>
        <div class="reader-open-face reader-open-back reader-page reader-left">${pageHtml(coverLeft)}</div>
      </div>
      <div class="reader-spine-shadow" aria-hidden="true"></div>
      <button type="button" class="reader-edge reader-edge-left" id="readerEdgePrev" aria-label="Página anterior"></button>
      <button type="button" class="reader-edge reader-edge-right" id="readerEdgeNext" aria-label="Próxima página"></button>
    </div>`;
    updateIndicator(); setControls();
    document.getElementById('readerEdgePrev').onclick = () => turn(-1);
    document.getElementById('readerEdgeNext').onclick = () => turn(1);
    stage.querySelectorAll('[data-goto-chapter]').forEach(btn => btn.onclick = () => {
      if (!flipping && !openingLive) jumpToPage(chapterPageIndex(+btn.dataset.gotoChapter, 0));
    });
    // guarda onde parou (conta + aparelho) sempre que uma página do texto aparece
    if (leitura && leafFront == null) {
      const entry = [pages[left], pages[right]].find(e => e && typeof e === 'object');
      if (entry) savePosition(entry);
    }
    bindDrag();
  }
  function turn(dir) {
    if (flipping || openingLive || closingLive || closing || !pages.length) return;
    const target = spread + dir;
    if (target < 0 || target >= totalSpreads()) return;
    flipping = true;
    if (dir > 0) render(spread * 2 + 1, spread * 2 + 2, 1);
    else render(spread * 2 - 1, spread * 2, -1);
    const leaf = document.getElementById('readerLeaf');
    if (dir < 0) leaf.classList.add('turn-prev');
    document.getElementById('readerBook')?.classList.add('reader-turning');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      leaf.classList.add(dir > 0 ? 'turn-next' : 'go');
    }));
    // virada lenta (~1,05s) para dar tempo de ver a folha passando
    setTimeout(() => { spread = target; flipping = false; render(); }, reducedMotion ? 0 : 1080);
  }
  function bindDrag() {
    const book = document.getElementById('readerBook');
    if (!book) return;
    let drag = null;
    book.addEventListener('pointerdown', e => {
      if (e.target.closest('.reader-edge')) return;
      drag = { x: e.clientX };
    });
    book.addEventListener('pointerup', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x; drag = null;
      if (dx < -42) turn(1); else if (dx > 42) turn(-1);
    });
    book.addEventListener('pointercancel', () => { drag = null; });
  }
  /* Um único livro do começo ao fim: a capa gira sobre as páginas reais,
     já com mesa, tamanho, posição e controles finais. O recorte do palco
     acompanha a borda da capa, escondendo só o lado ainda fechado; ao
     pousar, recorte e capa saem no mesmo quadro em que a página esquerda
     idêntica aparece — sem troca de visual depois de abrir. */
  function animateCover(opening, loose, done) {
    const bookEl = document.getElementById('readerBook');
    const cover = document.getElementById('readerOpenCover');
    if (!bookEl || !cover || !loose) { done?.(); return; }
    const W = bookEl.offsetWidth, H = bookEl.offsetHeight;
    const rect = bookEl.getBoundingClientRect();
    const finalCenterX = rect.left + rect.width / 2;
    const finalCenterY = rect.top + rect.height / 2;
    const startScale = loose.width / (W / 2);
    const startX = loose.centerX - (finalCenterX + (W / 4) * startScale);
    const startY = loose.centerY - finalCenterY;
    const targetRy = Math.round(loose.ry / 360) * 360;
    const DURATION = opening ? 1650 : 1250;
    const started = performance.now();
    const startVW = innerWidth, startVH = innerHeight;
    bookEl.classList.add('cover-live');
    const ease = p => p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    const frame = now => {
      if (cancelled) return;
      const resized = innerWidth !== startVW || innerHeight !== startVH;
      const raw = resized ? 1 : Math.min(1, (now - started) / DURATION);
      const p = opening ? ease(raw) : 1 - ease(raw); // 0 fechado → 1 aberto
      const angle = -180 * p;
      const scale = startScale + (1 - startScale) * p;
      const tx = startX * (1 - p), ty = startY * (1 - p);
      const rx = loose.rx + (16 - loose.rx) * p;
      const ry = loose.ry + (targetRy - loose.ry) * p;
      bookEl.style.transform =
        `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      cover.style.transform = `rotateY(${angle.toFixed(2)}deg)`;
      const stageRect = stage.getBoundingClientRect();
      const spineX = finalCenterX + tx;
      const edgeX = spineX + (W / 2) * scale *
        Math.cos(angle * Math.PI / 180) * Math.cos(ry * Math.PI / 180);
      const reveal = 110 * Math.max(0, Math.min(1, (Math.abs(angle) - 142) / 38));
      const clipX = Math.max(0, Math.min(spineX, edgeX) - reveal - stageRect.left);
      stage.style.clipPath = `inset(-180px -180px -180px ${clipX.toFixed(1)}px)`;
      if (raw < 1) { requestAnimationFrame(frame); return; }
      /* Estado final exato do folheio: sem transform inline, sem recorte
         e sem a capa sobre a página esquerda idêntica. */
      bookEl.style.transform = '';
      cover.style.transform = '';
      stage.style.clipPath = '';
      bookEl.classList.remove('cover-live');
      done?.();
    };
    /* Primeiro quadro já alinhado ao livro solto, antes de qualquer pintura. */
    frame(started);
    requestAnimationFrame(frame);
  }
  function finishClose() {
    document.removeEventListener('keydown', onKey, true);
    opts.onCloseStart?.();
    overlay.remove();
    opts.onClosed?.();
  }
  const close = () => {
    if (closing || closingLive) return;
    if (openingLive || flipping) { // Voltar sempre funciona, mesmo animando
      cancelled = true; closing = true;
      finishClose(); return;
    }
    closing = true; setControls();
    if (!fromLoose) {
      overlay.classList.add('reader-closing');
      setTimeout(finishClose, reducedMotion ? 0 : 300);
      return;
    }
    closingLive = true; setControls();
    render();
    const loose = opts.prepareCloseGeometry?.() || fromLoose;
    animateCover(false, loose, () => {
      closingLive = false;
      finishClose();
    });
  };
  const onKey = e => {
    if (closing || openingLive || closingLive) return;
    if (e.key === 'Escape') { e.stopPropagation();
      if (!bgPanel.hidden) closeBgPanel(); else close(); }
    else if (e.key === 'ArrowRight') turn(1);
    else if (e.key === 'ArrowLeft') turn(-1);
  };
  document.addEventListener('keydown', onKey, true);
  closeBtn.onclick = close;
  backBtn.onclick = close;
  overlay.addEventListener('pointerdown', e => { if (e.target === overlay) close(); });
  prevBtn.onclick = () => turn(-1);
  nextBtn.onclick = () => turn(1);
  render();
  if (fromLoose) {
    animateCover(true, fromLoose, () => {
      openingLive = false; setControls(); stage.focus();
    });
  } else {
    openingLive = false; setControls(); stage.focus();
  }
  const dataPromise = opts.data ? Promise.resolve(opts.data)
    : (opts.dataPromise || api(`/books/${b.id}/folhear`));
  dataPromise.then(data => {
    if (!document.getElementById('readerOverlay') || closing) return;
    dataReady = true;
    basePages = readerPages(data);
    rebuildPages();
    /* Não re-renderiza a abertura: a primeira página já é a definitiva.
       Só o total de folhas e os botões passam a refletir o livro inteiro. */
    updateIndicator(); setControls();
    opts.onReady?.();
  }).catch(err => {
    if (!document.getElementById('readerOverlay') || closing) return;
    if (opts.onError) {
      cancelled = true;
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      opts.onError(err);
      return;
    }
    stage.innerHTML = `<div class="reader-loading">Não foi possível abrir o livro agora. ${esc(err.message || '')}</div>`;
  });
  /* Texto completo, quando a obra está em domínio público: sumário e
     capítulos entram logo depois da sinopse, sem mudar a abertura. */
  if (b.public_domain) {
    api(`/books/${b.id}/leitura`).then(d => {
      if (!document.getElementById('readerOverlay') || closing || !d.available) return;
      const perTocPage = 16;
      const tocPages = Math.max(1, Math.ceil(d.chapters.length / perTocPage));
      leitura = { ...d, tocPages };
      const tocHtml = [];
      for (let i = 0; i < tocPages; i++) {
        const slice = d.chapters.slice(i * perTocPage, (i + 1) * perTocPage);
        tocHtml.push(`<div class="reader-page-inner rp-toc">
          <h3>Sumário${tocPages > 1 ? ` <span class="rp-cont">${i + 1}/${tocPages}</span>` : ''}</h3>
          ${i === 0 ? `<p class="rp-source">Texto completo em ${esc(d.lang_label)} · fonte: ${esc(d.source_label)}.${d.note ? ' ' + esc(d.note) : ''}</p>` : ''}
          <ol>${slice.map(ch => `<li><button type="button" data-goto-chapter="${ch.idx}">${esc(ch.title)}</button></li>`).join('')}</ol>
        </div>`);
      }
      leituraPages = [...tocHtml];
      for (const ch of d.chapters)
        for (let p = 0; p < ch.page_count; p++) leituraPages.push({ chapter: ch.idx, page: p });
      // posição salva: conta (servidor) ou aparelho (visitante)
      savedPos = d.position || null;
      if (!savedPos) {
        try { savedPos = JSON.parse(localStorage.getItem('bb-pos-' + b.id) || 'null'); } catch {}
      }
      rebuildPages();
      tocBtn.hidden = false;
      fontBox.hidden = false;
      if (savedPos && (savedPos.chapter > 0 || savedPos.page > 0)) {
        const chTitle = d.chapters[savedPos.chapter]?.title || '';
        continueBtn.textContent = `Continuar de onde parei${chTitle ? ' · ' + chTitle : ''}`;
        continueBtn.hidden = false;
      }
      updateIndicator(); setControls();
      if (opts.startChapter != null)
        jumpToPage(chapterPageIndex(opts.startChapter, 0));
      else if (opts.startAtSaved && savedPos && (savedPos.chapter > 0 || savedPos.page > 0))
        jumpToPage(chapterPageIndex(savedPos.chapter, savedPos.page));
      else if (spread >= 1) render();
    }).catch(() => { /* sem texto agora: o folheio segue como antes */ });
  }
  /* Alternância para o modo Kindle por cima do folheio; ao voltar, o
     folheio pula para a mesma posição salva (sincronizada). */
  if (kindleBtn) kindleBtn.onclick = () => {
    if (flipping || openingLive || closingLive || closing) return;
    openKindleReader(b, { onClose: pos => {
      if (!pos || !leitura) return;
      savedPos = pos;
      jumpToPage(chapterPageIndex(pos.chapter, pos.page));
    } });
  };
  return { close };
}

/* ---------- Modo leitura estilo Kindle ----------
   Página única limpa, tipo e-ink: toque nas laterais avança/volta,
   toque no centro mostra/esconde os controles, ajustes de fonte,
   espaçamento e fundo da página (branco/creme/amarelado/sépia/cinza/escuro)
   na conta. A posição é a MESMA do folheio (capítulo + página),
   convertida pela proporção dentro do capítulo, porque a paginação
   do Kindle muda com a fonte — assim os dois modos ficam sincronizados. */
function openKindleReader(b, opts = {}) {
  setReaderMode('kindle');
  registerBook(b);
  document.getElementById('kindleOverlay')?.remove();
  const prefs = (() => {
    let p = {};
    try { p = JSON.parse(localStorage.getItem('bb-kindle-prefs') || '{}'); } catch {}
    const fromAccount = myPrefs().kindle;
    if (fromAccount && typeof fromAccount === 'object') p = { ...p, ...fromAccount };
    /* quem já tinha tema salvo no Kindle (claro/sépia/escuro) mantém a
       escolha, agora como fundo da página valendo nos dois modos */
    let hasBgChoice = false;
    try { hasBgChoice = !!localStorage.getItem(PAGE_BG_KEY); } catch {}
    if (!hasBgChoice && !myPrefs().pageBg && !p.pageBg && p.theme) {
      const legacy = { claro:'branco', sepia:'sepia', escuro:'escuro' }[p.theme];
      if (legacy) setPageBg(legacy);
    }
    return {
      font: Math.min(1.5, Math.max(0.85, parseFloat(p.font) || 1.05)),
      spacing: [1.4, 1.6, 1.85].includes(parseFloat(p.spacing)) ? parseFloat(p.spacing) : 1.6,
    };
  })();
  document.body.insertAdjacentHTML('beforeend', `
  <div class="kindle-overlay" id="kindleOverlay" data-page-bg="${pageBg}"
    role="dialog" aria-modal="true" aria-label="Modo Kindle: ${esc(b.title)}">
    <div class="kindle-topbar">
      <button type="button" class="kindle-bar-btn" id="kindleBack" aria-label="Voltar ao livro">← Voltar</button>
      <div class="kindle-top-title"><strong>${esc(b.title)}</strong><span>${esc(b.author)}</span></div>
      <button type="button" class="kindle-bar-btn" id="kindleTocBtn" aria-label="Sumário de capítulos">☰</button>
      <button type="button" class="kindle-bar-btn kindle-aa" id="kindleAaBtn" aria-label="Ajustes de leitura">Aa</button>
    </div>
    <div class="kindle-page-wrap" id="kindlePageWrap" tabindex="0"
      aria-label="Página de leitura. Toque à direita para avançar e à esquerda para voltar. O botão Voltar fica sempre no topo.">
      <article class="kindle-page" id="kindlePage"><p class="kindle-loading">Abrindo o livro…</p></article>
    </div>
    <div class="kindle-panel" id="kindleToc" hidden>
      <div class="kindle-panel-head"><strong>Sumário</strong>
        <button type="button" class="kindle-bar-btn" data-kindle-close-panel aria-label="Fechar sumário">✕</button></div>
      <ol class="kindle-toc-list" id="kindleTocList"></ol>
    </div>
    <div class="kindle-panel kindle-settings" id="kindleSettings" hidden>
      <div class="kindle-panel-head"><strong>Ajustes de leitura</strong>
        <button type="button" class="kindle-bar-btn" data-kindle-close-panel aria-label="Fechar ajustes">✕</button></div>
      <div class="kindle-set-row"><span>Tamanho da fonte</span>
        <span class="kindle-seg">
          <button type="button" id="kindleFontMinus" aria-label="Diminuir a fonte">A−</button>
          <span class="kindle-font-val" id="kindleFontVal"></span>
          <button type="button" id="kindleFontPlus" aria-label="Aumentar a fonte">A+</button>
        </span></div>
      <div class="kindle-set-row"><span>Espaçamento</span>
        <span class="kindle-seg" id="kindleSpacingSeg">
          <button type="button" data-spacing="1.4">Compacto</button>
          <button type="button" data-spacing="1.6">Normal</button>
          <button type="button" data-spacing="1.85">Amplo</button>
        </span></div>
      <div class="kindle-set-row kindle-set-col"><span>Fundo da página</span>
        <span class="page-bg-swatches" id="kindlePageBg">${pageBgSwatchesHtml()}</span>
      </div>
      <div class="kindle-set-row kindle-set-col"><span>Ler sem internet</span>
        ${offlineBoxHtml(b)}
      </div>
    </div>
    <div class="kindle-bottombar">
      <div class="kindle-progress"><i id="kindleProgressBar"></i></div>
      <div class="kindle-bottom-info">
        <span id="kindleChapterInfo"></span>
        <span class="kindle-pagenum" id="kindlePageNum" aria-live="polite">Página – de –</span>
        <span id="kindlePercent"></span>
      </div>
      <div class="kindle-nav">
        <button type="button" class="kindle-bar-btn kindle-nav-btn" id="kindlePrev">← Página anterior</button>
        <button type="button" class="kindle-bar-btn kindle-nav-btn" id="kindleNext">Próxima página →</button>
      </div>
    </div>
  </div>`);
  const overlay = document.getElementById('kindleOverlay');
  bindOfflineBoxes(overlay);
  const pageWrap = document.getElementById('kindlePageWrap');
  const pageEl = document.getElementById('kindlePage');
  const tocPanel = document.getElementById('kindleToc');
  const settingsPanel = document.getElementById('kindleSettings');
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  let meta = null, chapter = 0, page = 0, closed = false, busy = false;
  let savedFolheioPos = null;
  const chapterCache = new Map(); // idx -> {title, paragraphs, pages}
  const charsPerPage = () => {
    let chars = 1750 / (prefs.font * prefs.font) / (prefs.spacing / 1.6);
    if (innerWidth < 600) chars *= 0.78;
    return Math.round(Math.min(2600, Math.max(650, chars)));
  };
  const paginate = paragraphs => {
    const limit = charsPerPage();
    const out = []; let cur = [], used = 0;
    const flush = () => { if (cur.length) { out.push(cur); cur = []; used = 0; } };
    for (const p of paragraphs) {
      let rest = p;
      while (rest.length > limit) {
        flush();
        let cut = rest.lastIndexOf(' ', limit);
        if (cut < limit * 0.5) cut = limit;
        out.push([rest.slice(0, cut).trim()]);
        rest = rest.slice(cut).trim();
      }
      if (!rest) continue;
      if (used > 0 && used + rest.length > limit) flush();
      cur.push(rest); used += rest.length + 2;
    }
    flush();
    return out.length ? out : [[]];
  };
  const applyPrefs = () => {
    overlay.dataset.pageBg = pageBg; applyPageBg();
    pageEl.style.fontSize = prefs.font + 'rem';
    pageEl.style.lineHeight = prefs.spacing;
    document.getElementById('kindleFontVal').textContent =
      Math.round(prefs.font * 100) + '%';
    overlay.querySelectorAll('#kindleSpacingSeg button').forEach(btn =>
      btn.classList.toggle('active', parseFloat(btn.dataset.spacing) === prefs.spacing));
  };
  let prefsTimer = null;
  const savePrefs = () => {
    const saved = { ...prefs, pageBg };
    localStorage.setItem('bb-kindle-prefs', JSON.stringify(saved));
    if (!me) return;
    me.prefs = JSON.stringify({ ...myPrefs(), kindle: saved, pageBg });
    clearTimeout(prefsTimer);
    prefsTimer = setTimeout(() =>
      api('/me/prefs', { method: 'PUT', body: { kindle: saved, pageBg } }).catch(() => {}), 600);
  };
  /* posição sincronizada: converte a página do Kindle para a página
     equivalente do folheio (page_count do servidor) e salva a mesma. */
  let saveTimer = null, lastSentPos = '';
  const savePosition = () => {
    if (!meta) return;
    const ch = meta.chapters[chapter];
    const cached = chapterCache.get(chapter);
    const kindlePages = cached ? cached.pages.length : 1;
    const frac = kindlePages > 1 ? page / (kindlePages - 1) : 0;
    const folheioPage = ch && ch.page_count > 1
      ? Math.round(frac * (ch.page_count - 1)) : 0;
    savedFolheioPos = { chapter, page: folheioPage, ts: Date.now() };
    localStorage.setItem('bb-pos-' + b.id, JSON.stringify(savedFolheioPos));
    if (!me) return;
    const sendPos = () => {
      const key = savedFolheioPos.chapter + ':' + savedFolheioPos.page;
      if (key === lastSentPos) return;
      lastSentPos = key;
      api(`/books/${b.id}/leitura/posicao`, { method: 'PUT', body: savedFolheioPos })
        .then(announceMissionUnlock).catch(() => {});
    };
    clearTimeout(saveTimer);
    /* no fim do capítulo salva na hora, para o capítulo contar nas
       missões dos Biblos mesmo virando as páginas depressa */
    if (cached && page >= cached.pages.length - 2) sendPos();
    else saveTimer = setTimeout(sendPos, 700);
  };
  const totalChars = () => meta ? meta.chapters.reduce((s, c) => s + (c.chars || 0), 0) : 0;
  const renderPage = () => {
    const cached = chapterCache.get(chapter);
    if (!cached || !meta) return;
    page = Math.max(0, Math.min(page, cached.pages.length - 1));
    const paras = cached.pages[page] || [];
    pageEl.innerHTML =
      (page === 0 ? `<h2 class="kindle-chapter-title">${esc(cached.title)}</h2>` : '') +
      paras.map(p => `<p>${esc(p)}</p>`).join('') +
      (chapter === meta.chapters.length - 1 && page === cached.pages.length - 1
        ? '<p class="kindle-end">✦ Fim ✦</p>' : '');
    pageWrap.scrollTop = 0;
    const ch = meta.chapters[chapter];
    const frac = cached.pages.length > 1 ? page / (cached.pages.length - 1) : 0;
    const before = meta.chapters.slice(0, chapter).reduce((s, c) => s + (c.chars || 0), 0);
    const pct = totalChars() ? Math.min(100, Math.round((before + frac * (ch.chars || 0)) / totalChars() * 100)) : 0;
    document.getElementById('kindleProgressBar').style.width = pct + '%';
    document.getElementById('kindlePercent').textContent = pct + '% lido';
    const totalPages = meta.chapters.reduce((sum, c) => sum + (c.page_count || 0), 0);
    const pagesBefore = meta.chapters.slice(0, chapter).reduce((sum, c) => sum + (c.page_count || 0), 0);
    const folheioPage = ch.page_count > 1 ? Math.round(frac * (ch.page_count - 1)) : 0;
    document.getElementById('kindlePageNum').textContent =
      totalPages ? `Página ${pagesBefore + folheioPage + 1} de ${totalPages}` : '';
    document.getElementById('kindlePrev').disabled = chapter === 0 && page === 0;
    document.getElementById('kindleNext').disabled =
      chapter === meta.chapters.length - 1 && page === cached.pages.length - 1;
    const restantes = cached.pages.length - 1 - page;
    document.getElementById('kindleChapterInfo').textContent =
      `${ch.title} · página ${page + 1} de ${cached.pages.length}` +
      (restantes > 0 ? ` · faltam ${restantes} ${restantes === 1 ? 'página' : 'páginas'} do capítulo` : ' · fim do capítulo');
    overlay.querySelectorAll('#kindleTocList button').forEach(btn =>
      btn.classList.toggle('active', +btn.dataset.chapter === chapter));
    savePosition();
    if (page >= cached.pages.length - 2 && chapter + 1 < meta.chapters.length)
      loadChapter(chapter + 1).catch(() => {});
  };
  async function loadChapter(idx) {
    if (chapterCache.has(idx)) return chapterCache.get(idx);
    const { chapter: ch } = await api(`/books/${b.id}/leitura/${idx}`);
    const entry = { title: ch.title, paragraphs: ch.paragraphs, pages: paginate(ch.paragraphs) };
    chapterCache.set(idx, entry);
    while (chapterCache.size > 4) {
      const oldest = chapterCache.keys().next().value;
      if (oldest === idx || oldest === chapter) break;
      chapterCache.delete(oldest);
    }
    return entry;
  }
  async function goTo(idx, targetPage) {
    if (busy || closed || !meta) return;
    idx = Math.max(0, Math.min(idx, meta.chapters.length - 1));
    busy = true;
    try {
      const entry = await loadChapter(idx);
      chapter = idx;
      page = targetPage === 'last' ? entry.pages.length - 1
        : Math.max(0, Math.min(targetPage || 0, entry.pages.length - 1));
      renderPage();
    } catch (err) {
      pageEl.innerHTML = `<p class="kindle-loading">Não foi possível carregar o capítulo. ${esc(err.message || '')}</p>`;
    } finally { busy = false; }
  }
  const next = () => {
    const cached = chapterCache.get(chapter);
    if (!cached || busy) return;
    if (page < cached.pages.length - 1) { page++; renderPage(); }
    else if (chapter + 1 < meta.chapters.length) goTo(chapter + 1, 0);
  };
  const prev = () => {
    if (busy) return;
    if (page > 0) { page--; renderPage(); }
    else if (chapter > 0) goTo(chapter - 1, 'last');
  };
  /* Controles SEMPRE visíveis: Voltar, numeração e navegação nunca
     somem — ninguém fica preso na leitura tendo que adivinhar toque. */
  let hideTimer = null;
  const showControls = () => {
    overlay.classList.remove('kindle-controls-hidden');
    clearTimeout(hideTimer);
  };
  const toggleControls = showControls;
  let touchStart = null;
  pageWrap.addEventListener('pointerdown', e => { touchStart = { x: e.clientX, y: e.clientY }; });
  pageWrap.addEventListener('pointerup', e => {
    if (!touchStart) return;
    const dx = e.clientX - touchStart.x, dy = e.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) { dx < 0 ? next() : prev(); return; }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
    const ratio = e.clientX / innerWidth;
    if (ratio < 0.3) prev();
    else if (ratio > 0.7) next();
    else toggleControls();
  });
  const closePanel = () => { tocPanel.hidden = true; settingsPanel.hidden = true; showControls(); };
  overlay.querySelectorAll('[data-kindle-close-panel]').forEach(btn => btn.onclick = closePanel);
  document.getElementById('kindleTocBtn').onclick = () => {
    settingsPanel.hidden = true; tocPanel.hidden = !tocPanel.hidden; showControls();
  };
  document.getElementById('kindleAaBtn').onclick = () => {
    tocPanel.hidden = true; settingsPanel.hidden = !settingsPanel.hidden; showControls();
  };
  const repaginate = () => {
    const cached = chapterCache.get(chapter);
    const frac = cached && cached.pages.length > 1 ? page / (cached.pages.length - 1) : 0;
    for (const entry of chapterCache.values()) entry.pages = paginate(entry.paragraphs);
    if (cached) page = Math.round(frac * (cached.pages.length - 1));
    applyPrefs(); savePrefs(); renderPage();
  };
  document.getElementById('kindleFontMinus').onclick = () => {
    prefs.font = Math.max(0.85, Math.round((prefs.font - 0.1) * 10) / 10); repaginate(); };
  document.getElementById('kindleFontPlus').onclick = () => {
    prefs.font = Math.min(1.5, Math.round((prefs.font + 0.1) * 10) / 10); repaginate(); };
  overlay.querySelectorAll('#kindleSpacingSeg button').forEach(btn => btn.onclick = () => {
    prefs.spacing = parseFloat(btn.dataset.spacing); repaginate(); });
  bindPageBgSwatches(overlay, () => { applyPrefs(); savePrefs(); });
  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(hideTimer); clearTimeout(saveTimer); clearTimeout(prefsTimer);
    document.removeEventListener('keydown', onKey, true);
    document.body.style.overflow = prevOverflow;
    overlay.remove();
    opts.onClose?.(savedFolheioPos);
  };
  document.getElementById('kindleBack').onclick = close;
  document.getElementById('kindlePrev').onclick = () => { showControls(); prev(); };
  document.getElementById('kindleNext').onclick = () => { showControls(); next(); };
  const onKey = e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (!tocPanel.hidden || !settingsPanel.hidden) closePanel(); else close();
    }
    else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') prev();
  };
  document.addEventListener('keydown', onKey, true);
  applyPrefs();
  showControls();
  pageWrap.focus();
  api(`/books/${b.id}/leitura`).then(async d => {
    if (closed) return;
    if (!d.available) throw new Error('Texto não disponível.');
    meta = d;
    document.getElementById('kindleTocList').innerHTML = d.chapters.map(ch =>
      `<li><button type="button" data-chapter="${ch.idx}">${esc(ch.title)}</button></li>`).join('');
    overlay.querySelectorAll('#kindleTocList button').forEach(btn => btn.onclick = () => {
      closePanel(); goTo(+btn.dataset.chapter, 0);
    });
    let pos = d.position || null;
    if (!pos) { try { pos = JSON.parse(localStorage.getItem('bb-pos-' + b.id) || 'null'); } catch {} }
    if (opts.startChapter != null) pos = { chapter: opts.startChapter, page: 0 };
    const startChapter = pos ? Math.min(pos.chapter || 0, d.chapters.length - 1) : 0;
    const entry = await loadChapter(startChapter);
    chapter = startChapter;
    const chMeta = d.chapters[startChapter];
    const frac = pos && chMeta.page_count > 1 ? (pos.page || 0) / (chMeta.page_count - 1) : 0;
    page = Math.round(frac * (entry.pages.length - 1));
    renderPage();
  }).catch(err => {
    if (!closed) pageEl.innerHTML =
      `<p class="kindle-loading">Não foi possível abrir a leitura agora. ${esc(err.message || '')}</p>`;
  });
  return { close };
}

/* Ao selecionar na estante, o livro SAI da prateleira animado: desliza para
   frente, cresce em direção ao centro da tela revelando a capa, e então a
   vista 360° abre já girando — uma transição contínua. */
let shelfSelecting = false;
function selectBookFromShelf(el, b) {
  if (shelfSelecting) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || !el.animate) { openBook360(b); return; }
  shelfSelecting = true;
  const scene = document.getElementById('shelf3dScene');
  const rect = el.getBoundingClientRect();
  scene?.classList.add('shelf3d-selecting');
  el.classList.add('spine-selected');
  // clone flutuante que sai da estante (a lombada original fica no lugar, apagada)
  const clone = el.cloneNode(true);
  clone.classList.add('pull-book');
  clone.removeAttribute('id');
  Object.assign(clone.style, {
    left: rect.left + 'px', top: rect.top + 'px',
    width: rect.width + 'px', height: rect.height + 'px'
  });
  if (b.cover_url) {
    const img = document.createElement('img');
    img.className = 'pull-cover'; img.src = b.cover_url; img.alt = '';
    img.onerror = () => img.remove();
    clone.appendChild(img);
  }
  document.body.appendChild(clone);
  el.style.visibility = 'hidden';
  // destino = exatamente onde o livro solto fica na vista 360 (centro da tela,
  // um pouco acima do meio por causa dos controles flutuando embaixo)
  const targetW = innerWidth < 768 ? Math.min(212, innerWidth * 0.58) : 252, targetH = targetW * 1.5;
  const targetLeft = innerWidth / 2 - targetW / 2;
  const targetTop = Math.max(64, innerHeight * 0.46 - targetH / 2);
  // só transform (GPU): animar left/top/width/height repinta a cada quadro
  clone.style.transformOrigin = '0 0';
  const sx = targetW / rect.width, sy = targetH / rect.height;
  const anim = clone.animate([
    { transform: 'translate(0,0) rotate(0deg) scale(1,1)' },
    { transform: `translate(-8px,-38px) rotate(-2deg) scale(${(1 + (sx - 1) * 0.16).toFixed(3)},${(1 + (sy - 1) * 0.3).toFixed(3)})`, offset: 0.38 },
    { transform: `translate(${(targetLeft - rect.left).toFixed(1)}px,${(targetTop - rect.top).toFixed(1)}px) rotate(0deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})` }
  ], { duration: 620, easing: 'cubic-bezier(.25,.8,.3,1)', fill: 'forwards' });
  const cover = clone.querySelector('.pull-cover');
  if (cover) cover.animate([{ opacity: 0 }, { opacity: 0, offset: 0.42 }, { opacity: 1 }],
    { duration: 620, easing: 'ease-out', fill: 'forwards' });
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    openBook360(b, { fromShelf: true });
    requestAnimationFrame(() => {
      clone.remove(); el.style.visibility = '';
      el.classList.remove('spine-selected');
      scene?.classList.remove('shelf3d-selecting');
      shelfSelecting = false;
    });
  };
  anim.onfinish = finish;
  setTimeout(finish, 900); // segurança: nunca trava a seleção
}

function initShelf3d(library) {
  const scene = document.getElementById('shelf3dScene');
  if (!scene) return;
  const caption = document.getElementById('shelf3dCaption');
  const byId = new Map((library || []).map(b => [String(b.id), b]));
  scene.querySelectorAll('.spine-book').forEach(el => {
    const show = () => { caption.textContent = `${el.dataset.title} — ${el.dataset.author} · toque para ver em 360°`; };
    el.addEventListener('mouseenter', show); el.addEventListener('focus', show);
    el.onclick = () => { const b = byId.get(el.dataset.bookId); if (b) selectBookFromShelf(el, b); };
  });
}

async function viewLibrary() {
  if (!me) return viewAuth();
  const { library, shelves } = await api('/library');
  const rawFilter = new URLSearchParams(location.hash.split('?')[1] || '').get('f') || 'todas';
  const filter = (rawFilter === 'todas' || rawFilter === 'favoritos' || STATUS[rawFilter]) ? rawFilter : 'todas';
  const countOf = k => k === 'todas' ? library.length
    : k === 'favoritos' ? library.filter(b => b.favorite).length
    : library.filter(b => b.status === k).length;
  const shown = library.filter(b => filter === 'todas' ? true : filter === 'favoritos' ? b.favorite : b.status === filter);
  /* um botão claro para cada status: apertou, aparecem só os livros daquele status.
     "Quero reler"/"Em pausa" só ganham botão quando têm livro (ou estão selecionados),
     para a barra ficar limpa com os status principais. */
  const mainFilters = [['todas', 'Todas', 'shelf'], ['quero-ler', STATUS['quero-ler'], STATUS_ICONS['quero-ler']],
    ['lendo', STATUS.lendo, STATUS_ICONS.lendo], ['lidos', STATUS.lidos, STATUS_ICONS.lidos],
    ['abandonados', STATUS.abandonados, STATUS_ICONS.abandonados], ['favoritos', 'Favoritos', 'heart']];
  const extraFilters = ['quero-reler', 'em-pausa']
    .filter(k => countOf(k) > 0 || filter === k)
    .map(k => [k, STATUS[k], STATUS_ICONS[k]]);
  const filters = [...mainFilters.slice(0, 5), ...extraFilters, mainFilters[5]];
  const cardOf = b => bookCard({ ...b, my_status: b.status, my_favorite: b.favorite });
  const sectionHtml = (key, title, ic, books) => `
    <section class="lib-section" data-lib-section="${key}">
      <h2 class="lib-section-title">${icon(ic, 'icon icon-sm')} ${esc(title)}
        <span class="lib-count">${books.length} ${books.length === 1 ? 'livro' : 'livros'}</span></h2>
      ${books.length ? `<div class="grid">${books.map(cardOf).join('')}</div>`
        : `<div class="empty lib-empty">Nenhum livro em “${esc(title)}” ainda.</div>`}
    </section>`;
  /* Em "Todas", os livros vêm separados em seções por status;
     filtrando, aparece só a seção daquele status. */
  const sectionsHtml = !library.length
    ? `<div class="empty"><img class="logo-img empty-logo" alt="">Nenhum livro aqui ainda. Explore o catálogo e adicione suas leituras! ${icon('heart','icon icon-sm')}</div>`
    : filter === 'todas'
      ? Object.entries(STATUS)
          .map(([k, v]) => [k, v, library.filter(b => b.status === k)])
          .filter(([, , books]) => books.length)
          .map(([k, v, books]) => sectionHtml(k, v, STATUS_ICONS[k], books)).join('')
      : filter === 'favoritos'
        ? sectionHtml('favoritos', 'Favoritos', 'heart', shown)
        : sectionHtml(filter, STATUS[filter], STATUS_ICONS[filter], shown);
  const filterLabel = filter === 'todas' ? 'todos os status'
    : filter === 'favoritos' ? 'Favoritos' : STATUS[filter];
  app.innerHTML = `<h1>${icon('shelf','icon icon-sm')} Minha Biblioteca</h1>
    <div class="scan-entry scan-entry-lib">${scanBtnHtml('btn')}
      <p class="muted small">Adicione um livro escaneando o código de barras ou digitando o ISBN/ASIN.</p></div>
    <div class="lib-filters" role="group" aria-label="Filtrar livros por status">
      <p class="lib-filters-label">${icon('bookmark','icon icon-sm')} Filtrar por status</p>
      <div class="lib-filter-btns">${filters.map(([k, v, ic]) =>
        `<button type="button" class="chip lib-filter-btn ${filter === k ? 'active' : ''}" data-filter="${k}"
          aria-pressed="${filter === k}">${icon(ic, 'icon icon-sm')} ${esc(v)}
          <span class="lib-filter-count">${countOf(k)}</span></button>`).join('')}</div>
    </div>
    ${sectionsHtml}
    <h2 class="section">${icon('museum','icon icon-sm')} Estante 3D
      <span class="lib-count">${esc(filterLabel)} · ${shown.length} ${shown.length === 1 ? 'livro' : 'livros'}</span></h2>
    ${shelf3dHtml(shown, library.length && !shown.length
      ? `Nenhum livro em “${filterLabel}” para mostrar na estante.` : '')}
    <h2 class="section">${icon('dice','icon icon-sm')} Sorteador Literário</h2>
    <div class="card"><div class="row"><div class="field"><label>Sortear quantos?</label>
      <select id="drawCount"><option>1</option><option>3</option><option>5</option></select></div>
      <div class="field"><label><input type="checkbox" id="drawExclude" style="width:auto"> Excluir já lidos</label></div></div>
      <button class="btn" id="drawBtn">Sortear minha próxima leitura ${icon('dice','icon icon-sm')}</button><div id="drawResult"></div></div>
    <h2 class="section">${icon('folder','icon icon-sm')} Minhas estantes personalizadas</h2>
    ${shelves.map(s => `<div class="card" style="margin-bottom:1rem;border-top:6px solid ${esc(s.color)}">
      <strong>${esc(s.name)}</strong> ${s.is_public ? '<span class="badge">pública</span>' : '<span class="badge off">privada</span>'}
      <p class="muted">${esc(s.description)}</p>
      ${s.books.length ? `<div class="grid">${s.books.map(bookCard).join('')}</div>` : '<p class="muted">Estante vazia.</p>'}
      <div class="row"><select id="shelf-add-${s.id}">${library.map(b =>
        `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select>
      <button class="btn small" data-shelf-add="${s.id}" style="flex:none">Adicionar livro</button>
      <button class="btn small danger" data-shelf-del="${s.id}" style="flex:none">Excluir estante</button></div>
      <form data-shelf-collab="${s.id}" class="row" style="margin-top:.5rem">
      <input name="username" placeholder="Convidar colaborador (@usuário)">
      <button class="btn small secondary" style="flex:none">${icon('users','icon icon-sm')} Convidar para estante colaborativa</button></form>
      </div>`).join('')}
    <div class="card"><h3>${icon('plus','icon icon-sm')} Nova estante</h3><form id="newShelf">
      <div class="row"><div class="field"><label>Nome*</label><input name="name" required placeholder="Meus encalhados"></div>
      <div class="field"><label>Cor</label><input name="color" type="color" value="#38bdf8"></div></div>
      <div class="field"><label>Descrição</label><input name="description"></div>
      <label><input type="checkbox" name="is_public" checked style="width:auto"> Estante pública</label>
      <div style="margin-top:.7rem"><button class="btn">Criar estante</button></div></form></div>`;
  initShelf3d(shown);
  app.querySelectorAll('[data-filter]').forEach(c => c.onclick = () => {
    const target = '#/biblioteca?f=' + c.dataset.filter;
    if (location.hash === target) render(); else location.hash = target;
  });
  document.getElementById('drawBtn').onclick = async () => {
    const q = `?count=${document.getElementById('drawCount').value}&exclude_read=${document.getElementById('drawExclude').checked ? 1 : 0}`;
    const { books } = await api('/sorteador' + q);
    document.getElementById('drawResult').innerHTML = books.length
      ? `<div class="grid">${books.map(bookCard).join('')}</div>` : '<p class="muted">Sua biblioteca está vazia para o sorteio.</p>'; };
  app.querySelectorAll('[data-shelf-add]').forEach(btn => btn.onclick = async () => {
    const sel = document.getElementById('shelf-add-' + btn.dataset.shelfAdd);
    if (!sel.value) return toast('Adicione livros à biblioteca primeiro.');
    await api(`/shelves/${btn.dataset.shelfAdd}/books`, { method: 'POST', body: { book_id: +sel.value } }); render(); });
  app.querySelectorAll('[data-shelf-del]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Excluir esta estante?')) return;
    await api('/shelves/' + btn.dataset.shelfDel, { method: 'DELETE' }); render(); });
  app.querySelectorAll('[data-shelf-collab]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();
    try{await api(`/shelves/${f.dataset.shelfCollab}/collaborators`,{method:'POST',
     body:{username:f.username.value.replace(/^@/,'')}});toast('Colaborador convidado!');}
    catch(err){toast(err.message);}});
  document.getElementById('newShelf').onsubmit = async e => { e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target)); body.is_public = !!body.is_public;
    try { const r = await api('/shelves', { method: 'POST', body }); toast(r.note || 'Estante criada!'); render(); }
    catch (err) { toast(err.message); } };
}

async function viewDiary(params) {
  if (!me) return viewAuth();
  const [{ entries }, { books }] = await Promise.all([api('/diary'), api('/books')]);
  const preselect = params.get('book') || '';
  let rating = 0;
  app.innerHTML = `<h1>${icon('diary','icon icon-sm')} Diário de Leitura</h1>
    <div class="card"><h2 style="margin-top:0">Registrar leitura</h2><form id="diaryForm">
      <div class="field"><label>Livro*</label><select name="book_id" required>
        ${books.map(b => `<option value="${b.id}" ${String(b.id) === preselect ? 'selected' : ''}>${esc(b.title)} — ${esc(b.author)}</option>`).join('')}</select></div>
      <div class="row"><div class="field"><label>Início</label><input name="started_at" type="date"></div>
      <div class="field"><label>Término</label><input name="finished_at" type="date"></div>
      <div class="field"><label>Páginas lidas</label><input name="progress_pages" type="number" min="0" value="0"></div>
      <div class="field"><label>Formato</label><select name="format"><option>físico</option><option>e-book</option><option>audiobook</option></select></div></div>
      <div class="field"><label>Avaliação (toque nas estrelas; meia estrela = tocar de novo)</label>
        <div class="stars-input" id="stars">${[1,2,3,4,5].map(i => `<button type="button" data-star="${i}" aria-label="${i} estrela(s)">${icon('star','icon')}</button>`).join('')}
        <span id="ratingLabel" class="muted" style="font-size:1rem"></span></div></div>
      <div class="field"><label>${icon('thought','icon icon-sm')} Emoções da leitura (Mapa Emocional)</label>
        <div class="chips">${EMOTIONS.map(([ic, e]) => `<button type="button" class="chip" data-emotion="${esc(e)}">${icon(ic, 'icon icon-sm')} ${esc(e)}</button>`).join('')}</div></div>
      <div class="row"><div class="field"><label>Personagem favorito</label><input name="favorite_character"></div>
      <div class="field"><label>Casal favorito</label><input name="favorite_couple"></div>
      <div class="field"><label>Música que lembra o livro</label><input name="song"></div></div>
      <div class="field"><label>Momento favorito</label><input name="favorite_moment"></div>
      <div class="field"><label>Resenha (pública)</label><textarea name="review" placeholder="O que você achou?"></textarea></div>
      <div class="field"><label>Anotações pessoais (privadas)</label><textarea name="notes"></textarea></div>
      <button class="btn">Salvar no diário ${icon('heart','icon icon-sm')}</button></form></div>
    <h2 class="section">${icon('calendar','icon icon-sm')} Meu histórico</h2>
    ${entries.length ? entries.map(e => { const pct = e.book_pages ? Math.min(100, Math.round(e.progress_pages / e.book_pages * 100)) : 0;
      return `<div class="card" style="margin-bottom:1rem"><div class="row" style="align-items:flex-start">
      <div style="flex:none;width:74px">${coverImg(e)}</div><div>
      <strong><a href="#/livro/${e.book_id}">${esc(e.title)}</a></strong> <span class="muted">${esc(e.author)}</span>
      <div class="small muted">${e.started_at || '?'} → ${e.finished_at || 'lendo…'} · ${esc(e.format)} ${e.rating ? '· ' + icon('star','icon icon-sm star-ic') + ' ' + e.rating : ''}</div>
      <div class="progress" style="margin:.5rem 0"><div style="width:${pct}%"></div></div>
      <div class="small">${e.progress_pages}${e.book_pages ? '/' + e.book_pages : ''} páginas (${pct}%)</div>
      ${e.emotions.length ? `<p>${e.emotions.map(x => `<span class="badge">${labelIcon(x)}${esc(cleanLabel(x))}</span>`).join(' ')}</p>` : ''}
      ${e.favorite_character ? `<p class="small">${icon('heart','icon icon-sm')} Personagem favorito: ${esc(e.favorite_character)}${e.favorite_couple ? ' · Casal: ' + esc(e.favorite_couple) : ''}${e.song ? ' · ' + icon('music','icon icon-sm') + ' ' + esc(e.song) : ''}</p>` : ''}
      ${e.favorite_moment ? `<p class="small">${icon('sparkle','icon icon-sm')} Momento favorito: ${esc(e.favorite_moment)}</p>` : ''}
      ${e.review ? `<p>${linkify(e.review)}</p>` : ''}${e.notes ? `<p class="muted small">${icon('lock','icon icon-sm')} ${esc(e.notes)}</p>` : ''}
      <button class="btn small danger" data-del-diary="${e.id}">Excluir registro</button>
      </div></div></div>`; }).join('') : `<div class="empty">Nenhum registro ainda. Comece sua primeira leitura! ${icon('club','icon icon-sm')}</div>`}`;
  const paintStars = () => { app.querySelectorAll('[data-star]').forEach(b =>
      b.classList.toggle('on', +b.dataset.star <= Math.ceil(rating)));
    document.getElementById('ratingLabel').textContent = rating ? rating + ' de 5' : ''; };
  app.querySelectorAll('[data-star]').forEach(b => b.onclick = () => {
    const v = +b.dataset.star; rating = rating === v ? v - 0.5 : v; paintStars(); });
  const chosen = new Set();
  app.querySelectorAll('[data-emotion]').forEach(c => c.onclick = () => {
    const e = c.dataset.emotion; chosen.has(e) ? chosen.delete(e) : chosen.add(e); c.classList.toggle('active'); });
  document.getElementById('diaryForm').onsubmit = async e => { e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.target)), rating, emotions: [...chosen] };
    body.book_id = +body.book_id; body.progress_pages = +body.progress_pages || 0;
    try { const r = await api('/diary', { method: 'POST', body }); toast(r.note || 'Leitura registrada no diário!'); render(); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-del-diary]').forEach(btn => btn.onclick = async () => {
    if (!confirm('Excluir este registro do diário?')) return;
    await api('/diary/' + btn.dataset.delDiary, { method: 'DELETE' }); render(); });
}
async function viewCommunity() {
  const [{ posts }, { books }, { users }] = await Promise.all([api('/posts'), api('/books'), api('/users')]);
  app.innerHTML = `<h1>${icon('universe','icon icon-sm')} Comunidade</h1>${subnav()}
    <div class="community-layout"><div class="community-main">
    ${me && me.is_admin ? `<div class="card"><h2 style="margin-top:0">Publicar no feed (equipe Biblibooks)</h2><form id="postForm">
      <div class="row"><div class="field"><label>Tipo</label><select name="kind">
        <option value="post">Publicação</option><option value="resenha">Resenha</option>
        <option value="quote">Quote</option><option value="ilustracao">Galeria de fãs</option></select></div>
      <div class="field"><label>Livro relacionado (opcional)</label><select name="book_id"><option value="">— nenhum —</option>
        ${books.map(b => `<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div></div>
      <div class="field"><textarea name="text" required placeholder="Resenha, quote, recomendação, link… Links viram clicáveis automaticamente."></textarea></div>
      <button class="btn">Publicar ${icon('heart','icon icon-sm')}</button></form></div>`
    : me ? `<div class="card feed-note"><p class="small" style="margin:0">${icon('shield','icon icon-sm')}
      <strong>No feed, só a equipe do Biblibooks publica.</strong>
      Você pode curtir e comentar aqui — o comentário aparece na hora.
      Publicações nas outras áreas (clubes, salas, galeria, resenhas…)
      passam pela aprovação do administrador antes de aparecer.</p></div>`
    : '<div class="empty"><a href="#/entrar">Entre</a> para curtir e comentar.</div>'}
    <h2 class="section">${icon('newspaper','icon icon-sm')} Feed</h2>
    ${posts.length ? posts.map(postCard).join('') : '<div class="empty"><img class="logo-img empty-logo" alt="">O feed está quietinho por enquanto.</div>'}
    </div>
    <aside class="community-aside">
    <h2 class="section" style="margin-top:0">${icon('users','icon icon-sm')} Leitores do Biblibooks</h2>
    <div class="grid">${users.map(u => `<div class="card">${avatarHtml(u)}
      <h3 class="name-with-badges" style="margin:.4rem 0 0"><a href="#/perfil/${u.id}">${esc(u.name)}</a>${profileBadgesHtml(u)}</h3>
      <div class="muted small">@${esc(u.username)} · ${esc(roleLabel(u.role))}</div><p class="small">${esc(u.bio)}</p>
      ${me && me.id !== u.id ? `<button class="btn small ${u.following ? 'secondary' : ''}" data-follow="${u.id}">
        ${u.following ? 'Seguindo' : 'Seguir'}</button>` : ''}</div>`).join('')}</div>
    </aside></div>`;
  bindPosts();
  const form = document.getElementById('postForm');
  if (form) form.onsubmit = async e => { e.preventDefault();
    const body = Object.fromEntries(new FormData(form)); body.book_id = +body.book_id || null;
    try { await api('/posts', { method: 'POST', body }); toast('Publicado!'); render(); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-follow]').forEach(btn => btn.onclick = () => toggleFollow(btn));
}
/* ---------- Clubes de Leitura completos (v78) ----------
   Página interna em abas: Visão geral, Conversa, Leituras,
   Participantes, Cronograma e Votações. Chat só de texto e só
   para membros, com polling curto (5s) deduplicando por id e
   client_msg_id idempotente no servidor (mesmo padrão do chat
   privado). Regras de voto: um voto por membro, pode trocar
   enquanto a votação estiver aberta e o resultado parcial fica
   visível para quem pode ver as votações. */
let clubState = null;
function stopClubPolling() {
  if (clubState?.timer) clearInterval(clubState.timer);
  clubState = null;
}
const CLUB_TABS = [
  ['geral', 'club', 'Visão geral'], ['conversa', 'message', 'Conversa'],
  ['leituras', 'shelf', 'Leituras'], ['participantes', 'users', 'Participantes'],
  ['cronograma', 'calendar', 'Cronograma'], ['votacoes', 'target', 'Votações'],
];
const CLUB_ROLE_LABEL = { criador: 'Criador(a)', admin: 'Admin do clube',
  moderador: 'Moderador(a)', membro: 'Membro' };
const CLUB_BOOK_STATUS_LABEL = { atual: 'Leitura atual', proxima: 'Próxima leitura',
  lido: 'Já lido' };
const CLUB_GOAL_LABEL = { meta: 'Meta', discussao: 'Discussão',
  encontro: 'Encontro virtual', final: 'Discussão final', outro: 'Cronograma' };
const clubRoleBadge = role => role
  ? ` <span class="badge club-role-badge club-role-${esc(role)}">${icon(role === 'membro' ? 'user' : 'shield', 'icon icon-sm')} ${esc(CLUB_ROLE_LABEL[role] || role)}</span>` : '';
const clubPrivacyBadge = c => c.privacy === 'privado'
  ? `<span class="badge club-privacy-badge">${icon('lock', 'icon icon-sm')} Privado</span>`
  : `<span class="badge club-privacy-badge">${icon('users', 'icon icon-sm')} Público</span>`;
const clubDateLabel = iso => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return esc(iso);
  return new Date(y, m - 1, d).toLocaleDateString('pt-BR',
    { day: '2-digit', month: 'short', year: 'numeric' });
};
const clubDateTimeLabel = iso => {
  if (!iso) return '';
  const [date, time] = String(iso).split('T');
  return clubDateLabel(date) + (time ? ' às ' + time.slice(0, 5) : '');
};
const clubPersonHtml = p => `<span class="name-with-badges club-person">
  <strong>${userLink(p)}</strong>${profileBadgesHtml(p)}${clubRoleBadge(p.club_role)}
  ${p.is_admin ? adminBadge(p) : ''}</span>
  <span class="muted small club-username">@${esc(p.username || '')}</span>`;
function clubBookPickerHtml(id, label) {
  return `<div class="field club-book-picker" data-book-picker="${id}">
    <label>${esc(label)}</label>
    <div class="chat-search">${icon('search', 'icon icon-sm')}
      <input type="search" data-picker-search placeholder="Buscar no catálogo por título ou autor…"
        aria-label="Buscar livro no catálogo"></div>
    <div data-picker-selected class="club-picker-selected" hidden></div>
    <div data-picker-results class="club-picker-results"></div>
  </div>`;
}
function bindClubBookPicker(root, id, onPick) {
  const box = root.querySelector(`[data-book-picker="${id}"]`);
  if (!box) return { get: () => null, clear: () => {} };
  const input = box.querySelector('[data-picker-search]');
  const results = box.querySelector('[data-picker-results]');
  const selectedBox = box.querySelector('[data-picker-selected]');
  let selected = null, timer = null;
  const paintSelected = () => {
    selectedBox.hidden = !selected;
    selectedBox.innerHTML = selected ? `${coverImg(selected, 'club-picker-cover')}
      <span class="club-picker-main"><strong>${esc(selected.title)}</strong>
      <span class="muted small">${esc(selected.author || '')}</span></span>
      <button type="button" class="btn small secondary" data-picker-clear>Trocar</button>` : '';
    selectedBox.querySelector('[data-picker-clear]')?.addEventListener('click', () => {
      selected = null; paintSelected(); input.focus(); onPick?.(null);
    });
  };
  const search = async () => {
    const q = input.value.trim();
    if (q.length < 2) { results.innerHTML = ''; return; }
    try {
      const { books } = await api('/books?q=' + encodeURIComponent(q));
      if (input.value.trim() !== q) return;
      results.innerHTML = books.slice(0, 8).map(b => `
        <button type="button" class="club-picker-item" data-picker-book="${b.id}">
          ${coverImg(b, 'club-picker-cover')}
          <span class="club-picker-main"><strong>${esc(b.title)}</strong>
          <span class="muted small">${esc(b.author || '')}${b.pages ? ' · ' + b.pages + ' páginas' : ''}</span></span>
        </button>`).join('')
        || '<p class="muted small">Nenhum livro do catálogo com esse nome.</p>';
      results.querySelectorAll('[data-picker-book]').forEach(btn => {
        btn.onclick = () => {
          selected = books.find(b => b.id === +btn.dataset.pickerBook) || null;
          results.innerHTML = ''; input.value = '';
          paintSelected(); onPick?.(selected);
        };
      });
    } catch (e) { results.innerHTML = `<p class="muted small">${esc(e.message)}</p>`; }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(search, 300); });
  return { get: () => selected,
    clear: () => { selected = null; paintSelected(); },
    set: book => { selected = book; paintSelected(); } };
}
async function clubJoinAction(club, btn) {
  if (!me) { location.hash = '#/entrar'; return; }
  if (btn) btn.disabled = true;
  try {
    if (club.joined) {
      if (!confirm(`Sair do clube “${club.name}”?`)) { if (btn) btn.disabled = false; return; }
      await api(`/clubs/${club.id}/leave`, { method: 'POST', body: {} });
      toast('Você saiu do clube.');
    } else {
      const r = await api(`/clubs/${club.id}/join`, { method: 'POST', body: {} });
      toast(r.note || 'Você entrou no clube!');
    }
    render();
  } catch (e) { toast(e.message); if (btn) btn.disabled = false; }
}
const clubJoinBtnHtml = c => !me
  ? `<a class="btn small" href="#/entrar">Entrar para participar</a>`
  : c.joined
    ? (c.is_creator ? '' : `<button type="button" class="btn small secondary" data-club-join="${c.id}">Sair do clube</button>`)
    : c.request_status === 'pendente'
      ? `<span class="badge gold">${icon('clock', 'icon icon-sm')} Solicitação enviada</span>`
      : `<button type="button" class="btn small" data-club-join="${c.id}">${
          c.privacy === 'privado' ? 'Solicitar entrada' : 'Entrar no clube'}</button>`;

async function viewClubs() {
  const { clubs } = await api('/clubs');
  app.innerHTML = `<h1>${icon('users', 'icon icon-sm')} Clubes de Leitura</h1>
    <p class="muted">Leia junto com outras pessoas: conversa só de texto, biblioteca
      coletiva, progresso, cronograma e votação do próximo livro.</p>
    ${clubs.length ? `<div class="clubs-grid">${clubs.map(c => `<div class="card club-card">
      <div class="club-card-head"><strong class="club-card-name">${esc(c.name)}</strong>
        ${c.is_official ? `<span class="badge gold">${icon('star', 'icon icon-sm')} Clube oficial</span>` : ''}
        ${clubPrivacyBadge(c)}${pendingBadge(c)}</div>
      <span class="muted small">${c.members} ${c.members === 1 ? 'membro' : 'membros'} ·
        criado por <span class="name-with-badges">${userLink({ id: c.owner_id, name: c.owner_name, username: c.owner_username, role: c.owner_role, is_founder: c.owner_is_founder, is_verified: c.owner_is_verified })}${profileBadgesHtml({ role: c.owner_role, is_founder: c.owner_is_founder, is_verified: c.owner_is_verified })}</span></span>
      ${c.joined ? `<span class="badge">${icon('check', 'icon icon-sm')} Você participa${c.my_role ? ' · ' + esc(CLUB_ROLE_LABEL[c.my_role] || c.my_role) : ''}</span>` : ''}
      <p class="club-card-desc">${esc(c.description)}</p>
      ${c.current_book ? `<p class="small club-current-line">${icon('club', 'icon icon-sm')}
        Leitura atual: <strong>${esc(c.current_book.title)}</strong>
        ${c.current_book.author ? `<span class="muted">de ${esc(c.current_book.author)}</span>` : ''}</p>` : ''}
      <div class="actions">
        <a class="btn small ${c.joined ? '' : 'secondary'}" href="#/clubes/${c.id}">${icon('club', 'icon icon-sm')} Abrir clube</a>
        ${clubJoinBtnHtml(c)}
      </div></div>`).join('')}</div>`
    : '<div class="empty"><img class="logo-img empty-logo" alt="">Nenhum clube ainda. Crie o primeiro!</div>'}
    ${me ? `<div class="card"><h2 style="margin-top:0">${icon('plus', 'icon icon-sm')} Criar clube</h2>
      <form id="clubForm">
      <div class="field"><label>Nome*</label><input name="name" required maxlength="120"></div>
      <div class="field"><label>Descrição</label><textarea name="description" maxlength="2000"
        placeholder="Sobre o que é o clube, que tipo de leitura vocês fazem…"></textarea></div>
      <div class="field"><label>Regras do clube</label><textarea name="rules" maxlength="3000"
        placeholder="Ex.: sem spoiler sem aviso, respeito nas discussões, metas semanais…"></textarea></div>
      <div class="row">
        <div class="field"><label>Privacidade</label><select name="privacy">
          <option value="publico">Público — qualquer pessoa entra direto</option>
          <option value="privado">Privado — entrada só com aprovação</option></select></div>
        <div class="field"><label>Cronograma geral (opcional)</label>
          <input name="schedule" maxlength="500" placeholder="ex.: um livro por mês"></div>
      </div>
      ${clubBookPickerHtml('clubCreateBook', 'Leitura atual (opcional, do catálogo)')}
      <button class="btn">Criar clube</button></form></div>`
    : '<div class="empty"><a href="#/entrar">Entre</a> para criar um clube ou participar de um.</div>'}`;
  const byId = new Map(clubs.map(c => [c.id, c]));
  app.querySelectorAll('[data-club-join]').forEach(btn => {
    btn.onclick = () => clubJoinAction(byId.get(+btn.dataset.clubJoin), btn);
  });
  const form = document.getElementById('clubForm');
  if (form) {
    const picker = bindClubBookPicker(form, 'clubCreateBook');
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button[type="submit"], button.btn');
      if (btn.disabled) return;
      btn.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      body.current_book_id = picker.get()?.id || null;
      try {
        const r = await api('/clubs', { method: 'POST', body });
        toast(r.note || 'Clube criado!');
        location.hash = '#/clubes/' + r.id;
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  }
}

async function viewClubDetail(id, params) {
  const detail = await api('/clubs/' + id);
  const club = detail.club;
  const tabParam = params?.get('aba') || 'geral';
  clubState = { id: +id, detail, club,
    tab: CLUB_TABS.some(([k]) => k === tabParam) ? tabParam : 'geral',
    timer: null, sending: false, replyTo: null, shareBook: null,
    spoilerRevealed: new Set(), messages: [], pinned: [], chatSignature: '' };
  app.innerHTML = `
    <p class="small"><a href="#/clubes">${icon('back', 'icon icon-sm')} Todos os clubes</a></p>
    <div class="card club-hero">
      <div class="club-card-head"><h1 class="club-hero-name">${esc(club.name)}</h1>
        ${club.is_official ? `<span class="badge gold">${icon('star', 'icon icon-sm')} Clube oficial</span>` : ''}
        ${clubPrivacyBadge(club)}${pendingBadge(club)}
        ${club.joined ? clubRoleBadge(club.my_role) : ''}</div>
      <p class="muted small">${club.members} ${club.members === 1 ? 'membro' : 'membros'} ·
        criado por <span class="name-with-badges">${userLink({ id: club.owner_id, name: club.owner_name, username: club.owner_username, role: club.owner_role, is_founder: club.owner_is_founder, is_verified: club.owner_is_verified })}${profileBadgesHtml({ role: club.owner_role, is_founder: club.owner_is_founder, is_verified: club.owner_is_verified })}</span>
        <span class="club-username">@${esc(club.owner_username)}</span></p>
      ${club.description ? `<p>${esc(club.description)}</p>` : ''}
      <div class="actions" id="clubHeroActions">${clubJoinBtnHtml(club)}</div>
    </div>
    <nav class="club-tabs" role="tablist" aria-label="Áreas do clube">
      ${CLUB_TABS.map(([key, ic, label]) => `
        <button type="button" role="tab" class="club-tab${clubState.tab === key ? ' active' : ''}"
          data-club-tab="${key}" aria-selected="${clubState.tab === key}">
          ${icon(ic, 'icon icon-sm')} ${label}${
            key === 'participantes' && detail.requests_pending
              ? ` <span class="club-tab-count">${detail.requests_pending}</span>` : ''}</button>`).join('')}
    </nav>
    <section id="clubTabContent" class="club-tab-content" aria-live="polite">
      <div class="loading"><div class="skeleton" style="height:140px"></div></div>
    </section>`;
  document.getElementById('clubHeroActions')
    ?.querySelector('[data-club-join]')?.addEventListener('click', e =>
      clubJoinAction(club, e.currentTarget));
  app.querySelectorAll('[data-club-tab]').forEach(btn => {
    btn.onclick = () => {
      if (!clubState || clubState.tab === btn.dataset.clubTab) return;
      clubState.tab = btn.dataset.clubTab;
      app.querySelectorAll('[data-club-tab]').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', String(b === btn));
      });
      try { history.replaceState(null, '',
        `#/clubes/${clubState.id}?aba=${clubState.tab}`); } catch {}
      loadClubTab();
    };
  });
  await loadClubTab();
}
async function loadClubTab() {
  const box = document.getElementById('clubTabContent');
  if (!box || !clubState) return;
  if (clubState.timer) { clearInterval(clubState.timer); clubState.timer = null; }
  box.innerHTML = '<div class="loading"><div class="skeleton" style="height:140px"></div></div>';
  try {
    if (clubState.tab === 'geral') await clubTabOverview(box);
    else if (clubState.tab === 'conversa') await clubTabChat(box);
    else if (clubState.tab === 'leituras') await clubTabBooks(box);
    else if (clubState.tab === 'participantes') await clubTabMembers(box);
    else if (clubState.tab === 'cronograma') await clubTabSchedule(box);
    else if (clubState.tab === 'votacoes') await clubTabPolls(box);
  } catch (e) {
    box.innerHTML = `<div class="empty">${icon('lock', 'icon icon-sm')} ${esc(e.message)}</div>`;
  }
}
const clubLockedHtml = (club, what) => `<div class="empty">
  ${icon('lock', 'icon icon-sm')}
  <p><strong>${esc(what)} ${club.privacy === 'privado' ? 'de um clube privado' : 'deste clube'}
    só aparece para quem participa.</strong></p>
  <p class="muted small">${club.privacy === 'privado'
    ? 'Solicite entrada e aguarde a aprovação de um admin do clube.'
    : 'Entre no clube para participar.'}</p>
  <div class="actions" style="justify-content:center">${clubJoinBtnHtml(club)}</div></div>`;
function bindClubLocked(box) {
  box.querySelector('[data-club-join]')?.addEventListener('click', e =>
    clubJoinAction(clubState.club, e.currentTarget));
}
async function clubTabOverview(box) {
  const { club, current_reading: current, pinned, requests_pending: requests } =
    clubState.detail;
  box.innerHTML = `
    ${pinned?.length ? `<div class="card club-announcements">
      <h2>${icon('megaphone', 'icon icon-sm')} Comunicados e fixadas</h2>
      ${pinned.map(m => `<div class="club-pinned-item">
        <span class="name-with-badges"><strong>${userLink(m)}</strong>${profileBadgesHtml(m)}${clubRoleBadge(m.club_role)}</span>
        ${m.kind === 'comunicado' ? `<span class="badge gold">${icon('megaphone', 'icon icon-sm')} Comunicado oficial</span>` : ''}
        <p>${m.is_spoiler && !clubState.spoilerRevealed.has(m.id)
          ? `<button type="button" class="btn small secondary" data-club-spoiler="${m.id}">${icon('warning', 'icon icon-sm')} Spoiler — tocar para revelar</button>`
          : linkify(m.text)}</p></div>`).join('')}
    </div>` : ''}
    <div class="club-overview-grid">
      <div class="card">
        <h2>${icon('club', 'icon icon-sm')} Sobre o clube</h2>
        <p>${esc(club.description || 'Sem descrição ainda.')}</p>
        ${club.schedule ? `<p class="small muted">${icon('calendar', 'icon icon-sm')} ${esc(club.schedule)}</p>` : ''}
        <h3>${icon('shield', 'icon icon-sm')} Regras</h3>
        <p class="club-rules">${esc(club.rules || 'Nenhuma regra registrada ainda.')}</p>
        ${club.can_manage && requests ? `<p class="small"><strong>${requests}</strong>
          ${requests === 1 ? 'solicitação de entrada aguardando' : 'solicitações de entrada aguardando'}
          na aba Participantes.</p>` : ''}
      </div>
      <div class="card">
        <h2>${icon('book', 'icon icon-sm')} Leitura atual</h2>
        ${current ? `<div class="club-current-book">
            ${coverImg(current.book, 'club-current-cover')}
            <div class="club-picker-main">
              <strong>${esc(current.book.title)}</strong>
              <span class="muted small">${esc(current.book.author || '')}</span>
              ${current.start_date || current.end_date ? `<span class="small muted">
                ${current.start_date ? 'Início: ' + clubDateLabel(current.start_date) : ''}
                ${current.end_date ? ' · Prazo: ' + clubDateLabel(current.end_date) : ''}</span>` : ''}
              <span class="small">${current.participants} participando ·
                média de ${current.avg_percent}% · ${current.completed} concluíram</span>
              ${current.my_progress ? `<span class="small">Seu progresso: ${current.my_progress.percent}%</span>` : ''}
              <div class="actions">
                <a class="btn small secondary" href="#/livro/${current.book.id}">Ver livro</a>
                <button type="button" class="btn small" data-club-goto="leituras">Abrir leituras</button>
              </div>
            </div></div>`
          : club.current_book ? `<div class="club-current-book">
              ${coverImg(club.current_book, 'club-current-cover')}
              <div class="club-picker-main"><strong>${esc(club.current_book.title)}</strong>
              <span class="muted small">${esc(club.current_book.author || '')}</span>
              <div class="actions"><a class="btn small secondary" href="#/livro/${club.current_book.id}">Ver livro</a></div>
              </div></div>`
          : '<p class="muted">Nenhuma leitura atual definida ainda.</p>'}
      </div>
    </div>
    ${club.can_manage ? `<div class="card">
      <h2>${icon('gear', 'icon icon-sm')} Administração do clube</h2>
      <p class="muted small">Editar informações e regras, privacidade e cronograma geral.
        Papéis, solicitações e participação ficam em Participantes; leituras,
        cronograma e votações têm seus controles nas próprias abas.</p>
      <form id="clubEditForm">
        <div class="field"><label>Nome*</label>
          <input name="name" required maxlength="120" value="${esc(club.name)}"></div>
        <div class="field"><label>Descrição</label>
          <textarea name="description" maxlength="2000">${esc(club.description)}</textarea></div>
        <div class="field"><label>Regras do clube</label>
          <textarea name="rules" maxlength="3000">${esc(club.rules)}</textarea></div>
        <div class="row">
          <div class="field"><label>Privacidade</label><select name="privacy">
            <option value="publico"${club.privacy === 'publico' ? ' selected' : ''}>Público — entrada direta</option>
            <option value="privado"${club.privacy === 'privado' ? ' selected' : ''}>Privado — entrada com aprovação</option>
          </select></div>
          <div class="field"><label>Cronograma geral</label>
            <input name="schedule" maxlength="500" value="${esc(club.schedule)}"></div>
        </div>
        <button class="btn">Salvar informações</button>
      </form></div>` : ''}`;
  box.querySelectorAll('[data-club-goto]').forEach(btn => {
    btn.onclick = () => app.querySelector(`[data-club-tab="${btn.dataset.clubGoto}"]`)?.click();
  });
  box.querySelectorAll('[data-club-spoiler]').forEach(btn => {
    btn.onclick = () => { clubState.spoilerRevealed.add(+btn.dataset.clubSpoiler); loadClubTab(); };
  });
  const form = box.querySelector('#clubEditForm');
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const btn = form.querySelector('button.btn');
    if (btn.disabled) return;
    btn.disabled = true;
    try {
      await api('/clubs/' + clubState.id,
        { method: 'PUT', body: Object.fromEntries(new FormData(form)) });
      toast('Informações do clube salvas!');
      render();
    } catch (err) { toast(err.message); btn.disabled = false; }
  };
}

function clubMessageHtml(m) {
  const club = clubState.club;
  const mine = me && m.user_id === me.id;
  const canDelete = mine || club.can_moderate_chat;
  const revealed = clubState.spoilerRevealed.has(m.id);
  const reactions = (m.reactions || []).length ? `<span class="chat-reactions">${
    m.reactions.map(r => `<button type="button"
      class="chat-reaction${m.my_reaction === r.emoji ? ' mine' : ''}"
      data-club-reaction-who="${esc(r.users.map(u => u.name).join(', '))}"
      title="${esc(r.users.map(u => u.name).join(', '))}">${r.emoji}${r.count > 1 ? ' ' + r.count : ''}</button>`).join('')}</span>` : '';
  return `<article class="club-msg${m.kind === 'comunicado' ? ' club-msg-announcement' : ''}${mine ? ' mine' : ''}"
      data-club-msg="${m.id}">
    ${avatarHtml(m, 36)}
    <div class="club-msg-main">
      <div class="club-msg-head">${clubPersonHtml(m)}
        ${m.kind === 'comunicado' ? `<span class="badge gold">${icon('megaphone', 'icon icon-sm')} Comunicado oficial</span>` : ''}
        ${m.is_pinned ? `<span class="badge">${icon('pin', 'icon icon-sm')} Fixada</span>` : ''}
        ${pendingBadge(m)}
        <time class="muted small">${chatTime(m.created_at)}</time></div>
      ${m.reply_to ? `<div class="club-reply-quote">
        <strong>${esc(m.reply_to.author_name || 'Mensagem')}</strong>
        <span>${m.reply_to.is_deleted ? 'Mensagem removida' : esc(m.reply_to.text)}</span></div>` : ''}
      ${m.is_deleted ? '<p class="muted small"><em>Mensagem removida.</em></p>'
        : m.is_spoiler && !revealed
          ? `<button type="button" class="club-spoiler" data-club-act="spoiler" data-id="${m.id}">
              ${icon('warning', 'icon icon-sm')} Spoiler oculto — tocar para revelar</button>`
          : `${m.text ? `<p class="club-msg-text">${linkify(m.text)}</p>` : ''}
             ${m.book ? `<a class="club-shared-book" href="#/livro/${m.book.id}">
               ${coverImg(m.book, 'club-shared-cover')}
               <span class="club-picker-main"><strong>${esc(m.book.title)}</strong>
               <span class="muted small">${esc(m.book.author || '')}${m.book.pages ? ' · ' + m.book.pages + ' páginas' : ''}</span>
               <span class="small">Livro do catálogo — tocar para abrir</span></span></a>` : ''}`}
      ${reactions}
      ${!m.is_deleted ? `<div class="club-msg-actions">
        <button type="button" data-club-act="reply" data-id="${m.id}">${icon('comment', 'icon icon-sm')} Responder</button>
        <button type="button" data-club-act="react" data-id="${m.id}" aria-label="Reagir">${icon('smile', 'icon icon-sm')} Reagir</button>
        ${club.can_moderate_chat ? `<button type="button" data-club-act="pin" data-id="${m.id}">
          ${icon('pin', 'icon icon-sm')} ${m.is_pinned ? 'Desafixar' : 'Fixar'}</button>` : ''}
        ${!mine ? `<button type="button" data-club-act="report" data-id="${m.id}">${icon('flag', 'icon icon-sm')} Denunciar</button>` : ''}
        ${canDelete ? `<button type="button" data-club-act="delete" data-id="${m.id}">${icon('trash', 'icon icon-sm')} Excluir</button>` : ''}
      </div><div class="club-react-bar" data-club-react-bar="${m.id}" hidden></div>` : ''}
    </div></article>`;
}
function paintClubMessages(scroll = false) {
  const box = document.getElementById('clubMessages');
  const pinnedBox = document.getElementById('clubPinned');
  if (!box || !clubState) return;
  const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 180;
  box.innerHTML = clubState.messages.length
    ? clubState.messages.map(clubMessageHtml).join('')
    : `<div class="chat-empty">${icon('message', 'icon section-ic')}
       <p>Sem mensagens ainda.</p><p class="muted small">Escreva a primeira aqui embaixo.</p></div>`;
  if (pinnedBox) {
    pinnedBox.hidden = !clubState.pinned.length;
    pinnedBox.innerHTML = clubState.pinned.length ? `
      <strong>${icon('pin', 'icon icon-sm')} Fixadas</strong>
      ${clubState.pinned.map(m => `<button type="button" class="club-pinned-link"
        data-club-jump="${m.id}"><span>${m.kind === 'comunicado' ? 'Comunicado: ' : ''}${
          m.is_spoiler && !clubState.spoilerRevealed.has(m.id)
            ? 'Spoiler oculto' : esc(String(m.text || m.book?.title || '').slice(0, 90))}</span>
        <span class="muted small">${esc(m.name || '')}</span></button>`).join('')}` : '';
    pinnedBox.querySelectorAll('[data-club-jump]').forEach(btn => {
      btn.onclick = () => document.querySelector(
        `[data-club-msg="${btn.dataset.clubJump}"]`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }
  if (scroll || nearBottom) box.scrollTop = box.scrollHeight;
}
async function refreshClubChat(first = false) {
  if (!clubState || clubState.tab !== 'conversa' || document.hidden && !first) return;
  const { posts, pinned } = await api(`/clubs/${clubState.id}/posts`);
  if (!clubState || clubState.tab !== 'conversa') return;
  const signature = JSON.stringify([
    posts.map(m => [m.id, m.is_deleted, m.is_pinned, m.reactions, m.my_reaction]),
    pinned.map(m => m.id)]);
  if (!first && signature === clubState.chatSignature) return;
  clubState.chatSignature = signature;
  clubState.messages = posts;
  clubState.pinned = pinned;
  paintClubMessages(first);
}
async function clubTabChat(box) {
  const club = clubState.club;
  if (!club.can_view_chat) {
    box.innerHTML = clubLockedHtml(club, 'A conversa');
    bindClubLocked(box);
    return;
  }
  box.innerHTML = `<div class="card club-chat-card">
    <div class="club-chat-head"><h2>${icon('message', 'icon icon-sm')} Conversa do clube</h2>
      <span class="muted small">Só texto — sem fotos, vídeos, arquivos ou GIFs.
        Atualiza sozinha a cada poucos segundos.</span></div>
    <div id="clubPinned" class="club-pinned" hidden></div>
    <div id="clubMessages" class="club-messages" aria-live="polite"></div>
    <div id="clubReplyBar" class="club-reply-bar" hidden></div>
    <div id="clubShareBox" hidden></div>
    <div id="clubEmojiPanel" class="chat-emoji-panel" hidden></div>
    <form id="clubChatForm" class="club-composer">
      <textarea id="clubChatInput" rows="2" maxlength="2000"
        placeholder="Escreva para o clube…" aria-label="Escreva para o clube"></textarea>
      <div class="club-composer-row">
        <button type="button" class="btn small secondary" id="clubEmojiBtn"
          aria-expanded="false">${icon('smile', 'icon icon-sm')} Emoji</button>
        <button type="button" class="btn small secondary" id="clubShareBtn">
          ${icon('book', 'icon icon-sm')} Compartilhar livro</button>
        <label class="club-check"><input type="checkbox" id="clubSpoilerCheck">
          Marcar como spoiler</label>
        ${club.can_moderate_chat ? `<label class="club-check">
          <input type="checkbox" id="clubAnnouncementCheck"> Comunicado oficial</label>` : ''}
        <button type="submit" class="btn small club-send" id="clubSendBtn">
          ${icon('send', 'icon icon-sm')} Enviar</button>
      </div>
    </form></div>`;
  const input = box.querySelector('#clubChatInput');
  const form = box.querySelector('#clubChatForm');
  const sendBtn = box.querySelector('#clubSendBtn');
  const replyBar = box.querySelector('#clubReplyBar');
  const paintReply = () => {
    replyBar.hidden = !clubState.replyTo;
    replyBar.innerHTML = clubState.replyTo ? `
      <span>Respondendo a <strong>${esc(clubState.replyTo.name || '')}</strong>:
        ${esc(String(clubState.replyTo.text || '').slice(0, 90))}</span>
      <button type="button" class="btn small secondary" id="clubReplyCancel">Cancelar</button>` : '';
    replyBar.querySelector('#clubReplyCancel')?.addEventListener('click', () => {
      clubState.replyTo = null; paintReply();
    });
  };
  let sharePicker = null;
  box.querySelector('#clubShareBtn').onclick = () => {
    const shareBox = box.querySelector('#clubShareBox');
    shareBox.hidden = !shareBox.hidden;
    if (!shareBox.hidden && !sharePicker) {
      shareBox.innerHTML = clubBookPickerHtml('clubShareBook', 'Livro do catálogo para compartilhar');
      sharePicker = bindClubBookPicker(shareBox, 'clubShareBook',
        book => { clubState.shareBook = book; });
    }
  };
  const emojiPanel = box.querySelector('#clubEmojiPanel');
  const EMOJIS = '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😴 😢 😭 😡 🥰 😇 🙃 😅 😋 🤩 🥳 👍 👎 👏 🙏 💪 👋 🤝 ✌️ ❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💖 ✨ ⭐ 🌙 🔥 📚 📖 ✍️ ☕ 🎧 🦊 🐺 🦉 🐱 🌸';
  emojiPanel.innerHTML = `<div class="chat-emoji-grid">${EMOJIS.split(' ').map(e =>
    `<button type="button" data-club-emoji="${e}" aria-label="Inserir ${e}">${e}</button>`).join('')}</div>`;
  box.querySelector('#clubEmojiBtn').onclick = e => {
    emojiPanel.hidden = !emojiPanel.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!emojiPanel.hidden));
    if (!emojiPanel.hidden) input.focus();
  };
  emojiPanel.querySelectorAll('[data-club-emoji]').forEach(btn => {
    btn.onclick = () => {
      const start = input.selectionStart ?? input.value.length;
      input.value = input.value.slice(0, start) + btn.dataset.clubEmoji
        + input.value.slice(input.selectionEnd ?? start);
      input.focus();
    };
  });
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (clubState.sending) return;
    const text = input.value.trim();
    if (!text && !clubState.shareBook) { toast('Escreva uma mensagem ou compartilhe um livro.'); return; }
    clubState.sending = true;
    sendBtn.disabled = true;
    const clientMsgId = crypto.randomUUID ? crypto.randomUUID()
      : 'club-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
    try {
      const r = await api(`/clubs/${clubState.id}/posts`, { method: 'POST', body: {
        text, client_msg_id: clientMsgId,
        reply_to_id: clubState.replyTo?.id || null,
        book_id: clubState.shareBook?.id || null,
        kind: box.querySelector('#clubAnnouncementCheck')?.checked ? 'comunicado' : 'mensagem',
        is_spoiler: box.querySelector('#clubSpoilerCheck').checked,
      } });
      input.value = '';
      clubState.replyTo = null; paintReply();
      clubState.shareBook = null; sharePicker?.clear();
      box.querySelector('#clubSpoilerCheck').checked = false;
      const announcement = box.querySelector('#clubAnnouncementCheck');
      if (announcement) announcement.checked = false;
      if (r.message && !clubState.messages.some(m => m.id === r.message.id)) {
        clubState.messages.push(r.message);
        if (r.message.is_pinned) clubState.pinned.unshift(r.message);
        clubState.chatSignature = '';
        paintClubMessages(true);
      }
      refreshClubChat().catch(() => {});
    } catch (err) { toast(err.message); }
    clubState.sending = false;
    sendBtn.disabled = false;
    input.focus();
  };
  box.addEventListener('click', async e => {
    const who = e.target.closest('[data-club-reaction-who]');
    if (who) { toast('Reagiu: ' + who.dataset.clubReactionWho); return; }
    const emojiBtn = e.target.closest('[data-club-react-emoji]');
    if (emojiBtn) {
      const msgId = +emojiBtn.closest('[data-club-react-bar]').dataset.clubReactBar;
      emojiBtn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/posts/${msgId}/react`,
          { method: 'POST', body: { emoji: emojiBtn.dataset.clubReactEmoji } });
        clubState.chatSignature = '';
        await refreshClubChat();
      } catch (err) { toast(err.message); emojiBtn.disabled = false; }
      return;
    }
    const btn = e.target.closest('[data-club-act]');
    if (!btn || btn.disabled) return;
    const msgId = +btn.dataset.id;
    const msg = clubState.messages.find(m => m.id === msgId);
    const act = btn.dataset.clubAct;
    if (act === 'spoiler') {
      clubState.spoilerRevealed.add(msgId);
      paintClubMessages(false);
      return;
    }
    if (act === 'reply') {
      clubState.replyTo = msg; paintReply(); input.focus(); return;
    }
    if (act === 'react') {
      const bar = box.querySelector(`[data-club-react-bar="${msgId}"]`);
      const wasHidden = bar.hidden;
      box.querySelectorAll('[data-club-react-bar]').forEach(b => { b.hidden = true; });
      bar.hidden = !wasHidden;
      if (wasHidden) bar.innerHTML = CLUB_CHAT_REACTIONS.map(emoji =>
        `<button type="button" data-club-react-emoji="${emoji}"
          aria-label="Reagir com ${emoji}">${emoji}</button>`).join('');
      return;
    }
    btn.disabled = true;
    try {
      if (act === 'pin') {
        const r = await api(`/clubs/${clubState.id}/posts/${msgId}/pin`,
          { method: 'POST', body: { pinned: !msg?.is_pinned } });
        toast(r.pinned ? 'Mensagem fixada.' : 'Mensagem desafixada.');
      } else if (act === 'report') {
        const reason = prompt('Por que você está denunciando esta mensagem?');
        if (reason === null) { btn.disabled = false; return; }
        const r = await api(`/clubs/${clubState.id}/posts/${msgId}/report`,
          { method: 'POST', body: { reason } });
        toast(r.note || 'Denúncia registrada.');
      } else if (act === 'delete') {
        if (!confirm('Excluir esta mensagem da conversa do clube?')) {
          btn.disabled = false; return;
        }
        await api(`/clubs/${clubState.id}/posts/${msgId}`, { method: 'DELETE' });
        toast('Mensagem excluída.');
      }
      clubState.chatSignature = '';
      await refreshClubChat();
    } catch (err) { toast(err.message); btn.disabled = false; }
  });
  await refreshClubChat(true);
  clubState.timer = setInterval(() => refreshClubChat().catch(() => {}), 5000);
}
const CLUB_CHAT_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍', '👏', '🔥', '📚', '🦊'];

function clubProgressFormHtml(cb) {
  const p = cb.my_progress || { pages_read: 0, chapters_read: 0, percent: 0, status: 'nao-iniciado' };
  return `<form class="club-progress-form" data-club-progress="${cb.id}">
    <strong class="small">Meu progresso: ${p.percent}%</strong>
    <div class="club-progress-bar" aria-hidden="true"><span style="width:${p.percent}%"></span></div>
    <div class="club-progress-fields">
      <label class="small">Páginas lidas
        <input type="number" name="pages_read" min="0" ${cb.book.pages ? `max="${cb.book.pages}"` : ''}
          value="${p.pages_read}"></label>
      <label class="small">Capítulos lidos
        <input type="number" name="chapters_read" min="0" ${cb.total_chapters ? `max="${cb.total_chapters}"` : ''}
          value="${p.chapters_read}"></label>
      <label class="small">Status<select name="status">
        <option value="nao-iniciado"${p.status === 'nao-iniciado' ? ' selected' : ''}>Não iniciado</option>
        <option value="lendo"${p.status === 'lendo' ? ' selected' : ''}>Lendo</option>
        <option value="concluido"${p.status === 'concluido' ? ' selected' : ''}>Concluído</option>
      </select></label>
      <button class="btn small">Salvar progresso</button>
    </div></form>`;
}
function clubBookCardHtml(cb) {
  const club = clubState.club;
  return `<article class="card club-book-card" data-club-book-card="${cb.id}">
    <div class="club-book-main">
      ${coverImg(cb.book, 'club-book-cover')}
      <div class="club-picker-main">
        <span class="badge">${icon('club', 'icon icon-sm')} ${esc(CLUB_BOOK_STATUS_LABEL[cb.status] || cb.status)}</span>
        <strong class="club-book-title">${esc(cb.book.title)}</strong>
        <span class="muted small">${esc(cb.book.author || '')}${cb.book.pages ? ' · ' + cb.book.pages + ' páginas' : ''}${cb.total_chapters ? ' · ' + cb.total_chapters + ' capítulos' : ''}</span>
        ${cb.scheduled_date ? `<span class="small muted">${icon('calendar', 'icon icon-sm')} Programada para ${clubDateLabel(cb.scheduled_date)}</span>` : ''}
        ${cb.start_date || cb.end_date ? `<span class="small muted">
          ${cb.start_date ? 'Início ' + clubDateLabel(cb.start_date) : ''}
          ${cb.end_date ? '· Prazo ' + clubDateLabel(cb.end_date) : ''}</span>` : ''}
        <span class="small">${cb.participants} participando · média ${cb.avg_percent}% ·
          ${cb.completed} concluíram</span>
        <div class="club-progress-bar" aria-hidden="true"><span style="width:${cb.avg_percent}%"></span></div>
        <div class="actions">
          <button type="button" class="btn small" data-club-book-open="${cb.id}">Área do livro no clube</button>
          <a class="btn small secondary" href="#/livro/${cb.book.id}">Ver no catálogo</a>
        </div>
      </div>
    </div>
    ${club.joined ? clubProgressFormHtml(cb) : ''}
    ${club.can_manage ? `<form class="club-book-admin" data-club-book-admin="${cb.id}">
      <label class="small">Status<select name="status">
        ${Object.entries(CLUB_BOOK_STATUS_LABEL).map(([v, label]) =>
          `<option value="${v}"${cb.status === v ? ' selected' : ''}>${label}</option>`).join('')}
      </select></label>
      <label class="small">Data programada
        <input type="date" name="scheduled_date" value="${esc(cb.scheduled_date)}"></label>
      <label class="small">Início<input type="date" name="start_date" value="${esc(cb.start_date)}"></label>
      <label class="small">Prazo<input type="date" name="end_date" value="${esc(cb.end_date)}"></label>
      <label class="small">Total de capítulos
        <input type="number" name="total_chapters" min="0" value="${cb.total_chapters || 0}"></label>
      <button class="btn small secondary">Salvar</button>
      <button type="button" class="btn small danger" data-club-book-remove="${cb.id}">Remover da lista</button>
    </form>` : ''}
    <div data-club-book-detail="${cb.id}"></div>
  </article>`;
}
async function clubTabBooks(box) {
  const club = clubState.club;
  if (!club.can_view_content) {
    box.innerHTML = clubLockedHtml(club, 'As leituras');
    bindClubLocked(box);
    return;
  }
  const { books } = await api(`/clubs/${clubState.id}/books`);
  const sections = [['atual', 'Leitura atual'], ['proxima', 'Próximas leituras'],
    ['lido', 'Já lidos / histórico']];
  box.innerHTML = `
    ${club.can_manage ? `<div class="card"><h2>${icon('plus', 'icon icon-sm')} Adicionar livro do catálogo</h2>
      <form id="clubAddBookForm">
        ${clubBookPickerHtml('clubAddBook', 'Livro do catálogo geral')}
        <div class="row">
          <div class="field"><label>Lista</label><select name="status">
            <option value="proxima">Próxima leitura</option>
            <option value="atual">Leitura atual</option>
            <option value="lido">Já lido / histórico</option></select></div>
          <div class="field"><label>Data programada</label><input type="date" name="scheduled_date"></div>
          <div class="field"><label>Início</label><input type="date" name="start_date"></div>
          <div class="field"><label>Prazo de conclusão</label><input type="date" name="end_date"></div>
          <div class="field"><label>Total de capítulos</label>
            <input type="number" name="total_chapters" min="0" value="0"></div>
        </div>
        <button class="btn">Adicionar ao clube</button>
        <p class="muted small">Definir uma nova leitura atual move a anterior para “já lidos”.</p>
      </form></div>` : ''}
    ${sections.map(([status, label]) => {
      const list = books.filter(b => b.status === status);
      return `<h2 class="section">${icon('shelf', 'icon icon-sm')} ${label}</h2>
        ${list.length ? `<div class="club-books-grid">${list.map(clubBookCardHtml).join('')}</div>`
          : '<div class="empty">Nenhum livro aqui ainda.</div>'}`;
    }).join('')}`;
  const addForm = box.querySelector('#clubAddBookForm');
  if (addForm) {
    const picker = bindClubBookPicker(addForm, 'clubAddBook');
    addForm.onsubmit = async e => {
      e.preventDefault();
      const btn = addForm.querySelector('button.btn');
      if (btn.disabled) return;
      if (!picker.get()) { toast('Escolha um livro do catálogo.'); return; }
      btn.disabled = true;
      const body = Object.fromEntries(new FormData(addForm));
      body.book_id = picker.get().id;
      body.total_chapters = +body.total_chapters || 0;
      try {
        await api(`/clubs/${clubState.id}/books`, { method: 'POST', body });
        toast('Livro adicionado ao clube!');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  }
  box.querySelectorAll('[data-club-progress]').forEach(form => {
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button');
      if (btn.disabled) return;
      btn.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      body.pages_read = +body.pages_read || 0;
      body.chapters_read = +body.chapters_read || 0;
      try {
        const r = await api(`/clubs/${clubState.id}/books/${form.dataset.clubProgress}/progress`,
          { method: 'PUT', body });
        toast(`Progresso salvo: ${r.progress.percent}%.`);
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
  box.querySelectorAll('[data-club-book-admin]').forEach(form => {
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button:not([type="button"])');
      if (btn.disabled) return;
      btn.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      body.total_chapters = +body.total_chapters || 0;
      try {
        await api(`/clubs/${clubState.id}/books/${form.dataset.clubBookAdmin}`,
          { method: 'PUT', body });
        toast('Leitura atualizada!');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
  box.querySelectorAll('[data-club-book-remove]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Remover este livro da lista do clube? Progresso e cronograma dele também saem.')) return;
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/books/${btn.dataset.clubBookRemove}`,
          { method: 'DELETE' });
        toast('Livro removido da lista do clube.');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
  box.querySelectorAll('[data-club-book-open]').forEach(btn => {
    btn.onclick = async () => {
      const detailBox = box.querySelector(`[data-club-book-detail="${btn.dataset.clubBookOpen}"]`);
      if (detailBox.innerHTML) { detailBox.innerHTML = ''; return; }
      btn.disabled = true;
      try {
        const d = await api(`/clubs/${clubState.id}/books/${btn.dataset.clubBookOpen}`);
        detailBox.innerHTML = `<div class="club-book-detail">
          ${d.book.book.synopsis ? `<p>${esc(d.book.book.synopsis)}</p>` : ''}
          <h3>${icon('users', 'icon icon-sm')} Progresso dos participantes</h3>
          ${d.progress.length ? `<div class="club-progress-list">${d.progress.map(p => `
            <div class="club-progress-row">${avatarHtml(p, 32)}
              <span class="club-picker-main">${clubPersonHtml(p)}
                <span class="small muted">${p.pages_read} páginas · ${p.chapters_read} capítulos ·
                  ${p.status === 'concluido' ? 'concluído' : p.status === 'lendo' ? 'lendo' : 'não iniciado'}</span></span>
              <strong>${p.percent}%</strong></div>`).join('')}</div>`
            : '<p class="muted small">Ninguém registrou progresso ainda.</p>'}
          <h3>${icon('calendar', 'icon icon-sm')} Cronograma desta leitura</h3>
          ${d.schedule.length ? d.schedule.map(g => `<p class="small">
              <span class="badge">${esc(CLUB_GOAL_LABEL[g.kind] || g.kind)}</span>
              <strong>${esc(g.title)}</strong>
              ${g.range_text ? ` · ${esc(g.range_text)}` : ''}
              ${g.starts_at ? ` · ${clubDateTimeLabel(g.starts_at)}` : g.due_date ? ` · ${clubDateLabel(g.due_date)}` : ''}
              ${g.link ? ` · <a href="${esc(g.link)}" target="_blank" rel="noopener noreferrer">Abrir encontro</a>` : ''}
              ${g.description ? `<br><span class="muted">${esc(g.description)}</span>` : ''}</p>`).join('')
            : '<p class="muted small">Sem metas ou encontros marcados. Veja a aba Cronograma.</p>'}
          <h3>${icon('message', 'icon icon-sm')} Discussão desta leitura</h3>
          <div class="club-book-discussion">
            ${d.discussion.length ? d.discussion.map(clubMessageHtml).join('')
              : '<p class="muted small">Sem mensagens nesta discussão ainda.</p>'}
          </div>
          ${club.can_view_chat ? `<form class="club-book-discuss-form" data-club-discuss="${d.book.id}">
            <textarea name="text" rows="2" maxlength="2000"
              placeholder="Comentar esta leitura… (marque spoiler se precisar)"></textarea>
            <div class="club-composer-row">
              <label class="club-check"><input type="checkbox" name="is_spoiler"> Spoiler</label>
              <button class="btn small">${icon('send', 'icon icon-sm')} Comentar</button>
            </div></form>` : ''}
        </div>`;
        const discussForm = detailBox.querySelector('[data-club-discuss]');
        if (discussForm) discussForm.onsubmit = async e => {
          e.preventDefault();
          const submit = discussForm.querySelector('button');
          if (submit.disabled) return;
          submit.disabled = true;
          try {
            await api(`/clubs/${clubState.id}/posts`, { method: 'POST', body: {
              text: discussForm.text.value.trim(),
              club_book_id: +discussForm.dataset.clubDiscuss,
              is_spoiler: discussForm.is_spoiler.checked,
              client_msg_id: crypto.randomUUID ? crypto.randomUUID()
                : 'club-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10),
            } });
            toast('Comentário publicado na discussão do livro.');
            detailBox.innerHTML = '';
            btn.click();
          } catch (err) { toast(err.message); submit.disabled = false; }
        };
        detailBox.querySelectorAll('[data-club-act="spoiler"]').forEach(spoilerBtn => {
          spoilerBtn.onclick = () => {
            clubState.spoilerRevealed.add(+spoilerBtn.dataset.id);
            detailBox.innerHTML = '';
            btn.click();
          };
        });
      } catch (err) { toast(err.message); }
      btn.disabled = false;
    };
  });
}

async function clubTabMembers(box) {
  const club = clubState.club;
  if (!club.can_view_content) {
    box.innerHTML = clubLockedHtml(club, 'Os participantes');
    bindClubLocked(box);
    return;
  }
  const [{ members }, requestsData] = await Promise.all([
    api(`/clubs/${clubState.id}/members`),
    club.can_manage ? api(`/clubs/${clubState.id}/requests`).catch(() => ({ requests: [] }))
      : Promise.resolve({ requests: [] }),
  ]);
  const requests = requestsData.requests || [];
  const pending = requests.filter(r => r.status === 'pendente');
  box.innerHTML = `
    ${club.can_manage && pending.length ? `<div class="card">
      <h2>${icon('inbox', 'icon icon-sm')} Solicitações de entrada</h2>
      ${pending.map(r => `<div class="club-member-row">${avatarHtml(r, 40)}
        <span class="club-picker-main">${clubPersonHtml({ ...r, id: r.user_id })}
          ${r.message ? `<span class="small">“${esc(r.message)}”</span>` : ''}
          <span class="small muted">Pediu em ${clubDateLabel(String(r.created_at).slice(0, 10))}</span></span>
        <span class="club-member-actions">
          <button type="button" class="btn small" data-club-request="${r.id}:aprovada">Aprovar</button>
          <button type="button" class="btn small danger" data-club-request="${r.id}:recusada">Recusar</button>
        </span></div>`).join('')}
    </div>` : ''}
    <div class="card"><h2>${icon('users', 'icon icon-sm')} Participantes (${members.length})</h2>
    ${club.can_manage ? '<p class="muted small">Participação de cada pessoa: mensagens, livros concluídos e progresso médio nas leituras do clube.</p>' : ''}
    <div class="club-members-list">${members.map(m => `
      <div class="club-member-row">${avatarHtml(m, 44)}
        <span class="club-picker-main">${clubPersonHtml(m)}
          ${m.bio ? `<span class="small muted club-member-bio">${esc(m.bio)}</span>` : ''}
          ${m.participation ? `<span class="small muted">${m.participation.messages} mensagens ·
            ${m.participation.books_completed} livros concluídos ·
            progresso médio ${m.participation.avg_percent}%</span>` : ''}
        </span>
        ${club.can_manage && m.club_role !== 'criador' ? `<span class="club-member-actions">
          <label class="small">Papel<select data-club-role="${m.id}">
            ${Object.entries(CLUB_ROLE_LABEL).filter(([v]) => v !== 'criador')
              .map(([v, label]) => `<option value="${v}"${m.club_role === v ? ' selected' : ''}>${label}</option>`).join('')}
          </select></label>
          <button type="button" class="btn small danger" data-club-remove-member="${m.id}">Remover</button>
        </span>` : ''}
      </div>`).join('')}</div></div>`;
  box.querySelectorAll('[data-club-request]').forEach(btn => {
    btn.onclick = async () => {
      const [requestId, decision] = btn.dataset.clubRequest.split(':');
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/requests/${requestId}/decide`,
          { method: 'POST', body: { decision } });
        toast(decision === 'aprovada' ? 'Entrada aprovada!' : 'Solicitação recusada.');
        render();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
  box.querySelectorAll('[data-club-role]').forEach(select => {
    select.onchange = async () => {
      select.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/members/${select.dataset.clubRole}/role`,
          { method: 'POST', body: { role: select.value } });
        toast('Papel atualizado: ' + (CLUB_ROLE_LABEL[select.value] || select.value) + '.');
        loadClubTab();
      } catch (err) { toast(err.message); select.disabled = false; loadClubTab(); }
    };
  });
  box.querySelectorAll('[data-club-remove-member]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Remover esta pessoa do clube?')) return;
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/members/${btn.dataset.clubRemoveMember}`,
          { method: 'DELETE' });
        toast('Participante removido do clube.');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
}

async function clubTabSchedule(box) {
  const club = clubState.club;
  if (!club.can_view_content) {
    box.innerHTML = clubLockedHtml(club, 'O cronograma');
    bindClubLocked(box);
    return;
  }
  const { books, schedule } = await api(`/clubs/${clubState.id}/schedule`);
  box.innerHTML = `
    ${club.can_manage ? `<div class="card"><h2>${icon('calendar', 'icon icon-sm')}
      <span id="clubGoalFormTitle">Nova meta, discussão ou encontro</span></h2>
      ${books.length ? `<form id="clubGoalForm">
        <input type="hidden" name="goal_id" value="">
        <div class="row">
          <div class="field"><label>Leitura</label><select name="club_book_id">
            ${books.map(b => `<option value="${b.id}">${esc(b.book.title)} (${esc(CLUB_BOOK_STATUS_LABEL[b.status] || b.status)})</option>`).join('')}
          </select></div>
          <div class="field"><label>Tipo</label><select name="kind">
            ${Object.entries(CLUB_GOAL_LABEL).map(([v, label]) =>
              `<option value="${v}">${label}</option>`).join('')}
          </select></div>
        </div>
        <div class="field"><label>Título*</label>
          <input name="title" required maxlength="200" placeholder="ex.: Meta da semana 1"></div>
        <div class="row">
          <div class="field"><label>Faixa de capítulos/páginas</label>
            <input name="range_text" maxlength="200" placeholder="ex.: capítulos 1 a 5 ou páginas 1–80"></div>
          <div class="field"><label>Data limite</label><input type="date" name="due_date"></div>
          <div class="field"><label>Data e hora (discussão/encontro)</label>
            <input type="datetime-local" name="starts_at"></div>
        </div>
        <div class="field"><label>Link do encontro virtual (opcional)</label>
          <input name="link" type="url" placeholder="https://…"></div>
        <div class="field"><label>Detalhes</label>
          <textarea name="description" maxlength="1000"></textarea></div>
        <div class="actions"><button class="btn">Salvar no cronograma</button>
          <button type="button" class="btn secondary" id="clubGoalCancel" hidden>Cancelar edição</button></div>
      </form>` : '<p class="muted">Adicione uma leitura na aba Leituras para montar o cronograma.</p>'}
    </div>` : ''}
    <div class="card"><h2>${icon('calendar', 'icon icon-sm')} Cronograma das leituras</h2>
    ${books.length ? books.map(b => `
      <div class="club-schedule-book">
        <strong>${esc(b.book.title)}</strong>
        <span class="badge">${esc(CLUB_BOOK_STATUS_LABEL[b.status] || b.status)}</span>
        ${b.start_date || b.end_date || b.scheduled_date ? `<span class="small muted">
          ${b.scheduled_date ? 'Programada: ' + clubDateLabel(b.scheduled_date) + ' · ' : ''}
          ${b.start_date ? 'Início: ' + clubDateLabel(b.start_date) + ' · ' : ''}
          ${b.end_date ? 'Prazo de conclusão: ' + clubDateLabel(b.end_date) : ''}</span>` : ''}
      </div>`).join('') : '<p class="muted">Nenhuma leitura no clube ainda.</p>'}
    ${schedule.length ? `<div class="club-schedule-list">${schedule.map(g => `
      <article class="club-schedule-item">
        <span class="badge">${icon(g.kind === 'encontro' ? 'users' : g.kind === 'final' ? 'flag' : 'target', 'icon icon-sm')}
          ${esc(CLUB_GOAL_LABEL[g.kind] || g.kind)}</span>
        <div class="club-picker-main">
          <strong>${esc(g.title)}</strong>
          <span class="small muted">${esc(g.book_title || '')}
            ${g.range_text ? ' · ' + esc(g.range_text) : ''}
            ${g.starts_at ? ' · ' + clubDateTimeLabel(g.starts_at)
              : g.due_date ? ' · até ' + clubDateLabel(g.due_date) : ''}</span>
          ${g.description ? `<span class="small">${esc(g.description)}</span>` : ''}
          ${g.kind === 'final' ? '<span class="small muted">Discussão final: mensagens com spoiler ficam ocultas até tocar para revelar.</span>' : ''}
          ${g.link ? `<a class="small" href="${esc(g.link)}" target="_blank" rel="noopener noreferrer">Abrir link do encontro</a>` : ''}
        </div>
        ${club.can_manage ? `<span class="club-member-actions">
          <button type="button" class="btn small secondary" data-club-goal-edit="${g.id}">Editar</button>
          <button type="button" class="btn small danger" data-club-goal-remove="${g.id}">Excluir</button>
        </span>` : ''}
      </article>`).join('')}</div>`
      : '<p class="muted">Sem metas, discussões ou encontros marcados ainda.</p>'}
    </div>`;
  const form = box.querySelector('#clubGoalForm');
  if (form) {
    const cancel = box.querySelector('#clubGoalCancel');
    const resetForm = () => {
      form.reset(); form.goal_id.value = '';
      cancel.hidden = true;
      box.querySelector('#clubGoalFormTitle').textContent = 'Nova meta, discussão ou encontro';
    };
    cancel.onclick = resetForm;
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button.btn:not([type="button"])');
      if (btn.disabled) return;
      btn.disabled = true;
      const body = Object.fromEntries(new FormData(form));
      try {
        if (body.goal_id)
          await api(`/clubs/${clubState.id}/schedule/${body.goal_id}`,
            { method: 'PUT', body });
        else
          await api(`/clubs/${clubState.id}/books/${body.club_book_id}/schedule`,
            { method: 'POST', body });
        toast('Cronograma salvo!');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
    box.querySelectorAll('[data-club-goal-edit]').forEach(btn => {
      btn.onclick = () => {
        const goal = schedule.find(g => g.id === +btn.dataset.clubGoalEdit);
        if (!goal) return;
        form.goal_id.value = goal.id;
        form.club_book_id.value = goal.club_book_id;
        form.kind.value = goal.kind;
        form.title.value = goal.title;
        form.range_text.value = goal.range_text || '';
        form.due_date.value = goal.due_date || '';
        form.starts_at.value = goal.starts_at || '';
        form.link.value = goal.link || '';
        form.description.value = goal.description || '';
        cancel.hidden = false;
        box.querySelector('#clubGoalFormTitle').textContent = 'Editar item do cronograma';
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
    });
  }
  box.querySelectorAll('[data-club-goal-remove]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Excluir este item do cronograma?')) return;
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/schedule/${btn.dataset.clubGoalRemove}`,
          { method: 'DELETE' });
        toast('Item do cronograma excluído.');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
}

async function clubTabPolls(box) {
  const club = clubState.club;
  if (!club.can_view_content) {
    box.innerHTML = clubLockedHtml(club, 'As votações');
    bindClubLocked(box);
    return;
  }
  const { polls } = await api(`/clubs/${clubState.id}/polls`);
  box.innerHTML = `
    <p class="muted small">Regra das votações: um voto por membro, dá para trocar o voto
      enquanto estiver aberta e o resultado parcial fica visível aqui.</p>
    ${club.can_manage ? `<div class="card"><h2>${icon('target', 'icon icon-sm')} Nova votação</h2>
      <form id="clubPollForm">
        <div class="field"><label>Título*</label>
          <input name="title" required maxlength="200" placeholder="ex.: Qual será o próximo livro?"></div>
        <div class="field"><label>Descrição</label><textarea name="description" maxlength="1000"></textarea></div>
        <div class="row">
          <div class="field"><label>Tipo</label><select name="kind" id="clubPollKind">
            <option value="livro">Livros do catálogo</option>
            <option value="texto">Opções de texto</option></select></div>
          <div class="field"><label>Encerramento previsto (opcional)</label>
            <input type="datetime-local" name="ends_at"></div>
        </div>
        <div id="clubPollBookOptions">
          ${clubBookPickerHtml('clubPollBook', 'Adicionar livro como opção')}
          <div id="clubPollBookList" class="club-poll-book-list"></div>
        </div>
        <div class="field" id="clubPollTextOptions" hidden>
          <label>Opções (uma por linha, de 2 a 10)</label>
          <textarea name="options_text" rows="4" placeholder="Opção 1&#10;Opção 2"></textarea></div>
        <button class="btn">Criar votação</button>
      </form></div>` : ''}
    ${polls.length ? polls.map(p => `
      <article class="card club-poll" data-club-poll="${p.id}">
        <div class="club-card-head"><strong class="club-card-name">${esc(p.title)}</strong>
          <span class="badge ${p.status === 'aberta' ? '' : 'off'}">
            ${p.status === 'aberta' ? 'Aberta' : 'Encerrada'}</span>
          <span class="badge">${p.kind === 'livro' ? 'Livros' : 'Texto'}</span></div>
        ${p.description ? `<p>${esc(p.description)}</p>` : ''}
        <p class="muted small">${p.total_votes} ${p.total_votes === 1 ? 'voto' : 'votos'}
          ${p.ends_at ? ' · encerramento previsto: ' + clubDateTimeLabel(p.ends_at) : ''}
          ${p.my_option_id ? ' · você já votou (pode trocar enquanto estiver aberta)' : ''}</p>
        <div class="club-poll-options">${p.options.map(o => {
          const pct = p.total_votes ? Math.round(o.votes / p.total_votes * 100) : 0;
          const winner = p.winner_option_id === o.id;
          return `<div class="club-poll-option${o.mine ? ' mine' : ''}${winner ? ' winner' : ''}">
            ${o.book ? coverImg(o.book, 'club-picker-cover') : ''}
            <span class="club-picker-main">
              <strong>${esc(o.label)}${winner ? ` <span class="badge gold">${icon('trophy', 'icon icon-sm')} Vencedor</span>` : ''}</strong>
              ${o.book?.author ? `<span class="muted small">${esc(o.book.author)}</span>` : ''}
              <span class="club-progress-bar" aria-hidden="true"><span style="width:${pct}%"></span></span>
              <span class="small muted">${o.votes} ${o.votes === 1 ? 'voto' : 'votos'} · ${pct}%${o.mine ? ' · seu voto' : ''}</span>
            </span>
            ${p.status === 'aberta' && club.joined ? `<button type="button"
              class="btn small ${o.mine ? 'secondary' : ''}"
              data-club-vote="${p.id}:${o.id}">${o.mine ? 'Seu voto' : 'Votar'}</button>` : ''}
          </div>`;
        }).join('')}</div>
        ${club.can_manage && p.status === 'aberta' ? `<div class="actions">
          <button type="button" class="btn small danger" data-club-poll-close="${p.id}">Encerrar votação</button>
        </div>` : ''}
        ${club.can_manage && p.status === 'encerrada' && p.kind === 'livro' && p.winner_option_id
          ? `<form class="club-poll-winner-form" data-club-poll-winner="${p.id}">
              <label class="small">Programar livro vencedor como próxima leitura em
                <input type="date" name="scheduled_date"></label>
              <button class="btn small">${icon('calendar', 'icon icon-sm')} Programar próxima leitura</button>
            </form>` : ''}
      </article>`).join('')
      : '<div class="empty">Nenhuma votação ainda.</div>'}`;
  const form = box.querySelector('#clubPollForm');
  if (form) {
    const selectedBooks = [];
    const listBox = box.querySelector('#clubPollBookList');
    const paintBooks = () => {
      listBox.innerHTML = selectedBooks.map((b, i) => `
        <span class="club-poll-book-chip">${coverImg(b, 'club-picker-cover')}
          <span class="club-picker-main"><strong>${esc(b.title)}</strong>
          <span class="muted small">${esc(b.author || '')}</span></span>
          <button type="button" class="btn small secondary" data-club-poll-book-remove="${i}">Tirar</button>
        </span>`).join('')
        || '<p class="muted small">Escolha de 2 a 10 livros do catálogo.</p>';
      listBox.querySelectorAll('[data-club-poll-book-remove]').forEach(btn => {
        btn.onclick = () => { selectedBooks.splice(+btn.dataset.clubPollBookRemove, 1); paintBooks(); };
      });
    };
    const picker = bindClubBookPicker(form, 'clubPollBook', book => {
      if (!book) return;
      if (selectedBooks.some(b => b.id === book.id)) { toast('Esse livro já está na votação.'); return; }
      if (selectedBooks.length >= 10) { toast('A votação aceita até 10 opções.'); return; }
      selectedBooks.push(book);
      picker.clear();
      paintBooks();
    });
    paintBooks();
    const kindSelect = box.querySelector('#clubPollKind');
    kindSelect.onchange = () => {
      box.querySelector('#clubPollBookOptions').hidden = kindSelect.value !== 'livro';
      box.querySelector('#clubPollTextOptions').hidden = kindSelect.value !== 'texto';
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button.btn');
      if (btn.disabled) return;
      const body = Object.fromEntries(new FormData(form));
      if (body.kind === 'livro') {
        if (selectedBooks.length < 2) { toast('Escolha pelo menos 2 livros para a votação.'); return; }
        body.options = selectedBooks.map(b => ({ book_id: b.id }));
      } else {
        body.options = String(body.options_text || '').split('\n')
          .map(s => s.trim()).filter(Boolean).map(label => ({ label }));
        if (body.options.length < 2) { toast('Escreva pelo menos 2 opções, uma por linha.'); return; }
      }
      delete body.options_text;
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/polls`, { method: 'POST', body });
        toast('Votação criada!');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  }
  box.querySelectorAll('[data-club-vote]').forEach(btn => {
    btn.onclick = async () => {
      const [pollId, optionId] = btn.dataset.clubVote.split(':');
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/polls/${pollId}/vote`,
          { method: 'POST', body: { option_id: +optionId } });
        toast('Voto registrado!');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
  box.querySelectorAll('[data-club-poll-close]').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Encerrar esta votação? Depois disso ninguém mais vota.')) return;
      btn.disabled = true;
      try {
        await api(`/clubs/${clubState.id}/polls/${btn.dataset.clubPollClose}/close`,
          { method: 'POST', body: {} });
        toast('Votação encerrada.');
        loadClubTab();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
  box.querySelectorAll('[data-club-poll-winner]').forEach(winnerForm => {
    winnerForm.onsubmit = async e => {
      e.preventDefault();
      const btn = winnerForm.querySelector('button');
      if (btn.disabled) return;
      btn.disabled = true;
      try {
        const r = await api(`/clubs/${clubState.id}/polls/${winnerForm.dataset.clubPollWinner}/schedule-winner`,
          { method: 'POST', body: Object.fromEntries(new FormData(winnerForm)) });
        toast(r.note || 'Próxima leitura programada!');
        app.querySelector('[data-club-tab="leituras"]')?.click();
      } catch (err) { toast(err.message); btn.disabled = false; }
    };
  });
}

/* ---------- Radar Literário em calendário (v77) ----------
   Calendário mensal clicável com categorias e filtro; envio com
   formulário completo que nasce aguardando aprovação (ninguém
   publica direto). Ícones monocromáticos, sem emoji. */
const RADAR_CATEGORIES = [
  ['lançamento', 'sparkle'], ['pré-venda', 'cart'], ['e-book gratuito', 'gift'],
  ['lançamento futuro', 'calendar'], ['evento literário', 'users']];
const radarCatIcon = k => (RADAR_CATEGORIES.find(([n]) => n === k) || [])[1] || 'radar';
const radarStatusBadge = r => r.mod_status === 'pendente' ? pendingBadge(r)
  : r.mod_status === 'recusado' ? ` <span class="badge off">${icon('ban','icon icon-sm')} Recusado</span>`
  : r.mod_status === 'cancelado' ? ` <span class="badge off">${icon('ban','icon icon-sm')} Cancelado</span>` : '';
const radarDateLabel = iso => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y ? new Date(y, m - 1, d).toLocaleDateString('pt-BR',
    { day: 'numeric', month: 'long', year: 'numeric' }) : '';
};
const radarLinkLabel = kind => kind === 'evento literário' ? 'Acessar evento'
  : kind === 'e-book gratuito' ? 'Acessar e-book gratuito'
  : kind === 'pré-venda' ? 'Garantir na pré-venda' : 'Comprar / acessar';
function radarItemCard(r) {
  return `<article class="card radar-item">
    ${r.cover_url
      ? `<img class="radar-cover" src="${esc(r.cover_url)}" alt="Capa de ${esc(r.title)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;radar-cover radar-cover-fallback&quot;>${icon(radarCatIcon(r.kind))}</div>'">`
      : `<div class="radar-cover radar-cover-fallback">${icon(radarCatIcon(r.kind))}</div>`}
    <div class="radar-item-main">
      <div><span class="badge">${icon(radarCatIcon(r.kind),'icon icon-sm')} ${esc(r.kind)}</span>${radarStatusBadge(r)}</div>
      <h3>${esc(r.title)}</h3>
      <p class="muted small">${esc(r.author)}${r.publisher ? ' · ' + esc(r.publisher) : ''}
        · ${icon('calendar','icon icon-sm')} ${esc(radarDateLabel(r.release_date))}</p>
      <p>${esc(r.description)}</p>
      ${r.promo_material ? `<p class="small"><strong>Material de divulgação:</strong> ${linkify(r.promo_material)}</p>` : ''}
      ${r.creator_name ? `<p class="muted small">Divulgado por <span class="name-with-badges">${userLink({ id: r.created_by, name: r.creator_name, username: r.creator_username })}</span></p>` : ''}
      <div class="actions">
        ${r.link ? `<a class="btn small" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(radarLinkLabel(r.kind))} ↗</a>` : ''}
        ${shareBtnHtml(location.origin + '/#/radar', r.title,
          `${r.kind} no Radar Literário do Biblibooks: ${r.title} — ${r.author} (${radarDateLabel(r.release_date)})`)}
      </div>
    </div></article>`;
}
async function viewRadar() {
  const now = new Date();
  const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todayIso = isoOf(now);
  let cursor = todayIso.slice(0, 7);
  let selected = todayIso;
  let filter = '';
  let data = await api('/radar?month=' + cursor);
  const canPost = data.can_submit;
  app.innerHTML = `<div id="radarRoot">
    <h1>${icon('radar','icon icon-sm')} Radar Literário</h1>
    <p class="muted">Calendário de lançamentos, pré-vendas, e-books gratuitos,
      lançamentos futuros e eventos literários. Toque num dia para ver o que tem nele.</p>
    <div class="chips radar-filters" role="group" aria-label="Filtrar por categoria">
      <button type="button" class="chip active" data-radar-filter="">${icon('radar','icon icon-sm')} Todas</button>
      ${RADAR_CATEGORIES.map(([name, ic]) =>
        `<button type="button" class="chip" data-radar-filter="${esc(name)}">${icon(ic,'icon icon-sm')} ${esc(name)}</button>`).join('')}
    </div>
    <div class="card radar-cal-card">
      <div class="radar-cal-head">
        <button type="button" class="btn small secondary" data-radar-nav="-1" aria-label="Mês anterior">${icon('back','icon icon-sm')}</button>
        <h2 id="radarMonthLabel"></h2>
        <button type="button" class="btn small secondary" data-radar-today>Hoje</button>
        <button type="button" class="btn small secondary" data-radar-nav="1" aria-label="Próximo mês"><span class="radar-next-ic">${icon('back','icon icon-sm')}</span></button>
      </div>
      <div class="radar-cal-week" aria-hidden="true">
        <span>Dom</span><span>Seg</span><span>Ter</span><span>Qua</span><span>Qui</span><span>Sex</span><span>Sáb</span>
      </div>
      <div class="radar-cal" id="radarCal"></div>
      <p class="muted small radar-cal-legend">${icon('sparkle','icon icon-sm')} O pontinho e o número
        marcam os dias com itens${me && me.is_admin ? ' (como admin, você também vê os pendentes)' : ''}.</p>
    </div>
    <div id="radarDay"></div>
    <div id="radarMonthList"></div>
    <div id="radarMine"></div>
    ${canPost ? `<div class="card" style="margin-top:1.2rem">
      <h2 style="margin-top:0">${icon('megaphone','icon icon-sm')} Divulgar no Radar</h2>
      <p class="muted small">Ninguém publica direto: o envio fica <strong>aguardando aprovação</strong>
        da equipe e, aprovado, entra no calendário na data escolhida. Você recebe o retorno
        por notificação aqui no Biblibooks.</p>
      <form id="radarForm">
        <div class="row"><div class="field"><label>Nome do livro (ou do evento)*</label>
          <input name="title" required maxlength="200"></div>
        <div class="field"><label>Autor(a) (ou organizador)*</label>
          <input name="author" required maxlength="160"></div></div>
        <div class="row"><div class="field"><label>Categoria*</label><select name="kind" required>
          ${RADAR_CATEGORIES.map(([name]) => `<option>${esc(name)}</option>`).join('')}</select></div>
        <div class="field"><label>Data do lançamento / início da pré-venda / evento*</label>
          <input name="release_date" type="date" required></div>
        <div class="field"><label>Editora / assessoria (opcional)</label>
          <input name="publisher" maxlength="160"></div></div>
        <div class="row"><div class="field"><label>Capa por URL (opcional)</label>
          <input name="cover_url" type="url" placeholder="https://…"></div>
        <div class="field"><label>Ou enviar a capa do aparelho</label>
          <input id="radarCoverFile" type="file" accept="image/*">
          <img id="radarCoverPreview" class="radar-cover-preview" alt="" hidden>
          <p class="muted small" id="radarCoverNote" hidden>A capa enviada do aparelho será usada.</p></div></div>
        <div class="field"><label>Sinopse (ou descrição do evento)*</label>
          <textarea name="description" required maxlength="3000"></textarea></div>
        <div class="row"><div class="field"><label>Link de compra / acesso</label>
          <input name="link" type="url" placeholder="https://…"></div>
        <div class="field"><label>Material de divulgação (opcional)</label>
          <textarea name="promo_material" maxlength="2000" style="min-height:52px"
            placeholder="Link do press kit, banner, vídeo de divulgação…"></textarea></div></div>
        <button class="btn" id="radarSubmit">${icon('send','icon icon-sm')} Enviar para aprovação</button>
      </form></div>`
    : me
      ? '<p class="muted small">Autores, editoras e influenciadores podem divulgar no Radar (mude seu tipo de perfil nas configurações). Todo envio passa pela aprovação da equipe antes de entrar no calendário.</p>'
      : '<p class="muted small"><a href="#/entrar">Entre na sua conta</a> — autores, editoras e influenciadores divulgam lançamentos e eventos aqui, com aprovação da equipe.</p>'}
  </div>`;
  const root = document.getElementById('radarRoot');
  const filtered = () => data.releases.filter(r => !filter || r.kind === filter);
  function paintCalendar() {
    const [y, m] = cursor.split('-').map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    document.getElementById('radarMonthLabel').textContent =
      label.charAt(0).toUpperCase() + label.slice(1);
    const byDay = new Map();
    for (const r of filtered()) {
      if (!byDay.has(r.release_date)) byDay.set(r.release_date, []);
      byDay.get(r.release_date).push(r);
    }
    const first = new Date(y, m - 1, 1);
    const start = new Date(y, m - 1, 1 - first.getDay());
    const daysInMonth = new Date(y, m, 0).getDate();
    const totalCells = Math.ceil((first.getDay() + daysInMonth) / 7) * 7;
    const cells = [];
    for (let i = 0; i < totalCells; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      const iso = isoOf(d);
      const inMonth = d.getMonth() === m - 1;
      const items = byDay.get(iso) || [];
      const cats = [...new Set(items.map(r => r.kind))];
      cells.push(`<button type="button" data-radar-day="${iso}"
        class="radar-day${inMonth ? '' : ' other-month'}${iso === todayIso ? ' today' : ''}${iso === selected ? ' selected' : ''}${items.length ? ' has-items' : ''}"
        aria-label="${esc(radarDateLabel(iso))}${items.length ? `, ${items.length} ${items.length === 1 ? 'item' : 'itens'}` : ''}"
        aria-pressed="${iso === selected}">
        <span class="radar-day-num">${d.getDate()}</span>
        ${items.length ? `<span class="radar-day-dots">${cats.slice(0, 5).map(() => '<i></i>').join('')}</span>
          <span class="radar-day-count">${items.length}</span>` : ''}
      </button>`);
    }
    document.getElementById('radarCal').innerHTML = cells.join('');
  }
  function paintDay() {
    const items = filtered().filter(r => r.release_date === selected);
    document.getElementById('radarDay').innerHTML = `
      <h2 class="section">${icon('calendar','icon icon-sm')} ${esc(radarDateLabel(selected))}
        ${items.length ? `<span class="lib-count">${items.length} ${items.length === 1 ? 'item' : 'itens'}</span>` : ''}</h2>
      ${items.length ? items.map(radarItemCard).join('')
        : `<div class="empty">Nada ${filter ? 'de “' + esc(filter) + '” ' : ''}neste dia.
            Toque em outro dia do calendário${filter ? ' ou limpe o filtro' : ''}.</div>`}`;
  }
  function paintMonthList() {
    const items = filtered();
    document.getElementById('radarMonthList').innerHTML = items.length ? `
      <h2 class="section">${icon('radar','icon icon-sm')} Neste mês no Radar</h2>
      <div class="card radar-month-list">${items.map(r => `
        <button type="button" class="radar-month-row" data-radar-day="${r.release_date}">
          <span class="badge">${icon(radarCatIcon(r.kind),'icon icon-sm')} ${esc(r.kind)}</span>
          <span class="radar-month-row-main"><strong>${esc(r.title)}</strong>
            <span class="muted small">— ${esc(r.author)}</span>${radarStatusBadge(r)}</span>
          <span class="muted small radar-month-row-date">${esc(r.release_date.slice(8, 10))}/${esc(r.release_date.slice(5, 7))}</span>
        </button>`).join('')}</div>` : '';
  }
  function paintMine() {
    const box = document.getElementById('radarMine');
    if (!me || !data.my_items || !data.my_items.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<h2 class="section">${icon('inbox','icon icon-sm')} Meus envios ao Radar</h2>
      ${data.my_items.map(r => `<div class="card radar-mine-row">
        <span class="badge">${icon(radarCatIcon(r.kind),'icon icon-sm')} ${esc(r.kind)}</span>
        <span class="radar-month-row-main"><strong>${esc(r.title)}</strong>
          <span class="muted small">· ${esc(radarDateLabel(r.release_date))}</span>${radarStatusBadge(r)}
          ${r.mod_status === 'aprovado' ? ` <span class="badge">${icon('check','icon icon-sm')} No calendário</span>` : ''}
          ${r.decision_note && r.mod_status !== 'aprovado'
            ? `<br><span class="muted small">Retorno da equipe: ${esc(r.decision_note)}</span>` : ''}
        </span></div>`).join('')}`;
  }
  function paintAll() { paintCalendar(); paintDay(); paintMonthList(); paintMine(); }
  async function loadMonth(month) {
    cursor = month;
    data = await api('/radar?month=' + cursor);
    paintAll();
  }
  root.addEventListener('click', async e => {
    const filterBtn = e.target.closest('[data-radar-filter]');
    if (filterBtn) {
      filter = filterBtn.dataset.radarFilter;
      root.querySelectorAll('[data-radar-filter]').forEach(b =>
        b.classList.toggle('active', b === filterBtn));
      paintAll();
      return;
    }
    const navBtn = e.target.closest('[data-radar-nav]');
    if (navBtn) {
      const [y, m] = cursor.split('-').map(Number);
      const d = new Date(y, m - 1 + Number(navBtn.dataset.radarNav), 1);
      const month = isoOf(d).slice(0, 7);
      selected = month === todayIso.slice(0, 7) ? todayIso : month + '-01';
      try { await loadMonth(month); } catch (err) { toast(err.message); }
      return;
    }
    if (e.target.closest('[data-radar-today]')) {
      selected = todayIso;
      try { await loadMonth(todayIso.slice(0, 7)); } catch (err) { toast(err.message); }
      return;
    }
    const dayBtn = e.target.closest('[data-radar-day]');
    if (dayBtn) {
      selected = dayBtn.dataset.radarDay;
      if (selected.slice(0, 7) !== cursor) {
        try { await loadMonth(selected.slice(0, 7)); } catch (err) { toast(err.message); }
      } else paintAll();
      document.getElementById('radarDay')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  let coverDataUrl = '';
  const coverFile = document.getElementById('radarCoverFile');
  if (coverFile) coverFile.onchange = async () => {
    const file = coverFile.files && coverFile.files[0];
    if (!file) return;
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 600 / bmp.width, 900 / bmp.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bmp.width * scale));
      canvas.height = Math.max(1, Math.round(bmp.height * scale));
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      coverDataUrl = canvas.toDataURL('image/jpeg', 0.82);
      const preview = document.getElementById('radarCoverPreview');
      preview.src = coverDataUrl; preview.hidden = false;
      document.getElementById('radarCoverNote').hidden = false;
    } catch { toast('Não consegui ler essa imagem. Tente outra ou cole a URL da capa.'); }
  };
  const form = document.getElementById('radarForm');
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('radarSubmit');
    if (btn.disabled) return;
    const body = Object.fromEntries(new FormData(form));
    if (coverDataUrl) body.cover_url = coverDataUrl;
    btn.disabled = true; const old = btn.innerHTML; btn.textContent = 'Enviando…';
    try {
      const r = await api('/radar', { method: 'POST', body });
      toast(r.note || 'Enviado para aprovação!');
      form.reset(); coverDataUrl = '';
      const preview = document.getElementById('radarCoverPreview');
      if (preview) preview.hidden = true;
      selected = body.release_date;
      await loadMonth(String(body.release_date).slice(0, 7));
      document.getElementById('radarDay')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) { toast(err.message); }
    finally { btn.disabled = false; btn.innerHTML = old; }
  };
  paintAll();
}
async function viewUniverso() {
  if (!me) return viewAuth();
  const d = await api('/universo');
  const maxEmotion = Math.max(1, ...d.emotions.map(e => e.count));
  app.innerHTML = `<h1>${icon('universe','icon icon-sm')} Meu Universo Literário</h1>${subnav()}
    <div class="grid">
      <div class="card"><h3>${icon('page','icon icon-sm')} Páginas lidas</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.stats.pages_read}</p></div>
      <div class="card"><h3>${icon('check','icon icon-sm')} Livros concluídos</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.stats.books_finished}</p></div>
      <div class="card"><h3>${icon('star','icon icon-sm')} Avaliação média</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.stats.avg_rating || '—'}</p></div>
    </div>
    <h2 class="section">${icon('passport','icon icon-sm')} Passaporte e Conquistas</h2>
    <div class="grid">${d.achievements.map(a => `<div class="card">
      <span class="badge ${a.earned ? 'gold' : 'off'}">${a.earned ? icon('trophy','icon icon-sm') + ' conquistada' : icon('lock','icon icon-sm') + ' a conquistar'}</span>
      <h3 style="margin:.4rem 0">${esc(a.name)}</h3><p class="muted small">${esc(a.desc)}</p></div>`).join('')}</div>
    <h2 class="section">${icon('thought','icon icon-sm')} Mapa Emocional (resumo das suas leituras)</h2>
    ${d.emotions.length ? `<div class="card">${d.emotions.map(e => `
      <div class="row" style="align-items:center;margin-bottom:.5rem"><div style="flex:none;width:170px">${labelIcon(e.name)}${esc(cleanLabel(e.name))}</div>
      <div class="progress"><div style="width:${Math.round(e.count / maxEmotion * 100)}%"></div></div>
      <div style="flex:none">${e.count}</div></div>`).join('')}</div>`
    : `<div class="empty">Registre emoções no Diário de Leitura para montar seu mapa emocional. ${icon('heart','icon icon-sm')}</div>`}`;
}
async function viewProfile(id) {
  const d = await api('/users/' + id);
  const { profile: u, stats, posts, achievements } = d;
  const companion = d.companion, shelves = d.shelves || [], reviews = d.reviews || [];
  const ownProfile = me && me.id === u.id;
  const myPending = ownProfile && !me.is_admin
    ? (await api('/me/pending').catch(() => ({ items: [] }))).items : [];
  const shareUrl = location.origin + '/usuario/' + u.username;
  app.innerHTML = `<div class="card"><div class="post-head">${ownProfile
      ? `<a href="#/configuracoes?foto=1" class="avatar-edit-link" aria-label="Trocar minha foto de perfil">${avatarHtml(u, 72, { link: false })}<span class="avatar-edit-badge">${icon('camera','icon icon-sm')}</span></a>`
      : avatarHtml(u, 72, { link: false })}
    <div class="profile-head-main"><h1 class="profile-name" style="margin:0"><span class="profile-name-text">${esc(u.name)}</span>${profileBadgesHtml(u,{size:'lg'})}${adminBadge(u)}</h1>
    <div class="muted profile-handle">@${esc(u.username)} · ${esc(roleLabel(u.role))}${u.private_profile ? ' · ' + icon('lock','icon icon-sm') + ' perfil privado' : ''}</div>
    ${companion ? `<div class="small profile-companion">${avatarHtml(bibloAvatarPerson(companion), 26, { link: false })}
      Companheiro: <strong>${esc(companion.nickname || companion.name || companion.species)}</strong>
      <span class="muted">(${esc(companion.species)} · ${esc(companion.rarity)} · nível ${companion.level || 1})</span></div>` : ''}
    </div></div>
    <p>${esc(u.bio || 'Sem bio ainda.')}</p>
    <p class="small profile-stats">${icon('check','icon icon-sm')} ${stats.read} lidos · ${icon('club','icon icon-sm')} ${stats.reading} lendo
      · <a class="follow-count-link" href="#/perfil/${u.id}/seguidores" aria-label="Ver seguidores de ${esc(u.name)}">${icon('users','icon icon-sm')} <strong>${stats.followers}</strong> seguidores</a>
      · <a class="follow-count-link" href="#/perfil/${u.id}/seguindo" aria-label="Ver quem ${esc(u.name)} segue">seguindo <strong>${stats.following}</strong></a>
      · ${icon('message','icon icon-sm')} ${stats.posts || 0} publicações · ${icon('star','icon icon-sm')} ${stats.reviews || 0} resenhas</p>
    ${achievements.filter(a => a.earned).map(a => `<span class="badge gold">${icon('trophy','icon icon-sm')} ${esc(a.name)}</span>`).join(' ')}
    ${me && me.id !== u.id ? `<div class="actions">
      ${u.blocked ? `<span class="badge">${icon('ban','icon icon-sm')} Há um bloqueio entre vocês</span>`
        : u.following
          ? `<button type="button" class="btn small" id="profileMsgBtn">${icon('message','icon icon-sm')} Enviar mensagem</button>`
          : `<button type="button" class="btn small" id="profileFollowChatBtn">${icon('users','icon icon-sm')} Seguir para conversar</button>`}
      ${!u.blocked ? `<button type="button" class="btn small secondary" id="profileFollowBtn">
        ${u.following ? 'Seguindo — deixar de seguir' : 'Seguir'}</button>` : ''}
      <button type="button" class="btn small secondary" id="profileShareBtn">${icon('share','icon icon-sm')} Compartilhar perfil</button>
      <button type="button" class="btn small secondary" id="profileReportBtn">${icon('flag','icon icon-sm')} Denunciar</button>
      <button class="btn small danger" id="blockBtn">${icon('ban','icon icon-sm')} ${u.i_blocked ? 'Desbloquear' : 'Bloquear'}</button></div>
      ${!u.following && !u.blocked ? '<p class="muted small">Você só pode iniciar conversa com quem segue. Siga para liberar a mensagem.</p>' : ''}` : ''}
    ${ownProfile ? `<div class="actions"><a class="btn small" href="#/configuracoes?foto=1">${icon('camera','icon icon-sm')} Foto de perfil</a>
      <a class="btn small secondary" href="#/configuracoes">${icon('gear','icon icon-sm')} Configurações</a>
      <button type="button" class="btn small secondary" id="profileShareBtn">${icon('share','icon icon-sm')} Compartilhar meu perfil</button>
      ${['autor','editora'].includes(me.role) ? `<a class="btn small secondary" href="#/escritorio">${icon('pen','icon icon-sm')} Meu escritório</a>` : ''}
      <button class="btn small secondary" id="logoutBtn">Sair</button></div>` : ''}</div>
    ${myPending.length ? `<h2 class="section">${icon('clock','icon icon-sm')} Aguardando aprovação</h2>
      <div class="card">${myPending.map(i => `<p class="small" style="margin:.3rem 0">
        <span class="badge gold">${esc(i.label)}</span> ${esc(i.title || i.preview)}
        <span class="muted">— só você vê até o administrador aprovar</span></p>`).join('')}</div>` : ''}
    ${shelves.length ? `<h2 class="section">${icon('shelf','icon icon-sm')} Estantes públicas</h2>
      ${shelves.map(sh => `<div class="card" style="margin-bottom:.8rem"><strong>${esc(sh.name)}</strong>${pendingBadge(sh)}
        ${sh.description ? `<p class="small">${esc(sh.description)}</p>` : ''}
        ${sh.books.length ? `<div class="grid">${sh.books.map(bookCard).join('')}</div>`
          : '<p class="muted small">Estante vazia por enquanto.</p>'}</div>`).join('')}` : ''}
    ${reviews.length ? `<h2 class="section">${icon('star','icon icon-sm')} Resenhas</h2>
      ${reviews.map(r => `<div class="card" style="margin-bottom:.7rem">
        <strong><a href="#/livro/${r.book_id}">${esc(r.title)}</a></strong>
        ${r.rating ? `<span class="small"> ${icon('star','icon icon-sm star-ic')} ${r.rating}</span>` : ''}
        <p>${linkify(r.review)}</p></div>`).join('')}` : ''}
    <h2 class="section">Publicações</h2>
    ${u.blocked && !ownProfile
      ? `<div class="empty">${icon('ban','icon icon-sm')} Publicações e estantes ficam ocultas enquanto houver bloqueio.</div>`
      : u.private_profile && !ownProfile && !u.following && !(me && me.is_admin)
        ? `<div class="empty">${icon('lock','icon icon-sm')} Este perfil é privado. Siga @${esc(u.username)} para ver as publicações e estantes.</div>`
        : posts.length ? posts.map(postCard).join('') : '<div class="empty">Nenhuma publicação ainda.</div>'}`;
  bindPosts();
  const msgBtn = document.getElementById('profileMsgBtn');
  if (msgBtn) msgBtn.onclick = () => openConversationWith(u.id);
  const followChat = document.getElementById('profileFollowChatBtn');
  if (followChat) followChat.onclick = async () => {
    try {
      await api(`/users/${u.id}/follow`, { method: 'POST' });
      toast(`Agora você segue @${u.username}. Conversa liberada!`);
      render();
    } catch (e) { toast(e.message); }
  };
  const followBtn = document.getElementById('profileFollowBtn');
  if (followBtn) followBtn.onclick = async () => {
    try { await api(`/users/${u.id}/follow`, { method: 'POST' }); render(); }
    catch (e) { toast(e.message); }
  };
  const shareBtn = document.getElementById('profileShareBtn');
  if (shareBtn) shareBtn.onclick = async () => {
    const data = { title: `${u.name} (@${u.username}) no Biblibooks`, url: shareUrl };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(shareUrl); toast('Link do perfil copiado!'); }
    } catch { /* pessoa cancelou */ }
  };
  const reportBtn = document.getElementById('profileReportBtn');
  if (reportBtn) reportBtn.onclick = async () => {
    const reason = prompt('Motivo da denúncia:'); if (!reason) return;
    try {
      await api('/reports', { method: 'POST', body: { target_kind: 'usuario', target_id: u.id, reason } });
      toast('Denúncia enviada para a moderação. Obrigado!');
    } catch (e) { toast(e.message); }
  };
  const blk = document.getElementById('blockBtn');
  if (blk) blk.onclick = async () => { const r = await api(`/users/${u.id}/block`, { method: 'POST' });
    toast(r.blocked ? 'Usuário bloqueado.' : 'Usuário desbloqueado.'); render(); };
  const out = document.getElementById('logoutBtn');
  if (out) out.onclick = () => doLogout(false);
}

/* Configurações > Aplicativo e leitura offline */
function settingsAppCardHtml(seg) {
  return `<section class="card settings-card"><h2>${icon('phone','icon icon-sm')} Aplicativo e leitura offline</h2>
      <p class="muted small">Instale o Biblibooks na tela inicial e baixe clássicos em domínio público para ler sem internet. Os downloads ficam só neste aparelho.</p>
      <div id="installSettingsBox" style="margin:.6rem 0"></div>
      <label style="margin-top:.8rem">Modo de leitura preferido</label>
      ${seg('readerMode', [['folheio','club','Folheio'],['kindle','diary','Modo Kindle']], readerModePref())}
      <p class="muted small">“Continuar lendo” na tela inicial abre direto nesse modo, na página onde você parou.</p>
      <h3 style="margin:1.1rem 0 .5rem">${icon('download','icon icon-sm')} Livros baixados neste aparelho</h3>
      <div id="downloadsSettingsBox"><p class="muted small">Verificando…</p></div>
    </section>`;
}
async function bindSettingsAppCard() {
  const installBox = document.getElementById('installSettingsBox');
  if (installBox) {
    if (isStandaloneApp()) {
      installBox.innerHTML = `<span class="badge">${icon('check','icon icon-sm')} Aplicativo instalado neste aparelho</span>`;
    } else if (isIosDevice() && !deferredInstallPrompt) {
      installBox.innerHTML = `<p class="small">${icon('share','icon icon-sm')} Para instalar no iPhone/iPad: toque em <strong>Compartilhar</strong> e depois em <strong>“Adicionar à Tela de Início”</strong>.</p>`;
    } else {
      installBox.innerHTML = `<button type="button" class="btn secondary" id="installSettingsBtn">${icon('download','icon icon-sm')} Instalar o Biblibooks</button>`;
      document.getElementById('installSettingsBtn').onclick = promptInstall;
    }
  }
  const box = document.getElementById('downloadsSettingsBox');
  if (!box) return;
  const paint = async () => {
    if (!document.body.contains(box)) return;
    const downloads = await offlineBooks();
    box.innerHTML = downloads.length
      ? `<div class="continue-list">${downloads.map(downloadedRowHtml).join('')}</div>`
      : `<p class="muted small">Nenhum livro baixado ainda. Abra um clássico em domínio público e toque em “Baixar para ler offline”.</p>`;
  };
  paint();
  if (!box.dataset.bound) {
    box.dataset.bound = '1';
    document.addEventListener('bb-downloads-changed', paint);
  }
}

/* ---------- foto de perfil (v62): upload com recorte + Biblo ---------- */
function avatarStatusText() {
  if (me.avatar_kind === 'upload') return 'Você está usando uma foto enviada por você.';
  if (me.avatar_kind === 'biblo')
    return `Você está usando o Biblo ${me.avatar_biblo_name} (${me.avatar_biblo_rarity}) como foto.`;
  return 'Você está usando suas iniciais. Envie uma foto ou use um Biblo desbloqueado.';
}
function settingsAvatarCardHtml() {
  return `<section class="card settings-card" id="avatarCard"><h2>${icon('camera','icon icon-sm')} Foto de perfil</h2>
      <div class="avatar-editor-head">${avatarHtml(me, 88)}
        <div><strong>${esc(me.name)}</strong><div class="muted small">@${esc(me.username)}</div>
        <p class="muted small" style="margin:.35rem 0 0">${esc(avatarStatusText())}</p></div></div>
      <div class="actions avatar-actions">
        <label class="btn small" for="avatarGalleryInput">${icon('image','icon icon-sm')} Escolher da galeria</label>
        <label class="btn small secondary" for="avatarCameraInput">${icon('camera','icon icon-sm')} Tirar foto</label>
        <button type="button" class="btn small secondary" id="avatarBibloBtn">${icon('paw','icon icon-sm')} Usar um Biblo</button>
        ${me.avatar_kind ? `<button type="button" class="btn small danger" id="avatarRemoveBtn">${icon('trash','icon icon-sm')} Remover foto</button>` : ''}
      </div>
      <input type="file" id="avatarGalleryInput" accept="image/*" hidden>
      <input type="file" id="avatarCameraInput" accept="image/*" capture="environment" hidden>
      <p class="muted small">A foto é recortada em círculo e comprimida no seu aparelho antes de enviar.
        Ela aparece no topo, no seu perfil, nos posts, comentários, mensagens e no match.
        Só você pode trocar a sua foto.</p>
      <div id="avatarCrop" hidden>
        <h3 style="margin:.9rem 0 .4rem">Ajuste o recorte</h3>
        <p class="muted small">Arraste a foto para enquadrar e use o zoom. O círculo é como ela vai aparecer.</p>
        <div class="avatar-crop-stage" id="avatarCropStage">
          <img id="avatarCropImg" alt="Foto escolhida para recortar" draggable="false">
          <div class="avatar-crop-mask" aria-hidden="true"></div>
        </div>
        <label for="avatarZoom">Zoom</label>
        <input type="range" id="avatarZoom" min="1" max="3" step="0.01" value="1">
        <div class="actions">
          <button type="button" class="btn small" id="avatarSaveBtn">${icon('check','icon icon-sm')} Salvar foto</button>
          <button type="button" class="btn small secondary" id="avatarCropCancelBtn">Cancelar</button>
        </div>
      </div>
      <div id="avatarBibloPicker" hidden>
        <h3 style="margin:.9rem 0 .4rem">Usar um Biblo desbloqueado</h3>
        <p class="muted small">Só aparecem os Biblos que você já desbloqueou. Ler capítulos dos
          clássicos em domínio público desbloqueia os demais, um a um.</p>
        <div id="avatarBibloGrid"><p class="muted small">Carregando seus Biblos…</p></div>
        <div class="actions">
          <button type="button" class="btn small" id="avatarBibloSaveBtn" disabled>${icon('check','icon icon-sm')} Usar este Biblo</button>
          <button type="button" class="btn small secondary" id="avatarBibloCancelBtn">Cancelar</button>
        </div>
      </div>
    </section>`;
}
async function refreshAfterAvatarChange(msg) {
  rememberAccount(me); nav(); toast(msg);
  await render();
  document.getElementById('avatarCard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function bindSettingsAvatarCard() {
  const card = document.getElementById('avatarCard');
  if (!card || card.dataset.bound) return;
  card.dataset.bound = '1';
  const cropBox = document.getElementById('avatarCrop');
  const stage = document.getElementById('avatarCropStage');
  const cropImg = document.getElementById('avatarCropImg');
  const zoom = document.getElementById('avatarZoom');
  let source = null; // canvas já orientado e reduzido (máx. 1600px)
  let S = 0, baseScale = 1, scale = 1, offX = 0, offY = 0, drag = null;

  const clampOffsets = () => {
    const w = source.width * scale, h = source.height * scale;
    offX = Math.min(0, Math.max(S - w, offX));
    offY = Math.min(0, Math.max(S - h, offY));
  };
  const paintCrop = () => {
    clampOffsets();
    cropImg.style.width = (source.width * scale) + 'px';
    cropImg.style.height = (source.height * scale) + 'px';
    cropImg.style.transform = `translate(${offX}px, ${offY}px)`;
  };
  const openCrop = canvas => {
    source = canvas;
    cropBox.hidden = false;
    document.getElementById('avatarBibloPicker').hidden = true;
    cropImg.src = canvas.toDataURL('image/jpeg', .92);
    requestAnimationFrame(() => {
      S = stage.clientWidth || 300;
      baseScale = S / Math.min(source.width, source.height);
      scale = baseScale; zoom.value = '1';
      offX = (S - source.width * scale) / 2;
      offY = (S - source.height * scale) / 2;
      paintCrop();
      cropBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };
  async function decodeToCanvas(file) {
    let bmp = null;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { try { bmp = await createImageBitmap(file); } catch {} }
    let w, h, draw;
    if (bmp) { w = bmp.width; h = bmp.height; draw = ctx => ctx.drawImage(bmp, 0, 0); }
    else {
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise((resolve, reject) => {
          const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = url; });
        w = img.naturalWidth; h = img.naturalHeight; draw = ctx => ctx.drawImage(img, 0, 0);
      } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
    }
    if (!w || !h) throw new Error('dimensões inválidas');
    const maxDim = 1600, k = Math.min(1, maxDim / Math.max(w, h));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const ctx = canvas.getContext('2d');
    ctx.scale(k, k); draw(ctx);
    if (bmp && bmp.close) bmp.close();
    return canvas;
  }
  async function onFileChosen(file) {
    if (!file) return;
    if (file.size > 25 * 1024 * 1024)
      return toast('Essa foto é grande demais. Escolha uma imagem de até 25 MB.');
    try { openCrop(await decodeToCanvas(file)); }
    catch { toast('Não consegui abrir essa imagem neste aparelho. Tente uma foto JPEG ou PNG da galeria.'); }
  }
  for (const id of ['avatarGalleryInput', 'avatarCameraInput']) {
    const input = document.getElementById(id);
    input.onchange = () => { onFileChosen(input.files && input.files[0]); input.value = ''; };
  }
  zoom.oninput = () => {
    if (!source) return;
    const cx = (S / 2 - offX) / scale, cy = (S / 2 - offY) / scale;
    scale = baseScale * Number(zoom.value || 1);
    offX = S / 2 - cx * scale; offY = S / 2 - cy * scale;
    paintCrop();
  };
  stage.addEventListener('pointerdown', e => {
    if (!source) return;
    drag = { x: e.clientX, y: e.clientY, offX, offY };
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!drag) return;
    offX = drag.offX + (e.clientX - drag.x);
    offY = drag.offY + (e.clientY - drag.y);
    paintCrop();
  });
  const endDrag = () => { drag = null; };
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);
  document.getElementById('avatarCropCancelBtn').onclick = () => { cropBox.hidden = true; source = null; };
  document.getElementById('avatarSaveBtn').onclick = async () => {
    if (!source) return;
    const btn = document.getElementById('avatarSaveBtn');
    btn.disabled = true;
    try {
      const out = document.createElement('canvas');
      out.width = 512; out.height = 512;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 512, 512);
      ctx.drawImage(source, -offX / scale, -offY / scale, S / scale, S / scale, 0, 0, 512, 512);
      const toBlob = (type, q) => new Promise(r => out.toBlob(r, type, q));
      let blob = await toBlob('image/webp', .85);
      if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', .87);
      if (blob && blob.size > 500 * 1024) blob = await toBlob('image/jpeg', .68);
      if (!blob) throw new Error('compressão falhou');
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject;
        r.readAsDataURL(blob); });
      const { user } = await api('/me/avatar/upload', { method: 'POST', body: { image: dataUrl } });
      me = user;
      await refreshAfterAvatarChange('Foto de perfil salva!');
    } catch (err) { toast(err.message || 'Não foi possível salvar a foto. Tente de novo.'); }
    finally { btn.disabled = false; }
  };
  const removeBtn = document.getElementById('avatarRemoveBtn');
  if (removeBtn) removeBtn.onclick = async () => {
    if (!confirm('Remover sua foto de perfil? Você volta a aparecer com suas iniciais.')) return;
    try {
      const { user } = await api('/me/avatar', { method: 'DELETE' });
      me = user;
      await refreshAfterAvatarChange('Foto removida. Você voltou às iniciais.');
    } catch (err) { toast(err.message); }
  };
  /* Usar um Biblo: só os desbloqueados da conta (o servidor confere de novo) */
  const picker = document.getElementById('avatarBibloPicker');
  const grid = document.getElementById('avatarBibloGrid');
  const bibloSaveBtn = document.getElementById('avatarBibloSaveBtn');
  let selectedBiblo = me.avatar_kind === 'biblo' ? me.avatar_biblo_key : '';
  document.getElementById('avatarBibloCancelBtn').onclick = () => { picker.hidden = true; };
  document.getElementById('avatarBibloBtn').onclick = async () => {
    cropBox.hidden = true;
    picker.hidden = false;
    picker.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try {
      const { mine, missions } = await api('/companions');
      const unlocked = (mine || []).filter(c => !c.is_legacy);
      grid.innerHTML = `<div class="avatar-biblo-grid">${unlocked.map(c => `
        <button type="button" class="avatar-biblo-option${c.catalog_key === selectedBiblo ? ' selected' : ''}"
          data-biblo-key="${esc(c.catalog_key)}" aria-pressed="${c.catalog_key === selectedBiblo}">
          ${avatarHtml(bibloAvatarPerson(c), 76)}
          <strong>${esc(c.name || c.species)}</strong>
          <span class="badge biblo-rarity-${rarityClassOf(c.rarity)}">${esc(c.rarity)}</span>
        </button>`).join('')}</div>
        ${missions && missions.next ? `<p class="muted small">${icon('lock','icon icon-sm')}
          Leia mais ${missions.next.remaining} ${missions.next.remaining === 1 ? 'capítulo' : 'capítulos'}
          de um clássico em domínio público para desbloquear ${esc(missions.next.name)}.</p>` : ''}`;
      bibloSaveBtn.disabled = !selectedBiblo;
      grid.querySelectorAll('[data-biblo-key]').forEach(btn => btn.onclick = () => {
        selectedBiblo = btn.dataset.bibloKey;
        grid.querySelectorAll('[data-biblo-key]').forEach(b => {
          b.classList.toggle('selected', b === btn);
          b.setAttribute('aria-pressed', String(b === btn)); });
        bibloSaveBtn.disabled = false;
      });
    } catch (err) { grid.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; }
  };
  bibloSaveBtn.onclick = async () => {
    if (!selectedBiblo) return;
    bibloSaveBtn.disabled = true;
    try {
      const { user } = await api('/me/avatar/biblo',
        { method: 'POST', body: { catalog_key: selectedBiblo } });
      me = user;
      await refreshAfterAvatarChange('Biblo definido como sua foto de perfil!');
    } catch (err) { toast(err.message); bibloSaveBtn.disabled = false; }
  };
}

/* Lista de seguidores/seguindo (v70): abas, busca e ações por pessoa.
   Tocar no nome/foto abre o perfil; seguir de volta e mensagem seguem
   as regras atuais (só inicia conversa com quem segue). */
async function viewFollowList(id, tab) {
  const kind = tab === 'seguindo' ? 'following' : 'followers';
  let d;
  try { d = await api(`/users/${id}/${kind}`); }
  catch (e) {
    app.innerHTML = `<p><a class="btn small secondary" href="#/perfil/${id}">${icon('back','icon icon-sm')} Voltar ao perfil</a></p>
      <div class="empty">${icon('lock','icon icon-sm')} ${esc(e.message)}</div>`;
    return;
  }
  const u = d.profile, counts = { ...d.counts };
  const users = d.users || [];
  const rowHtml = person => {
    const isMe = me && me.id === person.id;
    const actions = isMe
      ? `<span class="badge">${icon('user','icon icon-sm')} Você</span>`
      : !me
        ? `<a class="btn small secondary" href="#/entrar">Entrar para seguir</a>`
        : `<button type="button" class="btn small ${person.following ? 'secondary' : ''}" data-fl-follow="${person.id}">${person.following ? 'Seguindo' : 'Seguir'}</button>
           ${person.following
             ? `<button type="button" class="btn small secondary" data-fl-msg="${person.id}">${icon('message','icon icon-sm')} Mensagem</button>`
             : `<button type="button" class="btn small secondary" data-fl-follow-chat="${person.id}" title="Seguir para conversar" aria-label="Seguir ${esc(person.name)} para conversar">${icon('users','icon icon-sm')} Conversar</button>`}`;
    return `<div class="follow-row">
      ${avatarHtml(person, 48)}
      <div class="follow-row-main">
        <strong>${userLink(person)}</strong>${profileBadgesHtml(person)}${adminBadge(person)}${person.private_profile ? ` <span class="badge">${icon('lock','icon icon-sm')} privado</span>` : ''}
        <div class="muted small follow-row-meta">@${esc(person.username)} · ${esc(roleLabel(person.role))}${person.follows_me && !isMe ? ' · segue você' : ''}</div>
      </div>
      <div class="follow-row-actions">${actions}</div>
    </div>`;
  };
  app.innerHTML = `
    <p><a class="btn small secondary" href="#/perfil/${u.id}">${icon('back','icon icon-sm')} Voltar ao perfil</a></p>
    <div class="card">
      <div class="post-head follow-head">${avatarHtml(u, 56)}
        <div class="follow-head-main"><h1 class="profile-name"><span class="profile-name-text">${esc(u.name)}</span>${profileBadgesHtml(u,{size:'lg'})}${adminBadge(u)}</h1>
        <div class="muted">@${esc(u.username)} · ${esc(roleLabel(u.role))}</div></div></div>
      <div class="chips follow-tabs" role="tablist" aria-label="Seguidores e seguindo">
        <a class="chip ${kind === 'followers' ? 'active' : ''}" role="tab" aria-selected="${kind === 'followers'}"
          href="#/perfil/${u.id}/seguidores">${icon('users','icon icon-sm')} Seguidores <span class="lib-filter-count" data-fl-count="followers">${counts.followers}</span></a>
        <a class="chip ${kind === 'following' ? 'active' : ''}" role="tab" aria-selected="${kind === 'following'}"
          href="#/perfil/${u.id}/seguindo">Seguindo <span class="lib-filter-count" data-fl-count="following">${counts.following}</span></a>
      </div>
      ${users.length > 3 ? `<div class="field"><label class="sr-only" for="followSearch">Buscar nesta lista</label>
        <input id="followSearch" type="search" placeholder="Buscar por nome ou @usuário…" autocomplete="off"></div>` : ''}
      <div id="followList"></div>
    </div>`;
  const listBox = document.getElementById('followList');
  const paintCounts = () => app.querySelectorAll('[data-fl-count]').forEach(el => {
    el.textContent = counts[el.dataset.flCount];
  });
  const paint = () => {
    const q = (document.getElementById('followSearch')?.value || '').trim().toLowerCase();
    const shown = q ? users.filter(person =>
      person.name.toLowerCase().includes(q) || person.username.toLowerCase().includes(q.replace(/^@/, ''))) : users;
    listBox.innerHTML = shown.length ? shown.map(rowHtml).join('')
      : `<div class="empty">${icon('users','icon icon-sm')} ${q
          ? 'Ninguém nesta lista com esse nome.'
          : kind === 'followers' ? `Ninguém segue @${esc(u.username)} ainda.`
          : `@${esc(u.username)} não segue ninguém ainda.`}</div>`;
    const doFollow = async (person, chat) => {
      try {
        const r = await api(`/users/${person.id}/follow`, { method: 'POST' });
        const delta = (!!r.following === !!person.following) ? 0 : (r.following ? 1 : -1);
        person.following = !!r.following;
        if (me && me.id === u.id) { counts.following += delta; paintCounts(); }
        if (chat && person.following) toast(`Agora você segue @${person.username}. Conversa liberada!`);
        paint();
      } catch (e) { toast(e.message); }
    };
    listBox.querySelectorAll('[data-fl-follow]').forEach(btn => btn.onclick = () =>
      doFollow(users.find(person => person.id === +btn.dataset.flFollow), false));
    listBox.querySelectorAll('[data-fl-follow-chat]').forEach(btn => btn.onclick = () =>
      doFollow(users.find(person => person.id === +btn.dataset.flFollowChat), true));
    listBox.querySelectorAll('[data-fl-msg]').forEach(btn => btn.onclick = () =>
      openConversationWith(+btn.dataset.flMsg));
  };
  document.getElementById('followSearch')?.addEventListener('input', paint);
  paint();
}
async function viewSettings(params) {
  if (!me) return viewAuth();
  if (me.offline) {
    const segOff = (group, options, current) => `<div class="seg" role="group">${options.map(([v, ic, t]) =>
      `<button type="button" data-seg-off="${group}" data-value="${v}" class="${current === v ? 'active' : ''}">${ic ? icon(ic,'icon icon-sm') : ''} ${t}</button>`).join('')}</div>`;
    app.innerHTML = `<h1 class="page-title">${icon('gear','icon title-ic')} Configurações</h1>
      <div class="empty" style="margin-bottom:1.2rem"><img class="logo-img empty-logo" alt="">
      Você está sem conexão. Suas configurações da conta voltam quando a internet voltar;
      seus livros baixados continuam aqui.</div>
      <div class="settings-grid">${settingsAppCardHtml(segOff)}</div>`;
    app.querySelectorAll('[data-seg-off]').forEach(btn => btn.onclick = () => {
      btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
      setReaderMode(btn.dataset.value); toast('Modo de leitura salvo neste aparelho.');
    });
    bindSettingsAppCard();
    return;
  }
  const prefs = myPrefs();
  const notif = { curtidas:true, comentarios:true, seguidores:true, mensagens:true, sistema:true, tropes:true, ...(prefs.notifications || {}) };
  const messagesFrom = prefs.messages_from || (prefs.allow_messages === false ? 'ninguem' : 'todos');
  const seg = (group, options, current) => `<div class="seg" role="group">${options.map(([v, ic, t]) =>
    `<button type="button" data-seg="${group}" data-value="${v}" class="${current === v ? 'active' : ''}">${ic ? icon(ic,'icon icon-sm') : ''} ${t}</button>`).join('')}</div>`;
  const switchRow = (key, title, desc, on) => `<div class="switch-row"><div class="sw-text">
    <strong>${title}</strong><span class="muted small">${desc}</span></div>
    <button type="button" class="switch" role="switch" aria-checked="${!!on}" data-switch="${key}" aria-label="${title}"></button></div>`;
  app.innerHTML = `<h1 class="page-title">${icon('gear','icon title-ic')} Configurações</h1>
  <div class="settings-grid">
    ${settingsAvatarCardHtml()}
    <section class="card settings-card"><h2>${icon('palette','icon icon-sm')} Aparência</h2>
      <p class="muted small">Vale na hora e fica salvo neste aparelho e na sua conta.</p>
      <label style="margin-top:.8rem">Tema</label>
      ${seg('theme', [['light','sun','Claro'],['dark','moon','Escuro'],['auto','contrast','Automático']], appearance.theme)}
      <label style="margin-top:1rem">Cor do tema</label>
      <div class="swatches">${THEME_COLORS.map(([k, t, hex]) =>
        `<button type="button" class="swatch ${appearance.color === k ? 'active' : ''}" data-color="${k}">
          <span class="dot" style="background:${hex}">${appearance.color === k ? icon('check','icon icon-sm') : ''}</span>${t}</button>`).join('')}</div>
      <label style="margin-top:1rem">Tamanho da fonte</label>
      ${seg('font', [['pequeno','','Pequena'],['padrao','','Padrão'],['grande','','Grande']], appearance.font)}
      <label style="margin-top:1rem">Densidade</label>
      ${seg('density', [['confortavel','','Confortável'],['compacta','','Compacta']], appearance.density)}
    </section>

    <section class="card settings-card"><h2>${icon('user','icon icon-sm')} Conta e perfil</h2>
      <form id="settingsForm">
        <div class="field"><label>Nome</label><input name="name" value="${esc(me.name)}"></div>
        <div class="row"><div class="field"><label>Usuário (@)</label><input name="username" value="${esc(me.username)}" minlength="3"></div>
        <div class="field"><label>E-mail</label><input name="email" type="email" value="${esc(me.email || '')}"></div></div>
        <div class="field"><label>Data de nascimento*</label>
          <input name="birthdate" type="date" required value="${esc(me.birthdate || '')}"
            min="${birthdateLimits().min}" max="${birthdateLimits().max}" autocomplete="bday">
          <span class="muted small">Obrigatória: define as restrições por faixa etária da sua conta.</span></div>
        <div class="field"><label>Bio</label><textarea name="bio">${esc(me.bio)}</textarea></div>
        <div class="field"><label>Tipo de perfil</label><select name="role">
          ${['leitor','autor','editora','influenciador','parceiro'].map(r =>
            `<option value="${r}" ${me.role === r ? 'selected' : ''}>${roleLabel(r)}</option>`).join('')}</select></div>
        <button class="btn">Salvar perfil</button></form>
      <div class="actions" style="margin-top:1.1rem">
        <button class="btn secondary" id="switchAccountBtn">${icon('swap','icon icon-sm')} Trocar de conta</button>
        <button class="btn secondary" id="logoutSettingsBtn">${icon('logout','icon icon-sm')} Sair</button></div>
      <p class="muted small">Conta atual: <strong>@${esc(me.username)}</strong>${me.is_chief_admin ? ' · admin-chefe' : me.is_admin ? ' · administrador(a)' : ''}</p>
    </section>

    <section class="card settings-card"><h2>${icon('lock','icon icon-sm')} Senha e segurança</h2>
      <form id="passwordForm">
        <div class="field"><label>Senha atual</label><input name="current_password" type="password" required autocomplete="current-password"></div>
        <div class="field"><label>Nova senha (mín. 6)</label><input name="new_password" type="password" required minlength="6" autocomplete="new-password"></div>
        <button class="btn">Trocar senha</button></form>
      <p class="muted small">Ao trocar a senha, os outros aparelhos conectados são desconectados.</p>
      <button class="btn small secondary" id="verifyBtn">${icon('idcard','icon icon-sm')} Solicitar verificação de autor/editora</button>
      <div id="blocksBox" style="margin-top:.8rem"></div>
    </section>

    <section class="card settings-card"><h2>${icon('shield','icon icon-sm')} Privacidade</h2>
      ${switchRow('private_profile','Perfil privado','Só quem segue você vê suas publicações e estantes.', prefs.private_profile)}
      ${switchRow('hide_adult','Ocultar conteúdo adulto','Não mostrar livros adultos nas recomendações.', prefs.hide_adult !== false)}
      <label style="margin-top:1rem">Quem pode me mandar mensagem</label>
      ${seg('messages_from', [['todos','','Todo mundo'],['seguidores','','Só quem eu sigo'],['ninguem','','Ninguém']], messagesFrom)}
      <p class="muted small">Menores de 18 anos têm feed e recomendações adaptados à faixa etária e não usam mensagens privadas.</p>
    </section>

    <section class="card settings-card"><h2>${icon('warning','icon icon-sm')} Preferências de conteúdo</h2>
      <p class="muted small">Escolha os gatilhos que você prefere não ver. Livros com esses avisos
        somem da busca, do Explorar e das recomendações <strong>para você</strong> — sua escolha é
        privada e ninguém mais vê. A página do livro continua acessível, com os avisos recolhidos.</p>
      <p><strong id="hiddenCount">Carregando suas preferências…</strong></p>
      ${termPickerHtml('settingsHiddenTriggers', 'gatilho', 'Gatilhos para ocultar')}
      <p class="muted small" id="hiddenSaveState" aria-live="polite"></p>
    </section>

    <section class="card settings-card"><h2>${icon('bell','icon icon-sm')} Notificações</h2>
      ${switchRow('notif_curtidas','Curtidas','Quando alguém curtir sua publicação.', notif.curtidas)}
      ${switchRow('notif_comentarios','Comentários','Quando comentarem nas suas publicações.', notif.comentarios)}
      ${switchRow('notif_seguidores','Novos seguidores','Quando alguém começar a seguir você.', notif.seguidores)}
      ${switchRow('notif_mensagens','Mensagens','Quando receber uma mensagem nova.', notif.mensagens)}
      ${switchRow('notif_sistema','Avisos do Biblibooks','Moderação, convites e novidades da plataforma.', notif.sistema)}
      ${switchRow('notif_tropes','Tropes acompanhadas','Quando um livro novo entrar numa trope que você favoritou.', notif.tropes)}
      <h3 style="margin:1.1rem 0 .4rem">${icon('phone','icon icon-sm')} Na barra do PC ou celular</h3>
      <div id="settingsPushBox"></div>
    </section>

    ${settingsAppCardHtml(seg)}

    <section class="card settings-card"><h2>${icon('save','icon icon-sm')} Meus dados</h2>
      <p class="muted">Baixe um arquivo JSON com sua biblioteca, diário, estantes e publicações.</p>
      <button class="btn secondary" id="backupBtn">${icon('download','icon icon-sm')} Baixar backup / exportar dados</button>
      <div class="danger-zone" style="margin-top:1.4rem;border-top:1px solid var(--border);padding-top:1.1rem">
        <h3 style="color:var(--danger)">${icon('trash','icon icon-sm')} Excluir minha conta</h3>
        <p class="muted small">Apaga sua conta e seus dados para sempre. Não dá para desfazer — baixe o backup antes, se quiser guardar.</p>
        <form id="deleteForm"><div class="field"><label>Digite sua senha para confirmar</label>
          <input name="password" type="password" required autocomplete="current-password"></div>
          <button class="btn danger">Excluir conta definitivamente</button></form>
      </div>
    </section>
  </div>`;

  /* aparência */
  app.querySelectorAll('[data-seg]').forEach(btn => btn.onclick = async () => {
    const group = btn.dataset.seg, value = btn.dataset.value;
    btn.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('active', b === btn));
    if (group === 'readerMode') {
      setReaderMode(value);
      toast('Modo de leitura preferido salvo!');
      return;
    }
    if (group === 'messages_from') {
      await api('/me/prefs', { method:'PUT', body:{ messages_from:value, allow_messages:value !== 'ninguem' } });
      me.prefs = JSON.stringify({ ...myPrefs(), messages_from:value, allow_messages:value !== 'ninguem' });
      toast('Privacidade salva!'); return;
    }
    await setAppearance({ [group]: value });
    toast('Aparência atualizada!');
  });
  app.querySelectorAll('[data-color]').forEach(btn => btn.onclick = async () => {
    await setAppearance({ color: btn.dataset.color });
    app.querySelectorAll('[data-color]').forEach(b => {
      b.classList.toggle('active', b === btn);
      b.querySelector('.dot').innerHTML = b === btn ? icon('check','icon icon-sm') : '';
    });
    toast('Cor do tema atualizada!');
  });
  /* interruptores (privacidade e notificações) */
  app.querySelectorAll('[data-switch]').forEach(sw => sw.onclick = async () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    const key = sw.dataset.switch, current = myPrefs();
    if (key.startsWith('notif_')) {
      const notifications = { ...notif, [key.slice(6)]: on };
      Object.assign(notif, notifications);
      await api('/me/prefs', { method:'PUT', body:{ notifications } });
      me.prefs = JSON.stringify({ ...current, notifications });
    } else {
      await api('/me/prefs', { method:'PUT', body:{ [key]: on } });
      me.prefs = JSON.stringify({ ...current, [key]: on });
    }
    toast('Configuração salva!');
  });
  /* conta */
  document.getElementById('settingsForm').onsubmit = async e => { e.preventDefault();
    if (!checkBirthdateInput(e.target.birthdate)) return;
    try { const { user } = await api('/me', { method:'PUT', body:Object.fromEntries(new FormData(e.target)) });
      me = user; rememberAccount(me); toast('Perfil salvo!'); nav(); } catch (err) { toast(err.message); } };
  document.getElementById('switchAccountBtn').onclick = () => doLogout(true);
  document.getElementById('logoutSettingsBtn').onclick = () => doLogout(false);
  document.getElementById('passwordForm').onsubmit = async e => { e.preventDefault();
    try { await api('/me/password', { method:'POST', body:Object.fromEntries(new FormData(e.target)) });
      e.target.reset(); toast('Senha trocada com sucesso!'); } catch (err) { toast(err.message); } };
  document.getElementById('verifyBtn').onclick = async () => {
    const r = await api('/me/verify', { method:'POST', body:{ kind:me.role, details:'Verificação solicitada pelo site' } });
    toast(r.note); };
  try { const { blocked } = await api('/blocks');
    if (blocked.length) document.getElementById('blocksBox').innerHTML = '<h3>Usuários bloqueados</h3>' +
      blocked.map(b => `<p class="small">${esc(b.name)} @${esc(b.username)}</p>`).join(''); } catch {}
  bindSettingsAppCard();
  bindSettingsAvatarCard();
  paintPushBox(document.getElementById('settingsPushBox'));
  /* preferências de conteúdo: salva sozinho ao marcar/desmarcar */
  (async () => {
    const countEl = document.getElementById('hiddenCount');
    const stateEl = document.getElementById('hiddenSaveState');
    const pickerEl = document.getElementById('settingsHiddenTriggers');
    if (!countEl || !pickerEl) return;
    const paintCount = n => { countEl.textContent = n
      ? `${n} ${n === 1 ? 'conteúdo selecionado' : 'conteúdos selecionados'} para ocultação`
      : 'Nenhum conteúdo selecionado para ocultação'; };
    try {
      const prefsNow = await api('/me/content-prefs');
      paintCount(prefsNow.count);
      let saveTimer = 0, saving = false;
      await bindTermPicker(pickerEl, prefsNow.hidden.map(h => h.id), ids => {
        paintCount(ids.length);
        stateEl.textContent = 'Salvando…';
        clearTimeout(saveTimer);
        saveTimer = setTimeout(async () => {
          if (saving) return;
          saving = true;
          try {
            const r = await api('/me/content-prefs', { method: 'PUT',
              body: { trigger_ids: pickerValue('settingsHiddenTriggers') } });
            paintCount(r.count);
            stateEl.textContent = 'Preferências salvas. Valem só para você.';
          } catch (err) { stateEl.textContent = err.message; }
          finally { saving = false; }
        }, 450);
      });
    } catch (err) {
      countEl.textContent = 'Não foi possível carregar suas preferências agora.';
      stateEl.textContent = err.message || '';
    }
  })();
  if (params && params.get('foto') === '1')
    setTimeout(() => document.getElementById('avatarCard')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  document.getElementById('backupBtn').onclick = async () => {
    const data = await api('/backup');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type:'application/json' }));
    a.download = 'biblibooks-backup.json'; a.click(); };
  document.getElementById('deleteForm').onsubmit = async e => { e.preventDefault();
    if (!confirm('Excluir sua conta para sempre? Todos os seus dados serão apagados e não dá para desfazer.')) return;
    try { await api('/me', { method:'DELETE', body:Object.fromEntries(new FormData(e.target)) });
      try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(recentAccounts().filter(a => a.username !== me.username))); } catch {}
      try { localStorage.removeItem(LAST_USER_KEY); } catch {}
      me = null; toast('Conta excluída. Sentiremos sua falta!');
      location.hash = '#/inicio'; render(); } catch (err) { toast(err.message); } };
}
async function viewWorkspace() {
  if (!me) return viewAuth();
  const { items } = await api('/workspace');
  const kinds = { ideia: ['bulb','Caderno de ideias'], projeto: ['shelf','Projetos'], tarefa: ['check','Tarefas'], cronograma: ['calendar','Cronogramas'] };
  app.innerHTML = `<h1>${icon('pen','icon icon-sm')} Escritório do Autor</h1>
    <div class="card"><form id="wsForm"><div class="row">
      <div class="field"><label>Tipo</label><select name="kind">
        ${Object.entries(kinds).map(([k, [, v]]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
      <div class="field"><label>Título*</label><input name="title" required></div></div>
      <div class="field"><label>Detalhes</label><textarea name="body"></textarea></div>
      <button class="btn">Adicionar</button></form></div>
    ${Object.entries(kinds).map(([k, [ic, label]]) => { const list = items.filter(i => i.kind === k);
      return list.length ? `<h2 class="section">${icon(ic,'icon section-ic')} ${label}</h2>` + list.map(i => `<div class="card" style="margin-bottom:.6rem">
        <label><input type="checkbox" data-ws-done="${i.id}" ${i.done ? 'checked' : ''} style="width:auto">
        <strong style="${i.done ? 'text-decoration:line-through' : ''}">${esc(i.title)}</strong></label>
        <p class="muted">${esc(i.body)}</p>
        <button class="btn small danger" data-ws-del="${i.id}">Excluir</button></div>`).join('') : ''; }).join('')}`;
  document.getElementById('wsForm').onsubmit = async e => { e.preventDefault();
    try { await api('/workspace', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); render(); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-ws-done]').forEach(c => c.onchange = async () => {
    await api('/workspace/' + c.dataset.wsDone, { method: 'PUT', body: { done: c.checked } }); render(); });
  app.querySelectorAll('[data-ws-del]').forEach(b => b.onclick = async () => {
    await api('/workspace/' + b.dataset.wsDel, { method: 'DELETE' }); render(); });
}
async function viewNotifications() {
  if (!me) return viewAuth();
  const { notifications, unread } = await api('/notifications');
  const kindIcon = { mensagens: 'message', curtidas: 'heart', comentarios: 'comment',
    seguidores: 'users', sistema: 'bell', moderacao: 'shield', reacoes: 'smile' };
  app.innerHTML = `<h1 class="page-title">${icon('bell','icon title-ic')} Notificações</h1>
    <div class="card settings-card" style="margin-bottom:1rem">
      <h2>${icon('bell','icon icon-sm')} Notificações neste aparelho</h2>
      <div id="notifPushBox"></div>
    </div>
    ${notifications.length ? `<div class="notif-list">${notifications.map(n => {
      const actor = n.actor_name ? { id: n.actor_id, name: n.actor_name,
        avatar_kind: n.avatar_kind, avatar_biblo_key: n.avatar_biblo_key,
        avatar_biblo_name: n.avatar_biblo_name, avatar_biblo_rarity: n.avatar_biblo_rarity,
        avatar_version: n.avatar_version } : null;
      return `<button type="button" class="notif-item${n.is_read ? '' : ' unread'}" data-notif="${n.id}"
          data-notif-link="${esc(n.link || '')}">
        ${actor ? avatarHtml({ ...actor, username: n.actor_username }, 44, { link: false }) : `<span class="notif-banner-ic">${icon(kindIcon[n.kind] || 'bell')}</span>`}
        <span class="chat-item-main"><span class="notif-text">${esc(n.text)}</span>
        <span class="muted small">${chatDayLabel(n.created_at)} · ${chatTime(n.created_at)}</span></span>
        ${n.is_read ? '' : '<span class="notif-dot" aria-label="não lida"></span>'}
      </button>`; }).join('')}</div>`
    : `<div class="empty"><img class="logo-img empty-logo" alt="">Nenhuma notificação por aqui ainda.</div>`}`;
  paintPushBox(document.getElementById('notifPushBox'));
  app.querySelectorAll('[data-notif]').forEach(btn => btn.onclick = async () => {
    await api(`/notifications/${btn.dataset.notif}/read`, { method: 'POST' }).catch(() => {});
    if (btn.dataset.notifLink) location.hash = btn.dataset.notifLink;
    else render();
  });
  if (unread) {
    await api('/notifications/read', { method: 'POST' }).catch(() => {});
    setBadges(0, undefined);
  }
}
/* Gestão de administradores (v67): admin promove/remove admin comum;
   admin-chefe é permanente (sem botão, trava também no servidor). */
function adminRoleActionHtml(u) {
  if (u.is_chief_admin)
    return `<span class="badge gold">${icon('lock','icon icon-sm')} Admin-chefe · permanente</span>`;
  if (me && u.id === me.id)
    return `<span class="muted small">você</span>`;
  return u.is_admin
    ? `<button type="button" class="btn small danger" data-admin-role="${u.id}:0"
         data-username="${esc(u.username)}" data-name="${esc(u.name)}">Remover admin</button>`
    : `<button type="button" class="btn small" data-admin-role="${u.id}:1"
         data-username="${esc(u.username)}" data-name="${esc(u.name)}">${icon('shield','icon icon-sm')} Tornar admin</button>`;
}
function adminRoleRowHtml(u) {
  return `<div class="admin-role-row">${avatarHtml(u, 38)}
    <span class="admin-role-main"><span class="name-with-badges">${userLink(u)}${profileBadgesHtml(u)}${adminBadge(u)}</span><br><span class="muted small">@${esc(u.username)} · ${esc(roleLabel(u.role))}</span></span>
    <span class="spacer"></span>${adminRoleActionHtml(u)}</div>`;
}
function bindAdminRoleButtons(root) {
  root.querySelectorAll('[data-admin-role]').forEach(b => b.onclick = async () => {
    const [id, want] = b.dataset.adminRole.split(':');
    const msg = want === '1'
      ? `Tornar ${b.dataset.name} (@${b.dataset.username}) administrador(a) do Biblibooks? A pessoa ganha acesso ao painel e é avisada.`
      : `Remover o cargo de administrador de ${b.dataset.name} (@${b.dataset.username})? A pessoa perde o acesso ao painel na hora e é avisada.`;
    if (!confirm(msg)) return;
    b.disabled = true;
    try {
      await api('/admin/users/' + id, { method: 'PUT', body: { is_admin: want === '1' } });
      toast(want === '1' ? `@${b.dataset.username} agora é administrador(a).`
        : `@${b.dataset.username} não é mais administrador(a).`);
      render();
    } catch (e) { toast(e.message); b.disabled = false; }
  });
}
/* Seção Selos do painel ADM (v74): legenda dos seis selos e
   colocar/tirar o Perfil Verificado — só admin, com a regra
   também no servidor. Fundador é permanente, sem botão. */
function badgeLegendHtml() {
  return `<div class="badge-legend">${Object.entries(PROFILE_BADGES).map(([key, b]) => `
    <div class="badge-legend-item">
      ${profileBadgesHtml(null, { size: 'lg', keys: [key] })}
      <strong>${b.name}</strong>
      <span class="muted small">${b.desc}</span>
      <span class="badge-legend-origin">${b.origin}</span>
    </div>`).join('')}</div>`;
}
function adminBadgeRowHtml(u) {
  return `<div class="admin-badge-row">${avatarHtml(u, 38)}
    <span class="admin-badge-main">
      <span class="name-with-badges">${userLink(u)}${profileBadgesHtml(u)}${adminBadge(u)}</span>
      <span class="muted small">@${esc(u.username)} · ${esc(roleLabel(u.role))}${u.is_founder ? ' · Fundador permanente' : ''}</span>
    </span>
    ${u.is_verified
      ? `<button type="button" class="btn small danger" data-admin-verified="${u.id}:0"
           data-username="${esc(u.username)}" data-name="${esc(u.name)}">Tirar selo verificado</button>`
      : `<button type="button" class="btn small" data-admin-verified="${u.id}:1"
           data-username="${esc(u.username)}" data-name="${esc(u.name)}">${icon('shield','icon icon-sm')} Dar selo verificado</button>`}
  </div>`;
}
function bindAdminBadgeButtons(root) {
  root.querySelectorAll('[data-admin-verified]').forEach(b => b.onclick = async () => {
    const [id, want] = b.dataset.adminVerified.split(':');
    const msg = want === '1'
      ? `Dar o selo de Perfil Verificado para ${b.dataset.name} (@${b.dataset.username})? A pessoa é avisada.`
      : `Tirar o selo de Perfil Verificado de ${b.dataset.name} (@${b.dataset.username})? A pessoa é avisada.`;
    if (!confirm(msg)) return;
    b.disabled = true;
    try {
      await api('/admin/users/' + id, { method: 'PUT', body: { is_verified: want === '1' } });
      toast(want === '1' ? `@${b.dataset.username} ganhou o selo de Perfil Verificado.`
        : `Selo verificado removido de @${b.dataset.username}.`);
      render();
    } catch (e) { toast(e.message); b.disabled = false; }
  });
}
/* ---------- área administrativa do Radar (v77) ----------
   Abas pendentes/aprovadas/recusadas/canceladas + histórico.
   Aprovadas agrupadas por mês (lista de publicações do calendário).
   Cliques por delegação no contêiner: sobrevive à repintura da lista. */
async function paintAdminRadar(container) {
  if (!container) return;
  let tab = 'pendente';
  let counts = { pendente: 0, aprovado: 0, recusado: 0, cancelado: 0 };
  let items = [];
  let history = [];
  const TABS = [['pendente', 'Pendentes', 'clock'], ['aprovado', 'Aprovadas', 'check'],
    ['recusado', 'Recusadas', 'ban'], ['cancelado', 'Canceladas', 'x'],
    ['historico', 'Histórico', 'diary']];
  const actionLabel = { enviado: 'Enviado', aprovado: 'Aprovado', recusado: 'Recusado',
    cancelado: 'Cancelado', editado: 'Editado', 'excluído': 'Excluído' };
  function itemHtml(r) {
    return `<article class="card radar-admin-item" data-radar-item="${r.id}">
      ${r.cover_url ? `<img class="radar-cover" src="${esc(r.cover_url)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
      <div class="radar-item-main">
        <div><span class="badge">${icon(radarCatIcon(r.kind),'icon icon-sm')} ${esc(r.kind)}</span>${radarStatusBadge(r)}
          ${r.mod_status === 'aprovado' ? ` <span class="badge">${icon('check','icon icon-sm')} No calendário</span>` : ''}</div>
        <h3>${esc(r.title)}</h3>
        <p class="muted small">${esc(r.author)}${r.publisher ? ' · ' + esc(r.publisher) : ''}
          · ${icon('calendar','icon icon-sm')} ${esc(radarDateLabel(r.release_date))}
          · enviado por ${r.creator_name ? esc(r.creator_name) + ' @' + esc(r.creator_username || '') : 'equipe'}
          em ${esc(String(r.created_at || '').slice(0, 16))}
          ${r.decided_by_name ? `<br>Decisão de ${esc(r.decided_by_name)} em ${esc(String(r.decided_at || '').slice(0, 16))}` : ''}
          ${r.decision_note ? `<br>Retorno registrado: ${esc(r.decision_note)}` : ''}</p>
        <p>${esc(r.description)}</p>
        ${r.promo_material ? `<p class="small"><strong>Material de divulgação:</strong> ${linkify(r.promo_material)}</p>` : ''}
        ${r.link ? `<p class="small"><a href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">${esc(r.link)}</a></p>` : ''}
        <div class="field radar-note-field"><label>Retorno ao responsável (opcional, vai na notificação)</label>
          <input data-radar-note="${r.id}" maxlength="500" placeholder="Ex.: capa ilegível, reenvie com outra imagem"></div>
        <div class="actions">
          ${r.mod_status === 'pendente' ? `
            <button type="button" class="btn small" data-admin-radar-action="approve:${r.id}">${icon('check','icon icon-sm')} Aprovar</button>
            <button type="button" class="btn small danger" data-admin-radar-action="reject:${r.id}">Recusar</button>` : ''}
          ${r.mod_status === 'aprovado' ? `
            <button type="button" class="btn small danger" data-admin-radar-action="cancel:${r.id}">${icon('ban','icon icon-sm')} Cancelar (tirar do calendário)</button>` : ''}
          <button type="button" class="btn small secondary" data-admin-radar-action="edit:${r.id}">${icon('pen','icon icon-sm')} Editar</button>
          <button type="button" class="btn small danger" data-admin-radar-action="delete:${r.id}">${icon('trash','icon icon-sm')} Excluir</button>
        </div>
        <form class="radar-edit-form" data-radar-edit="${r.id}" hidden>
          <div class="row"><div class="field"><label>Nome do livro (ou do evento)*</label>
            <input name="title" required maxlength="200" value="${esc(r.title)}"></div>
          <div class="field"><label>Autor(a) (ou organizador)*</label>
            <input name="author" required maxlength="160" value="${esc(r.author)}"></div></div>
          <div class="row"><div class="field"><label>Categoria*</label><select name="kind" required>
            ${RADAR_CATEGORIES.map(([name]) => `<option${name === r.kind ? ' selected' : ''}>${esc(name)}</option>`).join('')}</select></div>
          <div class="field"><label>Data*</label>
            <input name="release_date" type="date" required value="${esc(r.release_date)}"></div>
          <div class="field"><label>Editora / assessoria</label>
            <input name="publisher" maxlength="160" value="${esc(r.publisher || '')}"></div></div>
          <div class="row"><div class="field"><label>Capa (URL; imagem enviada fica como está se não mexer)</label>
            <input name="cover_url" value="${esc(String(r.cover_url || '').startsWith('data:') ? '' : r.cover_url || '')}"
              placeholder="${String(r.cover_url || '').startsWith('data:') ? 'Capa enviada do aparelho (cole uma URL para trocar)' : 'https://…'}"></div>
          <div class="field"><label>Link de compra / acesso</label>
            <input name="link" type="url" value="${esc(r.link || '')}" placeholder="https://…"></div></div>
          <div class="field"><label>Sinopse (ou descrição do evento)*</label>
            <textarea name="description" required maxlength="3000">${esc(r.description)}</textarea></div>
          <div class="field"><label>Material de divulgação</label>
            <textarea name="promo_material" maxlength="2000" style="min-height:52px">${esc(r.promo_material || '')}</textarea></div>
          <div class="actions">
            <button class="btn small">${icon('save','icon icon-sm')} Salvar edição</button>
            <button type="button" class="btn small secondary" data-admin-radar-action="edit-cancel:${r.id}">Fechar</button>
          </div>
        </form>
      </div></article>`;
  }
  function paint() {
    let body = '';
    if (tab === 'historico') {
      body = history.length ? `<div class="card radar-history">${history.map(h => `
        <div class="radar-history-row">
          <span class="badge">${esc(actionLabel[h.action] || h.action)}</span>
          <span class="radar-month-row-main"><strong>${esc(h.release_title || '(item excluído)')}</strong>
            ${h.release_kind ? `<span class="muted small">· ${esc(h.release_kind)} · ${esc(radarDateLabel(h.release_date))}</span>` : ''}
            <br><span class="muted small">por ${h.actor_name ? esc(h.actor_name) + ' @' + esc(h.actor_username || '') : 'equipe'}
            em ${esc(String(h.created_at || '').slice(0, 16))}${h.note ? ' · ' + esc(h.note) : ''}</span></span>
        </div>`).join('')}</div>`
        : '<div class="empty">Nenhuma decisão registrada ainda no Radar.</div>';
    } else if (!items.length) {
      body = `<div class="empty">Nada ${tab === 'pendente' ? 'aguardando aprovação' : 'nesta aba'} no Radar. ${icon('check','icon icon-sm')}</div>`;
    } else if (tab === 'aprovado') {
      let lastMonth = '';
      body = items.map(r => {
        const month = String(r.release_date).slice(0, 7);
        let head = '';
        if (month !== lastMonth) {
          lastMonth = month;
          const [y, m] = month.split('-').map(Number);
          const label = new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
          head = `<h3 class="radar-admin-month">${icon('calendar','icon icon-sm')} ${esc(label.charAt(0).toUpperCase() + label.slice(1))}</h3>`;
        }
        return head + itemHtml(r);
      }).join('');
    } else body = items.map(itemHtml).join('');
    container.innerHTML = `
      <p class="muted small">Calendário público em <a href="#/radar">#/radar</a>. Ninguém publica
        direto: aprovar aqui (ou na fila geral acima, inclusive no “Aprovar tudo”) coloca o item
        no calendário na data; recusar/cancelar avisa o responsável por notificação.</p>
      <div class="chips radar-admin-tabs" role="group" aria-label="Abas do Radar">
        ${TABS.map(([name, label, ic]) => `<button type="button"
          class="chip${tab === name ? ' active' : ''}" data-admin-radar-tab="${name}">
          ${icon(ic,'icon icon-sm')} ${label}${counts[name] !== undefined ? ` (${counts[name]})` : ''}</button>`).join('')}
      </div>${body}`;
  }
  async function load() {
    container.innerHTML = '<p class="muted">Carregando o Radar…</p>';
    try {
      if (tab === 'historico') {
        const [h, c] = await Promise.all([api('/admin/radar/history'),
          api('/admin/radar?status=pendente')]);
        history = h.history; counts = c.counts;
      } else {
        const d = await api('/admin/radar?status=' + tab);
        items = d.items; counts = d.counts;
      }
      paint();
    } catch (err) {
      container.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
    }
  }
  container.addEventListener('click', async e => {
    const tabBtn = e.target.closest('[data-admin-radar-tab]');
    if (tabBtn) { tab = tabBtn.dataset.adminRadarTab; load(); return; }
    const btn = e.target.closest('[data-admin-radar-action]');
    if (!btn || btn.disabled) return;
    const [action, idText] = btn.dataset.adminRadarAction.split(':');
    const id = +idText;
    if (action === 'edit' || action === 'edit-cancel') {
      const form = container.querySelector(`[data-radar-edit="${id}"]`);
      if (form) form.hidden = action === 'edit-cancel' ? true : !form.hidden;
      return;
    }
    const note = container.querySelector(`[data-radar-note="${id}"]`)?.value.trim() || '';
    if (action === 'delete' && !confirm('Excluir este item do Radar de vez? O histórico da decisão fica registrado.')) return;
    if (action === 'cancel' && !confirm('Cancelar este item? Ele sai do calendário e o responsável é avisado.')) return;
    btn.disabled = true;
    try {
      if (action === 'approve' || action === 'reject') {
        const r = await api(`/admin/radar/${id}/decide`, { method: 'POST',
          body: { decision: action === 'approve' ? 'aprovado' : 'recusado', note } });
        setBadges(undefined, undefined, r.pending);
        document.getElementById('mod-radar-' + id)?.remove();
        toast(action === 'approve' ? 'Aprovado! Já está no calendário do Radar.' : 'Recusado. O responsável foi avisado.');
      } else if (action === 'cancel') {
        await api(`/admin/radar/${id}/cancel`, { method: 'POST', body: { note } });
        toast('Item cancelado e fora do calendário. O responsável foi avisado.');
      } else if (action === 'delete') {
        await api(`/admin/radar/${id}`, { method: 'DELETE' });
        document.getElementById('mod-radar-' + id)?.remove();
        toast('Item do Radar excluído.');
      }
      load();
    } catch (err) { toast(err.message); btn.disabled = false; }
  });
  container.addEventListener('submit', async e => {
    const form = e.target.closest('[data-radar-edit]');
    if (!form) return;
    e.preventDefault();
    const id = +form.dataset.radarEdit;
    const body = Object.fromEntries(new FormData(form));
    const original = items.find(r => r.id === id);
    /* capa enviada do aparelho (data URL) não vai no campo: manter a atual */
    if (!body.cover_url && String(original?.cover_url || '').startsWith('data:'))
      body.cover_url = original.cover_url;
    const btn = form.querySelector('button.btn');
    if (btn) btn.disabled = true;
    try {
      await api(`/admin/radar/${id}`, { method: 'PUT', body });
      toast('Item do Radar atualizado. O responsável foi avisado.');
      load();
    } catch (err) { toast(err.message); if (btn) btn.disabled = false; }
  });
  load();
}
/* ---------- tropes e gatilhos no painel ADM (v79) ----------
   Lista pesquisável dos dois catálogos com Editar em cada termo:
   admin muda nome e descrição e vale na hora em todo o site.
   O endereço (slug) não muda ao renomear. Cliques e envio por
   delegação no contêiner: sobrevive à repintura da lista. */
async function paintAdminTerms(box) {
  if (!box) return;
  let catalog = { trope: [], gatilho: [] };
  let kind = 'trope', editingId = null;
  box.innerHTML = '<p class="muted">Carregando tropes e gatilhos…</p>';
  try {
    const [t, g] = await Promise.all([api('/terms?kind=trope'), api('/terms?kind=gatilho')]);
    catalog = { trope: t.terms, gatilho: g.terms };
  } catch (e) {
    box.innerHTML = `<p class="muted">${esc(e.message)}</p>`;
    return;
  }
  const kindLabel = () => kind === 'trope' ? 'trope' : 'gatilho';
  const paint = () => {
    const q = normSearch((box._termQuery || '').trim());
    const list = catalog[kind].filter(t => !q
      || normSearch(t.name + ' ' + t.description).includes(q));
    box.innerHTML = `
      <div class="chips admin-term-tabs" role="group" aria-label="Catálogo">
        <button type="button" class="chip${kind === 'trope' ? ' active' : ''}" data-admin-term-kind="trope">${icon('heart','icon icon-sm')} Tropes (${catalog.trope.length})</button>
        <button type="button" class="chip${kind === 'gatilho' ? ' active' : ''}" data-admin-term-kind="gatilho">${icon('warning','icon icon-sm')} Gatilhos (${catalog.gatilho.length})</button>
      </div>
      <div class="field" style="margin-top:.7rem">
        <input data-admin-term-search type="search" autocomplete="off"
          placeholder="Buscar ${kind === 'trope' ? 'trope' : 'gatilho'} pelo nome ou pela descrição…"
          aria-label="Buscar no catálogo" value="${esc(box._termQuery || '')}">
      </div>
      <div class="admin-term-list">${list.length ? list.map(t => `
        <div class="admin-term-row" data-admin-term-row="${t.id}">
          <div class="admin-term-main">
            <strong>${esc(t.name)}</strong>
            <span class="badge">${t.book_count} ${t.book_count === 1 ? 'livro' : 'livros'}</span>
            <span class="muted small term-desc">${esc(t.description) || 'Sem descrição.'}</span>
          </div>
          ${editingId === t.id ? `
          <form class="admin-term-edit" data-admin-term-edit="${t.id}">
            <div class="field"><label>Nome da ${kindLabel()}</label>
              <input name="name" required minlength="2" maxlength="60" value="${esc(t.name)}"></div>
            <div class="field"><label>Descrição</label>
              <textarea name="description" rows="5" maxlength="2000"
                placeholder="Explique a ${kindLabel()} em poucas linhas…">${esc(t.description)}</textarea></div>
            <p class="muted small">O endereço da página continua o mesmo
              (<code>#/${kind}/${esc(t.slug)}</code>), mesmo se você mudar o nome —
              links já compartilhados não quebram.</p>
            <p class="admin-term-error" role="alert" hidden></p>
            <div class="actions">
              <button type="submit" class="btn small">${icon('check','icon icon-sm')} Salvar</button>
              <button type="button" class="btn small secondary" data-admin-term-cancel>Cancelar</button>
            </div>
          </form>` : `
          <button type="button" class="btn small secondary" data-admin-term-open="${t.id}">${icon('pen','icon icon-sm')} Editar</button>`}
        </div>`).join('')
        : `<p class="muted small">Nada no catálogo com esse nome.</p>`}
      </div>`;
    const search = box.querySelector('[data-admin-term-search]');
    search.oninput = () => {
      box._termQuery = search.value;
      const pos = search.selectionStart;
      paint();
      const again = box.querySelector('[data-admin-term-search]');
      again.focus();
      try { again.setSelectionRange(pos, pos); } catch {}
    };
    box.querySelector('[data-admin-term-edit] input[name="name"]')?.focus();
  };
  box.addEventListener('click', e => {
    const tab = e.target.closest('[data-admin-term-kind]');
    if (tab) { kind = tab.dataset.adminTermKind; editingId = null; box._termQuery = ''; paint(); return; }
    const open = e.target.closest('[data-admin-term-open]');
    if (open) { editingId = +open.dataset.adminTermOpen; paint(); return; }
    if (e.target.closest('[data-admin-term-cancel]')) { editingId = null; paint(); }
  });
  box.addEventListener('submit', async e => {
    const form = e.target.closest('[data-admin-term-edit]');
    if (!form) return;
    e.preventDefault();
    const id = +form.dataset.adminTermEdit;
    const btn = form.querySelector('button[type="submit"]');
    const errBox = form.querySelector('.admin-term-error');
    if (btn.disabled) return;
    btn.disabled = true;
    const old = btn.innerHTML;
    btn.textContent = 'Salvando…';
    errBox.hidden = true;
    try {
      const r = await api('/admin/terms/' + id, { method: 'PUT',
        body: { name: form.name.value, description: form.description.value } });
      const item = catalog[kind].find(t => t.id === id);
      if (item) Object.assign(item, r.term);
      delete termCatalogCache.trope;
      delete termCatalogCache.gatilho;
      editingId = null;
      toast(r.note || 'Termo atualizado em todo o site.');
      paint();
    } catch (err) {
      /* erro sem perder o que foi digitado */
      errBox.textContent = err.message;
      errBox.hidden = false;
      btn.disabled = false;
      btn.innerHTML = old;
    }
  });
  paint();
}
/* ---------- quem está online (v82, só Painel ADM) ----------
   Lista quem mandou sinal de vida nos últimos 3 minutos; atualiza
   sozinha a cada 30s enquanto o painel está aberto. */
let adminOnlineTimer = null;
function stopAdminOnlinePolling() {
  if (adminOnlineTimer) { clearInterval(adminOnlineTimer); adminOnlineTimer = null; }
}
const onlineAgoLabel = sec => sec < 45 ? 'agora'
  : sec < 90 ? 'há 1 min' : `há ${Math.round(sec / 60)} min`;
async function paintAdminOnline(box) {
  if (!box || !box.isConnected) return;
  try {
    const d = await api('/admin/online');
    if (!box.isConnected) return;
    const list = d.online || [];
    const onlyMe = list.length <= 1;
    box.innerHTML = `<p class="online-count"><span class="online-dot" aria-hidden="true"></span>
      <strong>${list.length} online agora</strong>
      <span class="muted small">· sinal nos últimos 3 minutos · atualiza sozinho</span></p>
      ${onlyMe ? '<p class="muted" style="margin:.4rem 0 0">Ninguém online agora além de você.</p>' : ''}
      <div class="online-list">${list.map(u => `
        <div class="online-row">
          <span class="online-avatar">${avatarHtml(u, 42)}<span class="online-dot online-dot-sm" aria-hidden="true"></span></span>
          <span class="online-main">
            <span class="online-name"><span class="name-with-badges">${userLink(u)}${profileBadgesHtml(u)}${adminBadge(u)}</span>${me && u.id === me.id ? ' <span class="badge">você</span>' : ''}</span>
            <span class="muted small online-handle">@${esc(u.username)}</span>
          </span>
          <span class="muted small online-ago">${onlineAgoLabel(u.seconds_ago || 0)}</span>
        </div>`).join('')}</div>`;
  } catch (e) {
    if (box.isConnected) box.innerHTML = `<p class="muted small">Não foi possível carregar quem está online agora. ${esc(e.message || '')}</p>`;
  }
}
async function viewAdmin() {
  if (!me) return viewAuth();
  try {
    const [d, mod] = await Promise.all([api('/admin'),
      api('/admin/moderation').catch(() => ({ items: [], pending: 0 }))]);
    const focusMod = new URLSearchParams(location.hash.split('?')[1] || '').get('mod') || '';
    setBadges(undefined, undefined, mod.pending);
    app.innerHTML = `<h1>${icon('shield','icon icon-sm')} Painel Administrativo</h1>
      <div class="grid">${Object.entries(d.counts).map(([k, v]) =>
        `<div class="card"><h3 style="text-transform:capitalize">${esc(k.replace('_', ' '))}</h3>
        <p style="font-size:1.8rem;margin:.2rem 0">${v}</p></div>`).join('')}</div>
      <h2 class="section">${icon('users','icon icon-sm')} Quem está online</h2>
      <div class="card" id="adminOnline"><p class="muted" style="margin:0">Carregando quem está online…</p></div>
      <div class="card" style="margin-top:1rem"><h3>${icon('inbox','icon icon-sm')} E-mail de recuperação de senha</h3>
      ${d.email && d.email.configured
        ? `<p><strong>Ativo</strong> (${esc(d.email.transport === 'resend' ? 'Resend' : d.email.transport === 'smtp' ? 'SMTP' : d.email.transport)})${d.email.from ? ' · remetente: ' + esc(d.email.from) : ''}. Quem esquecer a senha recebe o link por e-mail.</p>`
        : `<p><strong>Aguardando configuração.</strong> O fluxo “Esqueci minha senha” já existe, mas nenhum e-mail é enviado até configurar o transporte no Render (Environment): <code>RESEND_API_KEY</code> + <code>EMAIL_FROM</code>, ou <code>SMTP_HOST</code>/<code>SMTP_PORT</code>/<code>SMTP_USER</code>/<code>SMTP_PASS</code>/<code>SMTP_FROM</code>. Passo a passo no README, seção “Recuperação de senha por e-mail”.</p>`}
      </div>
      <h2 class="section">${icon('shield','icon icon-sm')} Administradores</h2>
      <div class="card">
        <p class="muted small" style="margin-top:0">Admins podem aprovar conteúdo, publicar no feed e
          tornar outro usuário admin ou remover o cargo de um admin comum.
          <strong>Admin-chefe é permanente</strong> e não pode ser removido por ninguém.</p>
        ${d.users.filter(u => u.is_admin)
          .sort((a, b) => (b.is_chief_admin - a.is_chief_admin) || (a.id - b.id))
          .map(adminRoleRowHtml).join('') || '<p class="muted">Nenhum administrador.</p>'}
        <form id="adminUserSearch" class="row" style="margin-top:1rem">
          <input name="q" placeholder="Buscar usuário por nome ou @ para tornar admin…" autocomplete="off">
          <button class="btn small" style="flex:none">${icon('search','icon icon-sm')} Buscar</button>
        </form>
        <div id="adminUserResults"></div>
      </div>
      <h2 class="section">${icon('shield','icon icon-sm')} Selos</h2>
      <div class="card">
        <p class="muted small" style="margin-top:0">Toque num selo para ver o que ele significa.
          <strong>Só administradores colocam ou tiram o selo de Perfil Verificado.</strong>
          Fundador é permanente para quem já estava no Biblibooks; os selos de Autor, Perfil Oficial,
          Influenciador Literário e Parceiro Oficial acompanham o tipo de perfil escolhido pela pessoa.</p>
        ${badgeLegendHtml()}
        <form id="adminBadgeSearch" class="row" style="margin-top:1rem">
          <input name="q" placeholder="Buscar usuário por nome ou @ para o selo verificado…" autocomplete="off">
          <button class="btn small" style="flex:none">${icon('search','icon icon-sm')} Buscar</button>
        </form>
        <div id="adminBadgeResults"></div>
        <h3 style="margin:1.1rem 0 .3rem">Usuários recentes</h3>
        <div>${d.users.map(adminBadgeRowHtml).join('') || '<p class="muted">Nenhum usuário.</p>'}</div>
      </div>
      <h2 class="section">${icon('heart','icon icon-sm')} Tropes e gatilhos</h2>
      <div class="card">
        <p class="muted small" style="margin-top:0">Edite o <strong>nome</strong> e a
          <strong>descrição</strong> de qualquer trope ou gatilho do catálogo — a mudança
          vale na hora em todo o site. <strong>Só administradores editam.</strong>
          Sugestões de termos novos continuam chegando na fila de aprovação abaixo.</p>
        <div id="adminTerms"><p class="muted">Carregando tropes e gatilhos…</p></div>
      </div>
      <h2 class="section">${icon('shield','icon icon-sm')} Aguardando aprovação
        ${mod.pending ? `<span class="badge gold">${mod.pending}</span>` : ''}</h2>
      ${mod.pending ? `<div class="actions" style="margin-bottom:.8rem">
        <button type="button" class="btn" data-mod-approve-all="${mod.pending}">${icon('check','icon icon-sm')} Aprovar tudo (${mod.pending})</button>
      </div>` : ''}
      ${mod.items.length ? `<div class="mod-queue">${mod.items.map(i => `
        <article class="card mod-item${focusMod === i.kind + ':' + i.id ? ' mod-focus' : ''}"
            id="mod-${i.kind}-${i.id}" style="margin-bottom:.7rem">
          <div class="post-head">${i.author_id ? avatarHtml({ id: i.author_id, name: i.author_name,
              username: i.author_username, avatar_kind: i.avatar_kind,
              avatar_biblo_key: i.avatar_biblo_key, avatar_biblo_name: i.avatar_biblo_name,
              avatar_biblo_rarity: i.avatar_biblo_rarity, avatar_version: i.avatar_version }, 40) : ''}
            <div><span class="badge gold">${esc(i.label)}</span>
            <strong>${esc(i.title || '(sem título)')}</strong>
            <div class="muted small">por ${i.author_id
              ? `<a class="user-link" href="#/perfil/${i.author_id}">${esc(i.author_name || '')}</a> @${esc(i.author_username || '')}`
              : 'equipe'} · ${esc((i.created_at || '').slice(0, 16))}</div></div></div>
          ${i.image_url ? `<img class="mod-item-img" src="${esc(i.image_url)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
          ${i.preview && i.preview !== i.title ? `<p class="small">${linkify(i.preview)}</p>` : ''}
          <div class="actions">
            <button type="button" class="btn small" data-mod-decide="${i.kind}:${i.id}:aprovado">${icon('check','icon icon-sm')} Aprovar</button>
            <button type="button" class="btn small danger" data-mod-decide="${i.kind}:${i.id}:recusado">Recusar</button>
          </div></article>`).join('')}</div>`
      : `<div class="empty">Nada aguardando aprovação. ${icon('check','icon icon-sm')}</div>`}
      <h2 class="section">${icon('radar','icon icon-sm')} Radar Literário</h2>
      <div id="adminRadar"><p class="muted">Carregando o Radar…</p></div>
      <h2 class="section">${icon('flag','icon icon-sm')} Denúncias</h2>
      ${d.reports.length ? `<div class="card"><table><tr><th>Tipo</th><th>Alvo</th><th>Motivo</th><th>Por</th><th>Status</th><th></th></tr>
        ${d.reports.map(r => `<tr><td>${esc(r.target_kind)}</td><td>${r.target_id}</td><td>${esc(r.reason)}</td>
          <td>@${esc(r.reporter)}</td><td>${esc(r.status)}</td>
          <td>${r.status === 'aberta' ? `<button class="btn small" data-resolve="${r.id}">Resolver</button>` : ''}</td></tr>`).join('')}
        </table></div>` : `<div class="empty">Nenhuma denúncia. ${icon('party','icon icon-sm')}</div>`}
      <h2 class="section">${icon('users','icon icon-sm')} Usuários recentes</h2><div class="card"><div class="table-scroll"><table>
        <tr><th>Nome</th><th>Usuário</th><th>Perfil</th><th>Admin</th><th>Cadastro</th><th>Foto de perfil</th></tr>
        ${d.users.map(u => `<tr><td><span class="admin-user-cell">${avatarHtml(u, 38)}<span><span class="name-with-badges">${userLink(u)}${profileBadgesHtml(u)}${adminBadge(u)}</span>${u.avatar_kind === 'biblo' ? `<span class="muted small"><br>Biblo ${esc(u.avatar_biblo_name)}</span>` : ''}</span></span></td>
          <td>@${esc(u.username)}</td><td>${esc(u.role)}</td>
          <td>${adminRoleActionHtml(u)}</td><td>${esc((u.created_at || '').slice(0, 10))}</td>
          <td>${u.avatar_kind ? `<button class="btn small danger" data-admin-remove-avatar="${u.id}" data-username="${esc(u.username)}">${icon('trash','icon icon-sm')} Remover foto</button>` : '<span class="muted small">iniciais</span>'}</td></tr>`).join('')}</table></div></div>`;
    paintAdminOnline(document.getElementById('adminOnline'));
    stopAdminOnlinePolling();
    adminOnlineTimer = setInterval(() => {
      const box = document.getElementById('adminOnline');
      if (!box || !box.isConnected) { stopAdminOnlinePolling(); return; }
      if (!document.hidden) paintAdminOnline(box);
    }, 30000);
    paintAdminRadar(document.getElementById('adminRadar'));
    paintAdminTerms(document.getElementById('adminTerms'));
    /* Aprovar/Recusar: clique tratado por delegação no documento
       (ver data-mod-decide no topo) — ligar aqui morria no
       app.innerHTML += logo abaixo. */
    if (focusMod) document.getElementById('mod-' + focusMod.replace(':', '-'))
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try{const full=await api('/admin/full');
      app.insertAdjacentHTML('beforeend', `<h2 class="section">${icon('shield','icon icon-sm')} Filas de moderação</h2>
      <div class="grid">${Object.entries(full.counts).map(([k,v])=>`<div class="card"><h3>${esc(k.replace(/_/g,' '))}</h3>
       <p style="font-size:1.5rem;margin:.2rem 0">${v}</p></div>`).join('')}</div>
      ${full.support.length?`<h3>${icon('lifebuoy','icon icon-sm')} Suporte aberto</h3>`+full.support.map(t=>`<div class="card" style="margin-bottom:.6rem">
       <strong>${esc(t.subject)}</strong> @${esc(t.username||'visitante')}<p>${esc(t.message)}</p>
       <a class="btn small secondary" href="#/suporte">Responder no suporte</a></div>`).join(''):''}
      ${full.verifications.length?`<h3>${icon('idcard','icon icon-sm')} Verificações pendentes</h3>`+full.verifications.map(v=>`<div class="card" style="margin-bottom:.6rem">
       @${esc(v.username)} · ${esc(v.kind)}
       <div class="actions"><button class="btn small" data-verif="${v.id}:aprovada">Aprovar</button>
       <button class="btn small danger" data-verif="${v.id}:recusada">Recusar</button></div></div>`).join(''):''}
      <div class="card" style="margin-top:1rem"><h3>${icon('speaker','icon icon-sm')} Novo comunicado oficial</h3>
       <form id="annForm"><div class="field"><input name="title" placeholder="Título" required></div>
       <div class="field"><textarea name="body" placeholder="Texto do comunicado"></textarea></div>
       <button class="btn small">Publicar comunicado</button></form></div>`);
      app.querySelectorAll('[data-verif]').forEach(b=>b.onclick=async()=>{const [id,st]=b.dataset.verif.split(':');
       await api(`/admin/verifications/${id}`,{method:'PUT',body:{status:st}});render();});
      const af=document.getElementById('annForm');if(af){af.dataset.clientKey=crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(16).slice(2);
       af.onsubmit=async e=>{e.preventDefault();const btn=af.querySelector('button');if(btn?.disabled)return;if(btn)btn.disabled=true;
        try{const r=await api('/announcements',{method:'POST',body:{...Object.fromEntries(new FormData(af)),client_key:af.dataset.clientKey}});
         toast(`Comunicado publicado e enviado para ${r.notified??0} pessoa${r.notified===1?'':'s'}!`);render();}
        catch(err){if(btn)btn.disabled=false;toast(err.message);}};}
    }catch(e){}
    app.querySelectorAll('[data-resolve]').forEach(b => b.onclick = async () => {
      await api('/admin/reports/' + b.dataset.resolve, { method: 'PUT', body: { status: 'resolvida' } }); render(); });
    bindAdminRoleButtons(app);
    bindAdminBadgeButtons(app);
    const abs = document.getElementById('adminBadgeSearch');
    if (abs) abs.onsubmit = async e => {
      e.preventDefault();
      const q = abs.q.value.trim();
      const box = document.getElementById('adminBadgeResults');
      if (!q) { box.innerHTML = ''; return; }
      box.innerHTML = '<p class="muted small">Buscando…</p>';
      try {
        const r = await api('/users?q=' + encodeURIComponent(q));
        box.innerHTML = r.users.length
          ? r.users.map(adminBadgeRowHtml).join('')
          : '<p class="muted small">Nenhum usuário encontrado.</p>';
        bindAdminBadgeButtons(box);
      } catch (err) { box.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; }
    };
    const aus = document.getElementById('adminUserSearch');
    if (aus) aus.onsubmit = async e => {
      e.preventDefault();
      const q = aus.q.value.trim();
      const box = document.getElementById('adminUserResults');
      if (!q) { box.innerHTML = ''; return; }
      box.innerHTML = '<p class="muted small">Buscando…</p>';
      try {
        const r = await api('/users?q=' + encodeURIComponent(q));
        box.innerHTML = r.users.length
          ? r.users.map(adminRoleRowHtml).join('')
          : '<p class="muted small">Nenhum usuário encontrado.</p>';
        bindAdminRoleButtons(box);
      } catch (err) { box.innerHTML = `<p class="muted small">${esc(err.message)}</p>`; }
    };
    app.querySelectorAll('[data-admin-remove-avatar]').forEach(b => b.onclick = async () => {
      if (!confirm(`Remover a foto de perfil de @${b.dataset.username}? A pessoa volta às iniciais e é avisada.`)) return;
      try { await api(`/admin/users/${b.dataset.adminRemoveAvatar}/avatar`, { method: 'DELETE' });
        toast('Foto de perfil removida.'); render(); } catch (err) { toast(err.message); } });
  } catch (e) { app.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function viewSearch(q) {
  const d = await api('/search?q=' + encodeURIComponent(q));
  const termRows = (items, kind) => (items || []).length ? items.map(t =>
    `<div class="reader-row"><p><a href="${termHref({ ...t, kind })}"><strong>${esc(t.name)}</strong></a>
      <span class="badge">${t.book_count} ${t.book_count === 1 ? 'livro' : 'livros'}</span>
      <br><span class="muted small term-desc">${esc(t.description)}</span></p></div>`).join('')
    : '<p class="muted">Nada encontrado.</p>';
  app.innerHTML = `<h1 class="page-title">${icon('search','icon title-ic')} Busca por “${esc(q)}”</h1>
    <div class="actions"><a class="btn secondary" href="#/descobrir">${icon('search','icon icon-sm')} Encontre sua próxima leitura (pesquisa combinada)</a>
    <a class="btn secondary" href="#/tropes">${icon('heart','icon icon-sm')} Tropes e gatilhos</a></div>
    <h2 class="section">${icon('shelf','icon icon-sm')} Livros</h2>${d.books.length ? `<div class="grid">${d.books.map(bookCard).join('')}</div>` : '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">${icon('heart','icon icon-sm')} Tropes</h2>${termRows(d.tropes, 'trope')}
    <h2 class="section">${icon('warning','icon icon-sm')} Gatilhos</h2>${termRows(d.gatilhos, 'gatilho')}
    <h2 class="section">${icon('pen','icon icon-sm')} Autores</h2>${(d.authors || []).length ? d.authors.map(a =>
      `<div class="reader-row"><p><a href="#/descobrir?autor=${encodeURIComponent(a.name)}"><strong>${esc(a.name)}</strong></a>
        <span class="badge">${a.book_count} ${a.book_count === 1 ? 'livro' : 'livros'}</span></p></div>`).join('')
      : '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">${icon('users','icon icon-sm')} Leitores</h2>${d.users.map(u =>
      `<div class="reader-row">${avatarHtml(u, 38)}<p><span class="name-with-badges"><a href="#/perfil/${u.id}">${esc(u.name)}</a>${profileBadgesHtml(u)}</span> <span class="muted">@${esc(u.username)} · ${esc(roleLabel(u.role))}</span></p></div>`).join('') || '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">${icon('users','icon icon-sm')} Clubes</h2>${d.clubs.map(c => `<p><a href="#/clubes">${esc(c.name)}</a></p>`).join('') || '<p class="muted">Nada encontrado.</p>'}
    <h2 class="section">${icon('message','icon icon-sm')} Publicações</h2>${d.posts.length ? d.posts.map(postCard).join('') : '<p class="muted">Nada encontrado.</p>'}`;
  bindPosts();
}
function viewInstitutional() {
  app.innerHTML = `<h1>${icon('heart','icon icon-sm')} Sobre o Biblibooks</h1><div class="card">
    <p><strong>Biblibooks — Seu universo literário em um só lugar.</strong></p>
    <p>Plataforma dedicada ao mundo literário, reunindo leitores, autores, influenciadores, blogueiros,
    assessorias e editoras para organizar bibliotecas, registrar leituras, descobrir livros, compartilhar
    experiências e participar de clubes de leitura.</p>
    <h2>Regras de convivência</h2>
    <p>Respeite os outros leitores; nada de spam, golpes ou links maliciosos; use avisos de gatilhos ao
    falar de conteúdo sensível; conteúdos adultos devem respeitar a classificação etária. Denúncias são
    analisadas pela moderação no painel administrativo.</p>
    <h2>Termos de uso e direitos autorais</h2>
    <p>Você mantém os direitos sobre o que publica; ao publicar, autoriza o Biblibooks a exibir o conteúdo na plataforma.
    Não publique obras protegidas integralmente nem ilustrações de terceiros sem crédito e permissão. Links afiliados e
    destaques patrocinados são sempre identificados. Pagamentos, e-mails oficiais e verificação de identidade estão em
    estrutura interna e serão anunciados nos comunicados quando ativados.</p>
    <h2>Transparência e comunicados</h2>
    <p>Novidades, manutenções e decisões de moderação relevantes são publicadas na <a href="#/suporte">Central de Suporte</a>.</p>
    <h2>Privacidade</h2>
    <p>Suas anotações pessoais do diário são privadas. Você pode baixar um backup completo dos seus dados
    a qualquer momento em Configurações.</p>
    <h2>Quem faz o Biblibooks</h2>
    <p>O Biblibooks é criado e mantido por Kauan Lima.</p></div>`;
}
function viewAuth() {
  const switching = location.hash.includes('trocar=1');
  const recent = recentAccounts();
  app.innerHTML = `<section class="hero"><div class="orbit"></div><img class="logo-img auth-logo" alt="Logo do Biblibooks"><h1 style="text-align:center;max-width:none">Bem-vindo(a) ao Biblibooks ${icon('heart','icon icon-sm')}</h1>
    <p>Seu universo literário em um só lugar: biblioteca, diário de leitura, comunidade e clubes.</p></section>
    <div class="row" style="margin-top:1.2rem;align-items:flex-start">
    <div class="card"><h2 style="margin-top:0">Criar conta</h2><form id="registerForm">
      <div class="field"><label>Nome*</label><input name="name" required></div>
      <div class="field"><label>Usuário (@)*</label><input name="username" required minlength="3"></div>
      <div class="field"><label>E-mail*</label><input name="email" type="email" required></div>
      <div class="field"><label>Senha* (mín. 6)</label><input name="password" type="password" required minlength="6"></div>
      <div class="row"><div class="field"><label>Data de nascimento*</label>
        <input name="birthdate" type="date" required min="${birthdateLimits().min}" max="${birthdateLimits().max}" autocomplete="bday">
        <span class="muted small">Obrigatória: define as restrições por faixa etária.</span></div>
      <div class="field"><label>Eu sou</label><select name="role"><option value="leitor">Leitor(a)</option>
        <option value="autor">Autor(a)</option><option value="editora">Editora</option>
        <option value="influenciador">Influenciador(a)</option><option value="parceiro">Parceiro(a)</option></select></div></div>
      <button class="btn">Criar minha conta ${icon('heart','icon icon-sm')}</button></form></div>
    <div class="card"><h2 style="margin-top:0">${switching ? 'Trocar de conta' : 'Entrar'}</h2>
      ${switching ? '<p class="muted small">Você saiu da conta anterior. Entre com outra conta ou crie uma nova.</p>' : ''}
      ${recent.length ? `<p class="muted small" style="margin-bottom:.2rem">Contas recentes neste aparelho:</p>
        <div class="account-chips">${recent.map(a =>
          `<button type="button" class="chip" data-account="${esc(a.username)}">${avatarHtml(a, 26, { link: false })} @${esc(a.username)}</button>`).join('')}</div>` : ''}
      <form id="loginForm">
      <div class="field"><label>Usuário ou e-mail</label><input name="identifier" required autocomplete="username"></div>
      <div class="field"><label>Senha</label><input name="password" type="password" required autocomplete="current-password"></div>
      <button class="btn">Entrar</button>
      <p class="auth-alt"><a href="#/esqueci-senha">Esqueci minha senha</a></p></form></div></div>`;
  const after = user => { me = user; rememberAccount(me); adoptAccountAppearance(me); toast('Olá, ' + user.name + '!');
    let pending = null;
    try { pending = sessionStorage.getItem('bb-pending-hash');
      sessionStorage.removeItem('bb-pending-hash'); } catch {}
    location.hash = pending && pending.startsWith('#/amigo') ? pending : '#/inicio';
    render(); showBirthdateGate(); };
  document.getElementById('registerForm').onsubmit = async e => { e.preventDefault();
    if (!checkBirthdateInput(e.target.birthdate)) return;
    try { after((await api('/auth/register', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) })).user); }
    catch (err) { toast(err.message); } };
  app.querySelectorAll('[data-account]').forEach(chip => chip.onclick = () => {
    const input = document.querySelector('#loginForm input[name="identifier"]');
    input.value = chip.dataset.account;
    document.querySelector('#loginForm input[name="password"]').focus(); });
  document.getElementById('loginForm').onsubmit = async e => { e.preventDefault();
    try { after((await api('/auth/login', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) })).user); }
    catch (err) { toast(err.message); } };
}

/* Recuperação de senha: pedir link por e-mail e redefinir pelo link.
   A resposta do pedido é sempre a mesma, exista a conta ou não. */
function viewForgotPassword() {
  app.innerHTML = `<section class="hero"><div class="orbit"></div><img class="logo-img auth-logo" alt="Logo do Biblibooks">
    <h1 style="text-align:center;max-width:none">Esqueci minha senha ${icon('lock','icon icon-sm')}</h1>
    <p>Informe o e-mail da sua conta e enviamos um link para criar uma nova senha.</p></section>
    <div class="card auth-single">
      <form id="forgotForm">
        <div class="field"><label>E-mail da conta</label>
          <input name="email" type="email" required autocomplete="email" placeholder="voce@exemplo.com"></div>
        <button class="btn" id="forgotBtn">${icon('inbox','icon icon-sm')} Enviar link de recuperação</button>
      </form>
      <div id="forgotDone" hidden>
        <p><strong>Confira seu e-mail.</strong></p>
        <p class="muted">Se houver uma conta com esse e-mail, enviamos um link para redefinir a senha.
        Ele vale por 1 hora. Não esqueça de olhar também a caixa de spam.</p>
        <p class="auth-alt"><a href="#/entrar">Voltar para entrar</a></p>
      </div>
      <p class="auth-alt" id="forgotBack"><a href="#/entrar">Lembrei a senha — voltar para entrar</a></p>
    </div>`;
  document.getElementById('forgotForm').onsubmit = async e => {
    e.preventDefault();
    const btn = document.getElementById('forgotBtn');
    btn.disabled = true; btn.textContent = 'Enviando…';
    try {
      await api('/auth/forgot-password', { method:'POST',
        body:{ email: new FormData(e.target).get('email') } });
      e.target.hidden = true;
      document.getElementById('forgotBack').hidden = true;
      document.getElementById('forgotDone').hidden = false;
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = icon('inbox','icon icon-sm') + ' Enviar link de recuperação';
      toast(err.message);
    }
  };
}
async function viewResetPassword(params) {
  const token = params.get('token') || '';
  app.innerHTML = `<section class="hero"><div class="orbit"></div><img class="logo-img auth-logo" alt="Logo do Biblibooks">
    <h1 style="text-align:center;max-width:none">Criar nova senha ${icon('lock','icon icon-sm')}</h1>
    <p>Escolha uma nova senha para a sua conta no Biblibooks.</p></section>
    <div class="card auth-single" id="resetCard"><p class="muted">Conferindo seu link…</p></div>`;
  const card = document.getElementById('resetCard');
  let valid = false;
  try { valid = (await api('/auth/reset-password/validate', { method:'POST', body:{ token } })).ok; }
  catch { valid = false; }
  if (!valid) {
    card.innerHTML = `<p><strong>Este link é inválido, já foi usado ou expirou.</strong></p>
      <p class="muted">Links de recuperação valem por 1 hora e só podem ser usados uma vez.
      Peça um novo link para continuar.</p>
      <p><a class="btn" href="#/esqueci-senha">Pedir um novo link</a></p>
      <p class="auth-alt"><a href="#/entrar">Voltar para entrar</a></p>`;
    return;
  }
  card.innerHTML = `<form id="resetForm">
      <div class="field"><label>Nova senha (mín. 6)</label>
        <input name="password" type="password" required minlength="6" autocomplete="new-password"></div>
      <div class="field"><label>Repita a nova senha</label>
        <input name="confirm" type="password" required minlength="6" autocomplete="new-password"></div>
      <button class="btn" id="resetBtn">Salvar nova senha</button>
      <p class="muted small">Ao salvar, todos os aparelhos conectados à sua conta serão desconectados.</p>
    </form>`;
  document.getElementById('resetForm').onsubmit = async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    if (data.password !== data.confirm) return toast('As senhas não são iguais. Confira e tente de novo.');
    const btn = document.getElementById('resetBtn');
    btn.disabled = true; btn.textContent = 'Salvando…';
    try {
      await api('/auth/reset-password', { method:'POST', body:{ token, password: data.password } });
      card.innerHTML = `<p><strong>Senha redefinida! ${icon('check','icon icon-sm')}</strong></p>
        <p class="muted">Agora entre com a sua nova senha. Por segurança, os outros aparelhos foram desconectados.</p>
        <p><a class="btn" href="#/entrar">Entrar no Biblibooks</a></p>`;
    } catch (err) {
      btn.disabled = false; btn.textContent = 'Salvar nova senha';
      toast(err.message);
    }
  };
}

/* ===== telas dos módulos completos ===== */
function subnav(){return `<div class="chips" style="margin:.6rem 0 1rem">
 ${[['#/salas','club','Salas de leitura'],['#/match','match','Match literário'],['#/premios','trophy','Premiações e batalhas'],
 ['#/galeria','palette','Galeria de fãs'],['#/amigo','owl','Meu Amigo Literário'],['#/museu','museum','Museu'],
 ['#/mapa','map','Mapa literário'],['#/passaporte','passport','Passaporte'],['#/retrospectiva','sparkle','Retrospectiva'],
 ['#/calendario','calendar','Calendário'],['#/salvos','bookmark','Salvos'],['#/destaques','megaphone','Destaques'],
 ['#/oportunidades','briefcase','Oportunidades'],['#/materiais','gift','Materiais extras'],['#/suporte','lifebuoy','Suporte']]
 .map(([h,ic,t])=>`<a class="chip" href="${h}">${icon(ic,'icon icon-sm')} ${t}</a>`).join('')}</div>`;}
/* ============================================================
   Chat organizado (v64): caixa de conversas estilo mensageiro.
   - Lista: foto/Biblo, nome, prévia, horário e não lidas.
   - Nova conversa: busca de usuários, escolha organizada
     (uma pessoa = privada; várias = grupo).
   - Conversa: balões por dia, campo fixo embaixo, voltar no
     celular; no desktop, lista e conversa lado a lado.
   - Envio sem duplicar: trava durante o envio, campo limpa na
     hora, client_msg_id idempotente no servidor e tela/polling
     deduplicando por id. */
let chatState = null; // { conversations, users, openId, messages, seen:Set, timer, sending }
const chatTime = iso => {
  if (!iso) return '';
  const d = new Date(String(iso).replace(' ', 'T') + 'Z');
  if (isNaN(d)) return '';
  const now = new Date();
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (sameDay(d, now)) return hm;
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
    + (d.getFullYear() !== now.getFullYear() ? '/' + String(d.getFullYear()).slice(2) : '');
};
const chatDayLabel = iso => {
  const d = new Date(String(iso || '').replace(' ', 'T') + 'Z');
  if (isNaN(d)) return '';
  const now = new Date();
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return 'Hoje';
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, yesterday)) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
};
const convOthers = c => c.members.filter(m => m.id !== me.id);
const convTitle = c => c.kind === 'grupo'
  ? (c.name || 'Grupo') : (convOthers(c).map(m => m.name).join(', ') || 'Conversa');
const convAvatar = (c, size = 46, opts = {}) => c.kind === 'grupo'
  ? `<span class="avatar-stack">${convOthers(c).slice(0, 3).map(m => avatarHtml(m, size, { link: false })).join('') || avatarHtml(me, size, { link: false })}</span>`
  : avatarHtml(convOthers(c)[0] || me, size, opts);

function chatListItemHtml(c) {
  const unread = c.unread_count || 0;
  const preview = c.last_text
    ? (c.last_sender_id === me.id ? 'Você: ' : '') + c.last_text
    : 'Conversa nova — diga oi!';
  return `<button type="button" class="chat-item${chatState.openId === c.id ? ' active' : ''}${unread ? ' unread' : ''}"
      data-chat-open="${c.id}" aria-label="Abrir conversa com ${esc(convTitle(c))}">
    ${convAvatar(c)}
    <span class="chat-item-main">
      <span class="chat-item-top"><strong class="name-with-badges">${c.kind === 'grupo' ? icon('users','icon icon-sm') + ' ' : ''}<span class="chat-item-name">${esc(convTitle(c))}</span>${c.kind !== 'grupo' && convOthers(c)[0] ? profileBadgesHtml(convOthers(c)[0], { interactive: false }) : ''}</strong>
      <time>${chatTime(c.last_at || c.created_at)}</time></span>
      <span class="chat-item-preview">${esc(preview)}</span>
    </span>
    ${unread ? `<span class="chat-unread-pill">${unread > 99 ? '99+' : unread}</span>` : ''}
  </button>`;
}
function paintChatList() {
  const box = document.getElementById('chatList');
  if (!box || !chatState) return;
  const q = (document.getElementById('chatSearch')?.value || '').trim().toLowerCase();
  const list = chatState.conversations.filter(c => !q
    || convTitle(c).toLowerCase().includes(q)
    || c.members.some(m => ('@' + m.username).toLowerCase().includes(q)));
  box.innerHTML = list.length ? list.map(chatListItemHtml).join('')
    : `<div class="chat-empty">${icon('message','icon section-ic')}
       <p>${q ? 'Nenhuma conversa com esse nome.' : 'Nenhuma conversa ainda.'}</p>
       <p class="muted small">Toque em <strong>Nova conversa</strong> e escolha com quem falar.</p></div>`;
  box.querySelectorAll('[data-chat-open]').forEach(btn =>
    btn.onclick = () => { location.hash = '#/mensagens/' + btn.dataset.chatOpen; });
}
async function refreshChatList() {
  if (!chatState || !document.getElementById('chatList')) return;
  try {
    const { conversations } = await api('/conversations');
    chatState.conversations = conversations;
    /* Polling nunca mexe na rolagem (v85): repintar a lista não pode
       puxar a pessoa de onde ela está lendo. */
    const y = window.scrollY;
    paintChatList();
    if (Math.abs(window.scrollY - y) > 1) scrollWindowInstant(y);
  } catch { /* mantém a lista atual */ }
}
const CHAT_REACTIONS = ['❤️','😂','😮','😢','😡','👍'];
const isEmojiOnly = text => {
  const t = String(text || '').trim();
  if (!t || t.length > 24) return false;
  try { return /^[\p{Extended_Pictographic}\uFE0F\u200D\s]+$/u.test(t)
    && [...t].filter(c => /\p{Extended_Pictographic}/u.test(c)).length <= 3; }
  catch { return false; }
};
function chatBubbleHtml(m, conv) {
  const mine = m.user_id === me.id;
  const showWho = !mine && conv.kind === 'grupo';
  const time = chatTime(m.created_at) || '';
  const state = m._pending ? '<span class="chat-msg-state">enviando…</span>'
    : m._failed ? `<button type="button" class="chat-msg-retry" data-chat-retry="${esc(m.client_msg_id)}">não enviou — tocar para tentar de novo</button>` : '';
  const reactions = (m.reactions || []).length ? `<span class="chat-reactions">${m.reactions.map(r =>
    `<button type="button" class="chat-reaction${m.my_reaction === r.emoji ? ' mine' : ''}"
      data-reaction-who="${m.id}:${r.emoji}" title="${esc(r.users.map(u => u.name).join(', '))}"
      aria-label="Reação ${r.emoji} de ${esc(r.users.map(u => u.name).join(', '))}">${r.emoji}${r.count > 1 ? ' ' + r.count : ''}</button>`).join('')}</span>` : '';
  return `<div class="chat-row${mine ? ' mine' : ''}" data-msg-id="${m.id || ''}" data-client-id="${esc(m.client_msg_id || '')}">
    ${!mine ? avatarHtml(m, 30) : ''}
    <div class="chat-bubble-wrap">
    <div class="chat-bubble${mine ? ' mine' : ''}${m._pending ? ' pending' : ''}${isEmojiOnly(m.text) ? ' emoji-only' : ''}">
      ${showWho ? `<strong class="chat-bubble-who name-with-badges">${userLink(m)}${profileBadgesHtml(m)}</strong>` : ''}
      <span class="chat-bubble-text">${linkify(m.text)}</span>
      <span class="chat-bubble-meta">${state}<time>${time}</time></span>
      ${m.id ? `<button type="button" class="chat-react-btn" data-react-open="${m.id}"
        aria-label="Reagir à mensagem">${icon('smile','icon icon-sm')}</button>` : ''}
    </div>${reactions}</div></div>`;
}
function closeReactionBar() { document.getElementById('chatReactionBar')?.remove(); }
function openReactionBar(msgId, anchorEl) {
  closeReactionBar();
  const bar = document.createElement('div');
  bar.id = 'chatReactionBar'; bar.className = 'chat-reaction-bar';
  bar.setAttribute('role', 'menu'); bar.setAttribute('aria-label', 'Reagir à mensagem');
  bar.innerHTML = CHAT_REACTIONS.map(e =>
    `<button type="button" data-react-emoji="${e}" aria-label="Reagir com ${e}">${e}</button>`).join('');
  document.body.appendChild(bar);
  const r = anchorEl.getBoundingClientRect();
  bar.style.left = Math.max(8, Math.min(r.left, innerWidth - bar.offsetWidth - 8)) + 'px';
  bar.style.top = Math.max(8, r.top - bar.offsetHeight - 8) + 'px';
  bar.querySelectorAll('[data-react-emoji]').forEach(btn => btn.onclick = async () => {
    closeReactionBar();
    try {
      const res = await api(`/conversations/${chatState.openId}/messages/${msgId}/react`,
        { method: 'POST', body: { emoji: btn.dataset.reactEmoji } });
      const m = chatState.messages.find(x => x.id === msgId);
      if (m) { m.reactions = res.reactions; m.my_reaction = res.my_reaction; }
      paintChatMessages(false);
    } catch (e) { toast(e.message); }
  });
  setTimeout(() => document.addEventListener('click', function off(e) {
    if (!bar.contains(e.target)) { closeReactionBar(); document.removeEventListener('click', off); }
  }), 0);
}
function paintChatMessages(scroll = true) {
  const box = document.getElementById('chatMessages');
  if (!box || !chatState?.openConv) return;
  const conv = chatState.openConv;
  let html = '', lastDay = '';
  for (const m of chatState.messages) {
    const day = chatDayLabel(m.created_at || new Date().toISOString());
    if (day && day !== lastDay) { html += `<div class="chat-day"><span>${day}</span></div>`; lastDay = day; }
    html += chatBubbleHtml(m, conv);
  }
  box.innerHTML = html || `<div class="chat-empty">${icon('message','icon section-ic')}
    <p>Sem mensagens ainda.</p><p class="muted small">Escreva a primeira aqui embaixo.</p></div>`;
  box.querySelectorAll('[data-chat-retry]').forEach(btn =>
    btn.onclick = () => retryChatMessage(btn.dataset.chatRetry));
  box.querySelectorAll('[data-react-open]').forEach(btn =>
    btn.onclick = e => { e.stopPropagation(); openReactionBar(+btn.dataset.reactOpen, btn); });
  box.querySelectorAll('[data-reaction-who]').forEach(btn =>
    btn.onclick = () => toast(btn.title ? 'Reagiu: ' + btn.title : 'Reação'));
  /* tocar e segurar na bolha abre as reações (celular) */
  box.querySelectorAll('.chat-bubble').forEach(bubble => {
    let timer = null;
    bubble.addEventListener('touchstart', () => {
      const row = bubble.closest('[data-msg-id]');
      const id = +row?.dataset.msgId;
      if (!id) return;
      timer = setTimeout(() => openReactionBar(id, bubble), 450);
    }, { passive: true });
    const cancel = () => clearTimeout(timer);
    bubble.addEventListener('touchend', cancel);
    bubble.addEventListener('touchmove', cancel);
  });
  if (scroll) box.scrollTop = box.scrollHeight;
}
function upsertChatMessage(msg) {
  if (!chatState) return false;
  const i = chatState.messages.findIndex(m =>
    (msg.id && m.id === msg.id)
    || (msg.client_msg_id && m.client_msg_id === msg.client_msg_id));
  if (i >= 0) { chatState.messages[i] = { ...chatState.messages[i], ...msg, _pending: false, _failed: false }; return false; }
  chatState.messages.push(msg);
  chatState.messages.sort((a, b) => (a.id || 1e15) - (b.id || 1e15));
  return true;
}
async function sendChatMessage(text, clientMsgId) {
  const conv = chatState.openConv;
  const optimistic = { id: 0, conv_id: conv.id, user_id: me.id, name: me.name,
    username: me.username, text, client_msg_id: clientMsgId,
    created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
    avatar_kind: me.avatar_kind, avatar_biblo_key: me.avatar_biblo_key,
    avatar_biblo_name: me.avatar_biblo_name, avatar_biblo_rarity: me.avatar_biblo_rarity,
    avatar_version: me.avatar_version, _pending: true };
  upsertChatMessage(optimistic);
  paintChatMessages();
  try {
    const r = await api(`/conversations/${conv.id}/messages`,
      { method: 'POST', body: { text, client_msg_id: clientMsgId } });
    if (r.message) upsertChatMessage(r.message);
    paintChatMessages();
    refreshChatList();
    return true;
  } catch (e) {
    const m = chatState.messages.find(x => x.client_msg_id === clientMsgId);
    if (m) { m._pending = false; m._failed = true; }
    paintChatMessages(false);
    toast(e.message);
    return false;
  }
}
function retryChatMessage(clientMsgId) {
  const m = chatState?.messages.find(x => x.client_msg_id === clientMsgId);
  if (!m || chatState.sending) return;
  m._failed = false; m._pending = true; paintChatMessages(false);
  sendChatMessage(m.text, clientMsgId);
}
async function pollChatThread() {
  if (!chatState?.openId || document.hidden) return;
  try {
    /* busca a conversa inteira (últimas 300) para reações em
       mensagens antigas também atualizarem do outro lado */
    const { messages } = await api(`/conversations/${chatState.openId}/messages`);
    let added = false, changed = false;
    for (const m of messages) {
      const before = chatState.messages.find(x => x.id === m.id);
      const beforeKey = before ? JSON.stringify([before.reactions, before.my_reaction]) : '';
      added = upsertChatMessage(m) || added;
      const after = chatState.messages.find(x => x.id === m.id);
      if (before && JSON.stringify([after.reactions, after.my_reaction]) !== beforeKey) changed = true;
    }
    if (added || changed) {
      const box = document.getElementById('chatMessages');
      const nearBottom = !box || box.scrollHeight - box.scrollTop - box.clientHeight < 160;
      paintChatMessages(added && nearBottom);
      if (added) {
        api(`/conversations/${chatState.openId}/read`, { method: 'POST', body: {} }).catch(() => {});
        refreshChatList(); pollNotifications(false);
      }
    }
  } catch { /* próximo ciclo */ }
}
function stopChatPolling() {
  if (chatState?.timer) clearInterval(chatState.timer);
  chatState = null; chatOpenConvId = 0;
}
async function viewMessages(openId) {
  if (!me) return viewAuth();
  const [{ conversations }, { users }] = await Promise.all([api('/conversations'), api('/users')]);
  chatState = { conversations, users: users.filter(u => u.id !== me.id),
    openId: +openId || 0, openConv: null, messages: [], timer: null, sending: false };
  chatState.openConv = conversations.find(c => c.id === chatState.openId) || null;
  if (chatState.openId && !chatState.openConv) chatState.openId = 0;
  chatOpenConvId = chatState.openId;
  const conv = chatState.openConv;
  app.innerHTML = `<h1 class="page-title">${icon('message','icon title-ic')} Chat</h1>
  <div class="chat-shell${conv ? ' show-thread' : ''}">
    <section class="chat-panel chat-list-panel" aria-label="Suas conversas">
      <div class="chat-panel-head">
        <h2>Conversas</h2>
        <button type="button" class="btn small" id="chatNewBtn">${icon('pen','icon icon-sm')} Nova conversa</button>
      </div>
      <div class="chat-search">${icon('search','icon icon-sm')}
        <input id="chatSearch" type="search" placeholder="Buscar conversa ou @usuário" aria-label="Buscar conversa"></div>
      <div id="chatNewBox" hidden></div>
      <div class="chat-list" id="chatList"></div>
      <div class="chat-push-box" id="chatPushBox"></div>
      <p class="muted small chat-note">Mensagens privadas são apenas para maiores de 18 anos. Você pode bloquear usuários no perfil deles.</p>
    </section>
    <section class="chat-panel chat-thread-panel" aria-label="Conversa">
      ${conv ? `
      <div class="chat-thread-head">
        <a class="icon-btn chat-back" href="#/mensagens" aria-label="Voltar para as conversas">${icon('back')}</a>
        ${convAvatar(conv, 42, { link: true })}
        <div class="chat-thread-who"><strong class="name-with-badges"><span class="chat-item-name">${esc(convTitle(conv))}</span>${conv.kind !== 'grupo' && convOthers(conv)[0] ? profileBadgesHtml(convOthers(conv)[0]) : ''}</strong>
          <span class="muted small">${conv.kind === 'grupo'
            ? conv.members.length + ' pessoas · ' + conv.members.map(m => '@' + esc(m.username)).join(' ')
            : '@' + esc(convOthers(conv)[0]?.username || '')}</span></div>
        ${conv.kind !== 'grupo' && convOthers(conv)[0]
          ? `<a class="btn small secondary" href="#/perfil/${convOthers(conv)[0].id}">Ver perfil</a>` : ''}
      </div>
      <div class="chat-messages" id="chatMessages" aria-live="polite"></div>
      <div class="chat-emoji-panel" id="chatEmojiPanel" hidden></div>
      <form class="chat-composer" id="chatForm">
        <button type="button" class="chat-emoji-btn" id="chatEmojiBtn" aria-label="Abrir emojis" aria-expanded="false">${icon('smile')}</button>
        <textarea id="chatInput" rows="1" placeholder="Escreva uma mensagem…" aria-label="Escreva uma mensagem" maxlength="2000"></textarea>
        <button type="submit" class="chat-send" id="chatSendBtn" aria-label="Enviar mensagem">${icon('send')}</button>
      </form>`
      : `<div class="chat-empty chat-thread-empty"><img class="logo-img empty-logo" alt="">
         <p><strong>Escolha uma conversa</strong></p>
         <p class="muted small">Toque numa conversa ao lado para ler e responder, ou comece uma nova.</p></div>`}
    </section>
  </div>`;
  paintChatList();
  document.getElementById('chatSearch').oninput = paintChatList;
  paintPushBox(document.getElementById('chatPushBox'));

  /* nova conversa: busca + lista organizada de usuários */
  const newBox = document.getElementById('chatNewBox');
  document.getElementById('chatNewBtn').onclick = () => {
    newBox.hidden = !newBox.hidden;
    if (newBox.hidden) return;
    const selected = new Set();
    newBox.innerHTML = `<div class="chat-new">
      <strong>Com quem você quer falar?</strong>
      <p class="muted small">Você só pode iniciar conversa com quem segue.
      Para falar com alguém novo, siga a pessoa no perfil dela primeiro.</p>
      <div class="chat-search">${icon('search','icon icon-sm')}
        <input id="chatUserSearch" type="search" placeholder="Buscar leitor por nome ou @usuário" aria-label="Buscar leitor"></div>
      <div class="chat-user-list" id="chatUserList"></div>
      <div id="chatGroupName" hidden><input id="chatGroupInput" placeholder="Nome do grupo (opcional)" maxlength="80"></div>
      <div class="actions">
        <button type="button" class="btn small" id="chatStartBtn" disabled>${icon('message','icon icon-sm')} Iniciar conversa</button>
        <button type="button" class="btn small secondary" id="chatCancelBtn">Cancelar</button>
      </div>
      <p class="muted small">Marque uma pessoa para conversa privada, ou várias para criar um grupo.</p>
    </div>`;
    const listBox = document.getElementById('chatUserList');
    const startBtn = document.getElementById('chatStartBtn');
    let userSearchTimer = null;
    const paintUsers = () => {
      const q = document.getElementById('chatUserSearch').value.trim().toLowerCase();
      const list = chatState.users.filter(u => u.following && (!q
        || u.name.toLowerCase().includes(q) || ('@' + u.username).toLowerCase().includes(q)));
      listBox.innerHTML = list.length ? list.map(u => `
        <button type="button" class="chat-user${selected.has(u.id) ? ' selected' : ''}" data-chat-user="${u.id}"
            aria-pressed="${selected.has(u.id)}">
          ${avatarHtml(u, 40, { link: false })}
          <span class="chat-item-main"><strong class="name-with-badges"><span class="chat-item-name">${esc(u.name)}</span>${profileBadgesHtml(u, { interactive: false })}</strong>
          <span class="chat-item-preview">@${esc(u.username)} · você segue</span></span>
          <span class="chat-user-check">${selected.has(u.id) ? icon('check','icon icon-sm') : ''}</span>
        </button>`).join('')
        : `<p class="muted small" style="padding:.6rem">${q
            ? 'Nenhum leitor que você segue com esse nome.'
            : 'Você ainda não segue ninguém. Encontre leitores na <a href="#/comunidade">Comunidade</a> e siga para conversar.'}</p>`;
      listBox.querySelectorAll('[data-chat-user]').forEach(btn => btn.onclick = () => {
        const id = +btn.dataset.chatUser;
        selected.has(id) ? selected.delete(id) : selected.add(id);
        document.getElementById('chatGroupName').hidden = selected.size < 2;
        startBtn.disabled = !selected.size;
        startBtn.innerHTML = `${icon('message','icon icon-sm')} ${selected.size > 1 ? 'Criar grupo' : 'Iniciar conversa'}`;
        paintUsers();
      });
    };
    document.getElementById('chatUserSearch').oninput = e => {
      paintUsers();
      const q = e.target.value.trim();
      clearTimeout(userSearchTimer);
      if (q.length < 2) return;
      userSearchTimer = setTimeout(async () => {
        try {
          const { users } = await api('/users?q=' + encodeURIComponent(q));
          const known = new Map(chatState.users.map(u => [u.id, u]));
          for (const u of users) if (u.id !== me.id) known.set(u.id, u);
          chatState.users = [...known.values()];
          paintUsers();
        } catch { /* mantém a lista local */ }
      }, 350);
    };
    paintUsers();
    document.getElementById('chatCancelBtn').onclick = () => { newBox.hidden = true; };
    startBtn.onclick = async () => {
      startBtn.disabled = true;
      try {
        const r = await api('/conversations', { method: 'POST',
          body: { member_ids: [...selected], name: document.getElementById('chatGroupInput')?.value || '' } });
        location.hash = '#/mensagens/' + r.id;
      } catch (e) { toast(e.message); startBtn.disabled = false; }
    };
    document.getElementById('chatUserSearch').focus();
  };

  if (conv) {
    const { messages } = await api(`/conversations/${conv.id}/messages`);
    if (!chatState || chatState.openId !== conv.id) return; // trocou de tela no meio
    chatState.messages = messages;
    paintChatMessages();
    await api(`/conversations/${conv.id}/read`, { method: 'POST', body: {} }).catch(() => {});
    const mine = chatState.conversations.find(c => c.id === conv.id);
    if (mine) mine.unread_count = 0;
    paintChatList(); pollNotifications(false);
    const form = document.getElementById('chatForm');
    const input = document.getElementById('chatInput');
    const sendBtn = document.getElementById('chatSendBtn');
    const grow = () => { input.style.height = 'auto';
      input.style.height = Math.min(input.scrollHeight, 120) + 'px'; };
    input.oninput = grow;
    /* seletor de emojis por categorias (conteúdo da mensagem) */
    const emojiPanel = document.getElementById('chatEmojiPanel');
    const emojiBtn = document.getElementById('chatEmojiBtn');
    const EMOJI_CATS = [
      ['Rostos', '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😴 😢 😭 😡 🥰 😇 🙃 😅 😋 🤩 🥳'],
      ['Gestos', '👍 👎 👏 🙏 💪 👋 🤝 ✌️ 🤞 🫶 👌 🤙'],
      ['Corações', '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💔 💖 💕 ✨ ⭐ 🌙 ☀️ 🌈 🔥'],
      ['Livros e mais', '📚 📖 📕 📗 📘 📙 ✍️ 🖊️ ☕ 🍵 🎧 🎶 🦊 🐺 🦉 🐙 🐱 🐶 🌸 🍂'],
    ];
    emojiPanel.innerHTML = EMOJI_CATS.map(([label, list]) =>
      `<div class="chat-emoji-cat">${label}</div><div class="chat-emoji-grid">${list.split(' ').map(e =>
        `<button type="button" data-emoji="${e}" aria-label="Inserir ${e}">${e}</button>`).join('')}</div>`).join('');
    emojiBtn.onclick = () => {
      emojiPanel.hidden = !emojiPanel.hidden;
      emojiBtn.setAttribute('aria-expanded', String(!emojiPanel.hidden));
      if (!emojiPanel.hidden) input.focus();
    };
    emojiPanel.querySelectorAll('[data-emoji]').forEach(btn => btn.onclick = () => {
      const e = btn.dataset.emoji;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      input.value = input.value.slice(0, start) + e + input.value.slice(end);
      const pos = start + e.length;
      input.focus(); input.setSelectionRange(pos, pos); grow();
    });
    input.onkeydown = e => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
    };
    form.onsubmit = async e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text || chatState.sending) return; // trava: clique duplo/Enter repetido não reenvia
      chatState.sending = true;
      sendBtn.disabled = true;
      input.value = ''; grow();
      const clientMsgId = (crypto.randomUUID ? crypto.randomUUID()
        : 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10));
      await sendChatMessage(text, clientMsgId);
      chatState.sending = false;
      sendBtn.disabled = false;
      input.focus();
    };
    chatState.timer = setInterval(pollChatThread, 5000);
  }
}
async function viewRooms(){const [{rooms},{books}]=await Promise.all([api('/rooms'),api('/books')]);
 app.innerHTML=`<h1>${icon('club','icon icon-sm')} Salas de Leitura</h1>${subnav()}
 ${rooms.map(r=>`<div class="card" style="margin-bottom:1rem"><strong>${esc(r.name)}</strong>${pendingBadge(r)}
  <span class="muted small">· ${r.members} membros · por ${userLink({ id: r.owner_id, name: r.owner_name, username: r.owner_username })}</span>
  <p>${esc(r.description)}</p>${r.book_title?`<p class="small">${icon('club','icon icon-sm')} ${esc(r.book_title)}</p>`:''}
  ${r.goal?`<p class="small muted">${icon('target','icon icon-sm')} ${esc(r.goal)}</p>`:''}
  <div class="actions">${me?`<button class="btn small ${r.joined?'secondary':''}" data-room-join="${r.id}">${r.joined?'Sair da sala':'Entrar na sala'}</button>`:''}
  <button class="btn small secondary" data-room-talk="${r.id}">${icon('message','icon icon-sm')} Conversa da sala</button></div>
  <div id="room-${r.id}"></div></div>`).join('')||'<div class="empty">Nenhuma sala ainda.</div>'}
 ${me?`<div class="card"><h2 style="margin-top:0">${icon('plus','icon icon-sm')} Criar sala</h2><form id="roomForm">
  <div class="field"><label>Nome*</label><input name="name" required></div>
  <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
  <div class="row"><div class="field"><label>Livro da sala</label><select name="book_id"><option value="">—</option>
  ${books.map(b=>`<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div>
  <div class="field"><label>Meta</label><input name="goal" placeholder="ex.: 30 páginas por dia"></div></div>
  <button class="btn">Criar sala</button></form></div>`:''}`;
 app.querySelectorAll('[data-room-join]').forEach(b=>b.onclick=async()=>{await api(`/rooms/${b.dataset.roomJoin}/join`,{method:'POST'});render();});
 app.querySelectorAll('[data-room-talk]').forEach(btn=>btn.onclick=async()=>{
  const box=document.getElementById('room-'+btn.dataset.roomTalk);
  const {posts}=await api(`/rooms/${btn.dataset.roomTalk}/posts`);
  box.innerHTML=posts.map(p=>`<div class="comment-row">${avatarHtml(p,30)}<p class="small"><span class="name-with-badges"><strong>${userLink(p)}</strong>${profileBadgesHtml(p)}</span>${p.page?' <span class="badge">pág. '+p.page+'</span>':''}${pendingBadge(p)}<br>${linkify(p.text)}</p></div>`).join('')
   +(me?`<form data-room-form="${btn.dataset.roomTalk}" class="row" style="margin-top:.5rem">
     <input name="text" placeholder="Mensagem (sem spoilers além da sua página!)" required>
     <input name="page" type="number" placeholder="Página" style="flex:none;width:90px">
     <button class="btn small" style="flex:none">Enviar</button></form>`:'');
  const f=box.querySelector('form');if(f)f.onsubmit=async ev=>{ev.preventDefault();
   try{const r=await api(`/rooms/${btn.dataset.roomTalk}/posts`,{method:'POST',body:{text:f.text.value,page:+f.page.value||0}});
    if(r.note)toast(r.note);render();}
   catch(err){toast(err.message);}};});
 const f=document.getElementById('roomForm');if(f)f.onsubmit=async e=>{e.preventDefault();
  const body=Object.fromEntries(new FormData(f));body.book_id=+body.book_id||null;
  try{const r=await api('/rooms',{method:'POST',body});toast(r.note||'Sala criada!');render();}catch(err){toast(err.message);}};}
async function viewMatch(){if(!me)return viewAuth();const {matches}=await api('/match');
 app.innerHTML=`<h1>${icon('match','icon icon-sm')} Match Literário</h1>${subnav()}
 <p class="muted">Leitores com gostos parecidos com os seus, pela biblioteca e gêneros em comum.</p>
 ${matches.length?`<div class="grid">${matches.map(u=>`<div class="card">${avatarHtml(u)}
  <h3 class="name-with-badges" style="margin:.4rem 0 0"><a href="#/perfil/${u.id}">${esc(u.name)}</a>${profileBadgesHtml(u)}</h3>
  <div class="muted small">@${esc(u.username)} · ${esc(roleLabel(u.role))}</div>
  <p><span class="badge gold">${icon('match','icon icon-sm')} ${u.score} pontos de afinidade</span></p>
  <p class="small">${u.common_books} livros em comum${u.common_titles.length?': '+esc(u.common_titles.join(', ')):''}</p>
  ${u.common_genres.length?`<p class="small muted">Gêneros: ${esc(u.common_genres.join(', '))}</p>`:''}
  <div class="actions"><button class="btn small ${u.following?'secondary':''}" data-follow="${u.id}">${u.following?'Seguindo':'Seguir'}</button>
  ${u.following
    ? `<button type="button" class="btn small secondary" onclick="openConversationWith(${u.id})">${icon('message','icon icon-sm')} Mensagem</button>`
    : `<button type="button" class="btn small secondary" data-follow-chat="${u.id}">${icon('users','icon icon-sm')} Seguir para conversar</button>`}
  </div></div>`).join('')}</div>`
 :`<div class="empty">Adicione livros à sua biblioteca para encontrarmos seus matches. ${icon('heart','icon icon-sm')}</div>`}`;
 app.querySelectorAll('[data-follow]').forEach(b=>b.onclick=()=>toggleFollow(b));
 app.querySelectorAll('[data-follow-chat]').forEach(b=>b.onclick=async()=>{
  await api(`/users/${b.dataset.followChat}/follow`,{method:'POST'});
  toast('Agora você segue essa pessoa. Conversa liberada!');render();});}
async function viewPolls(){const [{polls},{books}]=await Promise.all([api('/polls'),api('/books')]);
 app.innerHTML=`<h1>${icon('trophy','icon icon-sm')} Premiações, Enquetes e Batalhas</h1>${subnav()}
 ${polls.map(p=>{const total=p.options.reduce((s,o)=>s+o.votes,0);return `<div class="card" style="margin-bottom:1rem">
  <span class="badge">${esc(p.kind)}</span> <strong>${esc(p.title)}</strong>${pendingBadge(p)}
  <span class="muted small">por <span class="name-with-badges">${userLink(p, '@' + p.username)}${profileBadgesHtml(p)}</span>${p.ends_at?' · até '+esc(p.ends_at):''} · ${total} votos</span>
  ${p.options.map(o=>`<div class="row" style="align-items:center;margin:.5rem 0">
   <div style="flex:none;width:200px">${o.cover_url?`<img class="cover-mini" src="${esc(o.cover_url)}" alt="" loading="lazy" onerror="this.remove()"> `:''}${esc(o.label)}</div>
   <div class="progress"><div style="width:${total?Math.round(o.votes/total*100):0}%"></div></div>
   <div style="flex:none">${o.votes} (${total?Math.round(o.votes/total*100):0}%)</div>
   ${me?`<button class="btn small ${p.my_vote===o.id?'':'secondary'}" data-vote="${p.id}:${o.id}" style="flex:none">${p.my_vote===o.id?icon('check','icon icon-sm')+' seu voto':'Votar'}</button>`:''}
  </div>`).join('')}</div>`;}).join('')||'<div class="empty">Nenhuma enquete ainda.</div>'}
 ${me?`<div class="card"><h2 style="margin-top:0">${icon('plus','icon icon-sm')} Criar enquete / premiação / batalha</h2><form id="pollForm">
  <div class="row"><div class="field"><label>Tipo</label><select name="kind"><option value="enquete">Enquete</option>
  <option value="premiacao">Premiação literária</option><option value="batalha">Batalha de livros</option></select></div>
  <div class="field"><label>Título*</label><input name="title" required placeholder="Melhor romance do ano?"></div>
  <div class="field"><label>Encerra em</label><input name="ends_at" type="date"></div></div>
  <div class="field"><label>Opções (uma por linha; pode ser título de livro do catálogo)</label>
  <textarea name="options" required placeholder="Dom Casmurro&#10;Capitães da Areia"></textarea></div>
  <button class="btn">Publicar</button></form></div>`:''}`;
 app.querySelectorAll('[data-vote]').forEach(b=>b.onclick=async()=>{const [pid,oid]=b.dataset.vote.split(':');
  await api(`/polls/${pid}/vote`,{method:'POST',body:{option_id:+oid}});render();});
 const f=document.getElementById('pollForm');if(f)f.onsubmit=async e=>{e.preventDefault();
  const body=Object.fromEntries(new FormData(f));
  body.options=body.options.split('\n').map(x=>x.trim()).filter(Boolean)
   .map(label=>({label,book_id:(books.find(b=>b.title.toLowerCase()===label.toLowerCase())||{}).id||null}));
  try{const r=await api('/polls',{method:'POST',body});toast(r.note||'Publicado!');render();}catch(err){toast(err.message);}};}
async function viewCompanion(params){if(!me){
   const wanted=params?.get('biblo');
   try{sessionStorage.setItem('bb-pending-hash',
     wanted?'#/amigo?biblo='+encodeURIComponent(wanted):'#/amigo');}catch{}
   viewAuth();
   app.insertAdjacentHTML('afterbegin',`<section class="card biblo-missions">
     <h2 style="margin-top:0">${icon('fox','icon icon-sm')} Meu Amigo Literário</h2>
     <p>Entre ou crie sua conta para conhecer os Biblos: Yumi, Mochi, Onyx e
     Stellaryth já vêm desbloqueados, e ler capítulos dos clássicos em domínio
     público desbloqueia os demais companheiros, um a um.</p>
     <p class="small muted">Depois de entrar, você volta direto para cá.</p></section>`);
   return;}
 const {mine,catalog,total,owned:ownedCount,missions}=await api('/companions');
 const active=mine.find(c=>c.is_active)||mine[0];
 const ownedById=new Map(mine.map(c=>[c.id,c]));
 const legacy=mine.filter(c=>c.is_legacy);
 const yumi=catalog.find(c=>c.catalog_key==='biblo-yumi');
 const rarityClass=r=>({'comum':'comum','raro':'raro','épico':'epico','lendário':'lendario'}[r]||'comum');
 const displayName=c=>c.nickname||c.name||c.species;
 const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const photo=(c,cls='biblo-photo')=>c.photo_url
   ?`<img class="${cls}" src="${esc(c.photo_url)}" alt="Foto de ${esc(displayName(c))} (${esc(c.species)})" loading="lazy">`
   :`<div class="${cls} biblo-photo-icon">${companionIcon(c)}</div>`;
 const ownerLine=c=>c.official_owner?`<div class="small muted">${icon('idcard','icon icon-sm')} Registro oficial · dono: <strong>${esc(c.official_owner)}</strong></div>`:'';
 const rarityCounts=['comum','raro','épico','lendário'].map(r=>{
   const t=catalog.filter(c=>c.rarity===r).length,o=catalog.filter(c=>c.rarity===r&&ownedById.has(c.id)).length;
   return `<span class="badge biblo-rarity-${rarityClass(r)}">${esc(r)} ${o}/${t}</span>`;}).join(' ');
 const categories=[...new Set(catalog.map(c=>c.category).filter(Boolean))];
 const origins=[...new Set(catalog.map(c=>c.origin).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 app.innerHTML=`<h1>${icon('fox','icon icon-sm')} Meu Amigo Literário</h1>${subnav()}
 <p class="muted">Catálogo Oficial de Biblos — por enquanto, somente os <strong>${total} Biblos com foto</strong> do documento. Ver e girar qualquer Biblo é livre; <strong>ler capítulos</strong> dos clássicos em domínio público desbloqueia novos companheiros para escolher como ativo.</p>
 ${yumi&&(!active||active.id!==yumi.id)?`<section class="card biblo-yumi">
   <div class="biblo-yumi-media"><button type="button" class="biblo-photo-btn" data-biblo3d="${yumi.id}" aria-label="Ver Yumi em 360 graus"><img class="biblo-yumi-photo" src="${esc(yumi.photo_url)}" alt="Yumi, a kitsune mascote oficial do Biblibooks"><span class="biblo-3d-hint">Toque para girar em 360°</span></button></div>
   <div class="biblo-yumi-info"><span class="badge biblo-rarity-lendario">${icon('star','icon icon-sm')} Mascote oficial · lendário</span>
     <h2>Yumi</h2><p class="muted">${esc(yumi.species)} · ${esc(yumi.origin)}</p>${ownerLine(yumi)}
     <p>${esc(yumi.description)}</p>
     <p class="small">${ownedById.has(yumi.id)?icon('check','icon icon-sm')+' Yumi já faz parte da sua coleção — os Biblos com 3D real são desbloqueados desde o início.':icon('lock','icon icon-sm')+' Ainda bloqueada.'}</p>
     <div class="actions">${shareBtnHtml(bibloShareUrl(yumi),
       'Yumi (' + yumi.rarity + ') — Biblo no Biblibooks',
       'Conheça a Yumi, a kitsune mascote oficial do Biblibooks')}</div>
   </div></section>`:''}
 ${active?`<section class="card biblo-active">
   <div class="biblo-active-media">${active.photo_url?`<button type="button" class="biblo-photo-btn" data-biblo3d="${active.id}" aria-label="Ver ${esc(displayName(active))} em 3D">${photo(active,'biblo-active-photo')}<span class="biblo-3d-hint">Toque para ver em 3D</span></button>`:photo(active,'biblo-active-photo')}</div>
   <div class="biblo-active-info"><span class="badge biblo-rarity-${rarityClass(active.rarity)}">${esc(active.rarity)}</span>
    <h2>${esc(displayName(active))}</h2>
    <p class="muted">${esc(active.species)}${active.category?' · '+esc(active.category):''}${active.origin?' · '+esc(active.origin):''} · nível ${active.level}</p>
    ${ownerLine(active)}<p>${esc(active.description)}</p>
    <div class="progress" style="max-width:360px"><div style="width:${Math.min(100,Math.round(active.xp/(active.level*100)*100))}%"></div></div>
    <p class="small muted">${active.xp}/${active.level*100} XP — leia, registre no diário e cuide do seu companheiro.</p>
    <div class="actions"><button class="btn" id="feedBtn">${icon('cookie','icon icon-sm')} Alimentar (+10 XP)</button>
    <a class="btn secondary" href="#/explorar?ler=1">${icon('book','icon icon-sm')} Ler capítulos e desbloquear</a>
    <button class="btn secondary" data-rename="${active.id}">${icon('pen','icon icon-sm')} ${active.nickname?'Renomear':'Dar um nome'}</button>
    ${active.catalog_key && active.catalog_key.startsWith('biblo-')
      ? shareBtnHtml(bibloShareUrl(active),
          displayName(active) + ' (' + active.rarity + ') — Biblo no Biblibooks',
          'Conheça ' + displayName(active) + ', Biblo ' + active.rarity + ' do Biblibooks',
          'btn secondary') : ''}</div>
    <p class="muted small">Cada capítulo de clássico em domínio público concluído conta uma vez para as missões abaixo. Reler o mesmo capítulo não soma de novo.</p></div></section>`:''}
 ${missions?`<section class="card biblo-missions" aria-label="Missões de leitura dos Biblos">
   <div class="biblo-progress-head"><h2>${icon('target','icon icon-sm')} Missões de leitura</h2>
   <strong>${missions.chapters_read} ${missions.chapters_read===1?'capítulo lido':'capítulos lidos'}</strong></div>
   ${missions.next?(()=>{const prev=[0,...catalog.map(c=>c.mission_threshold).filter(t=>t&&t<missions.next.threshold)].pop();
     const pct=Math.max(0,Math.min(100,Math.round((missions.chapters_read-prev)/(missions.next.threshold-prev)*100)));
     return `<p>Próxima missão: leia mais <strong>${missions.next.remaining} ${missions.next.remaining===1?'capítulo':'capítulos'}</strong>
       para desbloquear <strong>${esc(missions.next.name)}</strong> (${esc(missions.next.rarity)}).</p>
     <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"
       aria-label="Progresso até desbloquear ${esc(missions.next.name)}"><div style="width:${pct}%"></div></div>
     <p class="small muted">${missions.chapters_read} de ${missions.next.threshold} capítulos · missão ${missions.next.order} de ${missions.total_missions} · ${missions.unlocked_missions} de ${missions.total_missions} Biblos de missão desbloqueados</p>`;})()
   :`<p>${icon('trophy','icon icon-sm')} Todas as ${missions.total_missions} missões cumpridas — a coleção inteira está desbloqueada. Boa leitura!</p>`}
   <p class="small muted">Yumi, Mochi, Onyx e Stellaryth (com 3D real) já vêm desbloqueados. Os demais liberam na ordem do catálogo conforme você lê; quem já tinha um Biblo continua com ele. Bloqueado só impede escolher como companheiro ativo — ver e girar continua livre.</p>
   <div class="actions"><a class="btn small" href="#/explorar?ler=1">${icon('book','icon icon-sm')} Ler um clássico agora</a></div>
 </section>`:''}
 <section class="card biblo-progress"><div class="biblo-progress-head"><h2>${icon('trophy','icon icon-sm')} Minha coleção</h2>
   <strong>${ownedCount}/${total} Biblos</strong></div>
   <div class="progress"><div style="width:${total?Math.round(ownedCount/total*100):0}%"></div></div>
   <p class="small muted">${total?Math.round(ownedCount/total*100):0}% do catálogo com foto conquistado.</p>
   <p>${rarityCounts}</p></section>
 ${legacy.length?`<h2 class="section">${icon('sparkle','icon icon-sm')} Companheiros clássicos</h2>
   <p class="muted small">Companheiros de antes do catálogo oficial, preservados na sua coleção.</p>
   <div class="grid biblo-grid">${legacy.map(c=>`<article class="card biblo-card owned">
     <div class="biblo-photo-icon biblo-legacy-photo">${companionIcon(c)}</div>
     <h3>${esc(displayName(c))}</h3><div class="muted small">${esc(c.species)}</div>
     <span class="badge biblo-rarity-${rarityClass(c.rarity)}">${esc(c.rarity)}</span>
     <p class="small">${esc(c.description)}</p><p class="small">Nível ${c.level}${c.is_active?' · ativo':''}</p>
     ${c.is_active?'':`<button class="btn small" data-activate="${c.id}">Tornar ativo</button>`}
     <button class="btn small secondary" data-rename="${c.id}">${c.nickname?'Renomear':'Dar um nome'}</button>
   </article>`).join('')}</div>`:''}
 <h2 class="section">${icon('palette','icon icon-sm')} Catálogo Oficial de Biblos</h2>
 <div class="card biblo-filters">
   <div class="field"><label>Buscar</label><input id="bibloSearch" type="search" placeholder="Nome, espécie, dono, categoria ou origem…"></div>
   <div class="field"><label>Categoria</label><select id="bibloCategory"><option value="">Todas</option>${categories.map(c=>`<option>${esc(c)}</option>`).join('')}</select></div>
   <div class="field"><label>Origem</label><select id="bibloOrigin"><option value="">Todas</option>${origins.map(o=>`<option>${esc(o)}</option>`).join('')}</select></div>
   <div class="field"><label>Raridade</label><select id="bibloRarity"><option value="">Todas</option>${['comum','raro','épico','lendário'].map(r=>`<option>${r}</option>`).join('')}</select></div>
   <div class="field"><label>Coleção</label><select id="bibloStatus"><option value="">Todos</option><option value="owned">Desbloqueados</option><option value="missing">Bloqueados</option></select></div>
   <div class="field"><label>Ordenar</label><select id="bibloSort"><option value="official">Ordem do catálogo</option><option value="name">Nome/espécie</option><option value="rarity">Raridade</option></select></div>
 </div>
 <p id="bibloCount" class="muted small" aria-live="polite"></p>
 <div id="bibloGrid" class="grid biblo-grid"></div>`;
 const grid=document.getElementById('bibloGrid'),count=document.getElementById('bibloCount');
 const rarityRank={comum:0,raro:1,'épico':2,'lendário':3};
 function card(c){const owned=ownedById.get(c.id);return `<article class="card biblo-card biblo-card-${rarityClass(c.rarity)} ${owned?'owned':'missing'}">
   <div class="biblo-photo-wrap"><button type="button" class="biblo-photo-btn" data-biblo3d="${c.id}" aria-label="Ver ${esc(c.name||c.species)} em 3D">${photo(c)}<span class="biblo-3d-hint">3D</span></button>${owned?'':`<span class="biblo-lock">${icon('lock','icon icon-sm')} Leia mais ${c.chapters_remaining} ${c.chapters_remaining===1?'capítulo':'capítulos'}</span>`}
     <span class="badge biblo-rarity-badge biblo-rarity-${rarityClass(c.rarity)}">${esc(c.rarity)}</span></div>
   <h3>${esc(owned?displayName(c):(c.name||c.species))}</h3>
   ${c.name?`<div class="muted small">${esc(c.species)}</div>`:`<div class="small muted">Sem nome oficial — você pode nomear ao conquistar.</div>`}
   <div class="small">${icon(ICON_PATHS[c.emoji]?c.emoji:'sparkle','icon icon-sm')} ${esc(c.category)}</div>
   <div class="small muted">${icon('pin','icon icon-sm')} ${esc(c.origin)}</div>${ownerLine(c)}
   ${owned?`<p class="small">${icon('check','icon icon-sm')} Desbloqueado · nível ${owned.level}${owned.is_active?' · '+icon('star','icon icon-sm')+' ativo':''}</p>
     <div class="actions">${owned.is_active?'':`<button class="btn small" data-activate="${c.id}">Tornar ativo</button>`}
     <button class="btn small secondary" data-rename="${c.id}">${owned.nickname?'Renomear':'Dar um nome'}</button>
     ${shareBtnHtml(bibloShareUrl(c),
       (c.name || c.species) + ' (' + c.rarity + ') — Biblo no Biblibooks',
       'Conheça ' + (c.name || c.species) + ', Biblo ' + c.rarity + ' do Biblibooks')}</div>`
   :`<p class="small muted">${icon('target','icon icon-sm')} Missão ${c.mission_order}: leia ${c.mission_threshold} capítulos no total — faltam ${c.chapters_remaining}. Ver e girar é livre; desbloquear libera escolher como companheiro.</p>
     <div class="actions">${shareBtnHtml(bibloShareUrl(c),
       (c.name || c.species) + ' (' + c.rarity + ') — Biblo no Biblibooks',
       'Conheça ' + (c.name || c.species) + ', Biblo ' + c.rarity + ' do Biblibooks')}</div>`}
 </article>`;}
 function draw(){
   const q=norm(document.getElementById('bibloSearch').value),cat=document.getElementById('bibloCategory').value,
     org=document.getElementById('bibloOrigin').value,rar=document.getElementById('bibloRarity').value,
     st=document.getElementById('bibloStatus').value,sort=document.getElementById('bibloSort').value;
   const shownAbove=new Set([yumi?.id,active?.id].filter(Boolean));
   let list=catalog.filter(c=>!shownAbove.has(c.id)&&(!q||norm([c.name,c.species,c.official_owner,c.category,c.origin,c.rarity].join(' ')).includes(q))
     &&(!cat||c.category===cat)&&(!org||c.origin===org)&&(!rar||c.rarity===rar)
     &&(!st||(st==='owned')===ownedById.has(c.id)));
   if(sort==='name')list=[...list].sort((a,b)=>(a.name||a.species).localeCompare(b.name||b.species,'pt-BR'));
   if(sort==='rarity')list=[...list].sort((a,b)=>rarityRank[b.rarity]-rarityRank[a.rarity]||a.id-b.id);
   count.textContent=`${list.length} Biblos no catálogo abaixo — a Yumi e seu companheiro ativo já aparecem acima, sem repetir a foto.`;
   grid.innerHTML=list.map(card).join('')||'<div class="empty">Nenhum outro Biblo com esses filtros — confira o destaque e o companheiro ativo acima.</div>';
   bindActions(grid);
 }
 async function rename(id,current=''){
   const nickname=prompt('Nome do seu Biblo (deixe em branco para usar o nome oficial/espécie):',current);
   if(nickname===null)return;
   try{await api(`/companions/${id}/nickname`,{method:'POST',body:{nickname}});toast('Nome salvo!');render();}
   catch(err){toast(err.message);}
 }
 function openBiblo3d(c){
   document.getElementById('biblo3dOverlay')?.remove();
   const owned=ownedById.get(c.id);
   const name=owned?displayName(c):(c.name||c.species);
   const BIBLO_3D_MODELS={'biblo-yumi':'/yumi.glb?v=42','biblo-mochi':'/models/mochi.glb?v=44','biblo-onyx':'/models/onyx.glb?v=44','biblo-stellaryth':'/models/stellaryth.glb?v=44'};
   const modelUrl=BIBLO_3D_MODELS[c.catalog_key]||null; /* mascotes com modelo 3D real (GLB) */
   const isYumi=!!modelUrl;
   /* Voz de cada espécie + onde fica a boca no modelo (coordenadas 0..1
      da caixa do GLB, calibradas olhando cada modelo de frente).
      Cada espécie tem uma arquitetura de síntese própria, não só outra
      altura: a Yumi late (pulsos curtos, secos, harmônicos ásperos e
      ruído de garganta). Mochi, Onyx e Stellaryth tocam os áudios que
      o Kauan mandou (lontra, lobo e dragão, nessa ordem), recortados
      no trecho mais limpo de cada um e normalizados (biblo-voz-v51);
      a síntese antiga fica só de reserva se o arquivo não carregar.
      A boca abre e fecha pelo envelope real do áudio tocando. No Onyx,
      o mesmo envelope também levanta a cabeça para o uivo (biblo-uivo-v52):
      focinho para o céu, pescoço esticado, peito aberto e orelhas para
      trás, sustentando no auge e voltando no fade-out. Mochi e
      Stellaryth têm os movimentos de assinatura delas: a lontra
      sentadinha junta as patinhas na frente da barriguinha girando
      cada bracinho ao redor do ombro, como articulação de verdade,
      e esfrega uma na outra enquanto chilra (biblo-mochi-patas-v56,
      depois que transladar a patinha esticava a malha); a dragão
      bate as asas girando ao redor do ombro de cada asa — soltando
      fogo pela boca em sincronia com o rugido (biblo-fogo-v54). */
   const BIBLO_VOICES={
     /* Yumi: latido triplo de raposa ("wow-wow-wow") por síntese
        fonte-filtro (biblo-voz-v50): fonte glotal áspera com jitter,
        shimmer e períodos irregulares passando por formantes que se
        movem como a boca abrindo e fechando. Senoides puras soavam
        eletrônicas; é a rouquidão + formante móvel que faz soar bicho. */
     'biblo-yumi':{mouth:[0.5,0.512],mouthRadius:[0.040,0.020],mouthFront:0.68,eyes:true,
       kind:'foxbark',duration:0.64,wet:0.03,
       formants:[],formantGains:[],mouthRate:[42,24],notes:[
         {start:0.02,dur:0.15,f0:[820,1120,980,640],gain:1},
         {start:0.25,dur:0.135,f0:[860,1180,1020,660],gain:0.92},
         {start:0.46,dur:0.12,f0:[900,1220,1050,690],gain:0.85}]},
     'biblo-mochi':{mouth:[0.5,0.672],mouthRadius:[0.052,0.022],mouthFront:0.68,
       kind:'whistle',signature:'rub',duration:1.88,audio:'/sounds/mochi.mp3?v=51',harmonics:[1,0.055,0.014],
       noise:0.025,rough:0.01,roughRate:5,vibrato:0.011,wet:0.10,
       formants:[2150,3400],formantGains:[2,1.2],mouthRate:[20,12],notes:[
         {start:0.03,dur:0.32,f0:[1500,2050,2380,1900],gain:0.95},
         {start:0.46,dur:0.36,f0:[1650,2250,2520,2050],gain:1}]},
     'biblo-onyx':{mouth:[0.5,0.586],mouthRadius:[0.055,0.026],mouthFront:0.66,
       kind:'howl',howlPose:true,duration:2.58,audio:'/sounds/onyx.mp3?v=52',harmonics:[1,0.38,0.16,0.06],
       noise:0.055,rough:0.035,roughRate:11,vibrato:0.014,wet:0.16,
       formants:[450,900,1800],formantGains:[4,3,1.8],mouthRate:[16,9],notes:[
         {start:0.02,dur:1.50,f0:[390,610,665,520,365],gain:1}]},
     'biblo-stellaryth':{mouth:[0.5,0.712],mouthRadius:[0.042,0.020],mouthFront:0.84,
       kind:'dragon',signature:'wings',fireBreath:true,duration:2.62,audio:'/sounds/stellaryth.mp3?v=51',harmonics:[1,0.65,0.42,0.28,0.16],
       ratios:[1,2,3,4.02,5.10],sub:0.5,
       noise:0.20,rough:0.42,roughRate:31,vibrato:0.006,trill:7,wet:0.12,
       formants:[300,700,1500],formantGains:[4.5,3.5,2],mouthRate:[18,11],notes:[
         {start:0.02,dur:1.28,f0:[132,178,198,156],gain:1}]},
   };
   const voice=BIBLO_VOICES[c.catalog_key]||null;
   const voiceEnv=(cfg,t)=>{
     if(cfg.envData){ /* envelope real do áudio do Kauan, 1 valor a cada 10ms */
       const i=Math.floor(t/0.01);
       if(i<0||i>=cfg.envData.length)return 0;
       const a=cfg.envData[i],b=cfg.envData[Math.min(cfg.envData.length-1,i+1)];
       return a+(b-a)*((t/0.01)-i);
     }
     let env=0;
     for(const n of cfg.notes){
       const local=t-n.start,x=local/n.dur; if(x<0||x>1)continue;
       let e=0;
       if(cfg.kind==='foxbark'){
         /* latido de raposa: pico cedo, queda seca, flutter de articulação */
         e=Math.min(1,local/0.006)*(0.22+0.78*Math.exp(-3.4*x));
         e*=Math.pow(Math.min(1,(1-x)/0.18),0.6);
         e*=1-0.16*Math.sin(2*Math.PI*58*local+1)*Math.sin(Math.PI*x);
       }else if(cfg.kind==='bark'){
         e=Math.min(1,local/0.006)*Math.exp(-3.1*x);
       }else if(cfg.kind==='whistle'){
         /* assobio: entra e sai liso, como ar passando */
         e=Math.pow(Math.sin(Math.PI*Math.min(1,x)),0.72);
       }else if(cfg.kind==='howl'){
         e=Math.min(1,local/0.28)*Math.min(1,(1-x)/0.24);
         e=Math.pow(Math.max(0,e),0.8);
       }else{
         e=Math.min(1,local/0.09)*Math.min(1,(1-x)/0.22);
         e=Math.pow(Math.max(0,e),0.75);
         if(cfg.trill)e*=0.72+0.28*Math.sin(2*Math.PI*cfg.trill*local);
       }
       env=Math.max(env,e*n.gain);
     }
     return Math.max(0,Math.min(1,env));
   };
   const voicePitch=(cfg,t)=>{
     for(const n of cfg.notes){
       const x=(t-n.start)/n.dur; if(x<0||x>1)continue;
       const pts=n.f0,seg=Math.min(pts.length-2,Math.floor(x*(pts.length-1)));
       const local=x*(pts.length-1)-seg,smooth=local*local*(3-2*local);
       return pts[seg]+(pts[seg+1]-pts[seg])*smooth;
     }
     return cfg.notes[0].f0[0];
   };
   /* Renderiza as amostras da voz (puro, sem DOM): o playVoice só toca o
      buffer. Separado assim dá para medir ataque/ruído/altura de cada
      espécie e garantir que latido não vire assobio. */
   /* Latido de raposa por fonte-filtro: pulso glotal assimétrico
      (fechamento brusco das pregas) com jitter/shimmer por período e
      períodos ocasionalmente fracos (rouquidão/caos do latido real),
      aspiração ruidosa modulada pelo ciclo e três formantes que sobem
      quando a boca abre e descem quando fecha — o "wow" da raposa.
      Parâmetros das referências de Vulpes vulpes: f0 ~0,7-1,0 kHz,
      notas curtas (<0,25s) em série de três, espectro até ~3,6 kHz. */
   const renderFoxBark=(cfg,sr)=>{
     const len=Math.ceil(sr*(cfg.duration+0.18)),out=new Float32Array(len);
     let seed=987654321;
     const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/1073741824-1;};
     const gauss=()=>(rand()+rand()+rand())/1.732;
     const res=[[0,0],[0,0],[0,0]]; /* [y1,y2] de cada formante */
     let phase=0,jitter=1,shimmer=1,pgain=1,chaos=0,lp=0,nlp=0,dcX=0,dcY=0,peak=0;
     for(let i=0;i<len;i++){
       const t=i/sr,env=voiceEnv(cfg,t);
       let xn=0;
       for(const n of cfg.notes){const l=t-n.start;
         if(l>=0&&l<n.dur)xn=l/n.dur;}
       let exc=0;
       if(env>0.0001){
         phase+=voicePitch(cfg,t)*jitter/sr;
         if(phase>=1){phase-=1;jitter=1+gauss()*0.02;shimmer=1+gauss()*0.16;
           pgain=rand()>0.56?0.65:1;chaos=gauss()*0.5;}
         const p=((phase+0.012*chaos*Math.sin(Math.PI*xn))%1+1)%1;
         let src=p<0.60?Math.pow(Math.sin(Math.PI*p/0.60),1.1)
                       :-0.9*Math.exp(-(p-0.60)/0.05);
         src*=shimmer*pgain;
         const white=rand();nlp+=0.30*(white-nlp);
         const noise=(white-nlp)*0.55*(0.35+0.65*Math.sin(Math.PI*Math.min(p/0.60,1)));
         exc=src+noise;
       }
       const openAmt=Math.pow(Math.sin(Math.PI*Math.min(1,xn*1.2)),0.8);
       const F=[540+460*openAmt,1120+560*openAmt,2300+600*openAmt];
       const BW=[260,420,680],G=[1,0.75,0.45];
       let v=0;
       for(let k=0;k<3;k++){
         const r=Math.exp(-Math.PI*BW[k]/sr),c=2*r*Math.cos(2*Math.PI*F[k]/sr);
         const y=(1-r)*exc+c*res[k][0]-r*r*res[k][1];
         res[k][1]=res[k][0];res[k][0]=y;v+=G[k]*y;
       }
       lp+=0.16*(exc-lp);
       v=(v*1.35+lp*0.30)*env;
       /* bloqueia DC do pulso assimétrico sem tirar o corpo */
       const hp=v-dcX+0.995*dcY;dcX=v;dcY=hp;
       out[i]=Math.tanh(hp*0.9);
       peak=Math.max(peak,Math.abs(out[i]));
     }
     if(peak>0){const g=0.85/peak;for(let i=0;i<len;i++)out[i]*=g;}
     return out;
   };
   const renderVoiceSamples=(cfg,sr)=>{
     if(cfg.kind==='foxbark')return renderFoxBark(cfg,sr);
     const len=Math.ceil(sr*(cfg.duration+0.25)),out=new Float32Array(len);
     let phase=0,phaseDetune=0,noiseLp=0,noiseHp=0,seed=22222,peak=0;
     const rand=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/1073741824-1;};
     /* latido usa ruído em banda (garganta), assobio quase não tem ruído */
     const lpAlpha=cfg.kind==='bark'?0.46:cfg.kind==='dragon'?0.24:0.10;
     const hpAlpha=cfg.kind==='bark'?0.075:0.025;
     for(let i=0;i<len;i++){
       const t=i/sr,env=voiceEnv(cfg,t);
       const vibDepth=cfg.kind==='howl'?cfg.vibrato*Math.min(1,Math.max(0,(t-0.35)/0.5)):cfg.vibrato;
       const vib=1+vibDepth*Math.sin(2*Math.PI*5.3*t)
         +0.002*Math.sin(2*Math.PI*1.7*t+1.3);
       const step=2*Math.PI*voicePitch(cfg,t)*vib/sr;
       phase+=step;phaseDetune+=step*1.007;
       const white=rand();
       noiseLp+=lpAlpha*(white-noiseLp);noiseHp+=hpAlpha*(noiseLp-noiseHp);
       if(env<=0.0001){out[i]=0;continue;}
       let v=0,norm=0;
       cfg.harmonics.forEach((g,h)=>{
         const ratio=(cfg.ratios&&cfg.ratios[h])||h+1;
         v+=g*Math.sin(phase*ratio+h*0.7);norm+=g;
       });
       v/=norm;
       if(cfg.kind==='bark'){
         /* segunda voz levemente desafinada + aspereza rápida de garganta */
         v=v*0.78+0.30*Math.sin(phaseDetune)+0.16*Math.sin(phaseDetune*2);
         v*=1-cfg.rough*0.45+cfg.rough*0.45*Math.sin(2*Math.PI*cfg.roughRate*t+Math.sin(phase)*0.8);
       }else if(cfg.kind==='dragon'){
         v+=cfg.sub*Math.sin(phase/2);
         v*=1-cfg.rough*0.35+cfg.rough*0.35*Math.sin(2*Math.PI*cfg.roughRate*t+Math.sin(phase)*0.6);
       }else if(cfg.rough>0){
         v*=1-cfg.rough*0.3+cfg.rough*0.3*Math.sin(2*Math.PI*cfg.roughRate*t);
       }
       const noise=(noiseLp-noiseHp)*cfg.noise;
       /* no latido o ruído morre ainda mais rápido que a voz */
       const noiseEnv=cfg.kind==='bark'?Math.pow(env,1.6):env;
       out[i]=v*0.84*env+noise*noiseEnv;
       /* saturação suave só no latido: levanta o corpo do som sem
          estourar o pico, para ele não soar fraquinho perto do assobio */
       if(cfg.kind==='bark')out[i]=Math.tanh(out[i]*1.55)*0.76;
       peak=Math.max(peak,Math.abs(out[i]));
     }
     if(peak>0){const g=0.84/peak;for(let i=0;i<len;i++)out[i]*=g;}
     return out;
   };
   let audioCtx=null,voiceSource=null,voiceBufferPromise=null;
   const ensureAudio=()=>{
     audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
     if(audioCtx.state==='suspended')audioCtx.resume();
     return audioCtx;
   };
   /* Áudio que o Kauan mandou: baixa e decodifica uma vez (já ao abrir o
      mascote, para o toque responder na hora) e calcula o envelope real
      dele (RMS a cada 10ms) para a boca mexer em sincronia. */
   const loadVoiceBuffer=()=>{
     if(!voice||!voice.audio)return Promise.resolve(null);
     if(voiceBufferPromise)return voiceBufferPromise;
     voiceBufferPromise=(async()=>{
       const ctx=ensureAudio();
       const res=await fetch(voice.audio);
       if(!res.ok)throw new Error('som '+res.status);
       const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
       const data=buffer.getChannelData(0),sr=buffer.sampleRate;
       const hop=Math.round(sr*0.01),env=[];
       let peak=0;
       for(let i=0;i<data.length;i+=hop){
         let sum=0;const end=Math.min(data.length,i+hop);
         for(let j=i;j<end;j++)sum+=data[j]*data[j];
         const rms=Math.sqrt(sum/Math.max(1,end-i));
         env.push(rms);if(rms>peak)peak=rms;
       }
       /* normaliza e acentua: sustentação vira boca aberta com variação,
          silêncio entre chilros fecha a boca */
       voice.envData=env.map(v=>Math.pow(Math.min(1,Math.max(0,(v/(peak||1)-0.06)/0.94)),0.75));
       voice.duration=buffer.duration;
       return buffer;
     })().catch(()=>{voiceBufferPromise=null;return null;});
     return voiceBufferPromise;
   };
   if(voice&&voice.audio)loadVoiceBuffer(); /* pré-carrega ao abrir */
   const playVoice=(onStart)=>{
     if(!voice)return;
     const startBuffer=(buffer,synth)=>{
       try{
         const ctx=ensureAudio();
         if(voiceSource){try{voiceSource.stop();}catch(e){}}
         const src=ctx.createBufferSource();src.buffer=buffer;voiceSource=src;
         const master=ctx.createGain();master.gain.value=synth?0.55:0.9;
         const comp=ctx.createDynamicsCompressor();
         comp.threshold.value=-18;comp.ratio.value=4;comp.attack.value=0.01;comp.release.value=0.22;
         src.connect(master);
         if(synth){
           voice.formants.forEach((f,i)=>{
             const bp=ctx.createBiquadFilter();bp.type='peaking';bp.frequency.value=f;
             bp.Q.value=1.1;bp.gain.value=(voice.formantGains&&voice.formantGains[i])||2;
             const g=ctx.createGain();g.gain.value=0.35;
             src.connect(bp);bp.connect(g);g.connect(master);
           });
           /* reverberação curta de ambiente, impulso gerado na hora */
           const wet=ctx.createGain();wet.gain.value=voice.wet??0.12;
           const verb=ctx.createConvolver(),impLen=Math.floor(ctx.sampleRate*0.65);
           const imp=ctx.createBuffer(2,impLen,ctx.sampleRate);
           for(let ch=0;ch<2;ch++){const d=imp.getChannelData(ch);
             for(let i=0;i<impLen;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/impLen,2.6);}
           verb.buffer=imp;master.connect(verb);verb.connect(wet);wet.connect(comp);
         }
         master.connect(comp);comp.connect(ctx.destination);
         if(onStart)onStart();
         src.start();
       }catch(e){if(onStart)onStart();/* sem áudio, a boca e os olhos ainda se mexem */}
     };
     if(voice.audio){
       loadVoiceBuffer().then(buffer=>{
         if(buffer)startBuffer(buffer,false);
         else{ /* arquivo não carregou: reserva sintetizada, boca pelo envelope dela */
           voice.envData=null;
           try{const ctx=ensureAudio(),samples=renderVoiceSamples(voice,ctx.sampleRate);
             const buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);
             buffer.getChannelData(0).set(samples);startBuffer(buffer,true);
           }catch(e){if(onStart)onStart();}
         }
       });
       return;
     }
     try{
       const ctx=ensureAudio(),samples=renderVoiceSamples(voice,ctx.sampleRate);
       const buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);
       buffer.getChannelData(0).set(samples);
       startBuffer(buffer,true);
     }catch(e){if(onStart)onStart();}
   };
   document.body.insertAdjacentHTML('beforeend',`<div class="biblo3d-overlay" id="biblo3dOverlay" role="dialog" aria-modal="true" aria-label="${esc(name)} em 360 graus">
     <button type="button" class="biblo3d-close" id="biblo3dClose" aria-label="Voltar ao catálogo">✕</button>
     <div class="biblo3d-stage" id="biblo3dStage" tabindex="0" aria-label="Arraste para girar ${esc(name)} em 360 graus">
       <div class="biblo3d-ring biblo3d-ring-${rarityClass(c.rarity)}" aria-hidden="true"></div>
       <div class="biblo3d-shadow" aria-hidden="true"></div>
       ${isYumi?`<div class="biblo3d-model-wrap" id="biblo3dModelWrap"></div>
       <div class="biblo3d-loading" id="biblo3dLoading" role="status">Carregando ${esc(name)} em 3D…</div>`:''}
       <div class="biblo3d-mascot" id="biblo3dMascot"${isYumi?' hidden':''}>
         <img class="biblo3d-layer biblo3d-depth biblo3d-depth-2" src="${esc(c.photo_url)}" alt="" aria-hidden="true" draggable="false">
        <img class="biblo3d-layer biblo3d-depth biblo3d-depth-1" src="${esc(c.photo_url)}" alt="" aria-hidden="true" draggable="false">
        <img class="biblo3d-layer biblo3d-main" src="${esc(c.photo_url)}" alt="${esc(name)}, ${esc(c.species)}" draggable="false">
         <div class="biblo3d-glow" aria-hidden="true"></div>
       </div>
     </div>
     <div class="biblo3d-info">
       <span class="badge biblo-rarity-${rarityClass(c.rarity)}">${esc(c.rarity)}</span>
       <strong>${esc(name)}</strong>
       <span>${esc(c.species)} · ${esc(c.origin)}${c.official_owner?' · dono: '+esc(c.official_owner):''}</span>
       <p class="biblo3d-hint">${isYumi?`Arraste para girar ${esc(name)} em 360° · toque nele para ouvir o som dele · pinçe para aproximar`:'Arraste para girar o mascote em 360°'}</p>
       <div class="biblo3d-actions">
         <button type="button" class="biblo3d-ghost" id="biblo3dBack">Voltar ao catálogo</button>
         ${c.catalog_key && c.catalog_key.startsWith('biblo-')
           ? shareBtnHtml(bibloShareUrl(c),
               name + ' (' + c.rarity + ') — Biblo no Biblibooks',
               'Conheça ' + name + ', Biblo ' + c.rarity + ' do Biblibooks',
               'biblo3d-ghost share-ghost') : ''}
         ${owned&&!owned.is_active?`<button type="button" class="btn" id="biblo3dActivate">Tornar companheiro ativo</button>`:''}
         ${owned&&owned.is_active?`<span class="badge biblo-rarity-${rarityClass(c.rarity)}">Companheiro ativo</span>`:''}
         ${!owned?`<span class="biblo3d-locked">${icon('lock','icon icon-sm')} Bloqueado · leia mais ${c.chapters_remaining} ${c.chapters_remaining===1?'capítulo':'capítulos'} para desbloquear</span>`:''}
       </div>
     </div></div>`);
   const overlay=document.getElementById('biblo3dOverlay'),stage=document.getElementById('biblo3dStage'),
     mascot=document.getElementById('biblo3dMascot'),shadow=overlay.querySelector('.biblo3d-shadow'),
     ring=overlay.querySelector('.biblo3d-ring');
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   let ry=0,rx=0,drag=null,raf=0,vel=0,modelActive=false,animRaf=0;
   const apply=()=>{if(modelActive)return;
     const rad=ry*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad),side=Math.abs(sin);
     const flip=cos<0?-1:1, squeeze=Math.max(.16,Math.abs(cos));
     mascot.style.transform=`translateY(${Math.sin(rad*2)*6}px) rotateX(${rx}deg) scaleX(${flip*squeeze}) scale(${1+side*.04})`;
     mascot.style.setProperty('--depth-x',`${(-sin*16).toFixed(1)}px`);
     mascot.style.setProperty('--mascot-light',String(.78+Math.abs(cos)*.34));
     mascot.style.setProperty('--glow-x',`${50+sin*42}%`);
     shadow.style.transform=`translateX(calc(-50% + ${sin*34}px)) scaleX(${1-side*.48})`;
     shadow.style.opacity=String(.9-side*.4);
     ring.style.transform=`translateX(-50%) rotateX(72deg) scale(${1+side*.05})`;
   };
   apply();
   if(!reduced){mascot.classList.add('biblo3d-anim');ry=32;apply();
     setTimeout(()=>{ry=0;apply();setTimeout(()=>mascot.classList.remove('biblo3d-anim'),650);},600);}
   const close=()=>{cancelAnimationFrame(raf);cancelAnimationFrame(animRaf);overlay.remove();};
   document.getElementById('biblo3dClose').onclick=close;
   document.getElementById('biblo3dBack').onclick=close;
   overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)close();});
   const act=document.getElementById('biblo3dActivate');
   if(act)act.onclick=async()=>{try{await api(`/companions/${c.id}/activate`,{method:'POST',body:{}});close();render();}catch(err){toast(err.message);}};
   stage.addEventListener('pointerdown',e=>{if(modelActive)return;drag={x:e.clientX,y:e.clientY,ry,rx};vel=0;cancelAnimationFrame(raf);
     mascot.classList.remove('biblo3d-anim');stage.setPointerCapture(e.pointerId);});
   stage.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     vel=dx*.55;ry=drag.ry+dx*.55;rx=Math.max(-16,Math.min(16,drag.rx-dy*.18));apply();});
   const endDrag=()=>{if(!drag)return;drag=null;if(reduced||Math.abs(vel)<.5)return;
     const spin=()=>{ry+=vel;vel*=.94;apply();if(Math.abs(vel)>.3)raf=requestAnimationFrame(spin);};raf=requestAnimationFrame(spin);};
   stage.addEventListener('pointerup',endDrag);stage.addEventListener('pointercancel',endDrag);
   stage.addEventListener('keydown',e=>{if(e.key==='Escape')close();
     if(e.key==='ArrowLeft'){ry-=30;apply();}if(e.key==='ArrowRight'){ry+=30;apply();}});
   overlay.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
   stage.focus({preventScroll:true});
   if(isYumi){
     /* Viewer 3D próprio (Three.js em /vendor, preguiçoso: só baixa ao
        abrir um mascote com GLB). Os modelos não têm rig/esqueleto, então
        o movimento do corpo é deformação por vértice no vertex shader:
        caudas/parte de trás balançam, orelhas mexem, a cabeça inclina,
        o peito respira e as patinhas alternam — o mascote se mexe, não
        o modelo inteiro deslizando. A foto 2D fica escondida e só aparece
        no lugar do modelo se o GLB/WebGL falhar. */
     const wrap=document.getElementById('biblo3dModelWrap'),loading=document.getElementById('biblo3dLoading');
     const fail=()=>{if(modelActive||!document.body.contains(overlay))return;wrap.remove();
       mascot.hidden=false;loading.hidden=false;
       loading.textContent='Não deu para carregar o 3D agora — mostrando a foto de ${name}.';};
     const startViewer=async()=>{
       const THREE=await import('three');
       const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
       const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
       const loader=new GLTFLoader();loader.setMeshoptDecoder(MeshoptDecoder);
       const gltf=await Promise.race([loader.loadAsync(modelUrl),
         new Promise((_,rej)=>setTimeout(()=>rej(new Error('timeout')),25000))]);
       if(!document.body.contains(overlay))return;
       const model=gltf.scene;
       const uniforms={uTime:{value:0},uAmp:{value:1},uMin:{value:new THREE.Vector3()},
         uSize:{value:new THREE.Vector3(1,1,1)},uMouth:{value:0},uEye:{value:0},
         uHowl:{value:0},uHasHowl:{value:voice&&voice.howlPose?1:0},
         uSignature:{value:0},uVoiceTime:{value:0},
         uSignatureKind:{value:voice&&voice.signature==='rub'?1:voice&&voice.signature==='wings'?2:0},
         uMouthCenter:{value:new THREE.Vector2(voice?voice.mouth[0]:0.5,voice?voice.mouth[1]:0.5)},
         uMouthRadius:{value:new THREE.Vector2(voice?voice.mouthRadius[0]:0.04,voice?voice.mouthRadius[1]:0.02)},
         uMouthFront:{value:voice?voice.mouthFront:0.68},
         uHasEyes:{value:voice&&voice.eyes?1:0}};
       model.traverse(o=>{if(!o.isMesh)return;
         o.geometry.computeBoundingBox();
         const bb=o.geometry.boundingBox;
         uniforms.uMin.value.copy(bb.min);
         uniforms.uSize.value.copy(bb.max).sub(bb.min);
         const mats=Array.isArray(o.material)?o.material:[o.material];
         mats.forEach(m=>{m.onBeforeCompile=sh=>{
           Object.assign(sh.uniforms,uniforms);
           sh.vertexShader='uniform float uTime;uniform float uAmp;uniform vec3 uMin;uniform vec3 uSize;'
             +'uniform float uMouth;uniform vec2 uMouthCenter;uniform vec2 uMouthRadius;uniform float uMouthFront;'
             +'uniform float uHowl;uniform float uHasHowl;'
             +'uniform float uSignature;uniform float uVoiceTime;uniform float uSignatureKind;'
             +'varying vec3 vBibloP;\n'
             +sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
             {
               vec3 p=(position-uMin)/uSize; /* 0..1: x lado, y altura, z trás(0)->frente(1) */
               vBibloP=p;
               float t=uTime; float A=uAmp;
               /* caudas / parte de trás: onda que cresce para trás e para as pontas */
               float wBack=smoothstep(0.52,0.02,p.z)*smoothstep(0.02,0.30,p.y);
               float tailWave=sin(t*2.6+p.y*5.0+p.x*3.0);
               transformed.x+=tailWave*0.055*A*wBack*uSize.x;
               transformed.y+=cos(t*2.6+p.y*4.0)*0.028*A*wBack*uSize.y;
               transformed.z+=sin(t*2.1+p.x*4.0)*0.020*A*wBack*uSize.z;
               /* asas/laterais abertas (Stellaryth) e flancos: batida suave */
               float wSide=smoothstep(0.30,0.48,abs(p.x-0.5))*smoothstep(0.35,0.70,p.y);
               transformed.y+=sin(t*2.9+abs(p.x-0.5)*6.0)*0.018*A*wSide*uSize.y;
               /* orelhas / topo da cabeça: mexidinhas alternadas */
               float wEar=smoothstep(0.74,1.0,p.y);
               float earSide=p.x>0.5?1.0:-1.0;
               transformed.x+=sin(t*3.4+earSide*1.6)*0.020*A*wEar*uSize.x;
               transformed.y+=max(0.0,sin(t*3.4+earSide*1.6+1.2))*0.012*A*wEar*uSize.y;
               /* cabeça inclinando de leve ao redor do pescoço */
               float wHead=smoothstep(0.58,0.86,p.y);
               float tilt=sin(t*0.95)*0.075*A*wHead;
               vec2 neck=vec2(uMin.x+uSize.x*0.5,uMin.y+uSize.y*0.60);
               vec2 rel=transformed.xy-neck;
               float c=cos(tilt),s2=sin(tilt);
               transformed.xy=neck+vec2(rel.x*c-rel.y*s2,rel.x*s2+rel.y*c);
               /* peito respirando (frente, altura média) */
               float wChest=smoothstep(0.55,0.95,p.z)*smoothstep(0.25,0.45,p.y)*(1.0-smoothstep(0.62,0.80,p.y));
               float breath=sin(t*2.0)*0.5+0.5;
               transformed.z+=breath*0.022*A*wChest*uSize.z;
               transformed.x+=(p.x-0.5)*breath*0.030*A*wChest*uSize.x;
               /* patinhas da frente alternando, como quem quer brincar.
                  Na Mochi durante o chilro quem manda é a articulação
                  do ombro (abaixo), então esse sobe-e-desce genérico
                  quase some para não brigar com ela nem esticar a pata */
               float wPaw=(1.0-smoothstep(0.10,0.30,p.y))*smoothstep(0.45,0.85,p.z);
               float pawIdle=(uSignatureKind>0.5&&uSignatureKind<1.5)
                 ?1.0-0.88*uSignature:1.0;
               float pawPhase=p.x>0.5?0.0:3.14159;
               transformed.y+=max(0.0,sin(t*2.8+pawPhase))*0.035*A*wPaw*pawIdle*uSize.y;
               transformed.z+=max(0.0,cos(t*2.8+pawPhase))*0.018*A*wPaw*pawIdle*uSize.z;
               /* Uivo do Onyx: postura de lobo de verdade, por partes.
                  A cabeça gira para trás ao redor da base do pescoço —
                  focinho sobe e aponta para o céu, topo da cabeça e
                  orelhas recuam — enquanto o pescoço estica e o peito
                  abre. O peso cresce com a altura, então patas, tronco
                  e cauda ficam firmes no chão; nada de modelo inteiro
                  deslizando. uHowl vem do envelope do áudio, filtrado
                  no JS para entrar suave, sustentar e sair no fade. */
               if(uHasHowl>0.5&&uHowl>0.001){
                 float howl=uHowl*uHowl*(3.0-2.0*uHowl);
                 /* peito expandindo e subindo um pouco, como quem enche
                    o pulmão para sustentar a nota */
                 float wHowlChest=smoothstep(0.48,0.92,p.z)
                   *smoothstep(0.20,0.38,p.y)*(1.0-smoothstep(0.55,0.72,p.y));
                 transformed.z+=0.040*howl*wHowlChest*uSize.z;
                 transformed.x+=(p.x-0.5)*0.055*howl*wHowlChest*uSize.x;
                 transformed.y+=0.014*howl*wHowlChest*uSize.y;
                 /* pescoço esticando: faixa entre peito e cabeça sobe e
                    recua, ligando o tronco firme à cabeça levantada */
                 float wNeck=smoothstep(0.36,0.54,p.y)
                   *(1.0-smoothstep(0.62,0.78,p.y))
                   *(0.35+0.65*smoothstep(0.20,0.55,p.z));
                 transformed.y+=0.038*howl*wNeck*uSize.y;
                 transformed.z-=0.026*howl*wNeck*uSize.z;
                 /* cabeça levantando: rotação no plano altura×frente ao
                    redor da base do pescoço, misturada pelo peso da
                    altura para não rachar a malha na transição */
                 float wHowlHead=smoothstep(0.50,0.70,p.y)
                   *(0.45+0.55*smoothstep(0.16,0.48,p.z));
                 float howlAngle=0.46*howl;
                 vec2 pivot=vec2(uMin.y+uSize.y*0.535,uMin.z+uSize.z*0.47);
                 vec2 relYZ=transformed.yz-pivot;
                 float hc=cos(howlAngle),hs=sin(howlAngle);
                 vec2 raised=pivot+vec2(relYZ.x*hc+relYZ.y*hs,
                                        -relYZ.x*hs+relYZ.y*hc);
                 transformed.yz=mix(transformed.yz,raised,wHowlHead);
                 /* orelhas para trás e um pouco abaixadas no auge */
                 float wHowlEar=smoothstep(0.78,1.0,p.y);
                 transformed.z-=0.045*howl*wHowlEar*uSize.z;
                 transformed.y-=0.016*howl*wHowlEar*uSize.y;
                 transformed.x+=(p.x>0.5?1.0:-1.0)*0.010*howl*wHowlEar*uSize.x;
               }
               /* Movimentos de assinatura: nada de rolar a lontra
                  deformando a coluna, nada de asa esticando e nada de
                  transladar patinha (biblo-mochi-patas-v56 — era isso
                  que esticava a moldura do 3D). Menos é mais: gesto
                  pequeno, girando ao redor da articulação, sem escalar
                  a malha. A Mochi junta as patinhas na frente da
                  barriguinha girando cada bracinho no ombro dela e
                  esfrega uma na outra; a Stellaryth bate as asas
                  girando ao redor do ombro de cada asa, com a ponta
                  atrasando (follow-through), enquanto solta fogo.
                  uSignature é a força da postura (envelope filtrado no
                  JS) e uVoiceTime marca o relógio do som. */
               if(uSignature>0.001&&uSignatureKind>0.5){
                 float sig=uSignature*uSignature*(3.0-2.0*uSignature);
                 if(uSignatureKind<1.5){
                   /* --- Mochi: sentada, patinhas juntas esfregando --- */
                   /* balanço suave do tronco ao redor da base: o corpo
                      inteiro acompanha como um pêndulo curtinho, sem
                      dobrar a coluna nem tirar os pés do chão */
                   float sway=sin(uVoiceTime*3.6)*0.038*sig
                     *smoothstep(0.06,0.55,p.y);
                   vec2 swayPivot=vec2(uMin.x+uSize.x*0.5,
                                       uMin.y+uSize.y*0.08);
                   vec2 swayRel=transformed.xy-swayPivot;
                   float sc=cos(sway),ss=sin(sway);
                   transformed.xy=swayPivot+vec2(swayRel.x*sc-swayRel.y*ss,
                                                 swayRel.x*ss+swayRel.y*sc);
                   /* ela se ajeita sentadinha: peito um pouquinho para
                      frente e para cima, como quem se apresenta */
                   float wSit=smoothstep(0.40,0.85,p.z)
                     *smoothstep(0.18,0.40,p.y)
                     *(1.0-smoothstep(0.58,0.76,p.y))*sig;
                   transformed.z+=0.018*wSit*uSize.z;
                   transformed.y+=0.010*wSit*uSize.y;
                   /* Patinhas como articulação de verdade: cada
                      bracinho GIRA ao redor do ombro dele — para dentro
                      (eixo z) e um pouquinho para frente (eixo x) —
                      juntando as patinhas na frente da barriguinha e
                      esfregando uma na outra, alternando. Nada de
                      transladar a patinha para cima: era isso que
                      esticava a moldura do 3D. O peso é de osso: nasce
                      pequeno no ombro, cresce ao longo do bracinho e
                      chega cheio na patinha, com transição bem larga
                      para o tronco acompanhar sem repuxar. Girar
                      preserva a distância de cada vértice ao ombro,
                      então o bracinho se move ligado ao corpo. Os
                      bracinhos dela são curtos, por isso o gesto é no
                      peito/barriguinha, não na bochecha. */
                   for(int i=0;i<2;i++){
                     float side=i==0?-1.0:1.0;
                     float outward=side*(p.x-0.5);
                     float wPawBone=smoothstep(0.10,0.24,outward)
                       *(1.0-smoothstep(0.34,0.46,outward))
                       *smoothstep(0.38,0.68,p.z)
                       *(1.0-smoothstep(0.88,1.0,p.z))
                       *smoothstep(0.14,0.24,p.y)
                       *(1.0-smoothstep(0.48,0.58,p.y));
                     wPawBone*=0.22+0.78*(1.0-smoothstep(0.33,0.475,p.y));
                     float rubPhase=uVoiceTime*11.5+(i==0?0.0:3.14159);
                     float pawAngleZ=-side*(0.34+0.065*sin(rubPhase))*sig;
                     float pawAngleX=(-0.19-0.045*cos(rubPhase))*sig;
                     vec3 shoulder=vec3(uMin.x+uSize.x*(0.5+side*0.255),
                                        uMin.y+uSize.y*0.475,
                                        uMin.z+uSize.z*0.63);
                     vec3 pawRel=transformed-shoulder;
                     float az=pawAngleZ*wPawBone;
                     float cz=cos(az),sz=sin(az);
                     pawRel=vec3(pawRel.x*cz-pawRel.y*sz,
                                 pawRel.x*sz+pawRel.y*cz,pawRel.z);
                     float ax=pawAngleX*wPawBone;
                     float cx=cos(ax),sx=sin(ax);
                     pawRel=vec3(pawRel.x,
                                 pawRel.y*cx-pawRel.z*sx,
                                 pawRel.y*sx+pawRel.z*cx);
                     transformed=shoulder+pawRel;
                   }
                   /* cabecinha inclinando de um lado para o outro,
                      acompanhando a esfregada, ao redor do pescoço */
                   float wRubHead=smoothstep(0.58,0.82,p.y)*sig;
                   float headTilt=sin(uVoiceTime*3.6+0.7)*0.055*wRubHead;
                   vec2 headPivot=vec2(uMin.x+uSize.x*0.5,
                                       uMin.y+uSize.y*0.62);
                   vec2 headRel=transformed.xy-headPivot;
                   float hc2=cos(headTilt),hs2=sin(headTilt);
                   transformed.xy=headPivot+vec2(headRel.x*hc2-headRel.y*hs2,
                                                 headRel.x*hs2+headRel.y*hc2);
                   /* pezinhos balançando de leve, alternando — sem chute */
                   float wFeet=(1.0-smoothstep(0.10,0.26,p.y))
                     *smoothstep(0.45,0.80,p.z)*sig;
                   float wiggle=p.x>0.5?sin(uVoiceTime*7.0)
                                        :sin(uVoiceTime*7.0+3.14159);
                   transformed.y+=max(0.0,wiggle)*0.016*wFeet*uSize.y;
                   transformed.z+=max(0.0,-wiggle)*0.010*wFeet*uSize.z;
                   /* cauda varre atrás acompanhando o balanço */
                   float wMochiTail=smoothstep(0.42,0.05,p.z)
                     *(1.0-smoothstep(0.26,0.48,p.y))*sig;
                   transformed.x+=sin(uVoiceTime*3.6-0.9)*0.028
                     *wMochiTail*uSize.x;
                 }else{
                   /* --- Stellaryth: batida de asa de verdade --- */
                   float side=p.x>0.5?1.0:-1.0;
                   float radial=abs(p.x-0.5);
                   /* asa = lateral do modelo atrás do corpo; pernas,
                      peito e cauda ficam de fora. O peso nasce depois
                      da raiz da asa, onde o deslocamento da rotação
                      ainda é pequeno — é isso que evita esticar. */
                   float wWing=smoothstep(0.14,0.26,radial)
                     *smoothstep(0.22,0.36,p.y)
                     *(1.0-smoothstep(0.58,0.78,p.z))*sig;
                   /* batida majestosa, ~1,2 por segundo no rugido; a
                      fase atrasa conforme afasta do ombro, então a
                      ponta segue a raiz com follow-through, como
                      membrana de verdade — sem escalar nada */
                   float flapPhase=uVoiceTime*7.6-radial*2.4;
                   float flap=0.05+0.20*sin(flapPhase);
                   /* rotação rígida ao redor do ombro daquela asa:
                      cada vértice gira o mesmo ângulo e mantém a
                      distância ao ombro; o mix só entra na raiz */
                   vec2 shoulder=vec2(uMin.x+uSize.x*(0.5+side*0.155),
                                      uMin.y+uSize.y*0.52);
                   vec2 wingRel=transformed.xy-shoulder;
                   float wingAngle=side*flap;
                   float wc=cos(wingAngle),ws=sin(wingAngle);
                   vec2 flapped=shoulder+vec2(wingRel.x*wc-wingRel.y*ws,
                                              wingRel.x*ws+wingRel.y*wc);
                   transformed.xy=mix(transformed.xy,flapped,wWing);
                   /* a asa também varre um pouco para trás na descida
                      e volta na subida, como remada no ar */
                   transformed.z+=sin(flapPhase-1.2)*0.030
                     *smoothstep(0.20,0.50,radial)*wWing*uSize.z;
                   /* peito expandindo para sustentar o rugido, sem
                      alargar o tronco à força */
                   float wDragonChest=smoothstep(0.50,0.92,p.z)
                     *smoothstep(0.18,0.36,p.y)
                     *(1.0-smoothstep(0.52,0.70,p.y))*sig;
                   transformed.z+=0.038*wDragonChest*uSize.z;
                   transformed.y+=0.012*wDragonChest*uSize.y;
                   /* pescoço e cabeça erguem um pouco com o rugido */
                   float wDragonHead=smoothstep(0.52,0.74,p.y)*sig;
                   float headAngle=-0.13*wDragonHead;
                   vec2 dragonPivot=vec2(uMin.y+uSize.y*0.52,
                                         uMin.z+uSize.z*0.46);
                   vec2 dragonRel=transformed.yz-dragonPivot;
                   float dc=cos(headAngle),ds=sin(headAngle);
                   vec2 raisedHead=dragonPivot
                     +vec2(dragonRel.x*dc-dragonRel.y*ds,
                           dragonRel.x*ds+dragonRel.y*dc);
                   transformed.yz=mix(transformed.yz,raisedHead,
                                      smoothstep(0.52,0.74,p.y));
                   /* cauda varre de lado acompanhando as batidas */
                   float wDragonTail=smoothstep(0.45,0.05,p.z)
                     *(1.0-smoothstep(0.30,0.52,p.y))*sig;
                   transformed.x+=sin(uVoiceTime*3.8+p.y*3.0)*0.032
                     *wDragonTail*uSize.x;
                 }
               }
               /* boca abrindo no ritmo da voz: mandíbula desce, lábio de
                  cima sobe um pouquinho, só na frente do focinho */
               vec2 md=(p.xy-uMouthCenter)/uMouthRadius;
               float wMouth=exp(-dot(md,md)*2.2)
                 *smoothstep(uMouthFront,uMouthFront+0.14,p.z)*uMouth;
               transformed.y+=(p.y<uMouthCenter.y?-0.016:0.004)*wMouth*uSize.y;
               transformed.z-=0.008*wMouth*uSize.z;
               transformed.x+=(p.x-0.5)*0.008*wMouth*uSize.x;
             }`);
           /* boca por dentro + olhos da Yumi abrindo, pintados na
              superfície do modelo (ele não tem olhos/boca separados) */
           sh.fragmentShader='uniform float uMouth;uniform float uEye;'
             +'uniform vec2 uMouthCenter;uniform vec2 uMouthRadius;uniform float uMouthFront;'
             +'uniform float uHasEyes;varying vec3 vBibloP;'
             +'vec3 bibloEyeColor=vec3(0.0);float bibloEyeMask=0.0;\n'
             +sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
             {
               vec3 p=vBibloP;
               float front=smoothstep(uMouthFront,uMouthFront+0.14,p.z);
               if(uMouth>0.003&&front>0.0){
                 /* A abertura nasce da linha da boca que já existe no
                    focinho e cresce para baixo conforme o som: nada de
                    uma segunda boca desenhada abaixo da original. */
                 vec2 md=vec2((p.x-uMouthCenter.x)/uMouthRadius.x,
                              (p.y-uMouthCenter.y)/uMouthRadius.y);
                 float openY=md.y/max(0.30,uMouth);
                 float d=md.x*md.x+openY*openY;
                 float mm=(1.0-smoothstep(0.45,1.0,d))*front
                   *clamp(uMouth*1.7,0.0,1.0)
                   *(1.0-smoothstep(0.02,0.16,md.y));
                 vec3 cavity=mix(vec3(0.070,0.008,0.014),vec3(0.52,0.11,0.15),
                                 1.0-smoothstep(-0.85,-0.45,md.y));
                 diffuseColor.rgb=mix(diffuseColor.rgb,cavity,mm);
               }
               if(uHasEyes>0.5&&uEye>0.003){
                 /* Olhos grandes e amendoados da arte da Yumi, alinhados
                    sobre a linha dos olhos fechados do modelo (não abaixo
                    dela): a pálpebra de cima sobe abrindo, a íris âmbar
                    ocupa quase todo o olho e o traço escuro vira o cílio
                    de cima, com pontinha no canto externo. */
                 float eyeFront=smoothstep(0.47,0.70,p.z);
                 float open=uEye*uEye*(3.0-2.0*uEye);
                 for(int i=0;i<2;i++){
                   float side=i==0?-1.0:1.0;
                   float cx=0.5+side*0.078;
                   vec2 ed=vec2((p.x-cx)/0.045,(p.y-0.566)/0.039);
                   float ax=abs(ed.x);
                   /* formato amendoado: cantos afilados, meio alto */
                   float halfH=pow(max(0.0,1.0-pow(ax,2.35)),0.52);
                   float topY=0.82*halfH;
                   float botY=-0.58*halfH;
                   /* pálpebra superior subindo conforme abre */
                   float lidY=mix(-0.55,1.08,open);
                   float inEye=step(ax,1.0)*step(botY,ed.y)*step(ed.y,min(topY,lidY));
                   float edge=smoothstep(0.0,0.035,min(min(1.0-ax,ed.y-botY),min(topY,lidY)-ed.y));
                   float em=inEye*edge*eyeFront*smoothstep(0.0,0.18,uEye);
                   if(em>0.0){
                     /* branco só nos cantinhos; o resto é íris */
                     vec3 eyeCol=vec3(0.80,0.82,0.84);
                     vec2 ip=vec2(ed.x*1.22,(ed.y-0.01)*0.92);
                     float iris=length(ip);
                     vec3 irisCol=mix(vec3(0.62,0.16,0.004),vec3(0.28,0.045,0.001),
                                      smoothstep(-0.75,0.55,ed.y));
                     irisCol=mix(vec3(0.10,0.018,0.000),irisCol,
                                 1.0-smoothstep(0.55,0.92,iris));
                     eyeCol=mix(irisCol,eyeCol,smoothstep(0.86,0.99,iris));
                     /* sombra da pálpebra sobre o topo da íris */
                     eyeCol*=1.0-0.24*smoothstep(0.30,0.80,ed.y)*(1.0-smoothstep(0.75,1.0,iris));
                     float pupil=length(vec2(ed.x*4.2,(ed.y-0.01)*1.28));
                     eyeCol=mix(vec3(0.015,0.010,0.018),eyeCol,
                                smoothstep(0.30,0.46,pupil));
                     float spark=length(vec2(ed.x+side*0.15,ed.y-0.28));
                     eyeCol=mix(vec3(1.0),eyeCol,smoothstep(0.055,0.15,spark));
                     float spark2=length(vec2(ed.x-side*0.18,ed.y+0.24));
                     eyeCol=mix(vec3(1.0,0.97,0.90),eyeCol,smoothstep(0.03,0.075,spark2));
                     /* cílio superior acompanhando a curva, mais grosso no
                        meio e com pontinha levantada no canto externo */
                     float lashBand=smoothstep(0.015,0.09,topY-ed.y)*(1.0-smoothstep(0.16,0.34,topY-ed.y))
                       *(0.45+0.55*halfH);
                     float flick=smoothstep(0.72,1.0,side*ed.x)
                       *(1.0-smoothstep(0.02,0.22,abs(ed.y-(topY+0.10*(side*ed.x-0.72)))));
                     float lash=clamp(max(lashBand,flick),0.0,1.0);
                     eyeCol=mix(eyeCol,vec3(0.012,0.018,0.070),lash*0.96);
                     /* linhazinha da pálpebra inferior */
                     float lower=(1.0-smoothstep(0.02,0.13,ed.y-botY))*0.30;
                     eyeCol=mix(eyeCol,vec3(0.30,0.16,0.08),lower);
                     diffuseColor.rgb=mix(diffuseColor.rgb,eyeCol,em);
                     bibloEyeColor=eyeCol;bibloEyeMask=max(bibloEyeMask,em);
                   }
                 }
               }
             }`)
             .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
               /* um toque de emissivo achata a sombra do sulco dos olhos
                  fechados do modelo, para a linha antiga não atravessar
                  a íris aberta */
               totalEmissiveRadiance+=bibloEyeColor*bibloEyeMask*0.34;`);
         };m.customProgramCacheKey=()=>'biblo-mochi-patas-v56';});
       });
       /* enquadra: centraliza e escala para altura ~2 */
       const box=new THREE.Box3().setFromObject(model);
       const size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
       const group=new THREE.Group();group.add(model);
       model.position.sub(center);
       const scale=1.72/Math.max(size.y,size.x);
       group.scale.setScalar(scale);
       const scene=new THREE.Scene();scene.add(group);
       scene.add(new THREE.HemisphereLight(0xffffff,0x334466,1.15));
       const key=new THREE.DirectionalLight(0xffffff,2.0);key.position.set(2.5,3.5,4);scene.add(key);
       const rim=new THREE.DirectionalLight(0x9fc4ff,0.9);rim.position.set(-3,1.5,-3);scene.add(rim);
       /* Fogo da Stellaryth (biblo-fogo-v54): jato de partículas
          saindo do focinho em sincronia com o rugido — nasce com o
          som, fica forte no auge e apaga no decaimento. São ~240
          pontos com sprite suave e mistura aditiva, leve no celular;
          a luz laranja na boca ilumina o peito e as asas junto. */
       let fire=null;
       if(voice&&voice.fireBreath&&!reduced){
         const mouthLocal=new THREE.Vector3(
           box.min.x+size.x*voice.mouth[0]-center.x,
           box.min.y+size.y*voice.mouth[1]-center.y,
           box.min.z+size.z*0.94-center.z);
         const fireCanvas=document.createElement('canvas');
         fireCanvas.width=fireCanvas.height=64;
         const fx=fireCanvas.getContext('2d');
         const grad=fx.createRadialGradient(32,32,2,32,32,31);
         grad.addColorStop(0,'rgba(255,255,255,1)');
         grad.addColorStop(0.35,'rgba(255,220,150,0.85)');
         grad.addColorStop(0.7,'rgba(255,140,40,0.35)');
         grad.addColorStop(1,'rgba(255,80,0,0)');
         fx.fillStyle=grad;fx.fillRect(0,0,64,64);
         const fireTexture=new THREE.CanvasTexture(fireCanvas);
         const FIRE_MAX=240;
         const firePos=new Float32Array(FIRE_MAX*3);
         const fireLife=new Float32Array(FIRE_MAX); /* 1 nasce, 0 apaga */
         const fireSize=new Float32Array(FIRE_MAX);
         const fireVel=new Float32Array(FIRE_MAX*3);
         const fireAge=new Float32Array(FIRE_MAX).fill(1e9);
         const fireSpan=new Float32Array(FIRE_MAX).fill(1);
         const fireGeo=new THREE.BufferGeometry();
         fireGeo.setAttribute('position',new THREE.BufferAttribute(firePos,3));
         fireGeo.setAttribute('aLife',new THREE.BufferAttribute(fireLife,1));
         fireGeo.setAttribute('aSize',new THREE.BufferAttribute(fireSize,1));
         const fireMat=new THREE.ShaderMaterial({
           uniforms:{uMap:{value:fireTexture},
             uPixelRatio:{value:Math.min(devicePixelRatio||1,2)}},
           transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
           vertexShader:`
             attribute float aLife;attribute float aSize;
             uniform float uPixelRatio;varying float vLife;
             void main(){
               vLife=aLife;
               vec4 mv=modelViewMatrix*vec4(position,1.0);
               float grow=0.45+(1.0-aLife)*1.55;
               gl_PointSize=aSize*grow*uPixelRatio*140.0/max(0.1,-mv.z);
               gl_Position=projectionMatrix*mv;
             }`,
           fragmentShader:`
             uniform sampler2D uMap;varying float vLife;
             void main(){
               if(vLife<=0.001)discard;
               vec4 tex=texture2D(uMap,gl_PointCoord);
               vec3 col=mix(vec3(0.55,0.05,0.0),vec3(1.0,0.38,0.03),
                            smoothstep(0.0,0.45,vLife));
               col=mix(col,vec3(1.0,0.82,0.35),smoothstep(0.45,0.82,vLife));
               col=mix(col,vec3(1.0,0.98,0.90),smoothstep(0.82,1.0,vLife));
               float alpha=tex.a*smoothstep(0.0,0.22,vLife)
                 *(0.35+0.65*vLife);
               gl_FragColor=vec4(col*1.6,alpha);
             }`});
         const firePoints=new THREE.Points(fireGeo,fireMat);
         firePoints.frustumCulled=false;firePoints.renderOrder=5;
         group.add(firePoints);
         const fireGlow=new THREE.Sprite(new THREE.SpriteMaterial({
           map:fireTexture,color:0xff8a2a,transparent:true,opacity:0,
           depthWrite:false,blending:THREE.AdditiveBlending}));
         fireGlow.position.copy(mouthLocal);
         fireGlow.scale.setScalar(size.y*0.42);fireGlow.renderOrder=6;
         group.add(fireGlow);
         const fireLight=new THREE.PointLight(0xff7a1e,0,4.5,1.6);
         fireLight.position.copy(mouthLocal).z+=size.z*0.18;
         group.add(fireLight);
         let fireCursor=0,fireSpawnAcc=0;
         fire={update:(dt,intensity,voiceTime)=>{
           const emitter=mouthLocal.clone();
           emitter.y+=size.y*0.055*uniforms.uSignature.value;
           emitter.z-=size.z*0.02*uniforms.uSignature.value;
           /* nasce conforme a força do rugido: pouco no começo,
              jato cheio no auge, nada quando o som apaga */
           fireSpawnAcc+=dt*300*Math.pow(intensity,1.25);
           while(fireSpawnAcc>=1){
             fireSpawnAcc-=1;
             const i=fireCursor;fireCursor=(fireCursor+1)%FIRE_MAX;
             fireAge[i]=0;
             fireSpan[i]=0.42+Math.random()*0.38;
             firePos[i*3]=emitter.x+(Math.random()-0.5)*size.x*0.035;
             firePos[i*3+1]=emitter.y+(Math.random()-0.5)*size.y*0.030;
             firePos[i*3+2]=emitter.z;
             const spread=0.30+0.35*(1-intensity);
             fireVel[i*3]=(Math.random()-0.5)*spread*size.y;
             fireVel[i*3+1]=((Math.random()-0.5)*spread-0.05)*size.y;
             fireVel[i*3+2]=(1.85+Math.random()*0.85)*size.y
               *(0.55+0.45*intensity);
             fireSize[i]=0.55+Math.random()*0.75;
           }
           for(let i=0;i<FIRE_MAX;i++){
             if(fireAge[i]>fireSpan[i]){fireLife[i]=0;continue;}
             fireAge[i]+=dt;
             const lifeFrac=1-fireAge[i]/fireSpan[i];
             fireLife[i]=Math.max(0,lifeFrac);
             /* arrasto + subida do ar quente + tremida da chama */
             const drag=Math.exp(-dt*2.1);
             fireVel[i*3]*=drag;fireVel[i*3+2]*=drag;
             fireVel[i*3+1]=fireVel[i*3+1]*drag+dt*0.85*size.y;
             firePos[i*3]+=fireVel[i*3]*dt
               +Math.sin(voiceTime*23+i*1.7)*0.10*size.y*dt;
             firePos[i*3+1]+=fireVel[i*3+1]*dt;
             firePos[i*3+2]+=fireVel[i*3+2]*dt;
           }
           fireGeo.attributes.position.needsUpdate=true;
           fireGeo.attributes.aLife.needsUpdate=true;
           fireGeo.attributes.aSize.needsUpdate=true;
           const flicker=0.82+0.18*Math.sin(voiceTime*31)
             *Math.sin(voiceTime*17.3+1.2);
           fireGlow.material.opacity=0.55*intensity*flicker;
           fireGlow.position.copy(emitter);
           fireGlow.scale.setScalar(size.y*(0.34+0.30*intensity*flicker));
           fireLight.intensity=14*intensity*flicker;
           fireLight.position.copy(emitter);fireLight.position.z+=size.z*0.20;
         }};
       }
       const camera=new THREE.PerspectiveCamera(32,1,0.1,50);
       const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
       renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
       renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
       renderer.domElement.className='biblo3d-model';
       renderer.domElement.setAttribute('aria-label',name+', '+c.species+', em 3D');
       wrap.appendChild(renderer.domElement);
       const resize=()=>{const w=wrap.clientWidth||stage.clientWidth,h=wrap.clientHeight||stage.clientHeight;
         if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};
       resize();addEventListener('resize',resize);
       /* câmera orbital própria: arrastar gira com inércia, pinça aproxima */
       let theta=0.24,phi=1.32,dist=4.9,velT=0,lastInteract=performance.now();
       const pointers=new Map();let pinchDist=0,tap=null,voiceStart=-1e9;
       const el=renderer.domElement;el.style.touchAction='none';
       el.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
         el.setPointerCapture(e.pointerId);velT=0;lastInteract=performance.now();
         if(pointers.size===1)tap={x:e.clientX,y:e.clientY,t:performance.now()};else tap=null;
         if(pointers.size===2){const [a,b]=[...pointers.values()];pinchDist=Math.hypot(a.x-b.x,a.y-b.y);}});
       el.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;
         const prev=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
         lastInteract=performance.now();
         if(pointers.size===1){const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
           theta-=dx*0.011;phi=Math.max(0.65,Math.min(1.85,phi-dy*0.007));velT=-dx*0.011;}
         else if(pointers.size===2){const [a,b]=[...pointers.values()];
           const d=Math.hypot(a.x-b.x,a.y-b.y);
           if(pinchDist>0)dist=Math.max(3.1,Math.min(8,dist*pinchDist/d));pinchDist=d;}});
       const endPointer=e=>{pointers.delete(e.pointerId);lastInteract=performance.now();
         if(tap&&e.type==='pointerup'){
           const moved=Math.hypot(e.clientX-tap.x,e.clientY-tap.y),dt=performance.now()-tap.t;
           if(moved<12&&dt<400){playVoice(()=>{voiceStart=performance.now();});} /* toque = som da espécie */
         }
         if(pointers.size<2)pinchDist=0;tap=null;};
       el.addEventListener('pointerup',endPointer);el.addEventListener('pointercancel',endPointer);
       el.addEventListener('wheel',e=>{e.preventDefault();lastInteract=performance.now();
         dist=Math.max(3.1,Math.min(8,dist*(e.deltaY>0?1.09:0.92)));},{passive:false});
       modelActive=true;cancelAnimationFrame(raf);
       mascot.remove();loading.hidden=true;wrap.classList.add('ready');
       let last=performance.now(),animTime=0;
       const animate=now=>{
         if(!document.body.contains(overlay)){removeEventListener('resize',resize);
           renderer.dispose();return;}
         const dt=Math.min(0.05,(now-last)/1000);last=now;
         /* boca no ritmo da voz; olhos da Yumi abrem logo no toque,
            ficam abertos durante o latido e fecham suaves depois.
            A abertura usa o relógio do toque (não o passo do quadro),
            então abre inteira mesmo se o aparelho der uma engasgada. */
         const voiceT=(now-voiceStart)/1000;
         const mouthTarget=voice?voiceEnv(voice,voiceT):0;
         const rates=(voice&&voice.mouthRate)||[22,13];
         const mouthRate=mouthTarget>uniforms.uMouth.value?rates[0]:rates[1];
         uniforms.uMouth.value+=(mouthTarget-uniforms.uMouth.value)*Math.min(1,dt*mouthRate);
         /* Postura do uivo: o envelope bruto sobe rápido demais para o
            corpo, então ele passa por um filtro — a cabeça levanta
            suave no começo do som, sustenta enquanto a nota está alta
            e desce acompanhando o fade-out, sem tranco nem atraso
            sobrando depois que o áudio acaba. */
         if(voice&&voice.howlPose&&!reduced){
           const howlTarget=Math.pow(Math.min(1,Math.max(0,(mouthTarget-0.07)/0.76)),0.72);
           const howlRate=howlTarget>uniforms.uHowl.value?4.6:(mouthTarget<0.35?5.5:3.2);
           uniforms.uHowl.value+=(howlTarget-uniforms.uHowl.value)*(1-Math.exp(-dt*howlRate));
           if(uniforms.uHowl.value<0.001&&howlTarget===0)uniforms.uHowl.value=0;
         }else uniforms.uHowl.value=0;
         /* Posturas de assinatura da Mochi e da Stellaryth, pelo mesmo
            envelope do áudio. A Mochi levanta as patinhas no primeiro
            chilro, segue esfregando as patinhas durante o silêncio
            entre os dois chilros (a linha do tempo segura a postura,
            o envelope dá o pulso) e abaixa no fim. A Stellaryth abre
            as asas conforme o rugido sobe e fecha no decaimento. */
         uniforms.uVoiceTime.value=Math.max(0,Math.min(voiceT,(voice&&voice.duration)||0));
         if(voice&&voice.signature&&!reduced){
           let sigTarget=0;
           if(voice.signature==='rub'){
             const rubIn=Math.min(1,Math.max(0,voiceT/0.38));
             const rubOut=Math.min(1,Math.max(0,(voice.duration-0.06-voiceT)/0.42));
             const timeline=Math.min(rubIn*rubIn*(3-2*rubIn),
                                     rubOut*rubOut*(3-2*rubOut));
             sigTarget=timeline*(0.82+0.18*mouthTarget);
           }else{
             sigTarget=Math.pow(Math.min(1,Math.max(0,(mouthTarget-0.06)/0.80)),0.70);
           }
           const sigRate=sigTarget>uniforms.uSignature.value?5.2:4.4;
           uniforms.uSignature.value+=(sigTarget-uniforms.uSignature.value)
             *(1-Math.exp(-dt*sigRate));
           if(uniforms.uSignature.value<0.001&&sigTarget===0)uniforms.uSignature.value=0;
         }else uniforms.uSignature.value=0;
         if(fire)fire.update(dt,
           Math.min(1,uniforms.uSignature.value*(0.35+0.85*mouthTarget)),
           uniforms.uVoiceTime.value);
         if(voice&&voice.eyes){
           const openIn=Math.min(1,Math.max(0,voiceT/0.16));
           const closeOut=Math.min(1,Math.max(0,(voice.duration+0.42-voiceT)/0.30));
           uniforms.uEye.value=Math.min(openIn,closeOut);
         }else uniforms.uEye.value=0;
         if(!reduced){
           animTime+=dt;
           uniforms.uTime.value=animTime;
           /* no auge do uivo o corpo fica firme: os movimentos de
              repouso amortecem e quem manda é a postura */
           uniforms.uAmp.value=1-0.62*Math.max(uniforms.uHowl.value,
             uniforms.uSignature.value*0.85);
           /* sobe-e-desce bem sutil só para não parecer estátua no chão;
              a Stellaryth acompanha a batida das asas de leve */
           group.position.y=Math.sin(animTime*1.7)*0.018*(1-uniforms.uHowl.value)
             +(voice&&voice.signature==='wings'
               ?0.020*uniforms.uSignature.value
                 *(0.5+0.5*Math.sin(uniforms.uVoiceTime.value*7.6)):0);
           if(pointers.size===0){
             theta+=velT;velT*=0.94;                 /* inércia do arrastar */
             if(now-lastInteract>3000)theta+=dt*0.21;/* giro lento sozinho */
           }
         }
         camera.position.set(dist*Math.sin(phi)*Math.sin(theta),
           dist*Math.cos(phi)+0.12,dist*Math.sin(phi)*Math.cos(theta));
         camera.lookAt(0,0.02,0);
         renderer.render(scene,camera);
         animRaf=requestAnimationFrame(animate);
       };
       animRaf=requestAnimationFrame(animate);
     };
     startViewer().catch(fail);
   }
 }
 function bindActions(root){
   root.querySelectorAll('[data-biblo3d]').forEach(b=>b.onclick=()=>{
     const c=catalog.find(x=>x.id===+b.dataset.biblo3d)||mine.find(x=>x.id===+b.dataset.biblo3d);
     if(c&&c.photo_url)openBiblo3d(c);});
   root.querySelectorAll('[data-activate]').forEach(b=>b.onclick=async()=>{
     try{await api(`/companions/${b.dataset.activate}/activate`,{method:'POST',body:{}});render();}
     catch(err){toast(err.message);}});
   root.querySelectorAll('[data-rename]').forEach(b=>b.onclick=()=>{
     const c=mine.find(x=>x.id===+b.dataset.rename);rename(+b.dataset.rename,c?.nickname||'');});
 }
 bindActions(app);
 ['bibloSearch','bibloCategory','bibloOrigin','bibloRarity','bibloStatus','bibloSort'].forEach(id=>{
   document.getElementById(id).addEventListener(id==='bibloSearch'?'input':'change',draw);});
 document.getElementById('feedBtn').onclick=async()=>{const r=await api('/companions/feed',{method:'POST'});
  toast('Seu companheiro ganhou XP! Nível '+r.level);render();};
 draw();
 const wanted=params?.get('biblo');
 if(wanted){const c=catalog.find(x=>x.catalog_key===wanted);
   if(c&&c.photo_url)openBiblo3d(c);
   else toast('Biblo não encontrado no catálogo.');}
}
async function viewMuseum(){if(!me)return viewAuth();const {exhibits,favorites}=await api('/museum');
 app.innerHTML=`<h1>${icon('museum','icon icon-sm')} Museu Literário</h1>${subnav()}
 <p class="muted">Sua galeria pessoal: cada livro concluído vira uma peça do seu museu.</p>
 ${exhibits.length?`<div class="grid">${exhibits.map(d=>`<div class="card">${coverImg(d)}
  <h3 style="margin:.4rem 0"><a href="#/livro/${d.book_id}">${esc(d.title)}</a></h3>
  <div class="muted small">${esc(d.author)} · concluído em ${esc(d.finished_at)} ${d.rating?'· '+icon('star','icon icon-sm star-ic')+' '+d.rating:''}</div>
  ${d.emotions.length?`<p>${d.emotions.map(e=>`<span class="badge">${labelIcon(e)}${esc(cleanLabel(e))}</span>`).join(' ')}</p>`:''}
  ${d.favorite_moment?`<p class="small">${icon('sparkle','icon icon-sm')} ${esc(d.favorite_moment)}</p>`:''}</div>`).join('')}</div>`
 :`<div class="empty">Conclua leituras no Diário para inaugurar seu museu. ${icon('museum','icon icon-sm')}</div>`}
 ${favorites.length?`<h2 class="section">${icon('heart','icon icon-sm')} Sala dos favoritos</h2><div class="grid">${favorites.map(bookCard).join('')}</div>`:''}`;}
async function viewMap(){const [{pins},{books}]=await Promise.all([api('/map-pins'),api('/books')]);
 app.innerHTML=`<h1>${icon('map','icon icon-sm')} Mapa Literário</h1>${subnav()}
 <p class="muted">Lugares de livros, livrarias, bibliotecas e cenários literários marcados pela comunidade.</p>
 ${pins.map(p=>`<div class="card" style="margin-bottom:.7rem">${icon('pin','icon icon-sm')} <strong>${esc(p.place)}</strong>
  <span class="muted small">${esc(p.city)}${p.city?', ':''}${esc(p.country)} · por ${userLink(p, '@' + p.username)}</span>${pendingBadge(p)}
  ${p.book_title?`<div class="small">${icon('club','icon icon-sm')} ${esc(p.book_title)}</div>`:''}<p>${esc(p.note)}</p>
  ${me&&me.id===p.user_id?`<button class="btn small danger" data-pin-del="${p.id}">Remover</button>`:''}</div>`).join('')
  ||'<div class="empty">Nenhum lugar marcado ainda.</div>'}
 ${me?`<div class="card"><h2 style="margin-top:0">${icon('pin','icon icon-sm')} Marcar um lugar</h2><form id="pinForm">
  <div class="row"><div class="field"><label>Lugar*</label><input name="place" required placeholder="Livraria, biblioteca, cenário do livro…"></div>
  <div class="field"><label>Cidade</label><input name="city"></div>
  <div class="field"><label>País</label><input name="country" value="Brasil"></div></div>
  <div class="field"><label>Livro relacionado</label><select name="book_id"><option value="">—</option>
  ${books.map(b=>`<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div>
  <div class="field"><label>Nota</label><textarea name="note"></textarea></div>
  <button class="btn">Marcar no mapa</button></form></div>`:''}`;
 app.querySelectorAll('[data-pin-del]').forEach(b=>b.onclick=async()=>{await api('/map-pins/'+b.dataset.pinDel,{method:'DELETE'});render();});
 const f=document.getElementById('pinForm');if(f)f.onsubmit=async e=>{e.preventDefault();
  const body=Object.fromEntries(new FormData(f));body.book_id=+body.book_id||null;
  try{const r=await api('/map-pins',{method:'POST',body});toast(r.note||'Lugar marcado!');render();}catch(err){toast(err.message);}};}
async function viewPassport(){if(!me)return viewAuth();const d=await api('/passport');
 app.innerHTML=`<h1>${icon('passport','icon icon-sm')} Passaporte Literário</h1>${subnav()}
 <div class="card"><p style="font-size:1.2rem">${icon('book','icon icon-sm')} <strong>${esc(me.name)}</strong> @${esc(me.username)}</p>
 <p>${d.total_read} livros concluídos na sua jornada pelo universo literário.</p>
 <h3>Carimbos por gênero</h3>${d.genre_stamps.length?d.genre_stamps.map(g=>
  `<span class="badge gold" style="margin:.2rem">${icon('plane','icon icon-sm')} ${esc(g.genre||'Outro')} × ${g.c}</span>`).join(''):'<p class="muted">Conclua livros para colecionar carimbos.</p>'}
 <h3>Carimbos por ano</h3>${d.year_stamps.map(y=>`<span class="badge" style="margin:.2rem">${icon('calendar','icon icon-sm')} ${esc(y.y)}: ${y.c} livros</span>`).join('')||'<p class="muted">—</p>'}</div>
 <h2 class="section">${icon('trophy','icon icon-sm')} Conquistas</h2><div class="grid">${d.achievements.map(a=>`<div class="card">
  <span class="badge ${a.earned?'gold':'off'}">${a.earned?icon('trophy','icon icon-sm')+' conquistada':icon('lock','icon icon-sm')+' a conquistar'}</span>
  <h3 style="margin:.4rem 0">${esc(a.name)}</h3><p class="muted small">${esc(a.desc)}</p></div>`).join('')}</div>`;}
async function viewEncyclopedia(){const q=new URLSearchParams(location.hash.split('?')[1]||'').get('q')||'';
 const {entries}=await api('/encyclopedia'+(q?'?q='+encodeURIComponent(q):''));
 app.innerHTML=`<h1>${icon('shelf','icon icon-sm')} Enciclopédia Literária</h1>${subnav()}
 <form id="encSearch" class="row"><input name="q" placeholder="Buscar verbete, gênero, trope…" value="${esc(q)}">
 <button class="btn" style="flex:none">Buscar</button></form>
 ${entries.map(e=>`<div class="card" style="margin:.8rem 0"><span class="badge">${esc(e.kind)}</span>
  <h3 style="margin:.4rem 0">${esc(e.title)}${pendingBadge(e)}</h3><p>${linkify(e.body)}</p>
  ${e.author_name?`<p class="muted small">por ${userLink({ id: e.author_id, name: e.author_name, username: e.author_username })}</p>`:''}</div>`).join('')
  ||'<div class="empty">Nenhum verbete encontrado.</div>'}
 ${me?`<div class="row" style="align-items:flex-start;margin-top:1rem">
  <div class="card"><h2 style="margin-top:0">${icon('pen','icon icon-sm')} Novo verbete colaborativo</h2><form id="encForm">
   <div class="field"><label>Título*</label><input name="title" required></div>
   <div class="field"><label>Tipo</label><select name="kind"><option>verbete</option><option>gênero</option>
   <option>trope</option><option>autor</option><option>conceito</option></select></div>
   <div class="field"><label>Texto</label><textarea name="body"></textarea></div>
   <button class="btn">Publicar verbete</button></form></div>
  <div class="card"><h2 style="margin-top:0">${icon('inbox','icon icon-sm')} Catálogo colaborativo</h2>
   <div class="scan-entry">${scanBtnHtml()}
     <p class="muted small">Escaneie o código de barras ou digite o ISBN/ASIN por escrito.</p></div>
   <form id="isbnForm"><div class="field"><label>Importar livro por ISBN ou ASIN</label>
   <input name="isbn" placeholder="ISBN 978… (físico ou e-book)"></div>
   <div class="field"><label>ASIN (Kindle)</label>
   <input name="asin" placeholder="B0… ou link da Amazon"></div>
   <div class="field"><label>Formato</label>${formatSelectHtml()}</div>
   <p class="muted small">Com ASIN, entra como e-book e a capa original vem da Amazon. Só ISBN: dados e capa da Open Library.</p>
   <button class="btn secondary">Importar</button></form>
   <form id="reqForm" style="margin-top:1rem"><div class="field"><label>Solicitar inclusão/correção no catálogo</label>
   <input name="title" placeholder="Título do livro" required></div>
   <div class="field"><input name="details" placeholder="Detalhes (autor, edição, correção…)"></div>
   <button class="btn secondary">Enviar solicitação</button></form>
   <div id="myRequests"></div></div></div>`:''}`;
 document.getElementById('encSearch').onsubmit=e=>{e.preventDefault();
  location.hash='#/enciclopedia?q='+encodeURIComponent(e.target.q.value);};
 const ef=document.getElementById('encForm');if(ef)ef.onsubmit=async e=>{e.preventDefault();
  try{const r=await api('/encyclopedia',{method:'POST',body:Object.fromEntries(new FormData(ef))});toast(r.note||'Verbete publicado!');render();}
  catch(err){toast(err.message);}};
 const isf=document.getElementById('isbnForm');if(isf)isf.onsubmit=async e=>{e.preventDefault();
  const btn=isf.querySelector('button');if(btn?.disabled)return;if(btn)btn.disabled=true;
  try{const r=await api('/catalog/import-isbn',{method:'POST',body:Object.fromEntries(new FormData(isf))});
   if(r.pending&&!r.book){toast(r.note||'Livro enviado para aprovação.');render();}
   else{toast(r.note||(r.already?'Esse livro já está no catálogo.':'Livro importado!'));
    maybeShowTermReview(r,()=>{location.hash='#/livro/'+r.book.id;});}}
  catch(err){toast(err.message);if(btn)btn.disabled=false;}};
 const rf=document.getElementById('reqForm');if(rf)rf.onsubmit=async e=>{e.preventDefault();
  try{const r=await api('/catalog/requests',{method:'POST',body:Object.fromEntries(new FormData(rf))});
   toast(r.note||'Solicitação aprovada e incluída.');render();}catch(err){toast(err.message);}};
 if(me){const {requests}=await api('/catalog/requests');
  const box=document.getElementById('myRequests');
  if(box&&requests.length)box.innerHTML='<h3>Minhas solicitações</h3>'+requests.map(r=>
   `<p class="small">${esc(r.title)} — <span class="badge">${esc(r.status)}</span></p>`).join('');}}
/* ---------- galeria literária e de fãs integrada (v76) ----------
   Grade sem o nome de quem publicou: título do livro, autor (com
   selos quando o autor tem perfil), créditos do ilustrador.
   Clicar amplia com sinopse, tropes, gênero e link do livro. */
const galleryRegistry = new Map();
function registerGalleryItems(items) {
  for (const g of items || []) galleryRegistry.set(Number(g.id), g);
}
const galleryCreditHtml = g =>
  `${icon('pen','icon icon-sm')} Ilustração: <strong>${esc(g.credit || 'créditos não informados')}</strong>`;
const galleryBookLineHtml = g => g.book
  ? `<span class="name-with-badges">${icon('club','icon icon-sm')} <strong>${esc(g.book.title)}</strong></span>
     <span class="muted">de ${esc(g.book.author)}</span>${profileBadgesHtml(g.book.author_badges)}`
  : `<span class="muted">${icon('club','icon icon-sm')} Ilustração sem livro vinculado</span>`;
const galleryStatusHtml = g => g.status === 'pendente' ? pendingBadge(g)
  : g.status && g.status !== 'aprovada'
    ? ` <span class="badge gold">${esc(g.status)}</span>` : '';
function galleryThumbHtml(g) {
  return `<figure class="fan-gallery-item">
    <button type="button" class="gallery-open-btn" data-gallery-open="${g.id}"
      aria-label="Ampliar ilustração ${esc(g.title)}${g.book ? ' do livro ' + esc(g.book.title) : ''}">
      ${g.image_url
        ? `<img src="${esc(g.image_url)}" alt="${esc(g.title)}" loading="lazy" onerror="this.onerror=null;this.src='/logo.png'">`
        : `<span class="gallery-placeholder">${icon('palette','icon')}</span>`}
    </button>
    <figcaption class="small"><strong>${esc(g.title)}</strong>${galleryStatusHtml(g)}<br>
      <span class="muted">${galleryCreditHtml(g)}</span></figcaption>
  </figure>`;
}
function galleryCardHtml(g) {
  return `<article class="card gallery-card">
    <button type="button" class="gallery-open-btn gallery-card-img" data-gallery-open="${g.id}"
      aria-label="Ampliar ilustração ${esc(g.title)}${g.book ? ' do livro ' + esc(g.book.title) : ''}">
      ${g.image_url
        ? `<img src="${esc(g.image_url)}" alt="${esc(g.title)}" loading="lazy" onerror="this.onerror=null;this.src='/logo.png'">`
        : `<span class="gallery-placeholder">${icon('palette','icon')}</span>`}
    </button>
    <h3 class="gallery-card-title"><button type="button" class="gallery-title-btn"
      data-gallery-open="${g.id}">${esc(g.title)}</button>${galleryStatusHtml(g)}</h3>
    <p class="small gallery-book-line">${galleryBookLineHtml(g)}</p>
    <p class="muted small">${galleryCreditHtml(g)}</p>
    ${g.description ? `<p class="small">${esc(g.description)}</p>` : ''}
    ${me && me.is_admin && g.status === 'pendente' ? `<div class="actions">
      <button type="button" class="btn small" data-mod="${g.id}:aprovada">Aprovar</button>
      <button type="button" class="btn small danger" data-mod="${g.id}:recusada">Recusar</button></div>` : ''}
  </article>`;
}
let galleryReturnFocus = null;
function closeGalleryItem() {
  document.getElementById('galleryOverlay')?.remove();
  document.removeEventListener('keydown', galleryKeysHandler, true);
  galleryReturnFocus?.focus?.();
  galleryReturnFocus = null;
}
function galleryKeysHandler(e) {
  if (e.key === 'Escape') { e.preventDefault(); closeGalleryItem(); }
  if (e.key === 'Tab') {
    const box = document.getElementById('galleryOverlay');
    const focusables = box ? [...box.querySelectorAll('button, a[href]')] : [];
    if (!focusables.length) return;
    const first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
}
function openGalleryItem(g, trigger) {
  if (!g) return;
  closeGalleryItem();
  galleryReturnFocus = trigger || document.activeElement;
  const b = g.book;
  const meta = b ? [b.genre, b.year || '', b.pages ? b.pages + ' páginas' : '',
    b.age_rating ? 'Classificação: ' + b.age_rating : ''].filter(Boolean).join(' · ') : '';
  const overlay = document.createElement('div');
  overlay.id = 'galleryOverlay';
  overlay.className = 'gallery-overlay';
  overlay.innerHTML = `<div class="card gallery-lightbox" role="dialog" aria-modal="true"
      aria-label="Ilustração ${esc(g.title)}">
    <button type="button" class="icon-btn gallery-close" data-gallery-close
      aria-label="Fechar visualização ampliada">${icon('x')}</button>
    <div class="gallery-lightbox-media">
      ${g.image_url
        ? `<img src="${esc(g.image_url)}" alt="${esc(g.title)}" onerror="this.onerror=null;this.src='/logo.png'">`
        : `<div class="gallery-placeholder">${icon('palette','icon')}</div>`}
    </div>
    <div class="gallery-lightbox-info">
      <h2>${esc(g.title)}${galleryStatusHtml(g)}</h2>
      <p class="gallery-book-line">${galleryBookLineHtml(g)}</p>
      <p class="muted">${galleryCreditHtml(g)}</p>
      ${g.description ? `<p>${esc(g.description)}</p>` : ''}
      ${b ? `${meta ? `<p class="muted small">${esc(meta)}</p>` : ''}
        ${(b.tropes || []).length ? `<div class="book-terms"><strong>${icon('heart','icon icon-sm')} Tropes:</strong>
          <span class="term-chip-row">${b.tropes.map(t =>
            `<a class="term-chip term-chip-link" href="${termHref(t)}" data-gallery-close>${esc(t.name)}</a>`).join('')}</span></div>` : ''}
        <p>${esc(b.synopsis || 'Sem sinopse cadastrada.')}</p>
        <div class="actions"><a class="btn small" href="#/livro/${b.id}" data-gallery-close>
          ${icon('book','icon icon-sm')} Ver a página do livro</a></div>`
        : '<p class="muted small">Esta ilustração antiga não está vinculada a um livro do catálogo.</p>'}
    </div>
  </div>`;
  document.body.appendChild(overlay);
  overlay.addEventListener('click', e => {
    if (e.target === overlay || e.target.closest('[data-gallery-close]')) closeGalleryItem();
  });
  document.addEventListener('keydown', galleryKeysHandler, true);
  overlay.querySelector('[data-gallery-close]')?.focus();
}
/* Delegação no documento: grade da galeria e miniaturas da página
   do livro abrem a mesma ampliação, mesmo após re-renderizar. */
document.addEventListener('click', e => {
  const btn = e.target.closest('[data-gallery-open]');
  if (!btn || e.target.closest('[data-profile-badge]')) return;
  openGalleryItem(galleryRegistry.get(Number(btn.dataset.galleryOpen)), btn);
});
async function viewGallery() {
  const [{ items }, { books }] = await Promise.all([api('/gallery'), api('/books')]);
  registerGalleryItems(items);
  app.innerHTML = `<h1>${icon('palette','icon icon-sm')} Galeria Literária e de Fãs</h1>${subnav()}
  <p class="muted">Ilustrações dos leitores vinculadas aos livros do catálogo — a mesma
    ilustração aparece aqui e na seção “Ilustrações de fãs” da página do livro.
    Toque numa ilustração para ampliar e ver as informações do livro.</p>
  ${items.length ? `<div class="grid gallery-grid">${items.map(galleryCardHtml).join('')}</div>`
    : `<div class="empty">A galeria está vazia. Envie sua ilustração! ${icon('palette','icon icon-sm')}</div>`}
  ${me ? `<div class="card" style="margin-top:1rem"><h2 style="margin-top:0">${icon('image','icon icon-sm')} Enviar ilustração</h2>
   <form id="galForm">
    <div class="row"><div class="field"><label>Título da ilustração*</label>
      <input name="title" required maxlength="160"></div>
    <div class="field"><label>Créditos do ilustrador/artista*</label>
      <input name="credit" required maxlength="160" placeholder="Nome ou @ de quem fez a arte"></div></div>
    <div class="field"><label>Livro do catálogo*</label>
      <input id="galBookSearch" type="search" placeholder="Buscar livro pelo título ou autor…"
        aria-label="Buscar livro para vincular">
      <select name="book_id" id="galBookSelect" required>
        <option value="">— selecione o livro —</option>
        ${books.map(b => `<option value="${b.id}">${esc(b.title)} — ${esc(b.author)}</option>`).join('')}
      </select>
      <p class="muted small">A ilustração aprovada aparece na galeria e na página desse livro, sem cadastrar duas vezes.</p></div>
    <div class="field"><label>URL da imagem</label>
      <input name="image_url" type="url" placeholder="https://…"></div>
    <div class="field"><label>Descrição</label><textarea name="description" maxlength="2000"></textarea></div>
    <button class="btn" id="galSubmit">Enviar para análise</button>
    <p class="muted small">Toda ilustração passa pela análise da equipe antes de aparecer publicamente.
      Na galeria aparecem o livro, o autor e os créditos do ilustrador — não o nome de quem enviou.</p>
   </form></div>` : '<p class="muted">Entre na sua conta para enviar uma ilustração.</p>'}`;
  app.querySelectorAll('[data-mod]').forEach(btn => btn.onclick = async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    const [id, status] = btn.dataset.mod.split(':');
    try { await api(`/gallery/${id}/moderate`, { method: 'POST', body: { status } }); render(); }
    catch (err) { toast(err.message); btn.disabled = false; } });
  const search = document.getElementById('galBookSearch');
  const select = document.getElementById('galBookSelect');
  if (search && select) search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    for (const opt of select.options)
      opt.hidden = !!opt.value && q !== '' && !opt.textContent.toLowerCase().includes(q)
        && opt.value !== select.value;
  };
  const f = document.getElementById('galForm');
  if (f) f.onsubmit = async e => {
    e.preventDefault();
    const submitBtn = document.getElementById('galSubmit');
    if (submitBtn?.disabled) return;
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Enviando…'; }
    const body = Object.fromEntries(new FormData(f));
    body.book_id = +body.book_id || null;
    try {
      const r = await api('/gallery', { method: 'POST', body });
      toast(r.note || 'Ilustração enviada!');
      render();
    } catch (err) {
      toast(err.message);
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Enviar para análise'; }
    } };
}
async function viewHighlights(){const [{highlights},{books}]=await Promise.all([api('/highlights'),api('/books')]);
 const canPost=me&&(['autor','editora','influenciador'].includes(me.role)||me.is_admin);
 app.innerHTML=`<h1>${icon('megaphone','icon icon-sm')} Central de Divulgação e Destaques</h1>${subnav()}
 ${highlights.map(h=>`<div class="card" style="margin-bottom:.8rem">
  <span class="badge gold">${icon('megaphone','icon icon-sm')} Patrocinado</span> <strong>${esc(h.title)}</strong>${pendingBadge(h)}
  <span class="muted small">por <span class="name-with-badges">${userLink(h)}${profileBadgesHtml(h)}</span> @${esc(h.username)}</span>
  ${h.book_title?`<div class="small">${icon('club','icon icon-sm')} ${esc(h.book_title)}</div>`:''}<p>${esc(h.description)}</p>
  ${h.link?`<a class="btn small secondary" href="${esc(h.link)}" target="_blank" rel="noopener noreferrer sponsored">Abrir ↗</a>`:''}
  </div>`).join('')||'<div class="empty">Nenhum destaque ativo.</div>'}
 ${canPost?`<div class="card"><h2 style="margin-top:0">Criar destaque patrocinado</h2><form id="hlForm">
  <div class="field"><label>Título*</label><input name="title" required></div>
  <div class="field"><label>Livro</label><select name="book_id"><option value="">—</option>
  ${books.map(b=>`<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div>
  <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
  <div class="field"><label>Link</label><input name="link" placeholder="https://…"></div>
  <button class="btn">Publicar destaque</button>
  <p class="muted small">Destaques são sempre identificados como patrocinados (transparência). Cobrança de campanhas: estrutura interna, sem pagamento externo por enquanto.</p>
  </form></div>`:'<p class="muted small">Autores, editoras e influenciadores podem criar destaques patrocinados identificados.</p>'}`;
 const f=document.getElementById('hlForm');if(f)f.onsubmit=async e=>{e.preventDefault();
  const body=Object.fromEntries(new FormData(f));body.book_id=+body.book_id||null;
  try{const r=await api('/highlights',{method:'POST',body});toast(r.note||'Destaque publicado!');render();}
  catch(err){toast(err.message);}};}
async function viewRetrospective(){if(!me)return viewAuth();
 const year=new URLSearchParams(location.hash.split('?')[1]||'').get('year')||new Date().getFullYear();
 const [d,{moods}]=await Promise.all([api('/retrospective?year='+year),api('/moods')]);
 const maxM=Math.max(1,...Object.values(d.by_month));
 app.innerHTML=`<h1>${icon('sparkle','icon icon-sm')} Retrospectiva Literária ${esc(String(d.year))}</h1>${subnav()}
 <form id="yearForm" class="row"><input name="year" type="number" value="${esc(String(d.year))}" style="flex:none;width:130px">
 <button class="btn secondary" style="flex:none">Ver ano</button></form>
 <div class="grid" style="margin-top:1rem">
  <div class="card"><h3>${icon('shelf','icon icon-sm')} Livros concluídos</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.books.length}</p></div>
  <div class="card"><h3>${icon('page','icon icon-sm')} Páginas</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.pages}</p></div>
  <div class="card"><h3>${icon('star','icon icon-sm')} Nota média</h3><p style="font-size:1.8rem;margin:.2rem 0">${d.avg_rating||'—'}</p></div>
  ${d.best?`<div class="card"><h3>${icon('trophy','icon icon-sm')} Melhor leitura</h3><p><strong>${esc(d.best.title)}</strong> ${icon('star','icon icon-sm')} ${d.best.rating}</p></div>`:''}
 </div>
 <h2 class="section">${icon('calendar','icon icon-sm')} Leituras por mês</h2><div class="card">
 ${Array.from({length:12},(_,i)=>{const m=String(i+1).padStart(2,'0');const c=d.by_month[m]||0;
  return `<div class="row" style="align-items:center;margin-bottom:.4rem"><div style="flex:none;width:90px">${['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][i]}</div>
  <div class="progress"><div style="width:${Math.round(c/maxM*100)}%"></div></div><div style="flex:none">${c}</div></div>`;}).join('')}</div>
 ${d.genres.length?`<h2 class="section">${icon('masks','icon icon-sm')} Gêneros do ano</h2><p>${d.genres.map(g=>`<span class="badge" style="margin:.2rem">${esc(g.name)} × ${g.count}</span>`).join('')}</p>`:''}
 ${d.emotions.length?`<h2 class="section">${icon('thought','icon icon-sm')} Emoções do ano</h2><p>${d.emotions.map(e=>`<span class="badge gold" style="margin:.2rem">${labelIcon(e.name)}${esc(cleanLabel(e.name))} × ${e.count}</span>`).join('')}</p>`:''}
 ${d.books.length?`<h2 class="section">${icon('club','icon icon-sm')} Livros do ano</h2><div class="grid">${d.books.map(b=>`<div class="card">${coverImg(b)}
  <h3 style="margin:.4rem 0"><a href="#/livro/${b.book_id}">${esc(b.title)}</a></h3>
  <div class="muted small">${esc(b.author)} ${b.rating?'· '+icon('star','icon icon-sm star-ic')+' '+b.rating:''}</div></div>`).join('')}</div>`:''}
 <h2 class="section">${icon('arc','icon icon-sm')} Humor de leitura</h2><div class="card">
  <div class="chips">${MOODS.map(([ic, m])=>`<button class="chip" data-mood="${esc(m)}">${icon(ic, 'icon icon-sm')} ${esc(m)}</button>`).join('')}</div>
  ${moods.length?moods.slice(0,10).map(m=>`<p class="small">${esc(m.mood)} <span class="muted">${esc((m.created_at||'').slice(0,16))}</span></p>`).join(''):'<p class="muted small">Registre seu humor de leitura de hoje.</p>'}
 </div>`;
 document.getElementById('yearForm').onsubmit=e=>{e.preventDefault();location.hash='#/retrospectiva?year='+e.target.year.value;};
 app.querySelectorAll('[data-mood]').forEach(b=>b.onclick=async()=>{
  await api('/moods',{method:'POST',body:{mood:b.dataset.mood}});toast('Humor registrado!');render();});}
async function viewCalendar(){if(!me)return viewAuth();const {events}=await api('/calendar');
 app.innerHTML=`<h1>${icon('calendar','icon icon-sm')} Calendário de Atividades Literárias</h1>${subnav()}
 ${events.length?events.map(e=>`<div class="card" style="margin-bottom:.5rem">
  <span class="badge">${esc(e.date)}</span> <span class="badge gold">${esc(e.kind)}</span> ${esc(e.title)}</div>`).join('')
 :`<div class="empty">Sem atividades ainda. Leia, publique e registre seu humor! ${icon('heart','icon icon-sm')}</div>`}`;}
async function viewSaved(){if(!me)return viewAuth();const {posts,books}=await api('/saved');
 app.innerHTML=`<h1>${icon('bookmark','icon icon-sm')} Itens Salvos</h1>${subnav()}
 <h2 class="section">${icon('shelf','icon icon-sm')} Livros salvos</h2>${books.length?`<div class="grid">${books.map(bookCard).join('')}</div>`:'<p class="muted">Nenhum livro salvo.</p>'}
 <h2 class="section">${icon('message','icon icon-sm')} Publicações salvas</h2>${posts.length?posts.map(postCard).join(''):'<p class="muted">Nenhuma publicação salva.</p>'}`;
 bindPosts();}
async function viewOpportunities(){const {opportunities}=await api('/opportunities');
 app.innerHTML=`<h1>${icon('briefcase','icon icon-sm')} Oportunidades Literárias</h1>${subnav()}
 <p class="muted">Parcerias, leituras beta, vagas, editais e chamadas do mundo literário.</p>
 ${opportunities.map(o=>`<div class="card" style="margin-bottom:.8rem"><span class="badge">${esc(o.kind)}</span>
  <strong>${esc(o.title)}</strong>${pendingBadge(o)} <span class="muted small">por <span class="name-with-badges">${userLink(o, '@' + o.username)}${profileBadgesHtml(o)}</span>${o.deadline?' · até '+esc(o.deadline):''}</span>
  <p>${esc(o.description)}</p>${o.link?`<a class="btn small secondary" href="${esc(o.link)}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>`:''}</div>`).join('')
  ||'<div class="empty">Nenhuma oportunidade no momento.</div>'}
 ${me?`<div class="card"><h2 style="margin-top:0">${icon('megaphone','icon icon-sm')} Publicar oportunidade</h2><form id="oppForm">
  <div class="row"><div class="field"><label>Título*</label><input name="title" required></div>
  <div class="field"><label>Tipo</label><select name="kind"><option>oportunidade</option><option>parceria</option>
  <option>leitura beta</option><option>vaga</option><option>edital</option><option>evento</option></select></div>
  <div class="field"><label>Prazo</label><input name="deadline" type="date"></div></div>
  <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
  <div class="field"><label>Link</label><input name="link" placeholder="https://…"></div>
  <button class="btn">Publicar</button></form></div>`:''}`;
 const f=document.getElementById('oppForm');if(f)f.onsubmit=async e=>{e.preventDefault();
  try{const r=await api('/opportunities',{method:'POST',body:Object.fromEntries(new FormData(f))});toast(r.note||'Oportunidade publicada!');render();}
  catch(err){toast(err.message);}};}
async function viewMaterials(){const [{materials},{books}]=await Promise.all([api('/materials'),api('/books')]);
 const canPost=me&&(['autor','editora','influenciador'].includes(me.role)||me.is_admin);
 app.innerHTML=`<h1>${icon('gift','icon icon-sm')} Biblioteca de Materiais Extras</h1>${subnav()}
 ${materials.map(m=>`<div class="card" style="margin-bottom:.8rem"><span class="badge">${esc(m.kind)}</span>
  <strong>${esc(m.title)}</strong>${pendingBadge(m)} <span class="muted small">por <span class="name-with-badges">${userLink(m)}${profileBadgesHtml(m)}</span>${m.book_title?' · '+icon('club','icon icon-sm')+' '+esc(m.book_title):''}</span>
  <p>${esc(m.description)}</p>${m.url?`<a class="btn small secondary" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Acessar material ↗</a>`:''}</div>`).join('')
  ||'<div class="empty">Nenhum material extra ainda.</div>'}
 ${canPost?`<div class="card"><h2 style="margin-top:0">Adicionar material</h2><form id="matForm">
  <div class="row"><div class="field"><label>Título*</label><input name="title" required></div>
  <div class="field"><label>Tipo</label><select name="kind"><option>material</option><option>capítulo extra</option>
  <option>playlist</option><option>mapa</option><option>ilustração</option><option>guia de leitura</option></select></div></div>
  <div class="field"><label>Livro</label><select name="book_id"><option value="">—</option>
  ${books.map(b=>`<option value="${b.id}">${esc(b.title)}</option>`).join('')}</select></div>
  <div class="field"><label>URL</label><input name="url" placeholder="https://…"></div>
  <div class="field"><label>Descrição</label><textarea name="description"></textarea></div>
  <button class="btn">Publicar material</button></form></div>`
 :'<p class="muted small">Autores e editoras publicam materiais extras aqui.</p>'}`;
 const f=document.getElementById('matForm');if(f)f.onsubmit=async e=>{e.preventDefault();
  const body=Object.fromEntries(new FormData(f));body.book_id=+body.book_id||null;
  try{const r=await api('/materials',{method:'POST',body});toast(r.note||'Material publicado!');render();}
  catch(err){toast(err.message);}};}
async function viewSupport(params){let tickets=[];const annFocus=params?.get('comunicado')||'';
 if(me){try{tickets=(await api('/support')).tickets;}catch{}}
 const {announcements}=await api('/announcements').catch(()=>({announcements:[]}));
 app.innerHTML=`<h1>${icon('lifebuoy','icon icon-sm')} Central de Suporte</h1>${subnav()}
 ${announcements.length?`<h2 class="section">${icon('speaker','icon icon-sm')} Comunicados oficiais</h2>${announcements.map(a=>
  `<div class="card${String(a.id)===annFocus?' announcement-highlight':''}" id="comunicado-${a.id}" style="margin-bottom:.7rem"><strong>${esc(a.title)}</strong>
  <span class="muted small">${esc((a.created_at||'').slice(0,10))}</span><p>${esc(a.body)}</p></div>`).join('')}`:''}
 <div class="card"><h2 style="margin-top:0">Falar com a equipe</h2><form id="supForm">
  <div class="field"><label>Assunto*</label><input name="subject" required></div>
  <div class="field"><label>Mensagem*</label><textarea name="message" required></textarea></div>
  <button class="btn">Enviar</button>
  <p class="muted small">E-mails oficiais e redes sociais do Biblibooks serão divulgados aqui quando forem criados (estrutura interna por enquanto).</p>
 </form></div>
 ${tickets.length?`<h2 class="section">Meus chamados</h2>${tickets.map(t=>`<div class="card" style="margin-bottom:.7rem">
  <strong>${esc(t.subject)}</strong> <span class="badge">${esc(t.status)}</span>
  <p>${esc(t.message)}</p>${t.reply?`<p><strong>Resposta da equipe:</strong> ${esc(t.reply)}</p>`:''}
  ${me&&me.is_admin?`<form data-sup-reply="${t.id}" class="row"><input name="reply" placeholder="Responder…">
   <button class="btn small" style="flex:none">Responder</button></form>`:''}</div>`).join('')}`:''}`;
 if(annFocus)setTimeout(()=>document.getElementById('comunicado-'+annFocus)?.scrollIntoView({behavior:'smooth',block:'center'}),80);
 document.getElementById('supForm').onsubmit=async e=>{e.preventDefault();
  try{await api('/support',{method:'POST',body:Object.fromEntries(new FormData(e.target))});
   toast('Chamado enviado!');render();}catch(err){toast(err.message);}};
 app.querySelectorAll('[data-sup-reply]').forEach(f=>f.onsubmit=async e=>{e.preventDefault();
  await api('/support/'+f.dataset.supReply,{method:'PUT',body:{reply:f.reply.value,status:'respondido'}});render();});}

/* ---------- rolagem estável (v85) ----------
   Bug relatado: "ao rolar a tela para baixo, ela sobe sozinha".
   Causa: render() terminava com window.scrollTo(0, 0) em TODA
   renderização e o CSS tem scroll-behavior:smooth — qualquer ação
   que re-renderiza a mesma tela (curtir, comentar, seguir, aprovar,
   votar…) ou a reconexão ('online' após abrir offline) fazia a
   página deslizar sozinha até o topo.
   Correção: re-renderizar a MESMA tela preserva e restaura a posição;
   só trocar de tela de verdade volta ao topo, e de forma instantânea
   (sem deslizar). Se a pessoa rolar com o dedo durante a
   re-renderização, a posição dela vence — nada puxa de volta. */
let lastRenderedPath = null;
let userScrolledAt = 0;
for (const ev of ['touchmove', 'wheel'])
  window.addEventListener(ev, () => { userScrolledAt = performance.now(); },
    { passive: true });
window.addEventListener('keydown', e => {
  if (['PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp', ' ']
    .includes(e.key)) userScrolledAt = performance.now();
});
try { history.scrollRestoration = 'manual'; } catch {}
function scrollWindowInstant(y) {
  /* behavior:'instant' vence o scroll-behavior:smooth do CSS; o
     estilo inline fica até o próximo quadro porque o navegador só
     lê o comportamento da rolagem no frame seguinte — restaurar na
     hora fazia a página deslizar até o topo do mesmo jeito. */
  const root = document.documentElement;
  const prev = root.style.scrollBehavior;
  root.style.scrollBehavior = 'auto';
  try { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); }
  catch { window.scrollTo(0, y); }
  requestAnimationFrame(() =>
    requestAnimationFrame(() => { root.style.scrollBehavior = prev; }));
}

async function render() {
  stopAdminOnlinePolling();
  stopChatPolling();
  stopClubPolling();
  nav(); paintBadges();
  if (me && !me.offline) startNotifPolling();
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(query || '');
  const sameScreen = lastRenderedPath !== null && path === lastRenderedPath;
  const keepY = window.scrollY;
  const renderStartedAt = performance.now();
  const seg = path.split('/').filter(Boolean);
  try {
    if (!seg.length || seg[0] === 'inicio') await viewHome();
    else if (seg[0] === 'explorar') await viewExplore(params);
    else if (seg[0] === 'tropes') await viewTermsIndex();
    else if (seg[0] === 'trope') await viewTermPage('trope', decodeURIComponent(seg[1] || ''), params);
    else if (seg[0] === 'gatilho') await viewTermPage('gatilho', decodeURIComponent(seg[1] || ''), params);
    else if (seg[0] === 'descobrir') await viewDiscover(params);
    else if (seg[0] === 'livro') await viewBook(seg[1]);
    else if (seg[0] === 'biblioteca') await viewLibrary();
    else if (seg[0] === 'diario') await viewDiary(params);
    else if (seg[0] === 'comunidade') await viewCommunity();
    else if (seg[0] === 'clubes' && seg[1]) await viewClubDetail(seg[1], params);
    else if (seg[0] === 'clubes') await viewClubs();
    else if (seg[0] === 'radar') await viewRadar();
    else if (seg[0] === 'universo') await viewUniverso();
    else if (seg[0] === 'perfil' && (seg[2] === 'seguidores' || seg[2] === 'seguindo')) await viewFollowList(seg[1], seg[2]);
    else if (seg[0] === 'perfil') await viewProfile(seg[1]);
    else if (seg[0] === 'configuracoes') await viewSettings(params);
    else if (seg[0] === 'escritorio') await viewWorkspace();
    else if (seg[0] === 'notificacoes') await viewNotifications();
    else if (seg[0] === 'admin') await viewAdmin();
    else if (seg[0] === 'busca') await viewSearch(decodeURIComponent(seg.slice(1).join('/') || ''));
    else if (seg[0] === 'institucional') viewInstitutional();
    else if (seg[0] === 'mensagens') await viewMessages(seg[1]);
    else if (seg[0] === 'salas') await viewRooms();
    else if (seg[0] === 'match') await viewMatch();
    else if (seg[0] === 'premios') await viewPolls();
    else if (seg[0] === 'amigo') await viewCompanion(params);
    else if (seg[0] === 'museu') await viewMuseum();
    else if (seg[0] === 'mapa') await viewMap();
    else if (seg[0] === 'passaporte') await viewPassport();
    else if (seg[0] === 'enciclopedia') await viewEncyclopedia();
    else if (seg[0] === 'galeria') await viewGallery();
    else if (seg[0] === 'destaques') await viewHighlights();
    else if (seg[0] === 'retrospectiva') await viewRetrospective();
    else if (seg[0] === 'calendario') await viewCalendar();
    else if (seg[0] === 'salvos') await viewSaved();
    else if (seg[0] === 'oportunidades') await viewOpportunities();
    else if (seg[0] === 'suporte') await viewSupport(params);
    else if (seg[0] === 'materiais') await viewMaterials();
    else if (seg[0] === 'entrar') viewAuth();
    else if (seg[0] === 'esqueci-senha') viewForgotPassword();
    else if (seg[0] === 'redefinir-senha') await viewResetPassword(params);
    else await viewHome();
  } catch (e) {
    app.innerHTML = (e.network || !navigator.onLine)
      ? `<div class="empty"><img class="logo-img empty-logo" alt="">
          <p><strong>Você está sem conexão.</strong></p>
          <p>Esta parte do Biblibooks precisa de internet, mas seus livros baixados continuam disponíveis.</p>
          <p><a class="btn small" href="#/inicio">${icon('play','icon icon-sm')} Ir para meus livros baixados</a>
          <button type="button" class="btn small secondary" onclick="location.reload()">Tentar de novo</button></p></div>`
      : `<div class="empty">${icon('face-anxious','icon icon-sm')} ${esc(e.message)}</div>`;
  }
  nav(); paintBadges();
  lastRenderedPath = path;
  if (sameScreen) {
    /* Mesma tela: a pessoa fica onde estava. Restaura já e de novo no
       próximo quadro (conteúdo/imagens assentando), a menos que ela
       mesma tenha rolado durante a re-renderização. Âncoras próprias
       da tela (comunicado destacado, item de moderação, foto em
       Configurações) rodam depois e continuam levando ao item. */
    const restore = () => {
      if (userScrolledAt > renderStartedAt) return;
      if (Math.abs(window.scrollY - keepY) > 1) scrollWindowInstant(keepY);
    };
    restore();
    requestAnimationFrame(() => requestAnimationFrame(restore));
  } else {
    scrollWindowInstant(0);
  }
  showBirthdateGate();
}

/* ---------- mensagem animada de Natal 2026 (v80) ----------
   Arte aprovada pelo Kauan: Yumi de gorro e cachecol sobre um livro
   gigante na biblioteca natalina. Aparece uma única vez por pessoa
   ao abrir o site em 24 e 25/12/2026 (data de São Paulo); fechar
   guarda no aparelho e, logado, também nas prefs da conta.
   ?natal=1 força a prévia para o Kauan conferir a qualquer momento. */
const NATAL_KEY = 'bb-natal-2026-visto';
function natalPreviewForced() {
  try {
    if (new URLSearchParams(location.search).get('natal') === '1') return true;
    const q = location.hash.split('?')[1] || '';
    return new URLSearchParams(q).get('natal') === '1';
  } catch { return false; }
}
function natalIsChristmas(now = new Date()) {
  try {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now).map(p => [p.type, p.value]));
    return parts.year === '2026' && parts.month === '12'
      && (parts.day === '24' || parts.day === '25');
  } catch {
    return now.getFullYear() === 2026 && now.getMonth() === 11
      && (now.getDate() === 24 || now.getDate() === 25);
  }
}
function natalAlreadySeen() {
  try { if (localStorage.getItem(NATAL_KEY)) return true; } catch {}
  if (me && myPrefs().natal2026Seen) return true;
  try {
    const snap = lastUserSnapshot();
    if (snap && JSON.parse(snap.prefs || '{}').natal2026Seen) return true;
  } catch {}
  return false;
}
function maybeShowNatal() {
  if (document.getElementById('natalOverlay')) return;
  const forced = natalPreviewForced();
  if (!forced && (!natalIsChristmas() || natalAlreadySeen())) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const overlay = document.createElement('div');
  overlay.id = 'natalOverlay';
  overlay.className = 'natal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'natalTitle');
  let snow = '', sparkles = '';
  if (!reduced) {
    for (let i = 0; i < 70; i++) {
      const size = (2 + Math.random() * 4).toFixed(1);
      snow += `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${size}px;height:${size}px;animation-duration:${(4.5 + Math.random() * 5).toFixed(1)}s;animation-delay:${(-Math.random() * 7).toFixed(1)}s;opacity:${(0.35 + Math.random() * 0.6).toFixed(2)}"></i>`;
    }
    const cores = ['#ffd76e', '#ff5a5a', '#78ffaa', '#8cc8ff'];
    for (let i = 0; i < 34; i++) {
      sparkles += `<i style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 68).toFixed(1)}%;color:${cores[i % 4]};animation-delay:${(-Math.random() * 2).toFixed(1)}s">✦</i>`;
    }
  }
  overlay.innerHTML = `
    <div class="natal-card">
      <img class="natal-art" src="/natal-2026.webp?v=81" alt="Yumi, a raposinha do Biblibooks, de gorro de Papai Noel e cachecol, sentada sobre um livro gigante numa biblioteca decorada para o Natal">
      <div class="natal-shade" aria-hidden="true"></div>
      <div class="natal-snow" aria-hidden="true">${snow}</div>
      <div class="natal-sparkles" aria-hidden="true">${sparkles}</div>
      <button type="button" class="natal-close" id="natalClose" aria-label="Fechar mensagem de Natal">×</button>
      <div class="natal-text">
        <h1 id="natalTitle">Feliz Natal, Raposas!</h1>
        <p>Obrigado por fazerem parte do Biblibooks desde o começo. Boas histórias, boas leituras e gente boa por perto.</p>
        <button type="button" class="natal-btn" id="natalGo">Começar a ler</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  document.body.classList.add('natal-open');
  const previouslyFocused = document.activeElement;
  const close = () => {
    try { localStorage.setItem(NATAL_KEY, '1'); } catch {}
    if (me && !myPrefs().natal2026Seen) {
      me.prefs = JSON.stringify({ ...myPrefs(), natal2026Seen: true });
      api('/me/prefs', { method: 'PUT', body: { natal2026Seen: true } }).catch(() => {});
    }
    overlay.classList.add('natal-leaving');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => {
      overlay.remove();
      document.body.classList.remove('natal-open');
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus({ preventScroll: true });
    }, reduced ? 0 : 420);
  };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  overlay.querySelector('#natalGo').addEventListener('click', close);
  overlay.querySelector('#natalClose').addEventListener('click', close);
  overlay.querySelector('#natalGo').focus({ preventScroll: true });
}

maybeShowNatal();
registerServiceWorker();
if (isIosDevice()) setTimeout(maybeShowInstallBanner, 3500);
(async () => {
  try {
    me = (await api('/me')).user;
    if (me) { rememberAccount(me); adoptAccountAppearance(me); syncReadingPositions(); }
    else { try { localStorage.removeItem(LAST_USER_KEY); } catch {} }
  } catch (e) {
    // sem rede: abre com a última conta deste aparelho, para ler offline
    me = e.network ? lastUserSnapshot() : null;
    if (me) adoptAccountAppearance(me);
  }
  window.addEventListener('hashchange', render); await render();
  if (me && myPrefs().natal2026Seen && !natalPreviewForced()) {
    document.getElementById('natalOverlay')?.remove();
    document.body.classList.remove('natal-open');
  } else maybeShowNatal(); })();
