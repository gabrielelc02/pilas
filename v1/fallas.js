// Avisos de fallas: cuando algo se rompe en el teléfono de un dueño, Pilas se entera sin que tenga que escribir.
// NUNCA lleva datos de alumnos, pagos ni textos de la pantalla. El mensaje original del error no se manda, porque puede
// traer un nombre adentro: solo salen un código de la lista de abajo, el archivo y la línea, la pantalla y el tipo de equipo.
// La app lo usa con PilasFallas.avisa(tipo, error). Va antes que lo demás para enterarse también si la app no abre.
{
const VERSION=128; // igual al número de caché de sw.js (lo revisan las pruebas): dice a qué versión pertenece la línea
const PRU=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)||/^\?pruebas\b/.test(location.search);
const K=PRU?'pilas-v1':'pilas-v1-real',COLA=K+'-fallas',HOY=K+'-fallas-hoy';
const [URL_,CLAVE]=PRU?['https://tuezazruhcixtoopdlve.supabase.co','sb_publishable_tpEmdp1imYdUz_2goMnFyw_Wkj3U7-f']:['https://lcckqtpyzxelwttujnxz.supabase.co','sb_publishable_ynyYm1FHgYFLp6Xpp4zepQ_WDalcXsr'];
const lee=(k,v)=>{try{return JSON.parse(localStorage.getItem(k))||v;}catch(e){return v;}},pon=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const FAM=/^#f=/.test(location.hash);
// Sin internet o cancelado por la persona: no es una falla de Pilas
const RED=/failed to fetch|load failed|networkerror|network request failed|fetch failed|SIN_RED|timed? ?out|aborted/i;
const NATIVOS=[[/is not a function/,'NO_ES_FUNCION'],[/is not defined|can't find variable/i,'NO_DEFINIDO'],[/cannot (read|set) propert|(null|undefined) is not an object|of (null|undefined)/i,'DATO_VACIO'],[/not iterable/,'NO_ES_LISTA'],[/invalid (time value|date)/i,'FECHA'],[/call stack/i,'BUCLE'],[/json/i,'JSON'],[/quota/i,'SIN_ESPACIO']];
const PROPIOS=['MUCHOS','PERMISO','SERVIDOR','FOTOS','NO','NOMBRE','OTRA_ACADEMIA','SIN_SESION','RESPUESTAS','MONTO','MONEDA','TEXTO','FOTO','FALTA_COMPROBANTE','NO_CARGO','SIN_ESPACIO'];
function codigo(e){
  if(typeof e==='string')return PROPIOS.includes(e)?e:'OTRO';
  const m=String(e&&e.message||''),c=String(e&&e.code||''),s=+(e&&(e.status||e.statusCode));
  if(PROPIOS.includes(m))return m;
  if(/^([0-9A-Z]{5}|PGRST\d{1,3}|[a-z]+(_[a-z]+){1,6})$/.test(c))return c;      // códigos de Postgres, de la API y de la entrada
  if(s>=400&&s<600)return 'HTTP_'+s;
  if(e instanceof Error||e instanceof DOMException)for(const [r,x] of NATIVOS)if(r.test(m)||r.test(e.name))return x;
  return 'OTRO';
}
// "at guardar (https://…/v1/index.html:2700:15)" → "index.html:2700:15". Solo archivos de Pilas; sin la dirección, que puede traer el link de una familia
function donde(e){
  const l=[],r=/\/v1\/(?:(index\.html|fallas\.js|bienvenida\.js|importar\.js|excel\.js|supabase\.js|sw\.js))?(?:[?#][^\s:)]*)?:(\d+):(\d+)/g;let m;
  const t=String(e&&e.stack||'');while((m=r.exec(t))&&l.length<3)l.push((m[1]||'index.html')+':'+m[2]+':'+m[3]);
  return l.join(' < ');
}
const equipo=()=>{const u=navigator.userAgent;return /iPhone|iPad|iPod/.test(u)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'iPhone':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac/.test(u)?'Mac':'Otro';};
const navegador=()=>{const u=navigator.userAgent,m=/(Edg|SamsungBrowser|OPR|Firefox|FxiOS|CriOS|Chrome)[A-Za-z]*\/(\d{1,3})/.exec(u.replace(/Chrome(\/\S+.*(?:Edg|SamsungBrowser|OPR)[A-Za-z]*\/)/,'$1'))||/(Version)\/(\d{1,3})/.exec(u);
  return m?({Edg:'Edge',SamsungBrowser:'Samsung',OPR:'Opera',FxiOS:'Firefox',CriOS:'Chrome',Version:'Safari'}[m[1]]||m[1])+' '+m[2]:'Otro';};
const pantalla=()=>{const b=document.body;if(FAM)return 'familia';if(!b)return 'abriendo';if(b.classList.contains('con-login'))return 'entrada';return ({ini:'inicio',cob:'cobros',reg:'registrar',alu:'alumnos',fin:'finanzas'})[b.dataset.vista]||'abriendo';};
let toque=0,enviando=false;
['pointerdown','keydown'].forEach(t=>addEventListener(t,()=>{toque=Date.now();},{capture:true,passive:true}));
async function manda(){
  if(enviando||navigator.onLine===false)return;enviando=true;
  try{for(let q=lee(COLA,[]);q.length;q=lee(COLA,[])){
    // Con la sesión, el servidor comprueba de qué academia es. Si ya venció, el aviso sale igual, sin academia.
    const s=lee(K+'-auth',null),vale=s&&s.access_token&&s.expires_at*1000>Date.now()+5000;
    const pide=t=>fetch(URL_+'/rest/v1/rpc/reportar_falla',{method:'POST',keepalive:true,headers:Object.assign({'content-type':'application/json',apikey:CLAVE},t?{authorization:'Bearer '+t}:{}),body:JSON.stringify({p:q[0]})});
    let r=await pide(vale?s.access_token:'');if(r.status===401&&vale)r=await pide('');
    if(r.status>=500)break;                                  // se intenta en otro momento
    const c=lee(COLA,[]);c.shift();pon(COLA,c);
  }}catch(e){}finally{enviando=false;}
}
function avisa(tipo,e){try{
  if(navigator.onLine===false&&tipo!=='codigo')return false;
  const m=typeof e==='string'?e:String(e&&(e.name+' '+e.message)||'');if(RED.test(m))return false;
  const f={tipo,codigo:codigo(e),donde:donde(e),pantalla:pantalla(),version:VERSION,equipo:equipo(),navegador:navegador()};
  if(!FAM){const a=lee(K+'-acad',null);if(a&&a.id)f.academia=a.id;}
  // La misma falla se avisa una vez al día por teléfono, y máximo 15 distintas
  const dia=new Date().toDateString(),h=[f.tipo,f.codigo,f.donde].join('|');let v=lee(HOY,{});if(v.dia!==dia)v={dia,l:[]};
  if(v.l.includes(h)||v.l.length>=15)return false;
  v.l.push(h);pon(HOY,v);pon(COLA,lee(COLA,[]).slice(-9).concat(f));manda();return true;
}catch(x){return false;}}
// Lo que nadie atrapó. Se ignora lo que no viene de un archivo de Pilas (extensiones del navegador, por ejemplo).
function suelta(e){
  if(!(donde(e)||typeof (e&&e.code)==='string')||!avisa('codigo',e))return;
  if(Date.now()-toque<3000&&typeof window.toast==='function')try{window.toast('⚠️ Algo falló. Nos llega un aviso, sin datos de tus alumnos. Prueba otra vez.','OK',window.pilasOcultarToast,7000);}catch(x){}
}
addEventListener('error',e=>{
  if(e.target&&e.target.tagName==='SCRIPT'){avisa('abrir','NO_CARGO');return;}
  if(e.error)suelta(e.error);
  else if(e.filename&&/\/v1\//.test(e.filename))suelta({name:'Error',message:String(e.message||''),stack:e.filename+':'+e.lineno+':'+e.colno});
},true);
addEventListener('unhandledrejection',e=>{suelta(e.reason);});
addEventListener('online',()=>setTimeout(manda,3000));
addEventListener('load',()=>setTimeout(manda,4000));
window.PilasFallas={avisa,version:VERSION};
}
