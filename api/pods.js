// GET /api/pods. Runs as a Vercel function, and inside the Vite server for
// `npm run dev` and `npm run preview`.
import { getNetwork } from './_lib/network.js';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  if (req.method && req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Only GET is supported' }));
    return;
  }
  try {
    const data = await getNetwork();
    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
    res.end(JSON.stringify(data));
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: error.message }));
  }
}
