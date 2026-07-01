import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { url } = req.body;
  if (!url || !/^https?:\/\//.test(url)) {
    return res.status(400).json({ error: 'Valid URL required' });
  }

  const slug = Math.random().toString(36).slice(2, 8);
  const key = `url:${slug}`;
  
  await kv.hset(key, {
    url,
    clicks: '0',
    created: Date.now().toString()
  });
  await kv.lpush('recent:slugs', slug);
  await kv.ltrim('recent:slugs', 0, 49);

  const baseUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://localhost:3000`;
  const shortUrl = `${baseUrl}/${slug}`;

  res.status(201).json({ slug, shortUrl, clicks: 0 });
}