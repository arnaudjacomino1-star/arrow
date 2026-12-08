import crypto from "crypto";

// Envoi de notifications push « Web Push » avec signature VAPID, sans bibliothèque.
// On envoie un push SANS contenu : le téléphone réveille l'appli (service worker)
// qui va lire la dernière notification elle-même. Pas besoin de chiffrer le message.

const b64url = (b: Buffer) => b.toString("base64url");

function vapidKey() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const d = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !d) return null;
  const raw = Buffer.from(pub, "base64url"); // 0x04 | X (32) | Y (32)
  const key = crypto.createPrivateKey({
    key: { kty: "EC", crv: "P-256", d, x: b64url(raw.subarray(1, 33)), y: b64url(raw.subarray(33, 65)) },
    format: "jwk",
  });
  return { pub, key };
}

function vapidJwt(audience: string, key: crypto.KeyObject) {
  const header = b64url(Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const payload = b64url(
    Buffer.from(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: process.env.VAPID_SUBJECT ?? "mailto:arnaudjacomino1@gmail.com" }))
  );
  const sig = crypto.sign("sha256", Buffer.from(`${header}.${payload}`), { key, dsaEncoding: "ieee-p1363" });
  return `${header}.${payload}.${b64url(sig)}`;
}

/** Envoie un « réveil » à chaque abonnement. Renvoie les adresses mortes (à oublier). */
export async function sendWakeUps(endpoints: string[]) {
  const v = vapidKey();
  if (!v) return { sent: 0, dead: [] as string[], error: "Clés VAPID absentes" };
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(
    endpoints.map(async (endpoint) => {
      try {
        const aud = new URL(endpoint).origin;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { TTL: "86400", Urgency: "high", "Content-Length": "0", Authorization: `vapid t=${vapidJwt(aud, v.key)}, k=${v.pub}` },
        });
        if (res.status === 404 || res.status === 410) dead.push(endpoint);
        else if (res.ok) sent++;
      } catch {
        /* réseau : on réessaiera à la prochaine notification */
      }
    })
  );
  return { sent, dead };
}
