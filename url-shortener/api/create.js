import { Redis } from '@upstash/redis';

const redis = Redis.fromEnv();

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const url = body && body.url;
  if (!url || !/^https?:\/\//i.test(url)) {
    return res.status(400).json({ error: 'Valid URL required' });
  }

  const slug = Math.random().toString(36).slice(2, 8);
  const key = `url:${slug}`;
  
  await redis.hset(key, {
    url,
    clicks: '0',
    created: Date.now().toString()
  });
  await redis.lpush('recent:slugs', slug);
  await redis.ltrim('recent:slugs', 0, 49);

  const baseUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://localhost:3000`;
  const shortUrl = `${baseUrl}/${slug}`;

  res.status(201).json({ slug, shortUrl, clicks: 0 });
}