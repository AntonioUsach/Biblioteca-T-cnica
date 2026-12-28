const GAS_API_URL = 'https://script.google.com/macros/s/AKfycbzK4fzvdmWMgv84BHcnnO1UI8aao9MuG0kW32iVuyMAvZn_PjKKUhD0jqV6xBG3yCbPLw/exec';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  try {
    if (req.method === 'GET') {
      const upstream = await fetch(GAS_API_URL, {
        method: 'GET',
        redirect: 'follow',
      });
      const text = await upstream.text();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(upstream.ok ? 200 : upstream.status).send(text);
    }

    if (req.method === 'POST') {
      const bodyString = typeof req.body === 'string'
        ? req.body
        : JSON.stringify(req.body || {});

      const upstream = await fetch(GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: bodyString,
        redirect: 'follow',
      });
      const text = await upstream.text();
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      return res.status(upstream.ok ? 200 : upstream.status).send(text);
    }

    return res.status(405).json({ status: 'error', message: 'Método no permitido' });
  } catch (err) {
    return res.status(502).json({
      status: 'error',
      message: 'Error al conectar con Google Apps Script: ' + (err && err.message ? err.message : String(err)),
    });
  }
}
