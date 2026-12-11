import { put, list, del } from '@vercel/blob';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { blobs } = await list({ prefix: 'products/' });
      const items = await Promise.all(blobs.map(b => fetch(b.url).then(r => r.json())));
      return res.status(200).json(items.sort((a, b) => b.id - a.id));
    }
    const pass = process.env.ADMIN_PASSWORD;
    if (!pass || req.headers['x-admin-password'] !== pass)
      return res.status(401).json({ error: 'Wrong admin password' });

    if (req.method === 'POST') {
      const { name, price, sizes, images, chart, gender, type, details } = req.body;
      if (!name || !price || !Array.isArray(images) || !images.length || images.length > 6) return res.status(400).json({ error: 'Missing details' });
      const id = String(Date.now());
      const urls = await Promise.all(images.map(async (data, i) =>
        (await put(`images/${id}-${i}.jpg`, Buffer.from(data, 'base64'), { access: 'public', contentType: 'image/jpeg' })).url));
      const size = chart ? await put(`charts/${id}.jpg`, Buffer.from(chart, 'base64'), { access: 'public', contentType: 'image/jpeg' }) : null;
      await put(`products/${id}.json`, JSON.stringify({ id, name, price, sizes, image: urls[0], images: urls, gender, type, details: String(details || '').slice(0, 2000), chart: size?.url }), { access: 'public', contentType: 'application/json' });
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'DELETE') {
      const id = String(req.body.id).replace(/\D/g, '');
      if (!id) return res.status(400).json({ error: 'Missing id' });
      const a = await list({ prefix: `products/${id}.` });
      const b = await list({ prefix: `images/${id}` });
      const c = await list({ prefix: `charts/${id}.` });
      const urls = [...a.blobs, ...b.blobs, ...c.blobs].map(x => x.url);
      if (urls.length) await del(urls);
      return res.status(200).json({ ok: true });
    }
    res.status(405).json({ error: 'Not allowed' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error. Check that Blob storage is connected.' });
  }
}
