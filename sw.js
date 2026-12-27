const V='clevora-v2026122002';self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>/^clevora-v[0-9]+$/.test(k) && k!==V).map(k=>caches.delete(k)))));self.clients.claim();});self.addEventListener('fetch',e=>{
  if (!publicRequest(e.request)) return;

  // Private links, API calls and partial responses must stay on the network.
  const requestForCache = e.request;
  const targetForCache = new URL(requestForCache.url);
  if (requestForCache.method !== 'GET' || requestForCache.cache === 'no-store' ||
      requestForCache.headers.has('authorization') || requestForCache.headers.has('range') ||
      /^\/(api|auth|download|checkout)(\/|$)/i.test(targetForCache.pathname) ||
      [...targetForCache.searchParams.keys()].some(k => /^(.*_token|token|session_id|code|signature|key|password|t)$/i.test(k))) return;
const r=e.request;if(r.method!=='GET')return;const u=new URL(r.url);if(u.origin!==location.origin)return;e.respondWith(caches.open(V).then(c=>c.match(r).then(hit=>{const net=fetch(r).then(resp=>{if(resp&&resp.ok&&resp.type==='basic')savePublic(c, r,resp.clone());return resp;}).catch(()=>hit);return hit||net;})));});

// Offline storage is limited to public pages and versioned static assets.
function publicRequest(request) {
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin ||
      request.cache === 'no-store' || request.headers.has('authorization') ||
      request.headers.has('range')) return false;
  if (url.search && (!/^[?]v=[a-z0-9._-]{1,64}$/i.test(url.search) ||
      !/\.(?:css|js|mjs|woff2?|svg|png|jpe?g|webp|ico|avif|webmanifest)$/i.test(url.pathname))) return false;
  let path;
  try { path = decodeURIComponent(url.pathname); } catch { return false; }
  if (/[\\%]/.test(path) || /(?:^|\/)(?:api|auth|oauth|download|checkout|account|admin|login|cliente|proprietario|firma|area-clienti|documents|private|reset|merci|payment|password|prenota|registrati|disiscrivi|mcp)(?:[./]|$)/i.test(path)) return false;
  return true;
}
function publicResponse(response) {
  if (!response || response.status !== 200 || response.redirected ||
      !['basic', 'default'].includes(response.type)) return false;
  const h = response.headers;
  return !h.has('content-range') && !h.has('set-cookie') &&
    !/(?:^|,)\s*(?:private|no-store|no-cache)(?:\s*[,=]|\s*$)/i.test(h.get('cache-control') || '') &&
    !/(?:^|,)\s*(?:cookie|authorization|\*)\s*(?:,|$)/i.test(h.get('vary') || '') &&
    !/^attachment/i.test(h.get('content-disposition') || '');
}
async function savePublic(cache, request, response) {
  if (!publicResponse(response)) return;
  try { await cache.put(request, response); } catch { /* Offline storage may be full. */ }
}
