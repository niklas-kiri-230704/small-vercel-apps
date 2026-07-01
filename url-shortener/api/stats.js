import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

export default async function handler(req, res) {
  const { slug } = req.query;
  
  if (!slug) {
    return res.status(400).json({ error: 'Slug required' });
  }

  const key = `url:${slug}`;
  const data = await redis.hgetall(key);
  
  if (!data || !data.url) {
    return res.status(404).json({ error: 'Not found' });
  }

  const clicks = await redis.lrange(`clicks:${slug}`, 0, 99);
  
  res.json({
    slug,
    url: data.url,
    totalClicks: parseInt(data.clicks || '0'),
    created: parseInt(data.created || '0'),
    recentClicks: clicks.map(c => JSON.parse(c))
  });
}