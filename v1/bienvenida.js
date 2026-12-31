// Preguntas de bienvenida: las ve quien crea su cuenta y todavía no tiene academia.
// Viven en su propio shadow DOM para no mezclar estilos con el resto de la app.
// La app las abre con PilasBienvenida.abrir({correo,clave,guardar,crear,salir,error}).
{
const CSS=`:host{all:initial;position:fixed;inset:0;z-index:52;overflow:hidden auto;overscroll-behavior:contain;color-scheme:dark;--n:#0F1B3D;--n2:#1C2A56;--ln:#33416F;--m:#F5F3EE;--g:#AEB6CE;--s:#FFD23F;--sale:cubic-bezier(.2,.8,.2,1);--salta:cubic-bezier(.3,1.35,.5,1)}
*{box-sizing:border-box;min-width:0}
:host{background:var(--n);color:var(--m);font:17px/1.5 'DM Sans',system-ui,sans-serif;-webkit-tap-highlight-color:transparent}
h1,h2,.logo,.num,.rueda button,.frase,.inp{font-family:Manrope,system-ui,sans-serif;font-weight:800;letter-spacing:-.035em}
h1{font-size:clamp(32px,8.6vw,46px);line-height:1.06;margin:0;text-wrap:balance;outline:0}
h2{font-size:22px;line-height:1.2;margin:0 0 6px}
p{margin:0}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer;touch-action:manipulation}
:focus-visible{outline:2px solid var(--m);outline-offset:3px}
.sub{color:var(--g)}
#app{position:relative;min-height:100dvh;max-width:560px;margin:auto;display:flex;flex-direction:column;padding:env(safe-area-inset-top) 24px 0}
#barra{display:flex;align-items:center;gap:16px;height:64px}
#barra[hidden]{display:none}
#barra button{height:44px;color:var(--g);font-weight:600;font-size:15px}
#atras{width:44px;margin-left:-14px;display:grid;place-items:center}
#av{flex:1;display:flex;gap:4px}
#av i{flex:1;height:3px;background:var(--ln);position:relative;overflow:hidden}
#av i::after{content:"";position:absolute;inset:0;background:var(--m);transform:scaleX(var(--v,0));transform-origin:left;transition:transform .5s var(--sale)}
#esc{flex:1;display:flex;flex-direction:column;transition:opacity .18s,transform .18s}
#esc.sal{opacity:0;transform:translateY(-10px)}
#esc.ent{animation:ent .5s var(--sale)}
@keyframes ent{from{opacity:0;transform:translateY(22px)}}
.cab{position:relative}
.cpo{flex:1;display:flex;flex-direction:column;justify-content:center;padding:14px 0}
#pie{position:sticky;bottom:0;padding:12px 0 calc(24px + env(safe-area-inset-bottom));background:var(--n);z-index:3}
#pie:empty{display:none}
.cta{width:100%;min-height:58px;border-radius:6px;background:var(--s);color:var(--n);font-weight:700;font-size:18px;padding:8px 20px;transition:background .2s,color .2s,transform .12s}
.cta:active{transform:scale(.985)}
.cta:disabled{background:var(--n2);color:var(--g);cursor:default}
.sec{width:100%;min-height:48px;margin-top:4px;color:var(--g);font-weight:600}
/* el ojo: uno solo, viaja entre pantallas */
#ojo{position:absolute;left:0;top:0;width:320px;height:320px;transform-origin:0 0;pointer-events:none;z-index:5;transition:transform .75s var(--sale);will-change:transform}
#ojo.ya{transition:none}
#ojo svg{display:block;width:100%;height:100%;overflow:visible}
#parp{clip-path:ellipse(var(--an,75%) var(--ab,75%) at 50% 50%);transition:clip-path .45s var(--salta)}
#parp.cierra{clip-path:ellipse(60% 2.5% at 50% 50%);transition:clip-path .09s}
#pup{transition:transform .28s var(--sale)}
/* los párpados: solo salen para dudar, y el ojo sigue redondo */
#par1,#par2{transition:transform .5s var(--sale)}
.duda #par1{transform:rotate(-6deg) translateY(100px)}.duda #par2{transform:rotate(-3deg) translateY(-42px)}
#piel g{animation:rueda .65s var(--sale)}
@keyframes rueda{from{transform:rotate(-200deg);opacity:0}}
#piel path,#piel line{fill:none;stroke-linecap:round}
i.a{display:block;pointer-events:none}
/* inicio */
.logo{font-size:min(39vw,190px);line-height:1}
.logo svg{width:1.971em;height:1.068em;margin:.055em 0 -.123em;display:block;overflow:visible}
.logo.ch{font-size:44px}
.ini .cpo{justify-content:flex-end;gap:16px}.ini .logo{margin-bottom:.2em}
/* rueda */
.rueda{height:300px;overflow-y:auto;scroll-snap-type:y mandatory;scrollbar-width:none;margin:0 -24px;padding:0 24px;overscroll-behavior:contain;outline-offset:-3px}
.rueda::-webkit-scrollbar{display:none}
.rueda::before,.rueda::after{content:"";display:block;height:120px}
.rueda button{display:block;height:60px;scroll-snap-align:center;font-size:clamp(34px,10.4vw,46px);line-height:60px;white-space:nowrap;text-align:left;opacity:.2;transform-origin:left;transform:scale(.8);transition:opacity .2s,transform .2s}
.rueda button.on{opacity:1;transform:none}
.rueda button.c1{opacity:.42;transform:scale(.88)}
.q-que .a{position:absolute;right:-86px;top:0;width:210px;height:210px}
.q-que h1{padding:28px 130px 0 0;min-height:200px}
.q-que .cpo{padding-top:0}
.lnk{color:var(--m);text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--g);min-height:44px;text-align:left;font-size:16px;margin-top:12px}
/* nombre */
.inp{width:100%;background:none;border:0;border-bottom:2px solid var(--ln);border-radius:0;color:var(--m);font-size:38px;padding:10px 0 12px;caret-color:var(--s);outline:0}
.inp:focus{border-color:var(--m)}
.inp::placeholder{color:#5F6C97}
.inp.dos{font-size:24px;margin-top:28px}
/* el ojo se asoma por el borde derecho y el título queda a su lado: nunca suelto en la esquina */
.q-nom .cab,.q-don .cab,.q-pag .cab,.q-can .cab{min-height:158px;padding:22px 92px 0 0}
.q-nom .a,.q-don .a,.q-pag .a,.q-can .a{position:absolute;right:-70px;top:4px;width:150px;height:150px}
.q-nom .cpo{justify-content:flex-start;padding-top:30px}
/* cuantos */
.cu{display:flex;align-items:center;justify-content:space-between;margin-top:22px}
.num{font-size:clamp(84px,25vw,120px);line-height:.95;font-variant-numeric:tabular-nums}
.q-cua .a{width:96px;height:96px}
.gente{display:grid;grid-template-columns:repeat(var(--c,12),1fr);gap:clamp(6px,2vw,11px);touch-action:none;cursor:pointer;padding:8px 0}
.gente i{aspect-ratio:1;border-radius:50%;background:var(--n2);transition:background .15s,transform .25s var(--salta)}
.gente i.on{background:var(--m)}.gente i.ult{transform:scale(1.35)}
.aj{display:flex;gap:10px;margin-top:20px;align-items:center}
.aj button{width:52px;height:48px;border-radius:6px;background:var(--n2);font-size:24px;line-height:1}
.aj p{flex:1;font-size:15px;line-height:1.35}
/* donde */
.objs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));border-top:1px solid var(--ln);border-left:1px solid var(--ln)}
.objs button{border-right:1px solid var(--ln);border-bottom:1px solid var(--ln);padding:16px 14px 14px;text-align:left;font-weight:600;line-height:1.2;transition:background .2s,color .2s}
.objs svg{display:block;width:58px;height:58px;margin-bottom:12px;transition:transform .35s var(--salta)}
.objs [aria-pressed=true]{background:var(--m);color:var(--n)}
.objs [aria-pressed=true] svg{transform:rotate(-7deg) scale(1.14)}
.dice{min-height:52px;padding-top:14px;color:var(--g)}
/* frases */
.q-pas .cab{--o:min(86vw,39dvh,400px);height:var(--o)}
.q-pas .a{position:absolute;right:calc(var(--o)*-.3 - 24px);top:0;width:var(--o);height:var(--o)}
.q-pas .cpo{justify-content:flex-end;padding-bottom:26px}
.frase{font-size:clamp(36px,10.6vw,54px);line-height:1.06;touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:grab;text-wrap:balance}
.quien{color:var(--g);margin-bottom:12px}
.fz{transition:transform .28s var(--sale),opacity .28s}
.tres{display:grid;grid-template-columns:repeat(3,1fr);border:1px solid var(--ln);border-radius:6px;overflow:hidden}
.tres button{min-height:62px;font-weight:700;border-left:1px solid var(--ln);transition:background .15s,color .15s}
.tres button:first-child{border:0}
.tres button.on{background:var(--m);color:var(--n)}
/* filas */
.filas{border-top:1px solid var(--ln)}
.filas button{display:flex;width:100%;align-items:center;gap:14px;text-align:left;border-bottom:1px solid var(--ln);min-height:66px;padding:12px 0;font-size:20px;font-weight:600;line-height:1.25;transition:padding .3s var(--sale)}
.filas button span{flex:1}
.filas small{display:block;font-size:15px;font-weight:400;color:var(--g)}
.filas b{width:28px;height:28px;border:2px solid #6A77A3;border-radius:5px;display:grid;place-items:center;flex:none}
.filas b svg{width:18px;opacity:0;transform:scale(.4);transition:.25s var(--salta)}
.filas [aria-pressed=true] b{background:var(--m);border-color:var(--m);color:var(--n)}
.filas [aria-pressed=true] b svg{opacity:1;transform:none}
/* horas */
.aro{position:relative;width:min(100%,320px,46dvh);aspect-ratio:1;margin:0 auto;touch-action:none;cursor:grab;border-radius:50%}
.aro svg{width:100%;height:100%;display:block}
.aro .cen{position:absolute;inset:0;display:grid;place-content:center;text-align:center;pointer-events:none}
.aro .num{font-size:88px;font-variant-numeric:normal}
.q-hor .eq{text-align:center;min-height:56px;margin-top:22px;font-size:19px;line-height:1.35}
/* final */
.claro{background:var(--m);color:var(--n);margin:0 calc(50% - 50vw);padding:32px max(24px,calc(50vw - 256px)) 36px;flex:1;color-scheme:light}
.claro .sub,.claro small{color:#545D78}
.hero{padding:26px 0 34px}
.hero h1{margin-top:34px}.hero p{margin-top:14px;font-size:18px}
.hace{padding:16px 0;border-bottom:1px solid #D9D6CC;line-height:1.4}
.hace:first-of-type{border-top:1px solid #D9D6CC}
.hace b{display:block;margin-bottom:3px}
.par{display:flex;justify-content:space-between;gap:20px;padding:13px 0;border-bottom:1px solid #D9D6CC;line-height:1.35}
.par>:first-child{flex:1}.par>:last-child{font-weight:700;text-align:right;flex:none;max-width:56%}
.par small{display:block;font-size:14px;font-weight:400}
.blq+.blq{margin-top:34px}
.pq{font-size:14px;line-height:1.45;margin-top:12px}.pq button{color:var(--m);text-decoration:underline;text-underline-offset:3px;padding:8px 0}
.osc:disabled{opacity:.6}.lnk2{display:block;min-height:48px;margin-top:6px;font-weight:600;text-decoration:underline;text-underline-offset:4px}
.osc{width:100%;min-height:58px;border-radius:6px;background:var(--n);color:var(--m);font-weight:700;font-size:18px;margin-top:30px}
@media(max-height:840px) and (max-width:899px){.objs{grid-template-columns:repeat(3,minmax(0,1fr))}.objs button{padding:16px 10px;font-size:15px}}
@media(max-height:700px) and (max-width:899px){.rueda{height:240px}.rueda::before,.rueda::after{height:90px}.q-que h1{min-height:160px}.q-que .a{width:170px;height:170px}.objs svg{width:42px;height:42px;margin-bottom:8px}.objs{grid-template-columns:repeat(3,minmax(0,1fr))}.objs button{padding:14px 10px;font-size:15px}.gente{--c:15;gap:6px}.cpo{padding:10px 0}.cu{margin-top:10px}.num{font-size:76px}.q-cua .a{width:74px;height:74px}.aj{margin-top:8px}.q-hor .aro{width:min(100%,37dvh)}.aro .num{font-size:66px}.q-hor .eq{font-size:17px;margin-top:14px;min-height:46px}.filas button{min-height:54px;font-size:18px;padding:8px 0}.q-nom .cab,.q-don .cab,.q-pag .cab,.q-can .cab{min-height:128px;padding-top:12px}.q-nom .a,.q-pag .a,.q-can .a,.q-don .a{width:124px;height:124px;right:-60px;top:0}#pie{padding-bottom:calc(16px + env(safe-area-inset-bottom))}}
@media(min-width:900px){
 #app{max-width:1120px;padding-inline:40px}
 h1{font-size:60px}
 #esc.dos{display:grid;grid-template-columns:1fr 1fr;gap:80px;align-items:center}
 #pie{width:480px;margin-left:auto;padding-bottom:44px}
 .dos .cpo{padding:0}
 .q-que h1{padding:0;min-height:0}.q-que .a{position:static;width:340px;height:340px;margin:0 0 40px}
 .q-que .rueda{height:420px;margin:0;padding:0}.rueda::before,.rueda::after{height:180px}.rueda button{font-size:56px}
 .q-nom .cab,.q-don .cab,.q-pag .cab,.q-can .cab{min-height:0;padding:0}
 .q-nom .a,.q-don .a,.q-pag .a,.q-can .a{position:static;width:180px;height:180px;margin:0 0 36px}
 .q-pas .cab{height:auto}.q-pas .a{position:static;width:360px;height:360px;margin:0 auto}.q-pas .cpo{justify-content:center}
 .q-nom .cpo{padding:0}
 .ini{padding-bottom:0}.logo{font-size:250px}.logo.ch{font-size:56px}
 .ini .cpo{flex:none;margin-top:auto;max-width:640px}.ini~#pie{margin-left:0}
 .aro{width:min(400px,56dvh)}.aro .num{font-size:120px}
 .claro{padding-inline:max(40px,calc(50vw - 520px))}
 .cols{display:grid;grid-template-columns:1fr 1fr;gap:80px}.cols .blq+.blq{margin:0}
 .hero h1{max-width:18ch}.osc{max-width:480px}
}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
const HTML=`<main id="app">
<div id="barra" hidden><button id="atras" aria-label="Volver"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M15 4l-8 8 8 8"/></svg></button><div id="av" role="img" aria-label="Avance"></div><button id="salta">Saltar</button></div>
<div id="esc"></div>
<div id="pie"></div>
<div id="ojo" class="ya" aria-hidden="true"><div id="parp"><svg viewBox="-130 -130 260 260"><clipPath id="bola"><circle r="131"/></clipPath><clipPath id="iris"><circle r="86"/></clipPath><circle r="130" fill="#F5F3EE"/><circle r="86" fill="#FFD23F"/><g id="piel"></g><g id="pup"><circle r="42" fill="#0F1B3D" stroke="#FFD23F" stroke-width="8" paint-order="stroke"/></g><g clip-path="url(#bola)"><path id="par1" d="M-150 -330H150V-130H-150Z" fill="#3E4D80"/><path id="par2" d="M-150 130H150V330H-150Z" fill="#3E4D80"/></g></svg></div></div>
</main>`;
let host=null;
const cerrar=()=>{if(host)host.remove();host=null};
function abrir(op){
cerrar();const h=document.createElement('div');h.id='bienvenida';h.setAttribute('role','dialog');h.setAttribute('aria-modal','true');h.setAttribute('aria-label','Preguntas de bienvenida');
host=h;const raiz=h.attachShadow({mode:'open'});raiz.innerHTML='<style>'+CSS+'</style>'+HTML;document.body.append(h);
montar(h,raiz,op);
}
function montar(host,raiz,op){
const $=i=>raiz.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const N='#0F1B3D',M='#F5F3EE';
const quieto=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Dibujos que se pone el iris según el rubro
const linN=(d,w=7)=>`<path d="${d}" stroke="${N}" stroke-width="${w}"/>`,linM=(d,w=9)=>`<path d="${d}" stroke="${M}" stroke-width="${w}"/>`;
const giro=(n,f)=>Array.from({length:n},(_,i)=>`<g style="animation:none" transform="rotate(${i*360/n})">${f}</g>`).join('');
const EMOJI={tenis:'🎾',padel:'🎾',futbol:'⚽',basquet:'🏀',voley:'🏐',natacion:'🏊',baile:'🩰',artes:'🥋',gimnasia:'🤸',musica:'🎵',arte:'🎨',idiomas:'🗣️',tareas:'📚',ajedrez:'♟️'};
// Pocos trazos y gruesos. La pupila descansa arriba, en (2,-34): cada dibujo vive debajo o alrededor de ella.
const fijo=(t,f)=>`<g style="animation:none" transform="${t}">${f}</g>`;
const PIEL={
 tenis:linM('M-88 6Q14 -4 22 88',11),
 padel:[[-48,28],[-16,28],[16,28],[48,28],[-32,56],[0,56],[32,56]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="9" fill="${N}"/>`).join(''),
 futbol:linN('M0 -34L38 52M0 -34L-38 52M0 -34L-70 -23M0 -34L70 -23',8)+[72,144,216,288].map(a=>fijo(`rotate(${a})`,`<path d="M-28 -81.500L-17 -60H17L28 -81.500A86 86 0 0 0 -28 -81.500Z" style="fill:${N}"/>`)).join(''),
 beisbol:fijo('rotate(-52)',linN('M-62 -60Q0 0 -62 60',7)+[-40,-20,0,20,40].map(y=>{const x=-31-y*y*.0086;return linN(`M${x-11} ${y-y*.15}L${x+11} ${y+y*.15}`,6)}).join('')),
 basquet:linN('M-84 -8Q0 70 84 -8M2 0V84M-60 -58Q-66 14 -34 76M60 -58Q66 14 34 76',7),
 natacion:linM('M-76 30q12.700 -16 25.300 0t25.300 0t25.300 0t25.300 0t25.300 0t25.300 0M-61 58q10.200 -14 20.300 0t20.300 0t20.300 0t20.300 0t20.300 0t20.300 0',10),
 baile:linM('M-60 2A64 64 0 0 0 44 44M-40 -2A44 44 0 0 0 22 22',10),
 musica:`<ellipse cx="-28" cy="59" rx="13" ry="10" fill="${N}"/><ellipse cx="22" cy="53" rx="13" ry="10" fill="${N}"/><path d="M-19 58V26L31 20V52" stroke="${N}" stroke-width="8" style="stroke-linecap:butt;stroke-linejoin:miter"/><path d="M-19 30L31 24" stroke="${N}" stroke-width="13" style="stroke-linecap:butt"/>`,
 artes:`<rect x="-130" y="32" width="260" height="28" fill="${N}"/><path d="M-6 46L-30 100M-2 46L22 100" stroke="${N}" stroke-width="20" style="stroke-linecap:butt"/><rect x="-22" y="26" width="36" height="40" rx="5" fill="${N}" stroke="${M}" stroke-width="5"/>`,
 gimnasia:linM('M-64 22C-50 2 -26 24 -30 48S-52 60 -46 42S-6 16 -2 46S-24 62 -18 42S22 16 26 46S4 62 10 42S40 18 60 34',8),
 tareas:linM('M-74 -40H74M-85 -8H85M-82 24H82M-66 54H66',7),
 condominio:[-34,-2,30].flatMap(x=>[30,60].map(y=>`<rect x="${x-11}" y="${y-11}" width="22" height="22" fill="${x==-2&&y==30?M:N}"/>`)).join(''),
 voley:`<g style="animation:none" clip-path="url(#iris)">${linN('M-4 -34Q-8 40 50 90M-100 -6Q-40 -8 -2 22M-90 40Q-40 22 12 48M20 -20Q44 14 100 20',7)}</g>`,
 arte:[196,158,120,82,44].map((a,i)=>`<circle cx="${(60*Math.cos(a*Math.PI/180)).toFixed(1)}" cy="${(60*Math.sin(a*Math.PI/180)).toFixed(1)}" r="13" fill="${i%2?M:N}"/>`).join(''),
 idiomas:`<path d="M-54 18H50V58H-18L-36 76V58H-54Z" fill="${M}" style="fill:${M}"/><text x="-2" y="47" text-anchor="middle" fill="${N}" style="font:800 28px Manrope,system-ui,sans-serif;letter-spacing:-.03em">hello</text>`,
 ajedrez:`<g style="animation:none" clip-path="url(#iris)">${[-3,-2,-1,0,1,2].flatMap(x=>[-3,-2,-1,0,1,2].map(y=>(x+y)%2?`<rect x="${x*32}" y="${y*32}" width="32" height="32" fill="${N}"/>`:'')).join('')}</g>`,
 otra:''};
const RUB=[['tenis','Tenis'],['padel','Pádel'],['futbol','Fútbol'],['beisbol','Béisbol'],['basquet','Básquet'],['voley','Voleibol'],['natacion','Natación'],['baile','Baile'],['artes','Artes marciales'],['gimnasia','Gimnasia'],['musica','Música'],['arte','Arte'],['idiomas','Idiomas'],['tareas','Tareas dirigidas'],['ajedrez','Ajedrez'],['condominio','Un condominio'],['otra','Otra cosa']];
const dib=s=>`<svg viewBox="0 0 58 58" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${s}</svg>`;
const DON=[['cuaderno','Un cuaderno','Que no se moje.',dib('<path d="M14 6h32v46H14zM8 14h10M8 24h10M8 34h10M8 44h10M26 18h14M26 26h14M26 34h8"/>')],
['excel','Excel o Sheets','Hasta que alguien borra una fórmula.',dib('<path d="M6 10h46v38H6zM6 20h46M6 29.500h46M6 39h46M20 10v38M36 10v38"/><path d="M20 20h16v9.500H20z" fill="currentColor"/>')],
['chat','El chat','Busca que busca, conversación por conversación.',dib('<path d="M6 8h46v32H28L16 51V40H6zM16 19h26M16 28h16"/>')],
['capturas','Capturas en el teléfono','¿Cuál de las 4.000 fotos era?',dib('<path d="M15 4h28v50H15zM15 12h28M15 45h28"/><path d="M21 38l7-10 5 6 3-4 4 8z" fill="currentColor"/>')],
['cabeza','En la cabeza','Mis respetos.',dib('<path d="M18 53V43c-7-4-10-10-10-17C8 14 17 6 29 6s20 8 20 19l4 9-5 2v8H37v9"/><path d="M22 26a7 7 0 1 1 9 7v3M31 42v.1"/>')],
['app','Otra app','Aquí queremos saber qué le falta.',dib('<path d="M8 8h18v18H8zM32 8h18v18H32zM8 32h18v18H8zM41 33v16M33 41h16"/>')]];
const FRA={manana:['Profe, mañana te pago.','Un representante, el día 5','Vecino, la quincena que viene te pago.','El del 4-B, el día 5','Cobras por WhatsApp con un toque. El mensaje ya lleva el mes, el monto y tus datos de pago.'],
capture:['Te mandé el capture, ¿no te llegó?','Una mamá, 10:40 de la noche','Te mandé el capture, ¿no te llegó?','La del 7-A, 10:40 de la noche','La familia reporta su pago en un link, con la foto. Tú lo apruebas y queda anotado.'],
noviembre:['¿Noviembre? Yo ese ya lo pagué.','Alguien muy seguro de sí mismo','¿Noviembre? Yo ese ya lo pagué.','Un vecino muy seguro de sí mismo','La ficha de cada alumno dice qué mes está pago, cuánto y cuándo.'],
tasa:['¿A qué tasa te pago?','Todos, todos los días','¿A qué tasa te pago?','Todo el edificio, todos los días','Pilas lee sola la tasa del BCV y saca el monto en bolívares.'],
quedo:['¿Y cuánto te quedó este mes?','Tu pareja, con toda razón','¿Y en qué se va la cuota?','La asamblea, con toda razón','Finanzas te dice cuánto entró, cuánto salió y cuánto te quedó.']};
const FK=Object.keys(FRA),PAG=[['Pago móvil','A la tasa del día'],['Zelle',''],['Binance','USDT'],['Efectivo USD','Billete en mano'],['Otra forma','']];
const CHK='<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="3"><path d="M3 9.500l4 4L15 4.500"/></svg>';
const LOGO=c=>`<div class="logo ${c}" role="img" aria-label="pilas"><svg viewBox="0 0 197.1 106.8"><path fill="currentColor" d="M26.6 84.3Q19 84.3 13.7 80.9V106.8H0V28.8H12V31.7Q12.5 31.4 13 31Q18.2 27.3 25.9 27.3Q33.7 27.3 39.4 31Q45.2 34.7 48.3 41.1Q51.5 47.5 51.5 55.8Q51.5 63.9 48.4 70.3Q45.3 76.8 39.7 80.5Q34.1 84.3 26.6 84.3ZM24.4 72.2Q28.8 72.2 31.6 70Q34.4 67.8 35.8 64.1Q37.1 60.3 37.1 55.8Q37.1 51.3 35.7 47.6Q34.3 43.8 31.4 41.6Q28.5 39.4 23.9 39.4Q19.6 39.4 17 41.4Q14.4 43.5 13.2 47.2Q12 50.9 12 55.8Q12 60.7 13.2 64.4Q14.4 68.1 17.1 70.1Q19.9 72.2 24.4 72.2ZM57.2 28.8h13.6v54h-13.6zM80.8 0h13.6v82.8h-13.6zM116.5 84.3Q110.7 84.3 106.7 82.1Q102.6 79.8 100.6 76.1Q98.5 72.4 98.5 67.9Q98.5 64.1 99.6 61Q100.8 57.9 103.4 55.6Q105.9 53.2 110.3 51.6Q113.3 50.5 117.4 49.6Q121.6 48.8 126.8 48Q129.9 47.5 133.4 47Q133 43.7 131.2 41.9Q128.9 39.7 123.5 39.7Q120.5 39.7 117.2 41.1Q114 42.6 112.7 46.3L100.4 42.4Q102.4 35.7 108.1 31.5Q113.7 27.3 123.5 27.3Q130.6 27.3 136.2 29.5Q141.7 31.7 144.6 37.1Q146.2 40.1 146.5 43.1Q146.8 46.1 146.8 49.8V82.8H134.9V76.1Q131.7 80 128.1 81.8Q123.5 84.3 116.5 84.3ZM119.4 73.6Q123.1 73.6 125.7 72.3Q128.3 70.9 129.8 69.2Q131.3 67.5 131.9 66.4Q132.9 64.2 133.1 61.2Q133.2 59.5 133.2 58Q129.9 58.6 127.5 59Q123.7 59.8 121.4 60.3Q119.1 60.8 117.4 61.5Q115.4 62.3 114.2 63.2Q112.9 64.1 112.4 65.2Q111.8 66.3 111.8 67.7Q111.8 69.5 112.7 70.9Q113.6 72.2 115.3 72.9Q117 73.6 119.4 73.6ZM174.3 84.3Q164.1 84.3 157.8 79.7Q151.5 75 150.2 66.6L164.1 64.5Q164.9 68.3 167.9 70.4Q170.8 72.6 175.3 72.6Q179 72.6 181 71.2Q183 69.8 183 67.2Q183 65.6 182.2 64.6Q181.4 63.6 178.6 62.7Q175.8 61.8 170 60.2Q163.4 58.5 159.4 56.4Q155.5 54.3 153.7 51.4Q152 48.4 152 44.3Q152 39.1 154.6 35.3Q157.3 31.4 162.1 29.4Q166.9 27.3 173.5 27.3Q179.8 27.3 184.7 29.2Q189.6 31.2 192.7 34.8Q195.7 38.4 196.4 43.3L182.5 45.8Q182.1 42.8 179.9 41Q177.6 39.3 173.8 39Q170 38.7 167.8 40Q165.5 41.2 165.5 43.6Q165.5 45 166.5 45.9Q167.4 46.9 170.5 47.9Q173.6 48.9 179.9 50.5Q186 52.1 189.8 54.2Q193.5 56.3 195.2 59.3Q196.9 62.3 196.9 66.5Q196.9 74.8 190.9 79.5Q184.9 84.3 174.3 84.3Z"/><circle class="a" cx="64" cy="12.6" r="12.6" fill="none"/></svg></div>`;
const TODOS=['ini','que','nom','cua','don','pas','can','hor','pag','fin','listo'];
const pasos=()=>condo()?TODOS.filter(p=>!['don','hor','pag'].includes(p)):TODOS;
const grupos=()=>pasos().filter(p=>!['ini','can','fin','listo'].includes(p));
const vacio=()=>({paso:'ini',que:'',nom:'',otra:'',cua:0,don:[],f:0,pas:{},can:'',hor:0,pag:[]});
let R=vacio(),ocupado=false;
const condo=()=>R.que==='condominio',rub=k=>(RUB.find(r=>r[0]===k)||['',''])[1];
const duele=()=>{const s=FK.filter(k=>R.pas[k]===2);return s.length?s:FK.filter(k=>R.pas[k]===1)};
const frase=k=>FRA[k][condo()?2:0];
const max=120,MH=30,cuanto=(v,m)=>v>=m?m+' o más':String(v);
const diasT=()=>Math.round(R.hor*12/8);

/* ---- el ojo ---- */
const ojo=$('ojo'),parp=$('parp'),pup=$('pup');let cen=[0,0],tam=1,piel=null;
function poner(x,y,d,ya){const s=d/320;cen=[x,y];tam=d;ojo.classList.toggle('ya',!!ya);ojo.style.transform=`translate(${x-d/2}px,${y-d/2}px) scale(${s})`}
function anclar(ya){const a=raiz.querySelector('#esc .a');if(R.paso==='hor')return ponerAro(ya);if(!a)return;
 const b=$('app').getBoundingClientRect(),r=a.getBoundingClientRect(),e=$('esc').getBoundingClientRect();
 poner(r.left-b.left+r.width/2,r.top-b.top+r.height/2,r.width,ya)}
function mira(x,y){pup.style.transform=`translate(${x}px,${y}px)`}
function miraA(px,py){const b=$('app').getBoundingClientRect(),dx=px-b.left-cen[0],dy=py-b.top-cen[1],d=Math.hypot(dx,dy)||1,k=Math.min(1,d/90)*38;mira(dx/d*k,dy/d*k)}
const natural=()=>mira(28.8,-22.7);
const abrir=v=>{parp.style.setProperty('--ab',v+'%');parp.style.setProperty('--an',(v<40?49:50.5+(v-40)*.7)+'%')};
function guino(){if(quieto)return;parp.classList.add('cierra');setTimeout(()=>parp.classList.remove('cierra'),130)}
(function vive(){setTimeout(()=>{if(!host.isConnected)return;guino();vive()},2800+Math.random()*3200)})();
function vestir(k){if(k===piel)return;piel=k;$('piel').innerHTML=PIEL[k]?`<g>${PIEL[k]}</g>`:''}
host.addEventListener('pointermove',e=>{if(R.paso!=='hor')miraA(e.clientX,e.clientY)},{passive:true});
host.addEventListener('pointerdown',e=>{if(R.paso!=='hor')miraA(e.clientX,e.clientY)},{passive:true});

/* ---- pantallas ---- */
const cta=(t,off)=>`<button class="cta" id="sig"${off?' disabled':''}>${t}</button>`;
const cab=(t,a=1,s='')=>`<div class="cab">${a?'<i class="a"></i>':''}<h1 tabindex="-1">${t}</h1>${s?`<p class="sub" style="margin-top:10px">${s}</p>`:''}</div>`;
const V={
ini(){return[`<div class="cpo">${LOGO('')}<h1 tabindex="-1">¡Epaa! Cuéntame qué llevas entre manos.</h1><p class="sub">Siete preguntas, como un minuto. Con eso dejamos lista tu academia.</p></div>`,cta('Dale')+`<p class="sub pq">Entraste con ${esc(op.correo)}. Si alguien te invitó a su academia, pídele que revise ese correo. <button id="salir">Salir</button></p>`]},
que(){return[cab('¿Qué administras?')+`<div class="cpo"><div class="rueda" id="rueda" role="group" aria-label="Rubros">${RUB.map(r=>`<button data-k="${r[0]}">${r[1]}</button>`).join('')}</div><button class="lnk" id="acondo">No es una academia, es un condominio</button><p class="sub" id="avc" hidden style="margin-top:12px;min-height:44px;font-size:16px">Pilas todavía no es para condominios. Cuéntanos y te avisamos si la hacemos.</p></div>`,cta('…')]},
nom(){const c=condo();return[cab(c?'¿Cómo se llama el edificio o la urbanización?':'¿Y cómo se llama?')+`<div class="cpo"><input class="inp" id="nom" maxlength="60" autocomplete="off" enterkeyhint="next" aria-label="Nombre" placeholder="${c?'Residencias Ávila':'Academia Los Altos'}" value="${esc(R.nom)}">${R.que==='otra'?`<input class="inp dos" id="otra" maxlength="40" autocomplete="off" aria-label="De qué es" placeholder="¿Y de qué es?" value="${esc(R.otra)}">`:''}</div>`,cta('Así se llama',!R.nom.trim())]},
cua(){return[`<div class="cab"><h1 tabindex="-1">${condo()?'¿Cuántos apartamentos o casas pagan cuota?':'¿Cuántos alumnos te pagan cada mes?'}</h1><div class="cu"><div class="num" id="n">${R.cua}</div><i class="a"></i></div></div><div class="cpo"><div class="gente" id="gente" role="slider" tabindex="0" aria-label="Cantidad" aria-valuemin="0" aria-valuemax="${max}">${'<i></i>'.repeat(max)}</div><div class="aj"><p class="sub">Pasa el dedo sobre el grupo.</p><button data-d="-1" aria-label="Uno menos">−</button><button data-d="1" aria-label="Uno más">+</button></div></div>`,cta('…')]},
don(){return[cab('¿Dónde llevas las cuentas hoy?')+`<div class="cpo"><div class="objs">${DON.map(d=>`<button data-k="${d[0]}" aria-pressed="${R.don.includes(d[0])}">${d[3]}${d[1]}</button>`).join('')}</div><p class="dice" id="dice" aria-live="polite">Toca todo lo que uses.</p></div>`,cta('Ahí mismo',!R.don.length)]},
pas(){const k=FK[R.f],i=condo()?2:0;return[`<div class="cab"><i class="a"></i></div><div class="cpo"><div class="fz" id="fz"><p class="quien">${FRA[k][i+1]}</p><h1 class="frase" tabindex="-1">«${FRA[k][i]}»</h1></div></div>`,`<p class="sub" style="margin-bottom:12px">¿Te pasa? <span style="float:right">${R.f+1} de ${FK.length}</span></p><div class="tres" id="tres">${['Nunca','A veces','Siempre'].map((t,j)=>`<button data-v="${j}"${R.pas[k]===j?' class="on"':''}>${t}</button>`).join('')}</div>`]},
can(){return[cab('De todo eso, ¿qué te cansa más?')+`<div class="cpo"><div class="filas" id="uno">${duele().map(k=>`<button data-k="${k}" aria-pressed="${R.can===k}"><span>«${frase(k)}»</span><b>${CHK}</b></button>`).join('')}</div></div>`,cta('Eso mismo',!R.can)]},
hor(){return[cab('¿Cuántas horas al mes se te van en cobrar?',0,'Perseguir, revisar capturas, anotar, sacar cuentas.')+`<div class="cpo"><div class="aro" id="aro" role="slider" tabindex="0" aria-label="Horas al mes" aria-valuemin="0" aria-valuemax="${MH}"><svg viewBox="0 0 320 320" fill="none" stroke-width="16"><circle cx="160" cy="160" r="134" stroke="#1C2A56"/><path id="arco" stroke="#FFD23F"/></svg><div class="cen"><div class="num" id="n"></div><div class="sub">horas al mes</div></div></div><p class="eq" id="eq" aria-live="polite"></p></div>`,cta('…')]},
pag(){return[cab('¿Cómo te pagan?')+`<div class="cpo"><div class="filas" id="varios">${PAG.map(p=>`<button data-k="${p[0]}" aria-pressed="${R.pag.includes(p[0])}"><span>${p[0]}${p[1]?`<small>${p[1]}</small>`:''}</span><b>${CHK}</b></button>`).join('')}</div></div>`,cta('Listo, eso es todo',!R.pag.length)]},
fin(){const nm=esc(R.nom.trim()||(condo()?'Tu condominio':'Tu academia'));
 if(condo())return[`<div class="hero">${LOGO('ch')}<h1 tabindex="-1">Pilas todavía no es para condominios.</h1><p class="sub">Hoy está hecha para academias. Preferimos decírtelo ahora y no después de que cargues a todos los vecinos.</p></div><div class="claro"><div class="blq"><h2>Lo que le falta para ${nm}</h2><p class="hace">Repartir los gastos por alícuota.</p><p class="hace">Llevar el fondo de reserva.</p><p class="hace">Rendirles cuentas a los vecinos.</p></div><button class="osc" id="sig">Avísenme si la hacen</button></div>`,''];
 const d=duele(),o=R.can?[R.can,...d.filter(k=>k!==R.can)]:d,dt=diasT();
 return[`<div class="hero">${LOGO('ch')}<h1 tabindex="-1">${dt>0?`Cobrar te quita ${dt} ${dt===1?'día':'días'} de trabajo al año.`.replace(' '+dt+' ',' '+dt+'\u00a0'):`Todo listo para ${nm}.`}</h1><p class="sub">${dt>0?`Son ${cuanto(R.hor,MH)} horas al mes, en jornadas de 8. Vamos a bajarlas.`:'Tú enseñas. Pilas avisa.'}</p></div><div class="claro"><div class="cols">${o.length?`<div class="blq"><h2>Cuando te digan…</h2>${o.slice(0,3).map(k=>`<p class="hace"><b>«${frase(k)}»</b>${FRA[k][4]}</p>`).join('')}</div>`:''}<div class="blq"><h2>Así queda tu academia</h2>${[['Academia',nm],['Qué enseñas',esc(R.que==='otra'?R.otra.trim()||'Otra cosa':rub(R.que)||'Sin decir')],['Te pagan por',R.pag.join(', ')||'Lo eliges al cobrar']].map(p=>`<div class="par"><span class="sub">${p[0]}</span><span>${p[1]}</span></div>`).join('')}</div></div><button class="osc" id="sig">Crear mi academia</button><p class="sub pq">Tus respuestas las lee solo el equipo de Pilas, para mejorar la app.</p></div>`,'']},
listo(){return[`<div class="hero">${LOGO('ch')}<h1 tabindex="-1">Anotado.</h1><p class="sub">Si hacemos Pilas para condominios, te escribimos a ${esc(op.correo)}.</p></div><div class="claro"><button class="osc" id="tengo" style="margin-top:0">También tengo una academia</button><button class="lnk2" id="salir">Salir</button></div>`,'']}
};
function barra(){const p=R.paso;
 const G=grupos(),g=G.indexOf(p==='can'?'pas':p);$('barra').hidden=g<0;
 $('av').innerHTML='<i></i>'.repeat(G.length);[...$('av').children].forEach((x,i)=>x.style.setProperty('--v',i<g?1:i===g?(p==='pas'?(R.f+.3)/FK.length:.6):0));
 $('av').setAttribute('aria-label',`Pregunta ${g+1} de ${G.length}`);
}
function pintar(){const p=R.paso,[h,b]=V[p]();const e=$('esc');e.innerHTML=h;$('pie').innerHTML=b;
 e.className=(p==='ini'?'ini ':'')+'q-'+p+(['ini','fin','listo'].includes(p)?'':' dos');
 barra();
 vestir(p==='que'?R.que||'otra':'otra');
 abrir(75);ojo.classList.toggle('duda',p==='pas');/^(que|nom|don|pas|can|pag)$/.test(p)?mira(...(p==='que'?[2,-34]:innerWidth<900?p==='pas'?[-36,14]:[-24,24]:[32,p==='pas'?0:14])):natural();
 MONTA[p]&&MONTA[p]();const s=$('sig');if(s)s.onclick=p==='fin'?termina:sigue;const x=$('salir');if(x)x.onclick=()=>{olvida();op.salir()};
 $('salta').style.visibility=p==='nom'&&!condo()?'hidden':'';recuerda()}
function ir(p,atras){if(ocupado)return;ocupado=true;const e=$('esc');e.classList.add('sal');
 setTimeout(()=>{R.paso=p;pintar();host.scrollTop=0;anclar(quieto);e.classList.add('ent');const h=e.querySelector('h1');if(p!=='nom')h&&h.focus({preventScroll:true});ocupado=false;setTimeout(()=>e.classList.remove('ent'),520)},quieto?0:170)}
function sig(p){const PASOS=pasos();let i=PASOS.indexOf(p)+1;if(PASOS[i]==='can'&&duele().length<2){R.can=duele()[0]||'';i++}else if(PASOS[i]==='can'&&!duele().includes(R.can))R.can='';return PASOS[i]}
function sigue(){if(R.paso==='pas'&&R.f<FK.length-1){R.f++;return ir('pas')}ir(sig(R.paso))}
$('atras').onclick=()=>{if(R.paso==='pas'&&R.f>0){R.f--;return ir('pas')}const PASOS=pasos();let i=PASOS.indexOf(R.paso)-1;if(PASOS[i]==='can'&&duele().length<2)i--;ir(PASOS[i])};
$('salta').onclick=()=>{const p=R.paso;if(p==='pas')return ir(sig('pas'));const v=vacio();if(p==='que')R.que='';else if(p in v)R[p]=v[p];ir(sig(p))};

const tecla=(el,f)=>el.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:10,PageDown:-10}[e.key];if(d){e.preventDefault();f(d)}});
const arrastra=(el,f)=>{let on=false;el.addEventListener('pointerdown',e=>{on=true;try{el.setPointerCapture(e.pointerId)}catch(x){}f(e,true)});el.addEventListener('pointermove',e=>on&&f(e));for(const t of['pointerup','pointercancel'])el.addEventListener(t,()=>on=false)};
const varias=(caja,arr,alt)=>caja.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k,i=arr.indexOf(k);i<0?arr.push(k):arr.splice(i,1);b.setAttribute('aria-pressed',i<0);guino();$('sig').disabled=!arr.length;alt&&alt(k,i<0)});
const MONTA={
que(){const w=$('rueda'),bs=[...w.querySelectorAll('button')];let act=-1;
 const paso=()=>bs[1].offsetTop-bs[0].offsetTop;
 const marca=i=>{if(i===act)return;act=i;const k=RUB[i][0];R.que=k;bs.forEach((b,j)=>b.className=j===i?'on':Math.abs(j-i)===1?'c1':'');vestir(k);const c=k==='condominio';$('acondo').hidden=c;$('avc').hidden=!c;if($('av').children.length!==grupos().length)barra();$('sig').textContent=k==='condominio'?'Sí, un condominio':k==='otra'?'Es otra cosa':'Sí, '+RUB[i][1].toLowerCase()};
 const lleva=(i,s)=>w.scrollTo({top:i*paso(),behavior:s&&!quieto?'smooth':'instant'});
 let i0=RUB.findIndex(r=>r[0]===R.que);if(i0<0)i0=2;lleva(i0);marca(i0);
 w.onscroll=()=>marca(Math.max(0,Math.min(RUB.length-1,Math.round(w.scrollTop/paso()))));
 bs.forEach((b,i)=>b.onclick=()=>lleva(i,true));
 tecla(w,d=>lleva(Math.max(0,Math.min(RUB.length-1,act-Math.sign(d))),true));
 $('acondo').onclick=()=>lleva(RUB.findIndex(r=>r[0]==='condominio'),true)},
nom(){const n=$('nom'),o=$('otra'),aj=()=>{n.style.fontSize=Math.max(22,Math.min(38,38*15/Math.max(15,n.value.length)))+'px'};
 const ve=()=>{const r=n.getBoundingClientRect();miraA(r.left+Math.min(r.width,n.value.length*18),r.bottom)};
 aj();n.oninput=()=>{R.nom=n.value;$('sig').disabled=!n.value.trim();aj();ve()};if(o)o.oninput=()=>R.otra=o.value;
 n.onkeydown=e=>{if(e.key==='Enter'&&n.value.trim())o?o.focus():sigue()};if(o)o.onkeydown=e=>{if(e.key==='Enter'&&n.value.trim())sigue()};
 setTimeout(()=>{n.focus({preventScroll:true});ve()},60)},
cua(){const g=$('gente'),is=[...g.children];
 const pon=v=>{R.cua=v=Math.max(0,Math.min(max,v));is.forEach((x,i)=>x.className=(i<v?'on':'')+(i===v-1?' ult':''));$('n').textContent=v>=max?max+'+':v;g.setAttribute('aria-valuenow',v);const s=$('sig');s.disabled=!v;s.textContent=!v?'¿Cuántos son?':v===1?'Es uno solo':'Son '+cuanto(v,max)};
 pon(R.cua);arrastra(g,e=>{const r=g.getBoundingClientRect(),C=getComputedStyle(g).gridTemplateColumns.split(' ').length,F=max/C,c=Math.max(0,Math.min(C-1,Math.floor((e.clientX-r.left)/r.width*C))),f=Math.max(0,Math.min(F-1,Math.floor((e.clientY-r.top)/r.height*F)));pon(f*C+c+1)});
 tecla(g,d=>pon(R.cua+d));raiz.querySelectorAll('.aj button').forEach(b=>b.onclick=()=>pon(R.cua+ +b.dataset.d))},
don(){varias(raiz.querySelector('.objs'),R.don,(k,on)=>$('dice').textContent=on?DON.find(d=>d[0]===k)[2]:R.don.length?'':'Toca todo lo que uses.')},
pas(){const z=$('fz'),bs=[...raiz.querySelectorAll('#tres button')];let x0=null,dx=0;
 const di=v=>{if(ocupado)return;R.pas[FK[R.f]]=v;bs.forEach((b,i)=>b.classList.toggle('on',i===v));ojo.classList.toggle('duda',v<2);z.style.transform=`translateX(${(v-1)*70}px)`;z.style.opacity=.35;setTimeout(sigue,quieto?0:300)};
 bs.forEach(b=>b.onclick=()=>di(+b.dataset.v));
 const mov=v=>bs.forEach((b,i)=>b.classList.toggle('on',v===i));
 z.onpointerdown=e=>{x0=e.clientX;dx=0;z.style.transition='none';try{z.setPointerCapture(e.pointerId)}catch(x){}};
 z.onpointermove=e=>{if(x0===null)return;dx=e.clientX-x0;z.style.transform=`translateX(${dx}px) rotate(${dx/40}deg)`;mov(dx>70?2:dx<-70?0:-1)};
 z.onpointerup=z.onpointercancel=e=>{if(x0===null)return;x0=null;z.style.transition='';if(e.type==='pointerup'&&Math.abs(dx)>70)di(dx>0?2:0);else{z.style.transform='';mov(R.pas[FK[R.f]]??-1)}}},
can(){raiz.querySelectorAll('#uno button').forEach(b=>b.onclick=()=>{R.can=b.dataset.k;raiz.querySelectorAll('#uno button').forEach(o=>o.setAttribute('aria-pressed',o===b));guino();$('sig').disabled=false})},
hor(){const a=$('aro');
 const pon=(v,ya)=>{R.hor=v=Math.max(0,Math.min(MH,v));const t=Math.min(.9999,v/MH)*2*Math.PI,x=160+134*Math.sin(t),y=160-134*Math.cos(t);$('arco').setAttribute('d',v?`M160 26A134 134 0 ${t>Math.PI?1:0} 1 ${x} ${y}`:'');$('n').textContent=v>=MH?MH+'+':v;a.setAttribute('aria-valuenow',v);
  const d=diasT();$('eq').innerHTML=v?`Al año son <b>${d} ${d===1?'día':'días'} de trabajo</b> solo cobrando.`:'<span class="sub">Lleva el ojo por el aro.</span>';const s=$('sig');s.disabled=!v;s.textContent=!v?'¿Cuántas?':v===1?'Una hora':cuanto(v,MH)+' horas';if(ya)ponerAro(true)};
 pon(R.hor);arrastra(a,(e,pri)=>{const r=a.getBoundingClientRect();let t=Math.atan2(e.clientX-r.left-r.width/2,-(e.clientY-r.top-r.height/2));if(t<0)t+=2*Math.PI;let v=Math.round(t/(2*Math.PI)*MH);if(!pri&&Math.abs(v-R.hor)>MH/2)v=v<R.hor?MH:0;if(v!==R.hor)pon(v,true)});tecla(a,d=>pon(R.hor+d,true))},
pag(){varias($('varios'),R.pag)},
fin(){if(!condo())op.guardar(datos())},
listo(){$('tengo').onclick=()=>{R=vacio();ir('que')}}
};
function ponerAro(ya){const a=$('aro'),b=$('app').getBoundingClientRect(),r=a.getBoundingClientRect(),t=Math.min(.9999,R.hor/MH)*2*Math.PI,k=r.width/320*134;
 poner(r.left-b.left+r.width/2+k*Math.sin(t),r.top-b.top+r.height/2-k*Math.cos(t),r.width*.2,ya);mira(-32*Math.sin(t),32*Math.cos(t))}
const alCambiar=()=>host.isConnected?anclar(true):removeEventListener('resize',alCambiar);
addEventListener('resize',alCambiar);

/* ---- guardar, crear y salir ---- */
const recuerda=()=>{try{sessionStorage.setItem(op.clave,JSON.stringify(R))}catch(e){}},olvida=()=>{try{sessionStorage.removeItem(op.clave)}catch(e){}};
const nombre=()=>R.nom.trim().replace(/\s+/g,' ');
const datos=()=>({que:R.que,otra:R.otra.trim(),nombre:nombre(),cuantos:R.cua,cuentas:R.don,pasa:R.pas,cansa:R.can,horas:R.hor,pagos:R.pag,avisar:R.avisar||false});
let termino=false;
async function termina(){if(termino)return;const b=$('sig'),t=b.textContent;termino=true;b.disabled=true;
 b.textContent=condo()?'Anotando…':'Creando…';let ok=false;
 try{if(condo()){R.avisar=true;ok=await op.guardar(datos());if(!ok)op.error('No pudimos anotarlo. Revisa tu internet y prueba otra vez.')}
 else ok=await op.crear({nombre:nombre(),emoji:EMOJI[R.que]||'🏅',metodos:R.pag.filter(p=>p!=='Otra forma'),respuestas:datos()})}catch(e){op.error('Algo falló. Prueba otra vez en un momento.')}
 termino=false;if(!ok){b.disabled=false;b.textContent=t;return}
 olvida();if(condo())ir('listo')}
try{const g=JSON.parse(sessionStorage.getItem(op.clave)||'null');if(g&&TODOS.includes(g.paso)&&g.paso!=='listo')R=Object.assign(vacio(),g)}catch(e){}
pintar();anclar(true);document.fonts?.ready.then(()=>host.isConnected&&anclar(true));setTimeout(()=>host.isConnected&&anclar(true),400);
}
window.PilasBienvenida={abrir,cerrar};
}
