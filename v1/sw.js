// Pilas v1: funciona sin internet. Primero intenta la red (para ver siempre la última versión) y si no hay, usa lo guardado.
// Lo que va al servidor de Pilas (supabase.co) nunca se guarda aquí.
const CACHE='pilas-v1-127';
const BASE=['./','./index.html','./manifest.webmanifest','./icono-ojo-192.png','./icono-ojo-512.png','./icono-ojo-180.png','./icono-ojo-pestana.png','./fallas.js','./importar.js','./bienvenida.js','./lista.js','./excel.js','./supabase.js','./letra-texto.woff2','./letra-titulo.woff2','./recibo-texto.woff2','./recibo-fuerte.woff2','./recibo-cifra.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(BASE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('pilas-v1-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;if(r.method!=='GET')return;
  const u=new URL(r.url);
  if(u.origin===location.origin){
    const guardado=()=>caches.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==='navigate'?caches.match('./index.html'):undefined));
    // Las letras no cambian dentro de una versión: salen de lo guardado, sin esperar la red
    if(/\.woff2$/.test(u.pathname)){e.respondWith(caches.match(r).then(x=>x||fetch(r).then(res=>{if(res.ok){const c=res.clone();e.waitUntil(caches.open(CACHE).then(y=>y.put(r,c)));}return res;})));return;}
    // 'no-cache': pregunta siempre si hay versión nueva (GitHub Pages deja guardar la vieja 10 minutos)
    const red=fetch(r,{cache:'no-cache'}).then(res=>{if(!res.ok)throw new Error('red');const c=res.clone();e.waitUntil(caches.open(CACHE).then(x=>x.put(r,c)));return res;});
    // Con señal mala no se espera para siempre: a los 4 segundos abre lo guardado
    const tarde=new Promise(ok=>setTimeout(ok,4000)).then(guardado).then(x=>x||red);
    e.respondWith(Promise.race([red,tarde]).catch(()=>guardado().then(x=>x||fetch(r))));
  }
});
