/* Café República · escena nueva, con escala y sprite del motor de La Ciudad. */
(()=>{'use strict';
const $=id=>document.getElementById(id);
const canvas=$('cafe-scene'),ctx=canvas.getContext('2d');
const W=960,H=560,saveKey='ciudadCafeRecordV1';
const player={x:458,y:455,w:27,h:38,dir:'down',step:0,gait:0,moving:false,target:null};
const keys=new Set();
const tables=[
 {x:205,y:372,seats:[{x:150,y:412},{x:260,y:412}]},
 {x:480,y:412,seats:[{x:425,y:452},{x:535,y:452}]},
 {x:755,y:372,seats:[{x:700,y:412},{x:810,y:412}]}
];
let gameTime=0,orderIndex=0,served=0,best=0,sittingAt=-1,sittingSeat=null,lastRestAt=0,toastAt=0;
let ambientOn=false,audio=null;
try{best=Math.max(0,Number(localStorage.getItem(saveKey))||0)}catch{}
const wellbeing=window.CiudadBienestar;
const menuItems=[
 {id:'sopaipilla',mark:'01',name:'Sopaipilla con pebre',detail:'Masa frita · pebre de la casa',effect:'+25 hambre · +5 ánimo',delta:{hunger:25,mood:5},focus:0},
 {id:'sandwich',mark:'02',name:'Sándwich vegetariano',detail:'Palta, tomate y queso',effect:'+34 hambre · +6 energía',delta:{hunger:34,energy:6},focus:0},
 {id:'tecito',mark:'03',name:'Té de la casa',detail:'Infusión para quedarse un rato',effect:'+9 energía · +15 ánimo',delta:{energy:9,mood:15},focus:0},
 {id:'cafe',mark:'04',name:'Café con leche',detail:'Una pausa antes de estudiar',effect:'+18 energía · +6 ánimo · foco 20 min',delta:{energy:18,mood:6},focus:20}
];
function needsUI(v){
 for(const k of ['hunger','energy','mood']){
  const el=$(k+'-bar'),label=$(k+'-value');
  if(el)el.style.width=v[k]+'%';
  if(label)label.textContent=v[k]+'%';
 }
 const label=$('focus-status');
 if(label)label.textContent=v.focusActive?'Concentración activa · '+Math.ceil((v.focusUntil-Date.now())/60000)+' min':'Sin efecto de concentración';
}
if(wellbeing)wellbeing.onChange(needsUI);
function takeFood(item){
 if(!wellbeing)return;
 wellbeing.change(item.delta,item.focus);
 const feedback=$('food-feedback');
 if(feedback)feedback.textContent='Pedido listo: '+item.name+'. Se actualizaron tus necesidades.';
 setStatus('Pedido listo. ¡Que lo disfrutes!');
}
function drawMenu(){
 const container=$('food-grid');if(!container)return;
 for(const item of menuItems){
  const card=document.createElement('article');card.className='food-item';
  const mark=document.createElement('div');mark.className='food-mark';mark.textContent=item.mark;
  const title=document.createElement('strong');title.textContent=item.name;
  const desc=document.createElement('small');desc.textContent=item.detail;
  const effect=document.createElement('small');effect.className='effect';effect.textContent=item.effect;
  const buy=document.createElement('button');buy.type='button';buy.textContent='Pedir · gratis';buy.addEventListener('click',()=>takeFood(item));
  card.append(mark,title,desc,effect,buy);container.append(card);
 }
}
drawMenu();
const recipes=[
 {name:'Latte de vainilla',base:'espresso',finish:'milk',flavor:'vanilla',detail:'Café suave con leche y vainilla'},
 {name:'Chocolate caliente',base:'cocoa',finish:'milk',flavor:'chocolate',detail:'Cacao con leche y chocolate'},
 {name:'Té con canela',base:'tea',finish:'water',flavor:'cinnamon',detail:'Infusión aromática'},
 {name:'Capuchino con canela',base:'espresso',finish:'foam',flavor:'cinnamon',detail:'Espuma de leche y canela'},
 {name:'Mocaccino',base:'espresso',finish:'milk',flavor:'chocolate',detail:'Café con un toque de cacao'},
 {name:'Té con vainilla',base:'tea',finish:'water',flavor:'vanilla',detail:'Una taza suave y aromática'},
 {name:'Chocolate espumoso',base:'cocoa',finish:'foam',flavor:'none',detail:'Cacao con espuma de leche'},
 {name:'Espresso clásico',base:'espresso',finish:'water',flavor:'none',detail:'Café corto de la casa'}
];
function setStatus(s){
 const note=$('scene-note'),status=$('status');
 if(note)note.textContent=s;
 if(status)status.textContent=s;
 toastAt=performance.now();
}
function nextOrder(){
 const r=recipes[orderIndex%recipes.length];
 $('order-number').textContent=orderIndex+1;
 $('order-name').textContent=r.name;
 $('order-detail').textContent=r.detail;
 return r;
}
function updateScore(){
 $('orders-done').textContent=served;
 $('best').textContent=best;
}
$('serve').addEventListener('click',()=>{
 const r=recipes[orderIndex%recipes.length];
 const ok=$('base').value===r.base&&$('finish').value===r.finish&&$('flavor').value===r.flavor;
 const msg=$('feedback');
 if(ok){
  served++;orderIndex++;
  if(served>best){best=served;try{localStorage.setItem(saveKey,String(best))}catch{}}
  if(wellbeing)wellbeing.change({mood:3,energy:1});
  msg.textContent='Pedido correcto. Mila te da las gracias.';
  msg.style.color='#a8c2a2';setStatus('Pedido servido. La barra sigue atendiendo.');
  updateScore();nextOrder();
 }else{
  msg.textContent='Esa combinación no corresponde. Revisa el pedido.';
  msg.style.color='#d49a9d';setStatus('La receta no coincide. Puedes volver a intentarlo.');
 }
});
function shade(hex,f){
 const n=parseInt(hex.slice(1),16),ch=v=>Math.max(0,Math.min(255,Math.round(v*f)));
 return '#'+[ch((n>>16)&255),ch((n>>8)&255),ch(n&255)].map(v=>v.toString(16).padStart(2,'0')).join('');
}
function drawCityCharacter(c,p,cfg){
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
const DEFAULT_AVATAR={skin:'#f6e7db',hair:'#ab653c',style:'largo',top:'#1c1c1c',bottom:'#141414',accent:'#4fd8ff'};
function normalizeAvatar(raw){
 const out={...DEFAULT_AVATAR};
 if(raw&&typeof raw==='object'){
  for(const k of ['skin','hair','top','bottom','accent'])if(/^#[0-9a-f]{6}$/i.test(raw[k]||''))out[k]=raw[k];
  if(['largo','corto','cola'].includes(raw.style))out.style=raw.style;
 }
 return out;
}
let rawAvatar={};
try{rawAvatar=JSON.parse(localStorage.getItem('ciudadPersonaje')||'{}')||{}}catch{}
const avatar=normalizeAvatar(rawAvatar);
const milaAvatar={skin:'#c58f78',hair:'#342b37',style:'corto',top:'#e6bba3',bottom:'#47313e',accent:'#d2a98c'};
const customerAvatar={skin:'#e8bb9e',hair:'#754944',style:'largo',top:'#5e786e',bottom:'#4c3d4c',accent:'#dad1bd'};
function drawCharacter(x,y,cfg,step=0,dir='down',moving=false,gait=0){
 drawCityCharacter(ctx,{x,y,w:27,h:38,dir,step,moving,gait},normalizeAvatar(cfg));
}
function rect(x,y,w,h,color,stroke){
 ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.strokeRect(Math.round(x)+.5,Math.round(y)+.5,Math.round(w)-1,Math.round(h)-1);}
}
function line(x,y,x2,y2,color,width=1){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();
}
function label(str,x,y,size,color,align='center',font='Georgia'){
 ctx.fillStyle=color;ctx.font=size+'px '+font;ctx.textAlign=align;ctx.fillText(str,x,y);
}
function ellipse(x,y,rx,ry,color,stroke){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}
}
const isNight=()=>{try{return localStorage.getItem('ciudadModoNoche')==='1'}catch{return false}};
function drawWindow(x,night){
 rect(x-7,31,148,163,'#9e8d6d');
 rect(x,37,134,151,'#e0cfaa');
 rect(x+8,45,118,135,night?'#1c3040':'#7898a0');
 rect(x+12,49,110,127,night?'#273c4a':'#9db5ad');
 // Fachada de enfrente, vista desde la avenida.
 rect(x+14,111,106,65,night?'#9a8a70':'#c9b98f');
 for(let k=0;k<3;k++){
  rect(x+20+k*34,122,24,35,'#4a5a5a');
  rect(x+23+k*34,125,18,29,night?'#263a47':'#91a8a1');
 }
 rect(x+12,102,110,5,'#e2d1ad');
 rect(x+63,48,5,128,'#e0cfaa');rect(x+12,105,110,5,'#e0cfaa');
 rect(x-4,183,142,12,'#b5a078');rect(x-1,193,136,5,'#d7c59f');
}
function drawWall(){
 rect(0,0,W,242,'#b8aa85');
 rect(0,0,W,18,'#d8cba8');
 rect(0,18,W,7,'#897d64');
 rect(0,201,W,41,'#65715e');
 rect(0,201,W,6,'#d0be96');
 for(let x=0;x<W;x+=80){
  rect(x,207,3,35,'#3f5148');
  rect(x+4,212,72,25,'#75806a');
  line(x+9,216,x+70,216,'#92947a',1);
 }
 rect(0,238,W,7,'#9d8d6e');
 rect(0,245,W,5,'#d1bd92');
 for(let x=0;x<W;x+=160){
  rect(x,24,5,177,'#9d8d6e');
  rect(x+5,26,2,175,'#d7c69f');
 }
}
function drawFloor(night){
 const base=night?'#55594f':'#77766a';
 rect(0,250,W,H-250,base);
 for(let y=250;y<H;y+=44){
  const row=Math.floor((y-250)/44);
  line(0,y,W,y,night?'#454b43':'#64665d',1);
  for(let x=(row%2)*22;x<W;x+=44)line(x,y,x,y+44,night?'#454b43':'#64665d',1);
 }
 // Guardapolvo y zócalo.
 rect(0,250,W,5,'#b4a078');
 // Desgaste y pequeñas variaciones del mosaico.
 for(let y=264;y<H;y+=88)for(let x=(y%3)*13;x<W;x+=132){
  rect(x,y,13,2,night?'#606257':'#858174');
 }
}
function drawWallObjects(night){
 // Estantería antigua de madera, tazas y frascos.
 rect(210,62,170,99,'#685746');rect(216,68,158,85,'#283b37');
 for(let y of [95,125,153])rect(216,y,158,5,'#b09a73');
 const jars=['#c4b18a','#9e7860','#d5c5a0','#718273','#b7a58a','#8f6d5c'];
 for(let row=0;row<3;row++)for(let col=0;col<6;col++){
  const x=223+col*25,y=72+row*28;
  rect(x,y,15,18,jars[(row+col)%jars.length],'#d0be96');
  rect(x+3,y-3,9,4,'#d0be96');
 }
 // Cuadro de la avenida.
 rect(421,52,144,93,'#8f7b5c');rect(427,58,132,81,'#ded0ad');
 rect(434,65,118,67,'#5b6c63');
 rect(440,72,106,60,'#b8aa85');
 rect(445,78,95,48,'#43564f');
 rect(451,84,83,42,'#d0bd94');
 label('AV. REPÚBLICA',492,119,10,'#263432');
 // Pizarra de la carta.
 rect(770,48,143,121,'#8e795d');rect(777,55,129,107,'#26332e');
 label('HOY',841,74,11,'#d8c69e');
 line(791,84,891,84,'#9b9278');
 label('CAFÉ  $',791,103,9,'#e7dfca','left','Exo 2');
 label('TÉ     $',791,121,9,'#e7dfca','left','Exo 2');
 label('SÁNDWICH',791,139,9,'#e7dfca','left','Exo 2');
 // Lámparas de pared.
 for(const x of [145,620,930]){
  rect(x-2,25,4,27,'#5d5241');rect(x-12,48,24,8,'#b9a786');
  ellipse(x,58,9,5,night?'#e2b97a':'#e4d4ad');
  if(night){ctx.save();ctx.globalAlpha=.11;ellipse(x,83,27,24,'#efc98a');ctx.restore();}
 }
}
function drawBarBack(){
 rect(306,192,445,86,'#493f36');
 rect(314,198,429,73,'#806b50');
 for(let i=0;i<7;i++){
  const x=325+i*59;
  rect(x,207,49,54,'#5b4b3d');
  rect(x+4,211,41,45,'#927a5b');
  line(x+4,230,x+45,230,'#b39b73');
 }
 // Máquina de café y tazas.
 rect(458,168,75,43,'#353c3a');rect(465,174,61,29,'#a0a08b');
 rect(470,178,18,14,'#3c4a45');rect(494,178,27,5,'#d4c8a8');
 rect(474,198,42,4,'#4a4940');rect(481,202,7,9,'#c8b888');rect(506,202,7,9,'#c8b888');
 for(let i=0;i<4;i++){const x=555+i*31;rect(x,181,19,18,'#e1d4b8');rect(x+2,176,15,5,'#b9a786');}
 rect(605,175,28,25,'#ad8d65');rect(609,179,20,17,'#34443b');
}
function drawBarFront(){
 rect(290,248,478,48,'#4b4037');
 rect(297,253,464,36,'#755e47');
 for(let i=0;i<8;i++){
  const x=306+i*56;
  rect(x,258,48,25,'#624d3d');
  rect(x+3,261,42,19,'#81694d');
 }
 rect(283,244,492,10,'#d0b98d');
 rect(279,239,500,7,'#e0cfaa');
 line(285,247,773,247,'#f0dfb8',1);
 label('CAFÉ REPÚBLICA',529,278,10,'#e3d2ac','center','Exo 2');
}
function drawPlant(x,y){
 ellipse(x,y+4,18,5,'#343a32');
 rect(x-13,y-18,26,20,'#8a6d55','#4f493d');
 rect(x-16,y-21,32,5,'#b29a75');
 line(x,y-19,x-2,y-53,'#405b42',3);
 line(x-1,y-30,x-16,y-43,'#405b42',3);
 line(x-1,y-37,x+14,y-52,'#405b42',3);
 ellipse(x-17,y-44,10,5,'#58724e');ellipse(x+14,y-53,10,5,'#647c54');ellipse(x,y-57,9,6,'#506b48');
}
function drawChair(x,y){
 // Silla de madera oscura con respaldo y asiento de cuero.
 rect(x-12,y-18,24,7,'#493e35');rect(x-10,y-16,20,4,'#80664b');
 rect(x-11,y-8,22,15,'#725a43');
 rect(x-13,y-10,26,5,'#b59a72');
 rect(x-10,y+4,3,16,'#443c32');rect(x+7,y+4,3,16,'#443c32');
 rect(x-13,y-21,26,4,'#8d7353');
}
function drawTable(t){
 const [lx,rx]=[t.x-50,t.x+50];
 drawChair(lx,t.y+24);drawChair(rx,t.y+24);
 drawChair(t.x-2,t.y-37);
 ellipse(t.x,t.y+7,48,23,'#493d33');
 ellipse(t.x,t.y+2,48,22,'#b09269','#604c39');
 ellipse(t.x,t.y-2,43,18,'#c0a078');
 ellipse(t.x-9,t.y-7,15,3,'#d1b68a');
 ellipse(t.x,t.y+27,5,4,'#403b33');
}
function drawScene(now){
 gameTime=now;
 const night= isNight();
 drawWall();drawFloor(night);
 drawWindow(35,night);drawWindow(575,night);
 drawWallObjects(night);
 drawBarBack();
 // Mila está detrás de la cubierta; el faldón de la barra tapa su parte inferior.
 drawCharacter(635,195,milaAvatar,0,'down');
 label('MILA',649,191,9,'#e7dfca','center','Exo 2');
 drawBarFront();
 drawPlant(34,493);drawPlant(920,493);
 // Una clienta ocupa una mesa junto a la ventana.
 drawCharacter(142,333,customerAvatar,0,'down');
 tables.forEach(drawTable);
 if(sittingAt>=0&&sittingSeat){
  drawCityCharacter(ctx,{x:sittingSeat.x-13,y:sittingSeat.y-30,w:27,h:30,dir:'down'},avatar);
 }else drawCharacter(player.x,player.y,avatar,player.step,player.dir,player.moving,player.gait);
 if(window.CiudadCafeOnline?.draw)window.CiudadCafeOnline.draw(ctx,drawCharacter);
 if(now-toastAt<1700){
  ctx.save();ctx.globalAlpha=Math.max(0,1-(now-toastAt)/1700);
  rect(412,310,136,25,'#1d2927dd','#857b66');
  label('CAFÉ REPÚBLICA',480,327,10,'#e7dfca','center','Exo 2');
  ctx.restore();
 }
 requestAnimationFrame(drawScene);
}
function clampPlayer(){
 player.x=Math.max(22,Math.min(W-player.w-22,player.x));
 player.y=Math.max(292,Math.min(H-player.h-25,player.y));
}
function move(dt){
 if(sittingAt>=0||!document.hasFocus())return;
 let dx=0,dy=0;
 if(keys.has('ArrowLeft')||keys.has('a'))dx--;
 if(keys.has('ArrowRight')||keys.has('d'))dx++;
 if(keys.has('ArrowUp')||keys.has('w'))dy--;
 if(keys.has('ArrowDown')||keys.has('s'))dy++;
 if(dx||dy){
  player.target=null;
  const n=Math.hypot(dx,dy);
  player.x+=dx/n*2.7*dt;player.y+=dy/n*2.7*dt;
 }else if(player.target){
  const tx=player.target.x-player.x,ty=player.target.y-player.y,d=Math.hypot(tx,ty);
  if(d<3){player.target=null;}else{player.x+=tx/d*Math.min(d,2.5*dt);player.y+=ty/d*Math.min(d,2.5*dt);dx=tx;dy=ty;}
 }
 player.moving=!!(dx||dy);
 if(player.moving){
  player.gait+=dt*.34;player.step=Math.floor(gameTime/170)%2;
  if(Math.abs(dx)>Math.abs(dy))player.dir=dx<0?'left':'right';else player.dir=dy<0?'up':'down';
 }else{player.step=0;player.gait=0;}
 clampPlayer();
}
let prev=0;
function updateLoop(now){
 const dt=Math.min(2.2,(now-prev||16.67)/16.67);prev=now;move(dt);requestAnimationFrame(updateLoop);
}
function restAt(index){
 const t=tables[index];
 const seat=t.seats.reduce((best,s)=>Math.hypot(player.x+13-s.x,player.y+38-s.y)<Math.hypot(player.x+13-best.x,player.y+38-best.y)?s:best,t.seats[0]);
 sittingAt=index;sittingSeat=seat;player.target=null;
 if(wellbeing&&Date.now()-lastRestAt>3*60*1000){wellbeing.change({mood:3});lastRestAt=Date.now();}
 setStatus('Te sentaste junto a la ventana. Pulsa E para levantarte.');
}
function interact(){
 if(sittingAt>=0){sittingAt=-1;sittingSeat=null;setStatus('Te levantaste.');return;}
 const px=player.x+13,py=player.y+35;
 if(py<330&&px>290&&px<790){$('orders').scrollIntoView({behavior:'smooth',block:'center'});setStatus('Mila te espera en la barra.');return;}
 let chosen=-1,dist=1e9;
 tables.forEach((t,i)=>{const d=Math.hypot(px-t.x,py-t.y);if(d<dist){dist=d;chosen=i;}});
 if(dist<105)restAt(chosen);else setStatus('Acércate a una mesa o a la barra.');
}
function onKeyDown(e){
 const tag=e.target&&e.target.tagName;if(['INPUT','SELECT','TEXTAREA','BUTTON'].includes(tag))return;
 const key=e.key.length===1?e.key.toLowerCase():e.key;
 if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d','e'].includes(key))e.preventDefault();
 keys.add(key);
 if(key==='e')interact();
}
window.addEventListener('keydown',onKeyDown);
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>keys.clear());
canvas.addEventListener('pointerdown',e=>{
 const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*W/r.width,y=(e.clientY-r.top)*H/r.height;
 if(y<305&&x>280&&x<800){$('orders').scrollIntoView({behavior:'smooth',block:'center'});setStatus('La barra de Mila.');return;}
 let chosen=-1,dist=90;
 tables.forEach((t,i)=>{const d=Math.hypot(x-t.x,y-(t.y+10));if(d<dist){dist=d;chosen=i;}});
 if(chosen>=0){restAt(chosen);return;}
 sittingAt=-1;sittingSeat=null;
 player.target={x:Math.max(22,Math.min(W-player.w-22,x-player.w/2)),y:Math.max(292,Math.min(H-player.h-25,y-player.h))};
});
$('sound-toggle').addEventListener('click',async()=>{
 ambientOn=!ambientOn;
 $('sound-toggle').textContent=ambientOn?'♫ Ambiente: on':'♫ Ambiente: off';
 $('sound-toggle').setAttribute('aria-pressed',String(ambientOn));
 if(ambientOn){
  try{
   audio=audio||new (window.AudioContext||window.webkitAudioContext)();await audio.resume();
   if(!window.__cafeAmbience){
    const o=audio.createOscillator(),gain=audio.createGain();o.type='sine';o.frequency.value=146.83;gain.gain.value=.009;
    o.connect(gain);gain.connect(audio.destination);o.start();window.__cafeAmbience={osc:o,gain};
   }
   window.__cafeAmbience.gain.gain.setTargetAtTime(.009,audio.currentTime,.15);
  }catch{ambientOn=false;}
 }else if(window.__cafeAmbience&&audio)window.__cafeAmbience.gain.gain.setTargetAtTime(0,audio.currentTime,.15);
});
window.CiudadCafeBridge={
 getState:()=>({x:Math.round(player.x),y:Math.round(player.y),dir:player.dir,step:player.step,avatar}),
 getUserName:()=>String(rawAvatar.nombre||'Visitante').slice(0,20)
};
nextOrder();updateScore();requestAnimationFrame(drawScene);requestAnimationFrame(updateLoop);
})();