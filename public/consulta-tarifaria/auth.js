// public/consulta-tarifaria/auth.js - Gerenciador de Sessão e Autenticação Supabase
// Responsável por login seguro, renovação de token, logout e proteção contra cadastros públicos.

(function () {
  let supabaseClient = null;
  let currentUser = null;
  let currentSession = null;
  let isInitializing = false;
  const authStateListeners = [];

  /**
   * Garante a inicialização assíncrona do cliente Supabase
   * após a resolução automática da configuração via /api/auth-config.
   */
  async function ensureClient() {
    if (supabaseClient) return supabaseClient;

    if (window.ConexaoAuthConfig && typeof window.ConexaoAuthConfig.ensureReady === "function") {
      await window.ConexaoAuthConfig.ensureReady();
    }

    if (typeof window.supabase === "undefined" || typeof window.supabase.createClient !== "function") {
      console.warn("Biblioteca Supabase JS ainda não está carregada no DOM.");
      return null;
    }

    const cfg = window.CONEXAO_SUPABASE_CONFIG || {};
    if (!cfg.configured || !cfg.url || !cfg.anonKey) {
      return null;
    }

    try {
      supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });

      // Monitor de transição de estado da sessão
      supabaseClient.auth.onAuthStateChange((event, session) => {
        currentSession = session;
        currentUser = session ? session.user : null;
        notifyListeners(event, session);
      });
    } catch (err) {
      console.error("Falha ao inicializar o cliente Supabase:", err.message);
    }
    return supabaseClient;
  }

  function notifyListeners(event, session) {
    for (const listener of authStateListeners) {
      try {
        listener(event, session, currentUser);
      } catch (e) {
        console.error("Erro no listener de autenticação:", e);
      }
    }
  }

  // Bootstrap assíncrono inicial
  async function bootstrap() {
    if (isInitializing) return;
    isInitializing = true;
    const client = await ensureClient();
    if (client) {
      try {
        const { data } = await client.auth.getSession();
        if (data && data.session) {
          currentSession = data.session;
          currentUser = data.session.user;
          notifyListeners("INITIAL_SESSION", currentSession);
        }
      } catch {}
    }
  }

  window.ConexaoAuth = {
    ensureClient,

    getClient() {
      return supabaseClient;
    },

    /**
     * Registra ouvinte para alterações no estado de autenticação
     */
    onAuthStateChange(callback) {
      if (typeof callback === "function") {
        authStateListeners.push(callback);
        if (currentSession || currentUser) {
          callback("INITIAL_STATE", currentSession, currentUser);
        } else {
          // Dispara bootstrap para verificar sessão existente
          bootstrap();
        }
      }
    },

    /**
     * Retorna o access_token atual (Bearer token)
     */
    async getAccessToken() {
      const client = await ensureClient();
      if (!client) return null;

      try {
        const { data, error } = await client.auth.getSession();
        if (error || !data || !data.session) {
          return null;
        }
        currentSession = data.session;
        currentUser = data.session.user;
        return data.session.access_token;
      } catch {
        return null;
      }
    },

    /**
     * Retorna o usuário logado atualmente
     */
    getCurrentUser() {
      return currentUser;
    },

    /**
     * Verifica se há sessão ativa
     */
    async isAuthenticated() {
      const token = await this.getAccessToken();
      return !!token;
    },

    /**
     * Realiza login exclusivamente por e-mail e senha.
     * NUNCA expõe a senha em logs.
     */
    async signInWithPassword(email, password) {
      const client = await ensureClient();
      if (!client) {
        return {
          success: false,
          error: "Supabase Auth ainda não configurado neste ambiente.",
          needsConfig: true,
        };
      }

      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: String(email).trim(),
          password: String(password),
        });

        if (error) {
          let userMsg = "Falha ao realizar login. Verifique seu e-mail e senha.";
          if (error.message.includes("Invalid login credentials")) {
            userMsg = "Credenciais incorretas: e-mail ou senha inválidos.";
          } else if (error.message.includes("Email not confirmed")) {
            userMsg = "E-mail ainda não confirmado. Verifique o convite recebido.";
          }
          return { success: false, error: userMsg };
        }

        currentSession = data.session;
        currentUser = data.user;
        return { success: true, user: data.user, session: data.session };
      } catch (err) {
        return { success: false, error: "Erro de conexão: " + err.message };
      }
    },

    /**
     * Finaliza a sessão do usuário.
     */
    async signOut() {
      const client = await ensureClient();
      if (!client) return;

      try {
        await client.auth.signOut();
      } catch (err) {
        console.error("Erro ao efetuar logout:", err.message);
      } finally {
        currentSession = null;
        currentUser = null;
        notifyListeners("SIGNED_OUT", null);
      }
    },

    /**
     * Define/atualiza nova senha (usado no fluxo de convite e recuperação).
     */
    async updatePassword(newPassword) {
      const client = await ensureClient();
      if (!client) return { success: false, error: "Cliente Supabase não inicializado." };

      if (!newPassword || newPassword.length < 8) {
        return { success: false, error: "A nova senha deve possuir no mínimo 8 caracteres." };
      }

      try {
        const { data, error } = await client.auth.updateUser({
          password: newPassword,
        });

        if (error) {
          return { success: false, error: "Erro ao atualizar senha: " + error.message };
        }

        currentUser = data.user;
        return { success: true, user: data.user };
      } catch (err) {
        return { success: false, error: "Falha de rede ao atualizar senha: " + err.message };
      }
    },

    /**
     * Define a sessão a partir de tokens de convite ou autenticação direta.
     */
    async setSession(tokens) {
      const client = await ensureClient();
      if (!client) return { success: false, error: "Cliente Supabase não inicializado." };

      try {
        const { data, error } = await client.auth.setSession(tokens);
        if (error) return { success: false, error: error.message };
        currentSession = data.session;
        currentUser = data.user;
        return { success: true, session: data.session, user: data.user };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },

    /**
     * Troca código de autorização PKCE (?code=...) por sessão ativa.
     */
    async exchangeCodeForSession(code) {
      const client = await ensureClient();
      if (!client) return { success: false, error: "Cliente Supabase não inicializado." };

      try {
        const { data, error } = await client.auth.exchangeCodeForSession(code);
        if (error) return { success: false, error: error.message };
        currentSession = data.session;
        currentUser = data.user;
        return { success: true, session: data.session, user: data.user };
      } catch (err) {
        return { success: false, error: err.message };
      }
    },
  };

  // Inicializa quando o DOM estiver pronto
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
