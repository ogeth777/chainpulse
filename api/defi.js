const { getProtocolsTop, getChainsTop, getCategoryTotals } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=180, stale-while-revalidate=600');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const u = new URL(req.url, 'https://chainpulse.vercel.app');
    const limit = u.searchParams.get('limit') || 100;
    const settled = await Promise.allSettled([getProtocolsTop(limit), getChainsTop(12), getCategoryTotals(8)]);
    const val = (i, fb) => (settled[i].status === 'fulfilled' ? settled[i].value : fb);
    if (settled.every((s) => s.status === 'rejected')) throw new Error('all upstreams failed');
    return res.status(200).json({ protocols: val(0, []), chains: val(1, []), categories: val(2, []) });
  } catch (e) {
    return res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
