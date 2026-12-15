const ALLOWED_ORIGINS = new Set([
  "https://losbuenos.com.br",
  "https://www.losbuenos.com.br"
]);

function cors(origin) {
  const allowed = ALLOWED_ORIGINS.has(origin) ? origin : "https://losbuenos.com.br";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "https://losbuenos.com.br";
    const headers = cors(origin);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (!env.APPS_SCRIPT_URL) {
      return Response.json(
        { ok: false, error: "Endpoint upstream não configurado" },
        { status: 500, headers }
      );
    }

    if (!["GET", "POST"].includes(request.method)) {
      return Response.json(
        { ok: false, error: "Método não permitido" },
        { status: 405, headers }
      );
    }

    try {
      const init = {
        method: request.method,
        redirect: "follow",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        }
      };

      if (request.method === "POST") {
        const body = await request.text();
        if (body.length > 20000) {
          return Response.json(
            { ok: false, error: "Payload muito grande" },
            { status: 413, headers }
          );
        }
        init.body = body;
      }

      const upstream = await fetch(env.APPS_SCRIPT_URL, init);
      const text = await upstream.text();

      return new Response(text, {
        status: upstream.status,
        headers: {
          ...headers,
          "Content-Type": "application/json;charset=utf-8",
          "Cache-Control": "no-store"
        }
      });
    } catch (error) {
      return Response.json(
        { ok: false, error: "Falha de comunicação com o serviço" },
        { status: 502, headers }
      );
    }
  }
};
