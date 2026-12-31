const { dexSearch } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=60, stale-while-revalidate=180');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const u = new URL(req.url, 'https://chainpulse.vercel.app');
    const data = await dexSearch(u.searchParams.get('q') || '');
    return res.status(200).json(data);
  } catch (e) {
    return res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
