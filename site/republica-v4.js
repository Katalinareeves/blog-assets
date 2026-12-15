// ═══════════════════════════════════════════════════════════
//  LA CIUDAD — motor RPG top-down, calcado de tu Capa 2 real:
//  cielo + veredas + calle con cruce peatonal + fachadas
//  patrimoniales/modernas + autos + postes + micro cruzando
// ═══════════════════════════════════════════════════════════
"use strict";

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const ORIGINAL_W = 640;
const DISTRICT_OFFSET = (W - ORIGINAL_W) / 2;

const SEED_KEY = 'ciudadSemillas';
function getSeeds() { return parseInt(localStorage.getItem(SEED_KEY) || '0', 10); }
function renderSeeds() { document.getElementById('val-seeds').textContent = getSeeds(); }
renderSeeds();

// ── MODO DÍA / NOCHE ──
// Se guarda en localStorage para que se mantenga entre recargas.
// Por defecto arranca de día; el farol del HUD alterna a noche.
const NIGHT_KEY = 'ciudadModoNoche';
let isNight = localStorage.getItem(NIGHT_KEY) === '1';

function setNightMode(value) {
  isNight = value;
  localStorage.setItem(NIGHT_KEY, value ? '1' : '0');
  const btn = document.getElementById('nightToggle');
  if (btn) {
    btn.textContent = isNight ? '☀' : '☾';
    btn.title = isNight ? 'cambiar a modo día' : 'cambiar a modo noche';
    btn.classList.toggle('active', isNight);
  }
}

function initNightToggle() {
  const btn = document.getElementById('nightToggle');
  if (!btn) return;
  btn.addEventListener('click', () => setNightMode(!isNight));
  setNightMode(isNight); // refleja el estado cargado en el botón
}

const state = { isPaused: false, transitioning: false };

const player = { x: 80 + DISTRICT_OFFSET, y: 390, w: 18, h: 25, speed: 3, dir: 'down', step: 0, stepTimer: 0 };

const keys = {};
window.addEventListener('keydown', e => {
  if (charUI.open) return;
  keys[e.key] = true;
  if (e.key.toLowerCase() === 'e') tryInteract();
});
window.addEventListener('keyup', e => { keys[e.key] = false; });

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function triggerZone(rect, pad = 14) {
  return { x: rect.x - pad, y: rect.y - pad, w: rect.w + pad * 2, h: rect.h + pad * 2 };
}

// ── PAREDES (solo el borde — la calle se camina libre, como tu Capa 2 real) ──
const walls = [
  { x: 0, y: 0, w: W, h: 16 }, { x: 0, y: H - 16, w: W, h: 16 },
  { x: 0, y: 0, w: 16, h: H }, { x: W - 16, y: 0, w: 16, h: H },
];

// ── EDIFICIOS — fila de fachadas, mismo estilo que tu R7/R8/R4/R2/R14/R1 ──
const buildings = [
  {
    id: 'universidad', label: 'UNIVERSIDAD', type: 'patrimonial', x: 0, y: 0, w: 130, h: 130,
    colorBase: '#c8b888', colorOscuro: '#b0a070', colorMoldura: '#d8c898',
    ventanas: [[10, 18], [50, 18], [90, 18], [10, 54], [50, 54], [90, 54], [10, 90], [50, 90], [90, 90]],
    anchoV: 28, altoV: 22, entrada: { x: 50, w: 30, h: 26 }, colV: '#1a2a40', cornisa: true,
    href: '/scenes/universidad/index.html?ui=2027&nav=11',
  },
  {
    id: 'departamento', label: 'DEPTO.', href: '/scenes/departamento/index.html', entrada: {x:27,w:26,h:26}, type: 'moderna', x: 130, y: 0, w: 80, h: 130,
    colorBase: '#585860', colorClaro: '#686870',
    ventanas: [[8, 12], [44, 12], [8, 40], [44, 40], [8, 68], [44, 68], [8, 96], [44, 96]],
    anchoV: 24, altoV: 20, colV: '#203848',
  },
  {
    id: 'biblioteca', label: 'BIBLIOTECA', type: 'patrimonial', x: 210, y: 0, w: 160, h: 130,
    colorBase: '#d4c090', colorOscuro: '#bca870', colorMoldura: '#e4d0a0',
    ventanas: [[10, 16], [54, 16], [98, 16], [132, 16], [10, 52], [54, 52], [98, 52], [132, 52], [10, 88], [54, 88], [98, 88], [132, 88]],
    anchoV: 30, altoV: 24, entrada: { x: 65, w: 30, h: 28 }, colV: '#1a3050', cornisa: true,
    href: '/scenes/biblioteca/index.html',
  },
  {
    id: 'banco', label: 'BANCO', type: 'patrimonial', x: 370, y: 0, w: 100, h: 130,
    colorBase: '#c8b880', colorOscuro: '#b0a068', colorMoldura: '#d8c890',
    ventanas: [[10, 18], [58, 18], [10, 52], [58, 52], [10, 86], [58, 86]],
    anchoV: 28, altoV: 22, entrada: { x: 35, w: 28, h: 24 }, colV: '#1a2840', cornisa: false,
    href: '/scenes/banco/presupuesto.html',
  },
  {
    id: 'taller', label: 'TALLER', type: 'moderna', x: 470, y: 0, w: 90, h: 130,
    colorBase: '#c4b18c', colorClaro: '#d9c7a6',
    ventanas: [[8, 8], [36, 8], [64, 8], [8, 34], [36, 34], [64, 34], [8, 60], [36, 60], [64, 60], [8, 86], [36, 86], [64, 86]],
    anchoV: 20, altoV: 20, entrada: { x: 33, w: 24, h: 22 }, colV: '#204060',
    href: '/scenes/taller/index.html?v=30',
  },
  {
    id: 'pphy', label: 'PPHY', type: 'patrimonial', x: 560, y: 0, w: 80, h: 130,
    colorBase: '#b8a878', colorOscuro: '#a09060', colorMoldura: '#c8b888',
    ventanas: [[10, 20], [48, 20], [10, 56], [48, 56], [10, 90], [48, 90]],
    anchoV: 22, altoV: 20, entrada: { x: 28, w: 24, h: 22 }, colV: '#182030', cornisa: false,
    href: '/scenes/pphy/index.html',
  },
];
buildings.forEach(b => {
  if (b.entrada) b.entradaAbs = { x: DISTRICT_OFFSET + b.x + b.entrada.x, y: b.y + b.h - b.entrada.h, w: b.entrada.w, h: b.entrada.h };
});

// ── PARADA DE MICRO — reemplaza el bus animado de fondo por un punto
// de interacción real, junto a la vereda inferior ──
const busStop = { x: 540 + DISTRICT_OFFSET, y: 424, w: 20, h: 10, href: null };

let nearTarget = null; // { kind:'building', ref } | { kind:'bus', ref }

// ── DIALOG ──
function showDialog(title, text, options) {
  state.isPaused = true;
  document.getElementById('dialog-title').textContent = title;
  document.getElementById('dialog-text').textContent = text;
  const opts = document.getElementById('dialog-options');
  opts.innerHTML = '';
  options.forEach(o => {
    const btn = document.createElement('button');
    btn.textContent = o.label;
    btn.addEventListener('click', () => { hideDialog(); o.action(); });
    opts.appendChild(btn);
  });
  document.getElementById('dialog-box').classList.remove('hidden');
  document.getElementById('prompt-box').classList.add('hidden');
}
function hideDialog() {
  document.getElementById('dialog-box').classList.add('hidden');
  state.isPaused = false;
}

function tryInteract() {
  if (!nearTarget || state.isPaused || state.transitioning) return;
  if (nearTarget.kind === 'bus') {
    showDialog('PARADA DE MICRO', 'La ruta hacia otros mundos no está disponible desde La Ciudad compartida. Este será un punto para futuras aventuras dentro de la ciudad.', [
      { label: 'Seguir explorando', action: () => {} },
    ]);
  } else {
    const b = nearTarget.ref;
    const name=({universidad:'Universidad',departamento:'Mi Departamento',biblioteca:'Biblioteca',banco:'Banco',taller:'Taller',pphy:'PPHY',cafe:'Café República'})[b.id]||b.label;
    showDialog(name, '¿Quieres entrar a este edificio?', [
      { label: 'Entrar', action: () => goTo(b.href) },
      { label: 'Ahora no', action: () => {} },
    ]);
  }
}

function goTo(href) {
  state.transitioning = true;
  document.getElementById('fade').classList.add('active');
  setTimeout(() => { window.location.href = href; }, 400);
}
function startTravel(href) {
  state.transitioning = true;
  const fade = document.getElementById('fade');
  fade.classList.add('active');
  setTimeout(() => {
    fade.classList.remove('active');
    document.getElementById('travel-screen').classList.remove('hidden');
    setTimeout(() => { window.location.href = href; }, 1800);
  }, 400);
}

// ══════════════════════════════════════════════════════════
//  ESCENA — porteado directo de tu drawLayer2 real
//  + paleta de día/noche alternable con isNight
// ══════════════════════════════════════════════════════════
function drawScene() {
  drawRepublicaV4();
  const worldTime=performance.now()/1000;
  drawMicro(((worldTime*40)%(W+100))-85,245);
  drawRepublicaTraffic(worldTime);
  drawRepublicaPedestrians(worldTime);
  drawPlayer(player);
  if(window.CityMultiplayer)window.CityMultiplayer.draw();
}
let republicaBackdrop=null, republicaBackdropNight=null;
function drawRepublicaV4(){
 if(!republicaBackdrop||republicaBackdropNight!==isNight){
  const bg=document.createElement('canvas');bg.width=W;bg.height=H;
  const c=bg.getContext('2d');paintRepublica(c);republicaBackdrop=bg;republicaBackdropNight=isNight;
 }
 ctx.drawImage(republicaBackdrop,0,0);
 if(nearTarget?.kind==='building'){const r=nearTarget.ref.entradaAbs;ctx.strokeStyle='#e9c889';ctx.lineWidth=2;ctx.strokeRect(r.x-2,r.y-2,r.w+4,r.h+4);}
 drawParadaMicro(busStop,nearTarget?.kind==='bus');
}
function paintRepublica(c){
 const night=isNight,R=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)},L=(x,y,x2,y2,col,w=1)=>{c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()},P=(pts,col)=>{c.fillStyle=col;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()},O=(x,y,rx,ry,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()},shade=(hex,f)=>'#'+hex.slice(1).match(/../g).map(v=>Math.round(Math.min(255,parseInt(v,16)*f)).toString(16).padStart(2,'0')).join('');
 const sky=c.createLinearGradient(0,0,0,170);sky.addColorStop(0,night?'#192237':'#91b5c1');sky.addColorStop(1,night?'#49505c':'#d9d0b5');c.fillStyle=sky;c.fillRect(0,0,W,H);
 P([[0,55],[65,30],[92,45],[135,19],[190,53],[235,34],[302,68],[390,32],[442,57],[510,24],[585,63],[650,39],[720,54],[790,20],[850,55],[910,34],[960,60],[960,112],[0,112]],night?'#343e50':'#a0a8a3');
 const road=c.createLinearGradient(0,145,0,435);road.addColorStop(0,night?'#34363e':'#777972');road.addColorStop(1,night?'#232b33':'#565d5c');c.fillStyle=road;c.fillRect(0,145,W,295);
 for(let i=0;i<2300;i++){const x=(i*137.51)%W,y=150+(i*79.13)%285;R(x,y,1+(i%3),1,night?'#3d4147':'#777c75');}
 for(const [y,h] of [[130,19],[416,48]]){R(0,y,W,h,night?'#56525a':'#b8b2a0');for(let x=0;x<W;x+=19){L(x,y,x,y+h,night?'#45434b':'#a09c8c',.6);if(y===416)L(x,y+23,x+19,y+23,night?'#45434b':'#a09c8c',.6);}R(0,y,W,3,night?'#777078':'#ded8c4');}
 R(0,149,W,3,night?'#292e36':'#a7a694');R(0,413,W,3,night?'#292e36':'#c3bdab');
 for(let x=0;x<W;x+=48)R(x,291,25,2,night?'#9b9169':'#c6b77e');
 for(let i=0;i<8;i++)R(453,158+i*32,72,14,night?'#626369':'#c2c3b3');
 const entries=[...districtExtras.map(b=>({...b,abs:b.x})),...buildings.map(b=>({...b,abs:DISTRICT_OFFSET+b.x}))].sort((a,b)=>a.abs-b.abs);
 const palette=['#b6a28b','#a9b2ab','#d2c2a5','#a6a69e','#d9d1bd','#bdb5a0','#a8b6ae','#c7b4aa','#d5c9b7','#b2b8a9'];
 entries.forEach((b,i)=>{
  const x=b.abs,w=b.w,base=palette[i%palette.length],top=12+(i*13)%23,ground=130,body=shade(base,night?.48:1),trim=shade(base,night?.65:1.17),dark=shade(base,night?.32:.67),roof=night?'#252d36':'#66756d';
  R(x,top,w,ground-top,body);R(x+w-3,top,3,ground-top,dark);
  if(i%3===0){P([[x,top],[x+9,top-9],[x+w-9,top-9],[x+w,top]],roof);for(let j=12;j<w-12;j+=24){R(x+j,top-6,10,6,trim);R(x+j+2,top-5,6,5,roof);}}
  R(x-1,top,w+2,3,dark);R(x-1,top+3,w+2,4,trim);R(x,top+8,w,2,dark);
  for(const y of [65,94,124]){R(x,y,w,2,trim);R(x,y+2,w,1,dark);}
  for(let y=top+12;y<ground;y+=7){L(x+2,y,x+w-3,y,shade(base,night?.44:.94),.45);}
  const cols=w>=125?4:w>=95?3:2,spacing=w/cols;
  for(let j=0;j<cols;j++){const cx=x+(j+.5)*spacing;
   for(const [floor,yy,hh] of [[0,top+13,Math.max(12,60-top-13)],[1,72,18],[2,100,20]]){
    const ww=Math.min(19,spacing-9),wx=cx-ww/2;if(floor===2&&b.entrada&&wx+ww>x+b.entrada.x-3&&wx<x+b.entrada.x+b.entrada.w+3)continue;
    R(wx-2,yy-2,ww+4,hh+4,trim);const arched=(i%2===0||floor===0),glass=night?((i+j+floor)%4===0?'#303c4b':'#c59c60'):'#536b70';
    if(arched){O(cx,yy+4,ww/2,5,dark);R(wx,yy+4,ww,hh-4,dark);O(cx,yy+5,ww/2-2,4,glass);R(wx+2,yy+5,ww-4,hh-6,glass);}else{R(wx,yy,ww,hh,dark);R(wx+2,yy+2,ww-4,hh-4,glass);}
    L(cx,yy+3,cx,yy+hh,night?'#62594f':'#b3b8a9',.8);L(wx+2,yy+hh*.53,wx+ww-2,yy+hh*.53,night?'#62594f':'#b3b8a9',.8);R(wx-3,yy+hh,ww+6,2,trim);
    if(floor===1&&i%3!==1){R(wx-4,yy+hh+3,ww+8,2,dark);for(let k=wx-3;k<=wx+ww+3;k+=3)L(k,yy+hh-5,k,yy+hh+3,night?'#222b31':'#3d4946',.7);L(wx-4,yy+hh-5,wx+ww+4,yy+hh-5,'#3d4946');}
   }
  }
  for(let j=1;j<cols;j++){const xx=x+j*spacing;R(xx-2,top+10,4,114-top,shade(base,night?.58:1.09));R(xx-3,top+10,6,3,trim);}
  if(b.entrada){const e=b.entrada,xx=x+e.x,yy=ground-e.h;R(xx-3,yy-3,e.w+6,e.h+3,trim);R(xx,yy,e.w,e.h,night?'#282c31':'#42514b');R(xx+2,yy+3,e.w-4,e.h-5,night?'#615541':'#68776a');L(xx+e.w/2,yy,xx+e.w/2,ground,'#292f2d');for(let k=0;k<2;k++){R(xx+4+k*e.w/2,yy+5,e.w/2-7,9,night?'#a8875b':'#344c50');}R(xx-5,ground-2,e.w+10,3,dark);if(b.label){c.font='bold 7px Georgia';c.textAlign='center';const tw=Math.min(w-4,c.measureText(b.label).width+12);R(x+w/2-tw/2,yy-12,tw,10,night?'#303a36':'#3f5049');c.fillStyle='#e4d7b6';c.fillText(b.label,x+w/2,yy-5);c.textAlign='left';}}
 });
 function tree(x,y,seed){O(x+6,y+1,19,4,night?'#30363b':'#8f9280');R(x-2,y-32,4,32,night?'#494039':'#75634b');for(let k=0;k<24;k++){const a=k*2.399+seed,rr=4+(k%7)*2.3;O(x+Math.cos(a)*rr,y-35+Math.sin(a)*rr*.8,7+(k%4)*1.6,6+(k%3),night?['#34463e','#3f5345','#4b5b48'][k%3]:['#697e55','#829365','#98a475','#566b49'][k%4]);}}
 function lamp(x,y){R(x-1,y-42,2,42,night?'#292c32':'#46504b');R(x-3,y-2,6,3,'#444b43');P([[x-4,y-43],[x+4,y-43],[x+3,y-34],[x-3,y-34]],night?'#efc989':'#d9d1b6');P([[x-6,y-43],[x,y-48],[x+6,y-43]],'#444b43');if(night){const g=c.createRadialGradient(x,y-39,2,x,y-39,31);g.addColorStop(0,'#f7ca8855');g.addColorStop(1,'#f7ca8800');c.fillStyle=g;c.fillRect(x-31,y-70,62,62);}}
 for(const x of [82,307,419,631,794,930])tree(x,143,x);
 for(const x of [45,200,380,610,820,930])tree(x,458,x+1);
 for(const x of [16,149,339,550,745,945])lamp(x,144);
 for(const x of [115,300,550,730,900])lamp(x,449);

 // Bancas públicas: madera gastada y estructura metálica, sin colores saturados.
 function bench(x,y){
  const wood=night?'#55443d':'#92704f',woodLight=night?'#6c5547':'#b08b62',metal=night?'#39404a':'#4c514b';
  O(x+16,y+13,19,2,night?'#171a22':'#7c786d');
  R(x+3,y-7,26,3,wood);R(x+3,y-3,26,3,woodLight);R(x+2,y+2,28,4,wood);
  R(x+5,y+5,2,8,metal);R(x+25,y+5,2,8,metal);
  L(x+5,y+8,x+27,y+8,night?'#222a31':'#6d624e',.8);
 }
 // Basureros metálicos compactos, con tapa y abertura frontal.
 function trashBin(x,y){
  const body=night?'#46504e':'#69736b',lid=night?'#303b3b':'#4e5a53';
  O(x+5,y+15,8,2,night?'#151922':'#77766d');
  R(x+1,y+3,9,12,body);R(x,y+1,11,3,lid);
  R(x+2,y+5,7,1,night?'#879087':'#aeb2a4');
  R(x+3,y+8,5,4,night?'#283332':'#46534c');
  R(x+4,y+15,3,1,lid);
 }
 // Jardineras bajas de hormigón con vegetación contenida.
 function planter(x,y){
  const stone=night?'#4a4850':'#99988b',rim=night?'#69616a':'#b8b5a5',soil=night?'#292b2a':'#554c3c';
  O(x+16,y+12,18,2,night?'#151922':'#77766d');
  R(x,y+4,32,8,stone);R(x-1,y+2,34,3,rim);R(x+2,y+4,28,2,soil);
  P([[x+4,y+5],[x+7,y-2],[x+10,y+5]],night?'#435744':'#6e8558');
  P([[x+10,y+5],[x+14,y-4],[x+18,y+5]],night?'#52684e':'#849568');
  P([[x+18,y+5],[x+22,y-2],[x+26,y+5]],night?'#3d5948':'#71885b');
  O(x+7,y+3,2,2,night?'#5d7657':'#9ba875');O(x+23,y+3,2,2,night?'#4c684c':'#87996a');
 }
 bench(240,426);bench(480,426);
 planter(112,438);planter(760,438);
 trashBin(330,436);trashBin(870,436);
 R(20,154,88,13,night?'#39434a':'#556c61');c.font='bold 8px Georgia';c.fillStyle='#e0d9bd';c.fillText('AV. REPÚBLICA',26,163);
}
function drawOriginalDistrict() {
  const t = performance.now() / 1000;

  if (isNight) {
    // ---- NOCHE: morados oscuros / azul medianoche ----
    ctx.fillStyle = '#0b0616'; ctx.fillRect(0, 0, W, H);
    const skyG = ctx.createLinearGradient(0, 0, 0, 130);
    skyG.addColorStop(0, 'rgba(26,14,48,1)');
    skyG.addColorStop(1, 'rgba(12,8,26,1)');
    ctx.fillStyle = skyG; ctx.fillRect(0, 0, W, 130);

    // estrellas, más presentes que de día
    ctx.fillStyle = 'rgba(220,210,255,0.75)';
    [[30, 8], [88, 14], [160, 5], [240, 11], [310, 7], [390, 13], [460, 4], [530, 9], [600, 14], [70, 22], [290, 19],
     [45, 30], [130, 25], [200, 32], [350, 22], [420, 28], [480, 20], [560, 25]]
      .forEach(([sx, sy]) => ctx.fillRect(sx, sy, 2, 2));

    // luna
    ctx.fillStyle = 'rgba(235,230,255,0.9)';
    ctx.beginPath(); ctx.arc(580, 34, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b0616';
    ctx.beginPath(); ctx.arc(585, 30, 10, 0, Math.PI * 2); ctx.fill();
  } else {
    // ---- DÍA: cielo despejado ----
    ctx.fillStyle = '#7fc8e8'; ctx.fillRect(0, 0, W, H);
    const skyG = ctx.createLinearGradient(0, 0, 0, 130);
    skyG.addColorStop(0, 'rgba(140,210,245,1)');
    skyG.addColorStop(1, 'rgba(200,235,250,1)');
    ctx.fillStyle = skyG; ctx.fillRect(0, 0, W, 130);

    // sol con halo suave
    const sunG = ctx.createRadialGradient(560, 26, 2, 560, 26, 34);
    sunG.addColorStop(0, 'rgba(255,244,200,0.9)');
    sunG.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = sunG; ctx.beginPath(); ctx.arc(560, 26, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(560, 26, 13, 0, Math.PI * 2); ctx.fill();

    // un par de nubes simples
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    [[90, 24], [220, 16], [340, 30]].forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 20, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 14, cy + 3, 14, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 14, cy + 3, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  const vereda = isNight ? '#221a34' : '#cfc9b4';
  const veredaLinea = isNight ? '#160f24' : '#b0aa93';
  const veredaBorde = isNight ? '#302446' : '#dfd9c2';
  const calzada = isNight ? '#100a1e' : '#5a5a56';
  const lineaCentral = isNight ? 'rgba(190,170,255,0.22)' : 'rgba(230,200,40,0.65)';
  const cruceColor = isNight ? 'rgba(200,190,255,0.12)' : 'rgba(255,255,255,0.55)';

  // vereda superior
  ctx.fillStyle = vereda; ctx.fillRect(0, 128, W, 18);
  ctx.strokeStyle = veredaLinea; ctx.lineWidth = 0.5;
  for (let i = 0; i < W; i += 16) { ctx.beginPath(); ctx.moveTo(i, 128); ctx.lineTo(i, 146); ctx.stroke(); }
  ctx.fillStyle = veredaBorde; ctx.fillRect(0, 145, W, 4);

  // calzada
  ctx.fillStyle = calzada; ctx.fillRect(0, 149, W, H - 149);
  ctx.strokeStyle = lineaCentral; ctx.lineWidth = 2;
  ctx.setLineDash([22, 14]);
  ctx.beginPath(); ctx.moveTo(0, 290); ctx.lineTo(W, 290); ctx.stroke();
  ctx.setLineDash([]);

  // cruce peatonal
  ctx.fillStyle = cruceColor;
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(295 + i * 14, 149, 10, 18);
    ctx.fillRect(295 + i * 14, 418, 10, 22);
  }

  // vereda inferior
  ctx.fillStyle = vereda; ctx.fillRect(0, 436, W, 28);
  ctx.strokeStyle = veredaLinea; ctx.lineWidth = 0.5;
  for (let i = 0; i < W; i += 16) { ctx.beginPath(); ctx.moveTo(i, 436); ctx.lineTo(i, 464); ctx.stroke(); }
  ctx.fillStyle = veredaBorde; ctx.fillRect(0, 435, W, 4);

  buildings.forEach(b => {
    if (b.type === 'patrimonial') drawFachadaPatrimonial(b);
    else drawFachadaModerna(b);
  });
  drawLocalPlantaBaja(370, 88, 60, 42);

  [100, 320, 540].forEach(px => drawPosteLuz(px, 146, -100));
  [130, 340, 480, 548].forEach(tx => drawArbol(tx, 150));

  ctx.save();
  ctx.globalAlpha = isNight ? 0.75 : 0.22;
  if (isNight) { ctx.shadowColor = '#ff2f8f'; ctx.shadowBlur = 8; }
  ctx.font = '7px monospace';
  ctx.fillStyle = '#eb1552'; ctx.fillText('XUPALO KAST', 8, 126);
  ctx.fillStyle = '#eb1552'; ctx.fillText('KKAST', 38, 124);
  ctx.fillStyle = '#eb1552'; ctx.fillText('TE ♥ MATIAS ', 216, 127);
  ctx.fillStyle = '#eb1552'; ctx.fillText('KYM', 565, 127);
  ctx.restore();

  [160, 380, 560].forEach(px => drawPosteLuz(px, 436, 1));
  [80, 230, 440, 600].forEach(tx => drawArbol(tx, 440));

  drawAuto2(30, 150, '#1a243a', false); drawAuto2(440, 155, '#181a28', false);
  drawAuto2(105, 408, '#282018', true); drawAuto2(480, 408, '#201818', true);

  // La micro, los vehículos y estudiantes se dibujan una sola vez en
  // coordenadas globales, después de cerrar el recorte de la cuadra antigua.
  drawRepublicaDetails(t);
  drawParadaMicro({ ...busStop, x: busStop.x - DISTRICT_OFFSET }, nearTarget && nearTarget.kind === 'bus');

}

// Nuevas fachadas de la misma cuadra, no reemplazos de las originales.
const districtExtras=[
 {id:'cafe',label:'CAFÉ',href:'/scenes/cafe/index.html',type:'patrimonial',x:0,y:0,w:80,h:130,
  colorBase:'#b5a186',colorOscuro:'#877362',colorMoldura:'#d2bf9f',
  ventanas:[[8,15],[45,15],[8,52],[45,52],[8,88],[45,88]],
  anchoV:24,altoV:20,entrada:{x:27,w:26,h:27},colV:'#27323c',cornisa:true},
 {id:null,label:'COPIAS',type:'moderna',x:80,y:0,w:80,h:130,
  colorBase:'#66616d',colorClaro:'#81798b',
  ventanas:[[8,12],[45,12],[8,42],[45,42],[8,73],[45,73]],anchoV:24,altoV:20,
  entrada:{x:29,w:24,h:30},colV:'#263d4c'},
 {id:null,label:'',type:'patrimonial',x:W-160,y:0,w:80,h:130,
  colorBase:'#c4ad8c',colorOscuro:'#9b876e',colorMoldura:'#dfc5a5',
  ventanas:[[8,14],[44,14],[8,51],[44,51],[8,87],[44,87]],anchoV:24,altoV:22,
  entrada:{x:27,w:26,h:28},colV:'#304455',cornisa:true},
 {id:null,label:'',type:'patrimonial',x:W-80,y:0,w:80,h:130,
  colorBase:'#b5a49b',colorOscuro:'#8c7773',colorMoldura:'#d4bbb1',
  ventanas:[[8,14],[44,14],[8,51],[44,51],[8,87],[44,87]],anchoV:24,altoV:22,
  entrada:{x:29,w:24,h:28},colV:'#33404a',cornisa:false}
];
// Solo el Café se vuelve una entrada interactiva. El resto sigue siendo decorativo.
const cafeBuilding=districtExtras.find(b=>b.id==='cafe');
if(cafeBuilding){
 cafeBuilding.entradaAbs={
  x:cafeBuilding.x+cafeBuilding.entrada.x,y:cafeBuilding.y+cafeBuilding.h-cafeBuilding.entrada.h,
  w:cafeBuilding.entrada.w,h:cafeBuilding.entrada.h
 };
}
function drawDistrictExtensions(){
 const t=performance.now()/1000;
 ctx.fillStyle=isNight?'#0b0616':'#a4d5ec';ctx.fillRect(0,0,W,H);
 const sky=ctx.createLinearGradient(0,0,0,128);
 sky.addColorStop(0,isNight?'#170d2b':'#8ad1ef');
 sky.addColorStop(1,isNight?'#0c081a':'#c6ebfa');
 ctx.fillStyle=sky;ctx.fillRect(0,0,W,128);
 for(const [x,w] of [[0,DISTRICT_OFFSET],[DISTRICT_OFFSET+ORIGINAL_W,DISTRICT_OFFSET]]){
  ctx.fillStyle=isNight?'#221a34':'#cfc9b4';ctx.fillRect(x,128,w,18);
  ctx.fillStyle=isNight?'#302446':'#dfd9c2';ctx.fillRect(x,145,w,4);
  ctx.fillStyle=isNight?'#100a1e':'#5a5a56';ctx.fillRect(x,149,w,H-149);
  ctx.fillStyle=isNight?'#221a34':'#cfc9b4';ctx.fillRect(x,436,w,28);
  ctx.fillStyle=isNight?'#302446':'#dfd9c2';ctx.fillRect(x,435,w,4);
  ctx.strokeStyle=isNight?'#160f24':'#b0aa93';ctx.lineWidth=.5;
  for(let i=x;i<x+w;i+=16){ctx.beginPath();ctx.moveTo(i,128);ctx.lineTo(i,146);ctx.moveTo(i,436);ctx.lineTo(i,464);ctx.stroke();}
  ctx.strokeStyle=isNight?'#76698a':'#dfc652';ctx.lineWidth=2;ctx.setLineDash([22,14]);
  ctx.beginPath();ctx.moveTo(x,290);ctx.lineTo(x+w,290);ctx.stroke();ctx.setLineDash([]);
 }
 for(const b of districtExtras) {
  if(b.type==='patrimonial')drawFachadaPatrimonial(b);else drawFachadaModerna(b);
 }
 // Acento cálido en el Café: marquesina discreta, sin modificar el resto de República.
 ctx.fillStyle='#765060';ctx.fillRect(14,112,53,6);
 ctx.fillStyle='#f1d2b5';ctx.fillRect(18,114,8,3);
 ctx.fillRect(29,114,8,3);ctx.fillRect(40,114,8,3);
 // Detalles de calle discretos, sin afiches ni bicicletas.
 for(const px of [90,W-91]){drawPosteLuz(px,146,-100);drawPosteLuz(px,436,1);}
 for(const px of [138,W-136])drawArbol(px,150);
 for(const px of [85,W-95])drawArbol(px,440);
 // Todo el tráfico se dibuja en drawScene fuera del recorte, de borde a borde.
}

function drawFachadaPatrimonial(b) {
  const { x, y, w, h } = b;
  const highlighted = nearTarget && nearTarget.kind === 'building' && nearTarget.ref === b;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + w, y + 3, 5, h);
  ctx.fillStyle = b.colorBase; ctx.fillRect(x, y, w, h);
  if (b.cornisa) {
    ctx.fillStyle = b.colorMoldura;
    ctx.fillRect(x - 2, y, w + 4, 10); ctx.fillRect(x - 1, y + 10, w + 2, 4);
  }
  ctx.fillStyle = b.colorMoldura;
  for (let p = 1; p < 3; p++) { const my = y + Math.floor(h * p / 3); ctx.fillRect(x, my, w, 4); }
  ctx.fillStyle = b.colorOscuro; ctx.fillRect(x, y + h - 30, w, 30);

  // de noche, un velo morado sobre la fachada (multiply) antes de las
  // ventanas, para que la piedra/ladrillo se vea nocturna pero las
  // ventanas encendidas queden cálidas y sin verse afectadas
  if (isNight) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(70,45,130,0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  b.ventanas.forEach(([vx, vy]) => {
    const wx = x + vx, wy = y + vy, vw = b.anchoV, vh = b.altoV;
    ctx.fillStyle = b.colorMoldura; ctx.fillRect(wx - 3, wy - 3, vw + 6, vh + 6);

    if (isNight) {
      const lit = ((wx * 3 + wy * 7) % 11) > 1; // casi todas encendidas de noche
      if (lit) {
        const cx = wx + vw / 2, cy = wy + vh / 2;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, vw * 1.6);
        glow.addColorStop(0, 'rgba(255,200,110,0.35)');
        glow.addColorStop(1, 'rgba(255,200,110,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, vw * 1.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = lit ? '#f7c463' : '#0b0714';
      ctx.fillRect(wx, wy, vw, vh);
      if (lit) { ctx.fillStyle = 'rgba(255,225,170,0.25)'; ctx.fillRect(wx, wy, vw / 2, vh); }
    } else {
      const lit = ((wx * 3 + wy * 7) % 11) > 7; // pocas encendidas de día
      ctx.fillStyle = lit ? b.colV : '#d8ecf5';
      ctx.fillRect(wx, wy, vw, vh);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(wx, wy, vw / 2, vh);
    }

    ctx.fillStyle = b.colorMoldura;
    ctx.fillRect(wx + vw / 2 - 1, wy, 2, vh); ctx.fillRect(wx, wy + vh / 2 - 1, vw, 2);
  });

  if (b.entrada) {
    const ex = x + b.entrada.x, ey = y + h - b.entrada.h;
    ctx.fillStyle = b.colorMoldura; ctx.fillRect(ex - 4, ey - 6, b.entrada.w + 8, b.entrada.h + 6);
    ctx.fillStyle = highlighted ? '#4fd8ff' : '#0a0c10'; ctx.fillRect(ex, ey, b.entrada.w, b.entrada.h);
    if (!highlighted) { ctx.fillStyle = 'rgba(80,120,180,0.08)'; ctx.fillRect(ex + 2, ey + 2, b.entrada.w / 2 - 2, b.entrada.h - 4); }
    ctx.fillStyle = b.colorOscuro; ctx.fillRect(ex + b.entrada.w / 2 - 1, ey, 2, b.entrada.h);
  }
  if (b.label) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(x + w / 2 - b.label.length * 3 - 4, y + h - 10, b.label.length * 6 + 8, 10);
    ctx.font = '5px "Press Start 2P",monospace'; ctx.fillStyle = highlighted ? '#4fd8ff' : '#d0c060';
    ctx.textAlign = 'center'; ctx.fillText(b.label, x + w / 2, y + h - 2); ctx.textAlign = 'left';
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  if (highlighted && Math.sin(performance.now() / 200) > 0.3) {
    ctx.font = '9px monospace'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText('!', x + w / 2, y - 6); ctx.textAlign = 'left';
  }
}

function drawFachadaModerna(b) {
  const { x, y, w, h } = b;
  const highlighted = nearTarget && nearTarget.kind === 'building' && nearTarget.ref === b;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x + w, y + 3, 5, h);
  ctx.fillStyle = b.colorBase; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = b.colorClaro;
  for (let fy = y + 8; fy < y + h; fy += 28) ctx.fillRect(x, fy, w, 4);

  if (isNight) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(60,40,120,0.5)';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  b.ventanas.forEach(([vx, vy]) => {
    const wx = x + vx, wy = y + vy;
    if (isNight) {
      const lit = ((wx * 5 + wy * 3) % 9) > 1;
      if (lit) {
        const cx = wx + b.anchoV / 2, cy = wy + b.altoV / 2;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, b.anchoV * 1.6);
        glow.addColorStop(0, 'rgba(255,200,110,0.3)');
        glow.addColorStop(1, 'rgba(255,200,110,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, b.anchoV * 1.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = lit ? '#f7c463' : '#0b0714';
      ctx.fillRect(wx, wy, b.anchoV, b.altoV);
      if (lit) { ctx.fillStyle = 'rgba(255,225,170,0.22)'; ctx.fillRect(wx, wy, b.anchoV / 2, b.altoV); }
      ctx.strokeStyle = 'rgba(150,120,200,0.35)';
    } else {
      const lit = ((wx * 5 + wy * 3) % 9) > 6;
      ctx.fillStyle = lit ? b.colV : '#cfe8f5';
      ctx.fillRect(wx, wy, b.anchoV, b.altoV);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(wx, wy, b.anchoV / 2, b.altoV);
      ctx.strokeStyle = 'rgba(80,100,120,0.4)';
    }
    ctx.lineWidth = 0.5;
    ctx.strokeRect(wx, wy, b.anchoV, b.altoV);
  });

  if (b.entrada) {
    const ex = x + b.entrada.x, ey = y + h - b.entrada.h;
    ctx.fillStyle = highlighted ? '#4fd8ff' : '#0a0c10'; ctx.fillRect(ex, ey, b.entrada.w, b.entrada.h);
    ctx.strokeStyle = b.id === 'taller' ? '#a18d6c' : '#7a8390'; ctx.lineWidth = 1; ctx.strokeRect(ex, ey, b.entrada.w, b.entrada.h);
  }
  if (b.label) {
    // El rótulo del Taller queda en la planta baja, no escondido arriba.
    const labelY = b.id === 'taller' ? y + h - 17 : y;
    ctx.fillStyle = 'rgba(0,0,0,0.72)'; ctx.fillRect(x + 2, labelY, w - 4, 13);
    ctx.font = '6px "Press Start 2P",monospace'; ctx.fillStyle = highlighted ? '#f9e19c' : '#d0c060';
    ctx.textAlign = 'center'; ctx.fillText(b.label, x + w / 2, labelY + 9); ctx.textAlign = 'left';
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  if (highlighted && Math.sin(performance.now() / 200) > 0.3) {
    ctx.font = '9px monospace'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText('!', x + w / 2, y - 6); ctx.textAlign = 'left';
  }
}

function drawLocalPlantaBaja(x, y, w, h) {

}

function drawPosteLuz(x, y, dir) {
  const len = 65, px = x, py = y;
  ctx.fillStyle = '#3a3830'; ctx.fillRect(px - 2, py + (dir < 0 ? -len : 0), 4, len);
  ctx.fillRect(px - 2, py + (dir < 0 ? -len : 0), 20, 3);
  ctx.fillRect(px - 20, py + (dir < 0 ? -len + 8 : -8), 20, 3);
  ctx.fillStyle = isNight ? '#e0c070' : '#a09868';
  ctx.fillRect(px + 16, py + (dir < 0 ? -len - 4 : -4), 10, 6);
  ctx.fillRect(px - 22, py + (dir < 0 ? -len + 4 : 4), 10, 6);

  if (isNight) {
    [[px + 21, py + (dir < 0 ? -len : 0)], [px - 17, py + (dir < 0 ? -len + 8 : 8)]].forEach(([lx, ly]) => {
      const lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, 34);
      lg.addColorStop(0, 'rgba(255,210,120,0.32)'); lg.addColorStop(1, 'rgba(255,210,120,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 34, 0, Math.PI * 2); ctx.fill();
    });
  }
}

function drawArbol(x, y) {
  ctx.fillStyle = '#2a1a08'; ctx.fillRect(x - 3, y - 18, 6, 18);
  ctx.fillStyle = '#0a2808'; ctx.fillRect(x - 14, y - 44, 28, 26);
  ctx.fillStyle = '#0e380a'; ctx.fillRect(x - 12, y - 56, 24, 20);
  ctx.fillStyle = '#124814'; ctx.fillRect(x - 9, y - 65, 18, 16);
  ctx.fillStyle = '#165a16'; ctx.fillRect(x - 6, y - 72, 12, 12);
  ctx.fillStyle = 'rgba(30,100,20,0.5)';
  [[x - 8, y - 50], [x + 4, y - 52], [x - 4, y - 62], [x + 2, y - 45], [x - 10, y - 38]].forEach(([lx, ly]) => {
    ctx.fillRect(lx, ly, 4, 4);
  });
}

// ── REPÚBLICA VIVA · Ambientación adicional no interactiva ──
// No modifica fachadas, grafitis, colisiones, autos estacionados ni edificios originales.
// ── REPÚBLICA VIVA, versión limpia ──
// Mantiene intactos los grafitis originales, fachadas y colisiones.
// NPCs caminando SOLAMENTE en las veredas: superior (y 128-146)
// e inferior (y 436-464). Sus pies se apoyan en esas superficies.
const republicaPeople = [
  {seed:17,feet:142,speed:7.3,reverse:false,top:'#b58ac2',hair:'#4b293a',skin:'#e1b18e',bottom:'#383247',style:'corto',accent:'#f1bbd1'},
  {seed:311,feet:142,speed:5.8,reverse:true,top:'#708c9a',hair:'#30202b',skin:'#e5c8a4',bottom:'#353b4a',style:'cola',accent:'#d9d4e4'},
  {seed:119,feet:461,speed:7.0,reverse:false,top:'#876b78',hair:'#8a4933',skin:'#deb08a',bottom:'#24243f',style:'largo',accent:'#e7bfbd'},
  {seed:476,feet:461,speed:6.1,reverse:true,top:'#445e73',hair:'#2e2837',skin:'#c28b6c',bottom:'#383b48',style:'corto',accent:'#d9d2a0'}
];
function drawRepublicaPedestrians(t){
 for (const n of republicaPeople){
  const span=W+90;
  const offset=((t*n.speed+n.seed)%span+span)%span;
  const xx=n.reverse?W+35-offset:offset-35;
  const y=n.feet-25; // los pies quedan exactamente en la vereda
  const cfg={skin:n.skin,hair:n.hair,top:n.top,bottom:n.bottom,style:n.style,accent:n.accent};
  ctx.save();ctx.translate(Math.round(xx),Math.round(y));
  drawCharacter(ctx,{x:0,y:0,w:18,h:25,dir:n.reverse?'left':'right',moving:true,gait:t*n.speed*0.85},cfg);
  ctx.restore();
 }
}
function drawRepublicaTraffic(t){
 // Solo dos autos en circulación. La micro original ya tiene su propio recorrido.
 const cars=[
   {offset:30,speed:19,y:184,color:'#51425d',reverse:false},
   {offset:392,speed:16,y:336,color:'#4e6673',reverse:true}
 ];
 for(const car of cars){
  const v=(t*car.speed+car.offset)%(W+100);
  const x=car.reverse?W+50-v:v-60;
  drawAuto2(Math.round(x),car.y,car.color,car.reverse);
 }
}
function drawRepublicaDetails(t){
 // Un único detalle ambiental silencioso: el gato del barrio en la vereda.
 const x=528+Math.sin(t*.32)*7, y=426;
 ctx.save();
 ctx.fillStyle='#242030';ctx.fillRect(x,y,10,8);
 ctx.fillRect(x+1,y-4,3,5);ctx.fillRect(x+7,y-4,3,5);
 ctx.fillRect(x+9,y+1,6,3);
 ctx.fillStyle='#d9b0cf';ctx.fillRect(x+2,y+1,1,1);ctx.fillRect(x+7,y+1,1,1);
 ctx.restore();
}
function drawAuto2(x,y,color,reverse=false){
 // Auto compacto de ciudad: perfil lateral, proporcionado y sin carrocería alargada.
 const scale=1.2,w=36*scale,rect=(xx,yy,ww,hh,col)=>{ctx.fillStyle=col;ctx.fillRect(xx,yy,ww,hh);};
 ctx.save();ctx.translate(x+(reverse?w:0),y);ctx.scale(reverse?-1:1,1);ctx.scale(scale,scale);
 // Neumáticos pequeños, claramente bajo los pasos de rueda.
 for(const wx of [9,27]){
  ctx.fillStyle='#202323';ctx.beginPath();ctx.arc(wx,14.5,3.1,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#777d78';ctx.beginPath();ctx.arc(wx,14.5,1.25,0,Math.PI*2);ctx.fill();
 }
 // Hatchback corto: capó, cabina y maletero en una sola silueta.
 ctx.fillStyle='#292d2c';ctx.beginPath();ctx.moveTo(1,10);ctx.lineTo(4,7);ctx.lineTo(10,3);ctx.quadraticCurveTo(12,2,17,2);ctx.lineTo(24,2);ctx.quadraticCurveTo(28,2,30,6);ctx.lineTo(34,9);ctx.lineTo(35,13);ctx.lineTo(33,15);ctx.lineTo(3,15);ctx.lineTo(1,13);ctx.closePath();ctx.fill();
 ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(2,10);ctx.lineTo(5,7);ctx.lineTo(11,4);ctx.quadraticCurveTo(13,3,17,3);ctx.lineTo(24,3);ctx.quadraticCurveTo(27,3,29,7);ctx.lineTo(33,10);ctx.lineTo(33,13);ctx.lineTo(3,13);ctx.closePath();ctx.fill();
 // Dos ventanas, parabrisas inclinado y una línea de puerta.
 rect(10,5,8,4,'#31464b');rect(19,5,8,4,'#40575a');
 rect(29,7,3,4,'#263b40');rect(28,10,1,3,'#c2b79b');
 rect(3,11,2,2,'#a65b4d');rect(33,10,2,2,'#dfc58e');
 rect(7,12,23,1,'rgba(24,29,28,.6)');
 ctx.restore();
}
function drawMicro(x,y){
 // Bus rígido RED de Santiago: rojo dominante, banda de cristales negra
 // y zócalo blanco. Vista lateral, como el resto del tránsito de la avenida.
 const w=92,rect=(xx,yy,ww,hh,col)=>{ctx.fillStyle=col;ctx.fillRect(xx,yy,ww,hh);};
 ctx.save();ctx.translate(x,y);
 // Dos ruedas grandes bajo la carrocería, no flotando junto a ella.
 for(const wx of [17,75]){
  ctx.fillStyle='#202323';ctx.beginPath();ctx.arc(wx,25,4.2,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#92958d';ctx.beginPath();ctx.arc(wx,25,1.8,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#4b514d';ctx.beginPath();ctx.arc(wx,25,.7,0,Math.PI*2);ctx.fill();
 }
 // Silueta de bus urbano alto, techo recto y frente suavemente inclinado.
 ctx.fillStyle='#242829';ctx.beginPath();ctx.moveTo(2,7);ctx.lineTo(5,3);ctx.lineTo(12,2);ctx.lineTo(79,2);ctx.quadraticCurveTo(87,2,89,9);ctx.lineTo(90,21);ctx.lineTo(3,21);ctx.closePath();ctx.fill();
 // Carrocería roja continua: no es una van blanca con una franja roja.
 rect(4,4,81,17,'#c93632');rect(7,3,72,2,'#a92e2b');
 // Banda acristalada oscura superior y ventanas de pasajeros.
 rect(8,6,65,9,'#202d32');
 for(let i=0;i<6;i++){
  const wx=10+i*10.1;
  rect(wx,7,8.7,6,i===5?'#43595e':'#526a6d');
  rect(wx+1,7,1,4,'rgba(221,222,207,.18)');
 }
 // Puerta de pasajeros de dos hojas y sus marcos oscuros.
 rect(72,6,9,14,'#202b30');rect(73,7,3,7,'#526a6d');rect(77,7,3,7,'#465e62');
 rect(76,7,1,12,'#171f23');rect(73,15,7,4,'#b93430');
 // Parabrisas delantero y pequeño letrero de recorrido sobre el frente.
 rect(82,5,5,13,'#1e2a30');rect(83,6,3,8,'#52696d');
 rect(76,3,10,2,'#20282b');rect(78,3,6,1,'#e0c98c');
 // Zócalo blanco/gris y paragolpes: rasgo visible de la librea RED.
 rect(4,19,84,2,'#e0dfd6');rect(5,21,82,1,'#9a9a91');
 rect(88,11,2,3,'#e4d5aa');rect(2,11,2,3,'#a94b45');
 // Espejo exterior y unión de paneles, en escala de sprite.
 rect(86,5,3,2,'#252d30');rect(25,16,1,3,'#922c29');
 ctx.restore();
}
function drawParadaMicro(b, highlighted) {
  // Señal de paradero sobria, integrada al mobiliario urbano de República.
  const panelX=b.x-2, panelY=b.y-14;
  ctx.save();
  // Sombra y poste metálico.
  ctx.fillStyle='rgba(20,24,22,.24)';ctx.fillRect(b.x+1,b.y+27,34,3);
  ctx.fillStyle='#39433e';ctx.fillRect(b.x+15,b.y-1,3,29);
  ctx.fillStyle='#73766b';ctx.fillRect(b.x+15,b.y,1,26);
  ctx.fillStyle='#333b36';ctx.fillRect(b.x+11,b.y+26,11,2);
  // Placa clara con franja roja y marco oscuro; sin neón ni tipografía arcade.
  ctx.fillStyle='#303b36';ctx.fillRect(panelX-1,panelY-1,36,19);
  ctx.fillStyle=isNight?'#c4bca8':'#e2ddca';ctx.fillRect(panelX,panelY,34,17);
  ctx.fillStyle='#a83c35';ctx.fillRect(panelX,panelY,34,4);
  // Pictograma pequeño de bus.
  ctx.fillStyle='#34443e';ctx.fillRect(panelX+3,panelY+7,8,5);
  ctx.fillStyle='#e2ddca';ctx.fillRect(panelX+4,panelY+8,6,2);
  ctx.fillStyle='#34443e';ctx.fillRect(panelX+4,panelY+12,2,2);ctx.fillRect(panelX+9,panelY+12,2,2);
  // Texto de señalización, discreto y legible en la escala del escenario.
  ctx.textAlign='left';ctx.fillStyle='#293630';ctx.font='bold 4px Arial,sans-serif';
  ctx.fillText('PARADERO',panelX+13,panelY+9);
  ctx.font='3.5px Arial,sans-serif';ctx.fillStyle='#586158';
  ctx.fillText('AV. REPUBLICA',panelX+13,panelY+14);
  if(highlighted){
    ctx.strokeStyle='#c7a36b';ctx.lineWidth=1;
    ctx.strokeRect(panelX-2,panelY-2,38,21);
  }
  ctx.restore();
}

// ── PERSONAJE — personalizable (se guarda en localStorage) ──
const CHAR_KEY = 'ciudadPersonaje';
const CHAR_PRESETS = [
  { id: 'clasica', etiqueta: 'Clásica',  skin: '#f6e7db', hair: '#ab653c', style: 'largo', top: '#1c1c1c', bottom: '#141414', accent: '#4fd8ff' },
  { id: 'violeta', etiqueta: 'Violeta',  skin: '#f6e7db', hair: '#7a4bb0', style: 'corto', top: '#2a1d3a', bottom: '#141414', accent: '#e29ab7' },
  { id: 'noche',   etiqueta: 'Noche',    skin: '#e8c4a0', hair: '#1b1520', style: 'cola',  top: '#6b2f4a', bottom: '#1a1a2a', accent: '#91c69b' },
  { id: 'sol',     etiqueta: 'Sol',      skin: '#f3d9c4', hair: '#d9b45a', style: 'largo', top: '#365d7a', bottom: '#222222', accent: '#ffffff' },
  { id: 'cacao',   etiqueta: 'Cacao',    skin: '#8d5a3b', hair: '#2a1a12', style: 'corto', top: '#4a6a4a', bottom: '#1a1a1a', accent: '#d49a78' },
  { id: 'fuego',   etiqueta: 'Fuego',    skin: '#f6e7db', hair: '#b8452b', style: 'cola',  top: '#e8e0d0', bottom: '#3a3a50', accent: '#9c72c7' },
];
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeChar(c) {
  const base = CHAR_PRESETS[0];
  const out = { skin: base.skin, hair: base.hair, style: base.style, top: base.top, bottom: base.bottom, accent: base.accent, nombre: '' };
  if (c && typeof c === 'object') {
    ['skin', 'hair', 'top', 'bottom', 'accent'].forEach(k => { if (HEX_RE.test(c[k])) out[k] = c[k]; });
    if (['largo', 'corto', 'cola'].includes(c.style)) out.style = c.style;
    if (typeof c.nombre === 'string') out.nombre = c.nombre.slice(0, 20);
  }
  return out;
}
function loadChar() {
  try { const raw = localStorage.getItem(CHAR_KEY); if (raw) return sanitizeChar(JSON.parse(raw)); } catch (e) {}
  return null;
}
function saveChar(c) { localStorage.setItem(CHAR_KEY, JSON.stringify(c)); }

let character = loadChar() || sanitizeChar(CHAR_PRESETS[0]);

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = v => Math.max(0, Math.min(255, Math.round(v * f)));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

// c = contexto donde dibujar (el del juego o el de la vista previa)
function drawCharacter(c,p,cfg){
 const {x,y,w,h,dir}=p,side=dir==='left'||dir==='right',back=dir==='up';
 const hair=cfg.hair,skin=cfg.skin,top=cfg.top,bottom=cfg.bottom,accent=cfg.accent;
 const hd=shade(hair,.68),hl=shade(hair,1.19),sd=shade(skin,.8),td=shade(top,.72),bd=shade(bottom,.66);
 const phase=p.gait||0, stride=p.moving?Math.sin(phase):0, lift=p.moving?Math.abs(Math.cos(phase))*.6:0;
 c.save();c.translate(x+w/2,y+h);c.scale(w/18*.67,h/25*.67);if(dir==='left')c.scale(-1,1);
 const oval=(x,y,rx,ry,col)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill()};
 const line=(x,y,xx,yy,col,width=1)=>{c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.stroke()};
 const shape=(col,fn)=>{c.fillStyle=col;c.beginPath();fn(c);c.closePath();c.fill()};
 oval(0,0,7.2,1.8,'rgba(15,20,22,.28)');c.translate(0,-lift);
 const long=cfg.style==='largo',pony=cfg.style==='cola';
 // A continuous rounded hair silhouette, rather than separate geometric locks.
 if(long)shape(hd,q=>{q.moveTo(-5,-29);q.bezierCurveTo(-9,-26,-7,-19,-7,-16);q.bezierCurveTo(-4,-13,4,-13,6,-17);q.bezierCurveTo(8,-23,7,-30,4,-32);q.closePath()});
 if(pony){oval(side?-5:3,-25,2.8,5.6,hd);oval(side?-5:3,-26,2.1,4.5,hair);}
 function leg(k){const hip=side?k*.85:k*2.5,dx=side?k*stride*4.3:k*.25*stride,up=Math.max(0,k*stride)*2.2,footX=hip+dx,footY=-1-up;line(hip,-12,hip+dx*.48,-6-up*.3,k<0?bd:bottom,3.8);line(hip+dx*.48,-6-up*.3,footX,footY-1,k<0?bd:bottom,3.3);oval(footX+(side?1.1:0),footY,side?2.6:2.1,1.15,'#2b2929');}
 leg(-1);leg(1);
 function arm(k){const ax=side?k*2.5:k*4.7,dx=side?-k*stride*3.7:k*.6,dy=side?Math.abs(stride)*.8:-k*stride*1.5;line(ax,-20,ax+dx*.5,-16,td,2.8);line(ax+dx*.5,-16,ax+dx,-12-dy,top,2.5);oval(ax+dx,-11.7-dy,1.15,1.4,skin);}
 arm(-1);
 shape(td,q=>{q.moveTo(-2.5,-23);q.quadraticCurveTo(-6,-22,-5.2,-18);q.lineTo(-4,-11);q.lineTo(4,-11);q.lineTo(5,-19);q.quadraticCurveTo(5,-22,2.5,-23);});
 shape(top,q=>{q.moveTo(-2,-22);q.quadraticCurveTo(-4.8,-21,-4.2,-18);q.lineTo(-3.4,-12);q.lineTo(3.4,-12);q.lineTo(4,-19);q.quadraticCurveTo(4,-21,2,-22);});
 if(!back){line(-1.6,-22,0,-19,sd,1);line(1.6,-22,0,-19,sd,1);}
 if(back){shape(shade(accent,.65),q=>{q.moveTo(-3,-20);q.quadraticCurveTo(0,-22,3,-20);q.lineTo(3.5,-13);q.quadraticCurveTo(0,-12,-3.5,-13);});line(-2,-17,2,-17,accent,1);}
 else if(side){oval(-4.1,-17,2.5,4.1,shade(accent,.68));line(-4.7,-18,-3,-18,accent,1);}
 else{line(-2.8,-21,2.9,-13,shade(accent,.65),.9);oval(3,-14,1.7,2.5,accent);}
 arm(1);
 oval(side?.7:0,-27,4.8,5.7,sd);if(!back)oval(side?1.2:0,-27.2,4.35,5.25,skin);
 if(back){oval(0,-28.6,5.2,5.8,hd);oval(-.5,-29.4,4.4,4.6,hair);if(long)shape(hair,q=>{q.moveTo(-4.6,-30);q.bezierCurveTo(-6,-25,-5,-21,-4,-18);q.quadraticCurveTo(0,-16,4,-18);q.bezierCurveTo(5,-22,5,-28,4,-30);});if(pony){oval(0,-25,2,4.2,hair);line(-1.5,-28,1.5,-28,accent,1);}}
 else{
 shape(hd,q=>{q.moveTo(-4.9,-27);q.bezierCurveTo(-7,-32,-3,-35,0,-34.5);q.bezierCurveTo(5,-34.5,6,-30,4.6,-28);q.quadraticCurveTo(2,-29,1,-31);q.quadraticCurveTo(-1,-27,-4.9,-27);});
 shape(hair,q=>{q.moveTo(-4.7,-29);q.bezierCurveTo(-5.5,-32,-2,-34,0,-33.8);q.bezierCurveTo(3.5,-34,4.8,-31,4.6,-29);q.quadraticCurveTo(2,-30,1,-32);q.quadraticCurveTo(-1,-28.5,-4.7,-29);});
 if(long){shape(hair,q=>{q.moveTo(-4.8,-30);q.bezierCurveTo(-6,-27,-5.8,-22,-5,-19);q.quadraticCurveTo(-3,-19,-3.8,-23);q.lineTo(-3.7,-29);});if(!side)shape(hd,q=>{q.moveTo(4,-30);q.bezierCurveTo(6,-27,6,-22,4.8,-19);q.quadraticCurveTo(3,-19,3.8,-23);q.lineTo(3.5,-29);});}
 if(side){oval(3,-27,.65,.9,'#30282b');line(5,-25.7,5.6,-25.3,sd,.65);}else{oval(-1.9,-27,.65,.9,'#30282b');oval(1.9,-27,.65,.9,'#30282b');line(-.7,-24.5,.7,-24.5,shade(skin,.65),.6);}
 }
 c.strokeStyle=hl;c.lineWidth=.7;c.beginPath();c.moveTo(-3.4,-32);c.quadraticCurveTo(-1,-34,1,-33);c.stroke();
 c.restore();
}
function drawPlayer(p) {
  drawCharacter(ctx, p, character);
  try {
    const eq = JSON.parse(localStorage.getItem('ciudadAtelierV3') || '{}');
    const inv = JSON.parse(localStorage.getItem('ciudadColeccion') || '{}');
    if (eq.companion === 'cat_companion' && Number(inv.cat_companion?.count) > 0) {
      const side=p.dir==='left'?1:-1;
      const x=p.x+p.w/2+side*10,y=p.y+p.h-1;
      const gait=p.moving?Math.sin((p.gait||0)*1.5):0;
      ctx.save();ctx.translate(x,y);ctx.scale(side,1);
      const oval=(x,y,rx,ry,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()};
      oval(0,0,4.1,.9,'rgba(15,20,22,.23)');
      oval(-.6,-3.2,3.4,2.1,'#292733');
      oval(2.1,-4.2,1.9,1.8,'#34313d');
      ctx.fillStyle='#34313d';ctx.beginPath();ctx.moveTo(.6,-5.2);ctx.lineTo(.9,-7);ctx.lineTo(2,-5.7);ctx.lineTo(3,-7);ctx.lineTo(3.8,-4.9);ctx.fill();
      ctx.strokeStyle='#292733';ctx.lineWidth=1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-3.5,-3.3);ctx.quadraticCurveTo(-6,-3.5+gait*.4,-5.1,-5.4);ctx.stroke();
      for(const k of [-1,1]){ctx.beginPath();ctx.moveTo(k*1.8,-2);ctx.lineTo(k*1.8+gait*k*.65,-.5);ctx.stroke();}
      oval(2.8,-4.2,.38,.42,'#c9b5da');
      ctx.restore();
    }
    if (eq.accessory === 'special_outfit' && Number(inv.special_outfit?.count) > 0) {
      ctx.fillStyle='#e8acef';ctx.fillRect(Math.round(p.x+2),Math.round(p.y+9),Math.max(2,p.w-4),3);
    }
  } catch (_) {}
}

// ══════════════════════════════════════════════════════════
//  SELECTOR DE PERSONAJE (overlay)
// ══════════════════════════════════════════════════════════
const charUI = { open: false, draft: null };

function previewInto(canvasEl, cfg, dir, scale) {
  const sc = scale || 1;
  const pc = canvasEl.getContext('2d');
  pc.setTransform(1, 0, 0, 1, 0, 0);
  pc.clearRect(0, 0, canvasEl.width, canvasEl.height);
  pc.translate(Math.floor((canvasEl.width - 18 * sc) / 2), Math.floor(9 * sc));
  pc.scale(sc, sc);
  drawCharacter(pc, { x: 0, y: 0, w: 18, h: 25, dir: dir || 'down', step: 0 }, cfg);
}

function renderCharPresets() {
  const grid = document.getElementById('char-presets');
  grid.innerHTML = '';
  CHAR_PRESETS.forEach(preset => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'char-preset';
    const cv = document.createElement('canvas'); cv.width = 36; cv.height = 48;
    previewInto(cv, preset, 'down');
    const lbl = document.createElement('span'); lbl.textContent = preset.etiqueta;
    b.appendChild(cv); b.appendChild(lbl);
    b.addEventListener('click', () => {
      charUI.draft = sanitizeChar({ ...preset, nombre: document.getElementById('char-name').value });
      syncCharControls();
    });
    grid.appendChild(b);
  });
}
const CHAR_FIELDS = ['skin', 'hair', 'top', 'bottom', 'accent'];
function syncCharControls() {
  CHAR_FIELDS.forEach(k => { document.getElementById('char-' + k).value = charUI.draft[k]; });
  document.getElementById('char-style').value = charUI.draft.style;
  refreshCharPreview();
}
function refreshCharPreview() {
  ['down', 'left', 'up', 'right'].forEach(d => previewInto(document.getElementById('char-prev-' + d), charUI.draft, d, 2));
}
function openCharacterEditor(first) {
  charUI.open = true;
  charUI.draft = sanitizeChar(character);
  state.isPaused = true;
  document.getElementById('char-name').value = charUI.draft.nombre;
  document.getElementById('char-cancel').classList.toggle('hidden', !!first);
  document.getElementById('char-title').textContent = first ? 'elige tu personaje' : 'tu personaje';
  document.getElementById('prompt-box').classList.add('hidden');
  renderCharPresets();
  syncCharControls();
  document.getElementById('char-overlay').classList.remove('hidden');
}
function closeCharacterEditor() {
  charUI.open = false;
  document.getElementById('char-overlay').classList.add('hidden');
  state.isPaused = false;
  Object.keys(keys).forEach(k => { keys[k] = false; });
}
function initCharacterUI() {
  CHAR_FIELDS.forEach(k => {
    document.getElementById('char-' + k).addEventListener('input', e => {
      charUI.draft[k] = e.target.value; refreshCharPreview();
    });
  });
  document.getElementById('char-style').addEventListener('change', e => {
    charUI.draft.style = e.target.value; refreshCharPreview();
  });
  document.getElementById('char-name').addEventListener('input', e => {
    charUI.draft.nombre = e.target.value.slice(0, 20);
  });
  document.getElementById('char-save').addEventListener('click', () => {
    character = sanitizeChar(charUI.draft);
    saveChar(character);
    window.dispatchEvent(new Event('ciudad-personaje-guardado'));
    if(window.CityMultiplayer)window.CityMultiplayer.sendPosition(true);
    closeCharacterEditor();
  });
  document.getElementById('char-cancel').addEventListener('click', closeCharacterEditor);
  document.getElementById('charBtn').addEventListener('click', () => {
    if (!state.isPaused && !state.transitioning) openCharacterEditor(false);
  });
  if (!loadChar()) openCharacterEditor(true);
}

function render() {
  ctx.clearRect(0, 0, W, H);
  drawScene();
}

// ── LOOP ──
function update() {
  if (state.isPaused || state.transitioning) return;
  let dx = 0, dy = 0;
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) { dx = -1; player.dir = 'left'; }
  if (keys['ArrowRight'] || keys['d'] || keys['D']) { dx = 1; player.dir = 'right'; }
  if (keys['ArrowUp'] || keys['w'] || keys['W']) { dy = -1; player.dir = 'up'; }
  if (keys['ArrowDown'] || keys['s'] || keys['S']) { dy = 1; player.dir = 'down'; }
  if (dx !== 0 && dy !== 0) { dx *= 0.707; dy *= 0.707; }

  const spd = player.speed;
  const nx = player.x + dx * spd, ny = player.y + dy * spd;
  if (!walls.some(wl => rectsOverlap({ x: nx, y: player.y, w: player.w, h: player.h }, wl))) player.x = nx;
  if (!walls.some(wl => rectsOverlap({ x: player.x, y: ny, w: player.w, h: player.h }, wl))) player.y = ny;
  player.x = Math.max(16, Math.min(W - 16 - player.w, player.x));
  player.y = Math.max(105, Math.min(H - 16 - player.h, player.y));

  player.moving=!!(dx||dy); if(player.moving)player.gait=((player.gait||0)+0.23)%(Math.PI*2); else player.gait=0;

  const pr = { x: player.x, y: player.y, w: player.w, h: player.h };
  nearTarget = null;
  for (const b of buildings) {
    if (b.entradaAbs && rectsOverlap(pr, triggerZone(b.entradaAbs))) { nearTarget = { kind: 'building', ref: b }; break; }
  }
  if (!nearTarget && cafeBuilding && rectsOverlap(pr, triggerZone(cafeBuilding.entradaAbs,20))) {
    nearTarget={kind:'building',ref:cafeBuilding};
  }
  if (!nearTarget && rectsOverlap(pr, triggerZone(busStop, 18))) {
    nearTarget = { kind: 'bus', ref: busStop };
  }
  document.getElementById('prompt-box').classList.toggle('hidden', !nearTarget || state.isPaused);
}

function gameLoop() {
  update();
  render();
  requestAnimationFrame(gameLoop);
}

function initLugares() {
  const nav = document.getElementById('lugares');
  if (!nav) return;
  [...buildings.filter(b=>b.href&&b.label),cafeBuilding].filter(Boolean).forEach(b => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = ({universidad:'Universidad',departamento:'Departamento',biblioteca:'Biblioteca',banco:'Banco',taller:'Taller',pphy:'PPHY',cafe:'Café'})[b.id]||b.label;
    btn.title = 'ir a ' + b.label.toLowerCase();
    btn.addEventListener('click', () => {
      if (state.isPaused || state.transitioning || charUI.open) return;
      goTo(b.href);
    });
    nav.appendChild(btn);
  });
}

initNightToggle();
initLugares();
initCharacterUI();
// El menú se cierra al hacer clic fuera o presionar Escape, sin bloquear el movimiento.
const socialMenu = document.getElementById('city-social-menu');
if (socialMenu) {
  document.addEventListener('pointerdown', event => {
    if (socialMenu.open && !socialMenu.contains(event.target)) socialMenu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && socialMenu.open) {
      socialMenu.open = false;
      socialMenu.querySelector('summary')?.focus();
    }
  });
}
gameLoop();