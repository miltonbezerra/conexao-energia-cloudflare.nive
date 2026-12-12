// public/consulta-tarifaria/supabase-config.js
// Configuração pública automática do cliente Supabase para o frontend.
// ATENÇÃO: NUNCA insira SUPABASE_SERVICE_ROLE_KEY ou SUPABASE_JWT_SECRET neste arquivo.
// Apenas a URL do projeto e a chave pública (anon) são expostas.

(function () {
  window.CONEXAO_SUPABASE_CONFIG = {
    url: "",
    anonKey: "",
    configured: false,
  };

  /**
   * Carrega a configuração pública automaticamente a partir do endpoint /api/auth-config.
   * Não requer intervenção manual ou uso de localStorage em produção.
   */
  async function initAuthConfig() {
    try {
      const res = await fetch("/api/auth-config", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });

      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.configured && data.url && data.anonKey) {
          window.CONEXAO_SUPABASE_CONFIG = {
            url: data.url,
            anonKey: data.anonKey,
            configured: true,
          };
          return window.CONEXAO_SUPABASE_CONFIG;
        }
      }
    } catch {
      // Ignora falhas de rede transitórias e verifica fallback local
    }

    // Fallback de desenvolvimento local via localStorage (opcional)
    const localUrl = typeof localStorage !== "undefined" ? localStorage.getItem("CONEXAO_SUPABASE_URL") : null;
    const localAnon = typeof localStorage !== "undefined" ? localStorage.getItem("CONEXAO_SUPABASE_ANON_KEY") : null;

    if (localUrl && localAnon && !localUrl.includes("SEU-PROJETO")) {
      window.CONEXAO_SUPABASE_CONFIG = {
        url: localUrl,
        anonKey: localAnon,
        configured: true,
      };
    }

    return window.CONEXAO_SUPABASE_CONFIG;
  }

  // Promise global para sincronização assíncrona antes do bootstrap do cliente Supabase
  window.ConexaoAuthConfigReady = initAuthConfig();

  window.ConexaoAuthConfig = {
    isConfigured() {
      const cfg = window.CONEXAO_SUPABASE_CONFIG;
      return !!(cfg && cfg.configured && cfg.url && cfg.anonKey);
    },
    async ensureReady() {
      await window.ConexaoAuthConfigReady;
      return this.isConfigured();
    },
  };
})();
