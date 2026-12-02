// 選用：Cloudflare Workers 簡易代理（解決瀏覽器抓官方資料時的跨網域 CORS 問題）
// 部署後，在網頁最下方「資料連線設定」填入：https://你的名稱.workers.dev/?url={url}
const ALLOW = ['www.twse.com.tw', 'openapi.twse.com.tw', 'www.tpex.org.tw',
               'query1.finance.yahoo.com', 'query2.finance.yahoo.com'];

export default {
  async fetch(req) {
    const cors = { 'access-control-allow-origin': '*' };
    const target = new URL(req.url).searchParams.get('url');
    if (!target) return new Response('missing url', { status: 400, headers: cors });
    let u;
    try { u = new URL(target); } catch { return new Response('bad url', { status: 400, headers: cors }); }
    if (u.protocol !== 'https:' || !ALLOW.includes(u.hostname))
      return new Response('host not allowed', { status: 403, headers: cors });
    const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, cf: { cacheTtl: 60 } });
    return new Response(r.body, { status: r.status, headers: { ...cors, 'content-type': r.headers.get('content-type') || 'application/json' } });
  }
};
