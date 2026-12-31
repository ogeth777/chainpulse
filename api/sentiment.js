const { getFearGreed, getGlobal } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=300, stale-while-revalidate=600');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const u = new URL(req.url, 'https://chainpulse.vercel.app');
    const limit = u.searchParams.get('limit') || 31;
    const settled = await Promise.allSettled([getFearGreed(limit), getGlobal()]);
    const fg = settled[0].status === 'fulfilled' ? settled[0].value : { current: null, history: [] };
    const global = settled[1].status === 'fulfilled' ? settled[1].value : null;
    if (settled[0].status === 'rejected') throw new Error('fear greed upstream failed');
    return res.status(200).json({ current: fg.current, history: fg.history, global });
  } catch (e) {
    return res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
