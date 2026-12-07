// Connexions directes aux services santé (côté serveur uniquement).
// Chaque service : adresse d'autorisation, échange du code, rafraîchissement du jeton, synchronisation.

export type ProviderId = "withings" | "oura" | "polar" | "dexcom";

export interface Tokens {
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  external_user_id: string | null;
}

/** Données à enregistrer. Toutes les lignes d'un même tableau ont exactement les mêmes clés. */
export interface SyncData {
  daily: { date: string; [k: string]: string | number | null }[];
  body: { date: string; weight_kg: number | null; body_fat_pct: number | null }[];
  sleeps: { date: string; bedtime: string | null; wake_time: string | null; duration_min: number }[];
  workouts: { id: string; date: string; title: string; sport: string | null; duration_min: number; notes: string }[];
}

export interface ProviderInfo {
  id: ProviderId;
  name: string;
  description: string;
  devUrl: string;
}

export const PROVIDERS: ProviderInfo[] = [
  { id: "withings", name: "Withings", description: "Balance (poids, masse grasse), montre (pas), sommeil", devUrl: "https://developer.withings.com/dashboard/" },
  { id: "oura", name: "Oura", description: "Bague : sommeil, VFC, FC au repos, pas", devUrl: "https://cloud.ouraring.com/oauth/applications" },
  { id: "polar", name: "Polar", description: "Montre : séances, pas, sommeil, récupération", devUrl: "https://admin.polaraccesslink.com" },
  { id: "dexcom", name: "Dexcom", description: "Capteur de glucose (G7) : glycémie", devUrl: "https://developer.dexcom.com" },
];

const env = (k: string) => process.env[k] ?? "";
export function isConfigured(p: ProviderId) {
  const P = p.toUpperCase();
  return !!env(`${P}_CLIENT_ID`) && !!env(`${P}_CLIENT_SECRET`);
}
const cid = (p: ProviderId) => env(`${p.toUpperCase()}_CLIENT_ID`);
const csecret = (p: ProviderId) => env(`${p.toUpperCase()}_CLIENT_SECRET`);

function dexcomHost() {
  const r = env("DEXCOM_REGION") || "eu";
  return r === "us" ? "https://api.dexcom.com" : r === "sandbox" ? "https://sandbox-api.dexcom.com" : "https://api.dexcom.eu";
}

const UA = { "User-Agent": "ArrowAthletics/1.0" };
const inSeconds = (s: number | undefined) => (s ? new Date(Date.now() + s * 1000 - 60_000).toISOString() : null);
const ymd = (d: Date) => new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris" }).format(d);
const r1 = (n: number) => Math.round(n * 10) / 10;

async function form(url: string, body: Record<string, string>, headers: Record<string, string> = {}) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...UA, ...headers },
    body: new URLSearchParams(body).toString(),
    cache: "no-store",
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* réponse non JSON */
  }
  if (!res.ok) throw new Error(`${url} → ${res.status} ${text.slice(0, 200)}`);
  return json as Record<string, unknown>;
}

async function getJson(url: string, token: string) {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...UA }, cache: "no-store" });
  if (res.status === 204) return null;
  if (!res.ok) throw new Error(`${url} → ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

// ---------------------------------------------------------------------
// Autorisation
// ---------------------------------------------------------------------
export function authorizeUrl(p: ProviderId, state: string, redirectUri: string): string {
  const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
  switch (p) {
    case "withings":
      return `https://account.withings.com/oauth2_user/authorize2?${q({ response_type: "code", client_id: cid(p), scope: "user.info,user.metrics,user.activity", redirect_uri: redirectUri, state })}`;
    case "oura":
      return `https://cloud.ouraring.com/oauth/authorize?${q({ response_type: "code", client_id: cid(p), scope: "personal daily heartrate workout", redirect_uri: redirectUri, state })}`;
    case "polar":
      return `https://flow.polar.com/oauth2/authorization?${q({ response_type: "code", client_id: cid(p), scope: "accesslink.read_all", redirect_uri: redirectUri, state })}`;
    case "dexcom":
      return `${dexcomHost()}/v3/oauth2/login?${q({ client_id: cid(p), redirect_uri: redirectUri, response_type: "code", scope: "offline_access", state })}`;
  }
}

// ---------------------------------------------------------------------
// Échange du code contre des jetons
// ---------------------------------------------------------------------
export async function exchangeCode(p: ProviderId, code: string, redirectUri: string, userId: string): Promise<Tokens> {
  switch (p) {
    case "withings": {
      const r = (await form("https://wbsapi.withings.net/v2/oauth2", {
        action: "requesttoken", client_id: cid(p), client_secret: csecret(p), grant_type: "authorization_code", code, redirect_uri: redirectUri,
      })) as { status: number; body: { access_token: string; refresh_token: string; expires_in: number; userid: string | number } };
      if (r.status !== 0) throw new Error(`Withings : erreur ${r.status}`);
      return { access_token: r.body.access_token, refresh_token: r.body.refresh_token, expires_at: inSeconds(r.body.expires_in), external_user_id: String(r.body.userid) };
    }
    case "oura": {
      const r = (await form("https://api.ouraring.com/oauth/token", {
        grant_type: "authorization_code", code, client_id: cid(p), client_secret: csecret(p), redirect_uri: redirectUri,
      })) as { access_token: string; refresh_token?: string; expires_in?: number };
      return { access_token: r.access_token, refresh_token: r.refresh_token ?? null, expires_at: inSeconds(r.expires_in), external_user_id: null };
    }
    case "polar": {
      const basic = Buffer.from(`${cid(p)}:${csecret(p)}`).toString("base64");
      const r = (await form(
        "https://polarremote.com/v2/oauth2/token",
        { grant_type: "authorization_code", code, redirect_uri: redirectUri },
        { Authorization: `Basic ${basic}`, Accept: "application/json;charset=UTF-8" }
      )) as { access_token: string; expires_in?: number; x_user_id: number | string };
      // Inscription obligatoire de l'utilisateur chez Polar (409 = déjà inscrit)
      const reg = await fetch("https://www.polaraccesslink.com/v3/users", {
        method: "POST",
        headers: { Authorization: `Bearer ${r.access_token}`, "Content-Type": "application/json", Accept: "application/json", ...UA },
        body: JSON.stringify({ "member-id": userId }),
      });
      if (!reg.ok && reg.status !== 409) throw new Error(`Polar : inscription refusée (${reg.status}). Accepte les autorisations dans Polar Flow.`);
      return { access_token: r.access_token, refresh_token: null, expires_at: inSeconds(r.expires_in), external_user_id: String(r.x_user_id) };
    }
    case "dexcom": {
      const r = (await form(`${dexcomHost()}/v3/oauth2/token`, {
        client_id: cid(p), client_secret: csecret(p), code, grant_type: "authorization_code", redirect_uri: redirectUri,
      })) as { access_token: string; refresh_token: string; expires_in: number };
      return { access_token: r.access_token, refresh_token: r.refresh_token, expires_at: inSeconds(r.expires_in), external_user_id: null };
    }
  }
}

/** Renouvelle le jeton s'il expire bientôt. Renvoie null si inutile. */
export async function refreshIfNeeded(p: ProviderId, t: Tokens): Promise<Tokens | null> {
  if (!t.expires_at || new Date(t.expires_at).getTime() > Date.now() + 5 * 60_000) return null;
  if (!t.refresh_token) throw new Error("Connexion expirée : reconnecte ton compte.");
  switch (p) {
    case "withings": {
      const r = (await form("https://wbsapi.withings.net/v2/oauth2", {
        action: "requesttoken", client_id: cid(p), client_secret: csecret(p), grant_type: "refresh_token", refresh_token: t.refresh_token,
      })) as { status: number; body: { access_token: string; refresh_token: string; expires_in: number } };
      if (r.status !== 0) throw new Error(`Withings : erreur ${r.status}`);
      return { ...t, access_token: r.body.access_token, refresh_token: r.body.refresh_token, expires_at: inSeconds(r.body.expires_in) };
    }
    case "oura": {
      const r = (await form("https://api.ouraring.com/oauth/token", {
        grant_type: "refresh_token", refresh_token: t.refresh_token, client_id: cid(p), client_secret: csecret(p),
      })) as { access_token: string; refresh_token?: string; expires_in?: number };
      return { ...t, access_token: r.access_token, refresh_token: r.refresh_token ?? t.refresh_token, expires_at: inSeconds(r.expires_in) };
    }
    case "dexcom": {
      const r = (await form(`${dexcomHost()}/v3/oauth2/token`, {
        client_id: cid(p), client_secret: csecret(p), refresh_token: t.refresh_token, grant_type: "refresh_token",
      })) as { access_token: string; refresh_token: string; expires_in: number };
      return { ...t, access_token: r.access_token, refresh_token: r.refresh_token, expires_at: inSeconds(r.expires_in) };
    }
    case "polar":
      return null; // jeton valable environ 1 an
  }
}

// ---------------------------------------------------------------------
// Synchronisation : transforme les réponses de chaque service en SyncData
// ---------------------------------------------------------------------
const empty = (): SyncData => ({ daily: [], body: [], sleeps: [], workouts: [] });
const hhmm = (iso: string | null | undefined) => (iso ? iso.slice(11, 16) : null);
const isoDur = (d: string) => {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/.exec(d ?? "");
  return m ? Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0) + Number(m[3] ?? 0) / 60 : 0;
};

const POLAR_SPORTS: Record<string, [string, string | null]> = {
  RUNNING: ["Course", "course"], TREADMILL_RUNNING: ["Course tapis", "course"], TRAIL_RUNNING: ["Trail", "course"],
  CYCLING: ["Vélo", "cardio"], ROAD_BIKING: ["Vélo", "cardio"], INDOOR_CYCLING: ["Vélo d'intérieur", "cardio"],
  STRENGTH_TRAINING: ["Musculation", "musculation"], CIRCUIT_TRAINING: ["Circuit training", "crossfit"],
  CROSSFIT: ["CrossFit", "crossfit"], TENNIS: ["Tennis", "tennis"], WALKING: ["Marche", "cardio"],
  SWIMMING: ["Natation", "cardio"], ROWING: ["Rameur", "cardio"], YOGA: ["Yoga", "mobilite"], OTHER_INDOOR: ["Séance", null],
};

export async function syncProvider(p: ProviderId, t: Tokens, days: number): Promise<SyncData> {
  const out = empty();
  const end = new Date();
  const start = new Date(Date.now() - days * 86400_000);

  if (p === "withings") {
    const auth = { Authorization: `Bearer ${t.access_token}` };
    const meas = (await form(
      "https://wbsapi.withings.net/measure",
      { action: "getmeas", meastypes: "1,6", category: "1", startdate: String(Math.floor(start.getTime() / 1000)), enddate: String(Math.floor(end.getTime() / 1000)) },
      auth
    )) as { status: number; body?: { measuregrps?: { date: number; measures: { value: number; type: number; unit: number }[] }[] } };
    if (meas.status !== 0) throw new Error(`Withings : erreur ${meas.status}`);
    const byDay = new Map<string, { date: string; weight_kg: number | null; body_fat_pct: number | null; t: number }>();
    for (const g of meas.body?.measuregrps ?? []) {
      const date = ymd(new Date(g.date * 1000));
      const row = byDay.get(date) ?? { date, weight_kg: null, body_fat_pct: null, t: 0 };
      for (const m of g.measures) {
        const v = m.value * 10 ** m.unit;
        if (m.type === 1 && g.date >= row.t) row.weight_kg = Math.round(v * 100) / 100;
        if (m.type === 6) row.body_fat_pct = r1(v);
      }
      row.t = Math.max(row.t, g.date);
      byDay.set(date, row);
    }
    out.body = Array.from(byDay.values()).map(({ date, weight_kg, body_fat_pct }) => ({ date, weight_kg, body_fat_pct }));

    const act = (await form(
      "https://wbsapi.withings.net/v2/measure",
      { action: "getactivity", startdateymd: ymd(start), enddateymd: ymd(end), data_fields: "steps,calories" },
      auth
    )) as { status: number; body?: { activities?: { date: string; steps?: number; calories?: number }[] } };
    if (act.status === 0) {
      out.daily = (act.body?.activities ?? []).map((a) => ({
        date: a.date,
        steps: a.steps != null ? Math.round(a.steps) : null,
        active_kcal: a.calories != null ? Math.round(a.calories) : null,
      }));
    }

    const sl = (await form(
      "https://wbsapi.withings.net/v2/sleep",
      { action: "getsummary", startdateymd: ymd(start), enddateymd: ymd(end), data_fields: "total_sleep_time,deepsleepduration,lightsleepduration,remsleepduration,hr_average" },
      auth
    )) as { status: number; body?: { series?: { date: string; startdate: number; enddate: number; data: Record<string, number | null> }[] } };
    if (sl.status === 0) {
      for (const s of sl.body?.series ?? []) {
        const d = s.data ?? {};
        const secs = d.total_sleep_time ?? (d.deepsleepduration ?? 0) + (d.lightsleepduration ?? 0) + (d.remsleepduration ?? 0);
        const min = Math.round((secs ?? 0) / 60);
        if (min < 60) continue;
        const bed = new Date(s.startdate * 1000);
        const wake = new Date(s.enddate * 1000);
        const fmt = (x: Date) => x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Paris" });
        out.sleeps.push({ date: s.date, bedtime: fmt(bed), wake_time: fmt(wake), duration_min: min });
      }
    }
  }

  if (p === "oura") {
    const base = "https://api.ouraring.com/v2/usercollection";
    const qs = `start_date=${ymd(start)}&end_date=${ymd(new Date(end.getTime() + 86400_000))}`;
    const act = (await getJson(`${base}/daily_activity?${qs}`, t.access_token)) as { data?: { day: string; steps?: number; active_calories?: number }[] };
    const sleep = (await getJson(`${base}/sleep?${qs}`, t.access_token)) as {
      data?: { day: string; type?: string; bedtime_start?: string; bedtime_end?: string; total_sleep_duration?: number; average_hrv?: number; lowest_heart_rate?: number }[];
    };
    // Une seule nuit principale par jour : type long_sleep, sinon la plus longue
    const nights = new Map<string, NonNullable<typeof sleep.data>[number]>();
    for (const s of sleep?.data ?? []) {
      const cur = nights.get(s.day);
      const better = !cur || (s.type === "long_sleep" && cur.type !== "long_sleep") || ((s.total_sleep_duration ?? 0) > (cur.total_sleep_duration ?? 0) && cur.type !== "long_sleep");
      if (better) nights.set(s.day, s);
    }
    const days = new Set<string>([...(act?.data ?? []).map((a) => a.day), ...Array.from(nights.keys())]);
    out.daily = Array.from(days).map((date) => {
      const a = act?.data?.find((x) => x.day === date);
      const n = nights.get(date);
      return {
        date,
        steps: a?.steps ?? null,
        active_kcal: a?.active_calories ?? null,
        resting_hr: n?.lowest_heart_rate ?? null,
        hrv: n?.average_hrv ?? null,
      };
    });
    nights.forEach((n, date) => {
      const min = Math.round((n.total_sleep_duration ?? 0) / 60);
      if (min >= 60) out.sleeps.push({ date, bedtime: hhmm(n.bedtime_start), wake_time: hhmm(n.bedtime_end), duration_min: min });
    });
  }

  if (p === "polar") {
    const base = "https://www.polaraccesslink.com/v3";
    const ex = (await getJson(`${base}/exercises`, t.access_token)) as
      | { id: string; start_time: string; duration: string; sport?: string; detailed_sport_info?: string; calories?: number; distance?: number }[]
      | null;
    for (const e of ex ?? []) {
      const key = (e.detailed_sport_info || e.sport || "").toUpperCase();
      const [title, sport] = POLAR_SPORTS[key] ?? POLAR_SPORTS[(e.sport ?? "").toUpperCase()] ?? [e.sport ? e.sport.toLowerCase().replace(/_/g, " ") : "Séance", null];
      const date = (e.start_time ?? "").slice(0, 10);
      if (!date || date < ymd(start)) continue;
      out.workouts.push({
        id: e.id,
        date,
        title: title.charAt(0).toUpperCase() + title.slice(1),
        sport,
        duration_min: Math.round(isoDur(e.duration)),
        notes: ["Importé de Polar", e.distance ? `${r1(e.distance / 1000)} km` : null, e.calories ? `${e.calories} kcal` : null].filter(Boolean).join(" · "),
      });
    }
    const act = (await getJson(`${base}/users/activities`, t.access_token).catch(() => null)) as
      | { start_time?: string; date?: string; steps?: number; active_calories?: number }[]
      | { activities?: { start_time?: string; date?: string; steps?: number; active_calories?: number }[] }
      | null;
    const actList = Array.isArray(act) ? act : act?.activities ?? [];
    const rech = (await getJson(`${base}/users/nightly-recharge`, t.access_token).catch(() => null)) as {
      recharges?: { date: string; heart_rate_avg?: number; heart_rate_variability_avg?: number }[];
    } | null;
    const days = new Map<string, { date: string; steps: number | null; active_kcal: number | null; resting_hr: number | null; hrv: number | null }>();
    const row = (date: string) => days.get(date) ?? { date, steps: null, active_kcal: null, resting_hr: null, hrv: null };
    for (const a of actList) {
      const date = (a.date ?? a.start_time ?? "").slice(0, 10);
      if (!date) continue;
      const r = row(date);
      r.steps = a.steps ?? r.steps;
      r.active_kcal = a.active_calories ?? r.active_kcal;
      days.set(date, r);
    }
    for (const n of rech?.recharges ?? []) {
      const r = row(n.date);
      r.resting_hr = n.heart_rate_avg ?? r.resting_hr;
      r.hrv = n.heart_rate_variability_avg ?? r.hrv;
      days.set(n.date, r);
    }
    out.daily = Array.from(days.values());
    const sl = (await getJson(`${base}/users/sleep`, t.access_token).catch(() => null)) as {
      nights?: { date: string; sleep_start_time?: string; sleep_end_time?: string; light_sleep?: number; deep_sleep?: number; rem_sleep?: number }[];
    } | null;
    for (const n of sl?.nights ?? []) {
      const min = Math.round(((n.light_sleep ?? 0) + (n.deep_sleep ?? 0) + (n.rem_sleep ?? 0)) / 60);
      if (min >= 60) out.sleeps.push({ date: n.date, bedtime: hhmm(n.sleep_start_time), wake_time: hhmm(n.sleep_end_time), duration_min: min });
    }
  }

  if (p === "dexcom") {
    // Fenêtres de 30 jours maximum
    const byDay = new Map<string, number[]>();
    for (let s = start.getTime(); s < end.getTime(); s += 30 * 86400_000) {
      const e = Math.min(s + 30 * 86400_000, end.getTime());
      const fmt = (x: number) => new Date(x).toISOString().slice(0, 19);
      const data = (await getJson(`${dexcomHost()}/v3/users/self/egvs?startDate=${encodeURIComponent(fmt(s))}&endDate=${encodeURIComponent(fmt(e))}`, t.access_token)) as {
        records?: { displayTime?: string; systemTime?: string; value?: number | null; unit?: string }[];
        egvs?: { displayTime?: string; systemTime?: string; value?: number | null; unit?: string }[];
      } | null;
      for (const r of data?.records ?? data?.egvs ?? []) {
        if (r.value == null) continue;
        const date = (r.displayTime ?? r.systemTime ?? "").slice(0, 10);
        if (!date) continue;
        const mg = (r.unit ?? "mg/dL").startsWith("mmol") ? r.value * 18.0156 : r.value;
        byDay.set(date, [...(byDay.get(date) ?? []), mg]);
      }
    }
    byDay.forEach((vals, date) => {
      const inRange = vals.filter((v) => v >= 70 && v <= 180).length;
      out.daily.push({
        date,
        glucose_avg: r1(vals.reduce((a, b) => a + b, 0) / vals.length),
        glucose_min: r1(Math.min(...vals)),
        glucose_max: r1(Math.max(...vals)),
        glucose_tir: r1((inRange / vals.length) * 100),
      });
    });
  }

  return out;
}
