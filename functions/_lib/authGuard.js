// Validador JWT Supabase para Cloudflare Pages Functions (WebCrypto, sem Node)
// Portado de services/authGuard.mjs do projeto Netlify, mesma metodologia.
const SUPPORTED = ["HS256", "RS256", "ES256"];
let jwksCache = { keys: new Map(), fetchedAt: 0 };
const JWKS_TTL = 60 * 60 * 1000;

function b64urlToBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlToJson(s) {
  return JSON.parse(new TextDecoder().decode(b64urlToBytes(s)));
}
async function getJwksKeys(url) {
  const now = Date.now();
  if (jwksCache.keys.size && now - jwksCache.fetchedAt < JWKS_TTL) return jwksCache.keys;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.keys)) {
        const m = new Map();
        for (const k of data.keys) if (k && k.kid) m.set(k.kid, k);
        jwksCache = { keys: m, fetchedAt: now };
      }
    }
  } catch {}
  return jwksCache.keys;
}

export async function verifySupabaseJwt(authHeader, env = {}) {
  const jwtSecret = env.SUPABASE_JWT_SECRET;
  const supabaseUrl = env.SUPABASE_URL;
  const jwksUrl = env.SUPABASE_JWKS_URL ||
    (supabaseUrl ? `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/.well-known/jwks.json` : null);
  const fail = (error) => ({ ok: false, statusHttp: 401, error });

  if (!authHeader || typeof authHeader !== "string")
    return fail("Cabeçalho de autorização ausente. É necessário autenticar-se para acessar esta API.");
  const parts = authHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer")
    return fail("Formato de autorização inválido. Esperado: 'Bearer <token>'.");
  const seg = parts[1].split(".");
  if (seg.length !== 3) return fail("Token JWT malformado (deve conter 3 segmentos).");
  const [headerB64, payloadB64, signatureB64] = seg;
  let header, payload;
  try { header = b64urlToJson(headerB64); payload = b64urlToJson(payloadB64); }
  catch { return fail("Estrutura do token JWT ilegível ou inválida."); }
  if (!header || typeof header.alg !== "string")
    return fail("Algoritmo de assinatura ausente ou inválido no cabeçalho JWT.");

  const configuredAlg = (env.SUPABASE_JWT_ALGORITHM || "").trim().toUpperCase();
  let allowed = [];
  if (configuredAlg) {
    if (!SUPPORTED.includes(configuredAlg))
      return fail(`Algoritmo configurado no servidor (${configuredAlg}) não é suportado.`);
    allowed = [configuredAlg];
  } else {
    if (jwtSecret || (supabaseUrl && env.SUPABASE_ANON_KEY)) allowed.push("HS256");
    if (jwksUrl) allowed.push("RS256", "ES256");
  }
  if (!allowed.length)
    return fail("Servidor não configurado com credenciais válidas para validação JWT (segredo ou JWKS ausente).");
  const alg = header.alg.toUpperCase();
  if (!allowed.includes(alg))
    return fail(`Algoritmo do token (${header.alg}) não corresponde aos algoritmos autorizados pelo servidor (${allowed.join(", ")}).`);

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = b64urlToBytes(signatureB64);
  let valid = false;
  try {
    if (alg === "HS256" && jwtSecret) {
      const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(jwtSecret),
        { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
      valid = await crypto.subtle.verify("HMAC", key, signature, signingInput);
    } else if (alg === "HS256") {
      // Sem segredo JWT: valida o token direto no Supabase Auth.
      const res = await fetch(`${supabaseUrl.replace(/\/+$/, "")}/auth/v1/user`, {
        headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: authHeader },
      });
      valid = res.ok;
    } else {
      const keys = await getJwksKeys(jwksUrl);
      const jwk = header.kid ? keys.get(header.kid) : Array.from(keys.values())[0];
      if (jwk) {
        const params = alg === "RS256"
          ? { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }
          : { name: "ECDSA", namedCurve: "P-256" };
        const key = await crypto.subtle.importKey("jwk", jwk, params, false, ["verify"]);
        const verifyAlg = alg === "RS256" ? "RSASSA-PKCS1-v1_5" : { name: "ECDSA", hash: "SHA-256" };
        valid = await crypto.subtle.verify(verifyAlg, key, signature, signingInput);
      }
    }
  } catch { valid = false; }
  if (!valid) return fail("Assinatura digital do token JWT inválida ou forjada.");

  const now = Math.floor(Date.now() / 1000), tol = 10;
  if (typeof payload.exp !== "number" || now > payload.exp + tol)
    return fail("Sessão expirada. Por favor, autentique-se novamente.");
  if (typeof payload.nbf === "number" && now < payload.nbf - tol)
    return fail("Token ainda não é válido.");
  const audOk = payload.aud === "authenticated" ||
    (Array.isArray(payload.aud) && payload.aud.includes("authenticated"));
  if (!audOk) return fail("Audiência do token incompatível (requer credencial de usuário autenticado).");
  if (supabaseUrl && typeof payload.iss === "string") {
    const clean = supabaseUrl.replace(/\/+$/, "");
    if (payload.iss !== `${clean}/auth/v1` && !payload.iss.startsWith(clean))
      return fail("Emissor (issuer) do token não reconhecido para este ambiente.");
  }
  return { ok: true, statusHttp: 200, user: { id: payload.sub, email: payload.email || null, role: payload.role || "authenticated", exp: payload.exp } };
}
