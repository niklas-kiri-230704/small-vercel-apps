import { kv } from '@vercel/kv';

export default async function handler(req, res) {
  const slugs = await kv.lrange('recent:slugs', 0, 19);
  const results = [];
  
  for (const slug of slugs) {
    const data = await kv.hgetall(`url:${slug}`);
    if (data && data.url) {
      results.push({
        slug,
        url: data.url,
        clicks: parseInt(data.clicks || '0'),
        created: parseInt(data.created || '0')
      });
    }
  }
  
  res.json(results);
}