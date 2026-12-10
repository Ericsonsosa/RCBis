export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    // 1. Guardar lote de enlaces cortos desde Envio de Recibos Mensuales
    if (url.pathname === '/api/save' && request.method === 'POST') {
      try {
        if (!env.RECIBOS_KV) {
          return new Response(JSON.stringify({ ok: false, error: 'Falta vincular RECIBOS_KV en wrangler.jsonc' }), {
            status: 500,
            headers: { ...cors, 'Content-Type': 'application/json' },
          });
        }
        const body = await request.json();
        const items = body && body.items ? body.items : {};
        const entries = Object.entries(items);
        // Expira automáticamente en 90 días (2592000 segundos)
        await Promise.all(
          entries.map(([code, payload]) =>
            env.RECIBOS_KV.put('r:' + code, String(payload), { expirationTtl: 2592000 })
          )
        );
        return new Response(JSON.stringify({ ok: true, count: entries.length }), {
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: err.message }), {
          status: 400,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
    }

    // 2. Obtener el recibo cifrado a partir del código corto (#a8k2m)
    if (url.pathname === '/api/get' && request.method === 'GET') {
      const code = (url.searchParams.get('c') || '').trim();
      if (!code || !env.RECIBOS_KV) {
        return new Response(JSON.stringify({ ok: false }), {
          status: 404,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
      const payload = await env.RECIBOS_KV.get('r:' + code);
      if (!payload) {
        return new Response(JSON.stringify({ ok: false }), {
          status: 404,
          headers: { ...cors, 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ ok: true, payload }), {
        headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    // 3. Servir index.html y archivos estáticos del repositorio
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Worker activo. Verifique assets en wrangler.jsonc.', { status: 200 });
  },
};
