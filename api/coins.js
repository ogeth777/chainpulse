const { getCoinsPage, searchCoins } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=120, stale-while-revalidate=300');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const u = new URL(req.url, 'https://chainpulse.vercel.app');
    const q = u.searchParams.get('q');
    if (q) {
      const results = await searchCoins(q);
      return res.status(200).json({ mode: 'search', query: q, results });
    }
    const data = await getCoinsPage(u.searchParams.get('page') || 1, u.searchParams.get('size') || 25);
    return res.status(200).json({ mode: 'list', ...data });
  } catch (e) {
    return res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
