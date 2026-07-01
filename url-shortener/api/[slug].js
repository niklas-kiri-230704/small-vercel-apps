import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

export default async function handler(req, res) {
  const { slug } = req.query;
  
  if (!slug || slug === 'create' || slug === 'recent' || slug === 'stats') {
    return res.status(404).json({ error: 'Not found' });
  }

  const key = `url:${slug}`;
  const data = await redis.hgetall(key);
  
  if (!data || !data.url) {
    return res.status(404).json({ error: 'Not found' });
  }

  await redis.hincrby(key, 'clicks', 1);
  await redis.lpush(`clicks:${slug}`, JSON.stringify({
    ts: Date.now(),
    referer: req.headers.referer || 'direct',
    ua: req.headers['user-agent'] || 'unknown'
  }));
  await redis.ltrim(`clicks:${slug}`, 0, 999);

  res.redirect(302, data.url);
}