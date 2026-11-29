/* Cliente Supabase para el prototipo estático. Requiere config.js + CDN @supabase/supabase-js. */
(function () {
  if (!window.supabase || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) {
    console.error("Falta CDN de supabase-js o config.js");
    window.db = null;
    return;
  }
  /* La base comprueba con este código quién llama y qué puede hacer su rol. */
  let token = "";
  try { token = (JSON.parse(sessionStorage.getItem("SESION") || "null") || {}).token || ""; } catch (e) { token = ""; }
  window.db = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: token ? { "x-sesion": token } : {},
      /* Avisa cada vez que algo se guarda, para que las pantallas se actualicen solas. */
      fetch: (url, opciones) => fetch(url, opciones).then((res) => {
        const metodo = String((opciones && opciones.method) || "GET").toUpperCase();
        const ruta = String(url);
        const guarda = metodo !== "GET" && metodo !== "HEAD" && ruta.includes("/rest/v1/") &&
          (!ruta.includes("/rpc/") || ruta.includes("/rpc/registrar_visita"));
        if (res.ok && guarda) window.dispatchEvent(new Event("datos-cambiaron"));
        return res;
      })
    }
  });
})();
