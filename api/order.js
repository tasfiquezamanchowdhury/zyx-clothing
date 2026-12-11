import { list } from '@vercel/blob';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const { id, size, qty, name, phone, address, website } = req.body;
    if (website) return res.status(200).json({ ok: true }); // spam bot
    const clean = v => String(v || '').trim().slice(0, 300);
    const key = clean(id).replace(/\D/g, '');
    const n = Math.min(20, Math.max(1, parseInt(qty) || 1));
    if (!key || !clean(size) || !clean(name) || !clean(phone) || !clean(address)) return res.status(400).end();
    const { blobs } = await list({ prefix: `products/${key}.` });
    if (!blobs.length) return res.status(404).end();
    const p = await (await fetch(blobs[0].url)).json();

    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'ZYX Clothing <onboarding@resend.dev>',
        to: [process.env.ORDER_EMAIL],
        subject: `New order: ${p.name}, size ${clean(size)}`,
        text: `Product: ${p.name}\nSize: ${clean(size)}\nQuantity: ${n}\nPrice: ৳${p.price} each, total ৳${p.price * n}\n\nCustomer: ${clean(name)}\nPhone: ${clean(phone)}\nAddress: ${clean(address)}`
      })
    });
    if (!r.ok) throw new Error(await r.text());
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}
