const { getProtocol } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=180, stale-while-revalidate=600');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  const u = new URL(req.url, 'https://chainpulse.vercel.app');
  const slug = u.searchParams.get('slug') || '';
  if (!slug || !/^[a-z0-9][a-z0-9-_]*$/i.test(slug.trim())) {
    return res.status(400).json({ error: 'Missing or invalid protocol slug', code: 'invalid_slug' });
  }
  try {
    const data = await getProtocol(slug);
    return res.status(200).json(data);
  } catch (e) {
    return res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
