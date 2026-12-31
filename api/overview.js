const { getOverview } = require('./_upstreams');
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'public, s-maxage=120, stale-while-revalidate=300');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const data = await getOverview();
    res.status(200).json(data);
  } catch (e) {
    res.status(502).json({ error: 'Live data temporarily unavailable', code: 'upstream' });
  }
};
