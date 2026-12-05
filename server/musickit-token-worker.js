/**
 * Cloudflare Worker : délivre le jeton développeur MusicKit (niveau 2, facultatif).
 *
 * Le jeton est un JWT signé ES256 avec ta clé MusicKit (.p8). Il ne doit jamais être
 * placé dans le code de l'application : ce worker le génère côté serveur.
 *
 * Variables à définir dans Cloudflare (Settings > Variables, en « Secret ») :
 *   TEAM_ID       identifiant d'équipe Apple Developer (10 caractères)
 *   KEY_ID        identifiant de la clé MusicKit (10 caractères)
 *   PRIVATE_KEY   contenu du fichier AuthKey_XXXX.p8 (avec les lignes BEGIN/END)
 *   ALLOWED_ORIGIN adresse de ton application, par exemple https://jammer-core.netlify.app
 *
 * Déploiement : npx wrangler deploy server/musickit-token-worker.js --name jammer-core-token
 * Puis saisir l'adresse du worker dans Réglages > Musique > Lecteur intégré.
 */

const TOKEN_LIFETIME = 60 * 60 * 24 * 30; // 30 jours (le maximum autorisé par Apple est de 6 mois)

function base64url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let s = '';
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importKey(pem) {
  const body = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
}

async function makeToken(env) {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: 'ES256', kid: env.KEY_ID };
  const payload = { iss: env.TEAM_ID, iat: now, exp: now + TOKEN_LIFETIME };
  const unsigned = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(payload))}`;
  const key = await importKey(env.PRIVATE_KEY);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  return `${unsigned}.${base64url(sig)}`;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') ?? '';
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Content-Type': 'application/json',
      'Cache-Control': 'private, max-age=3600',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (env.ALLOWED_ORIGIN && origin && origin !== env.ALLOWED_ORIGIN) {
      return new Response(JSON.stringify({ error: 'Origine non autorisée' }), { status: 403, headers: cors });
    }
    try {
      const token = await makeToken(env);
      return new Response(JSON.stringify({ token }), { headers: cors });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'Configuration incomplète' }), { status: 500, headers: cors });
    }
  },
};
