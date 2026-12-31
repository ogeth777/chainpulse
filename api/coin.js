const { getCoin } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=120, stale-while-revalidate=300');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  const u = new URL(req.url, 'https://chainpulse.vercel.app');
  const id = u.searchParams.get('id') || '';
  if (!id || !/^[a-z0-9][a-z0-9-]*$/i.test(id.trim())) {
    return res.status(400).json({ error: 'Missing or invalid coin id', code: 'invalid_id' });
  }
  try {
    const data = await getCoin(id);
    return res.status(200).json(data);
  } catch (e) {
    return res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
