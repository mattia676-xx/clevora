const V='clevora-v2026122001';self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^clevora-v[0-9]+$/.test(k) && k!==V).map(k=>caches.delete(k)))));self.clients.claim();});self.addEventListener('fetch',e=>{
  // Private links, API calls and partial responses must stay on the network.
  const requestForCache = e.request;
  const targetForCache = new URL(requestForCache.url);
  if (requestForCache.method !== 'GET' || requestForCache.cache === 'no-store' ||
      requestForCache.headers.has('authorization') || requestForCache.headers.has('range') ||
      /^\/(api|auth|download|checkout)(\/|$)/i.test(targetForCache.pathname) ||
      [...targetForCache.searchParams.keys()].some(k => /^(.*_token|token|session_id|code|signature|key|password|t)$/i.test(k))) return;
const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;e.respondWith(caches.open(V).then(c=>c.match(r).then(hit=>{const net=fetch(r).then(resp=>{if(resp&&resp.ok&&resp.type==='basic')c.put(r,resp.clone());return resp;}).catch(()=>hit);return hit||net;})));});