const HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow'
};
const CODE = /\.(m?js|css|json|map|txt|md|jsonc|toml|env|git|bak|sql|log|ini|pem|key|crt|sh)$/i;
const INTERNAL = /^\/(\.env|\.git|\.wrangler|\.vscode|\.DS_Store|functions|_headers|wrangler\.(jsonc|toml)|package(-lock)?\.json)/i;
const PAGE_DEST = ['document', 'iframe', 'frame', 'embed', 'object', 'fencedframe'];

function isHiddenRequest(request, url) {
  if (INTERNAL.test(url.pathname)) return true;
  if (!CODE.test(url.pathname)) return false;
  const dest = request.headers.get('Sec-Fetch-Dest') || '';
  const mode = request.headers.get('Sec-Fetch-Mode') || '';
  const site = request.headers.get('Sec-Fetch-Site') || '';
  const accept = request.headers.get('Accept') || '';
  if (mode === 'navigate' || PAGE_DEST.includes(dest)) return true;
  if (site && site !== 'same-origin' && site !== 'none') return true;
  if (accept.includes('text/html') && dest !== 'script' && dest !== 'style') return true;
  return false;
}

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  if (isHiddenRequest(request, url)) {
    return new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>404</title><body style="background:#0b1220;color:#fff;font-family:sans-serif;display:grid;place-items:center;min-height:100vh;margin:0"><h1>الصفحة دي مش موجودة</h1></body></html>', { status: 404, headers: HEADERS });
  }
  return next();
}
