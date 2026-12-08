// =====================================================================
// Fil d'activité : récupération + mise en forme des PR et séances.
// =====================================================================
import { BENCHMARKS } from "@/lib/benchmarks";
import { sportLabel } from "@/lib/constants";
import type { createClient } from "@/lib/supabase/server";
import { formatTestValue, testType } from "@/lib/tests";

export interface Activity {
  id: string;
  user_id: string;
  kind: "pr_test" | "pr_e1rm" | "wod" | "seance";
  sport: string | null;
  label: string;
  value: number | null;
  prev: number | null;
  text: string | null;
  created_at: string;
}

export interface FeedItem extends Activity {
  name: string;
  avatar: string | null;
  icon: string;
  title: string;
  detail: string;
  badge: string;
  counts: Record<string, number>;
  mine: string | null;
}

const CATEGORY_SPORT: Record<string, string> = {
  Force: "Force",
  Haltérophilie: "Haltérophilie",
  Endurance: "Endurance",
  "Explosivité & vitesse": "Explosivité",
  "Poids du corps": "Poids du corps",
  CrossFit: "CrossFit",
  Hyrox: "Hyrox",
  "Mobilité & souplesse": "Mobilité",
};

export function describe(a: Activity): { icon: string; title: string; detail: string; badge: string } {
  const v = a.value != null ? Number(a.value) : null;
  const p = a.prev != null ? Number(a.prev) : null;
  if (a.kind === "pr_test") {
    const t = testType(a.label);
    return {
      icon: "🏆",
      title: `Record battu : ${t.label}`,
      detail: `${v != null ? formatTestValue(t, v) : ""}${p != null ? ` (avant : ${formatTestValue(t, p)})` : ""}`,
      badge: CATEGORY_SPORT[t.category] ?? t.category,
    };
  }
  if (a.kind === "pr_e1rm") {
    const gain = v != null && p != null ? Math.round((v - p) * 2) / 2 : null;
    return {
      icon: "🚀",
      title: `Nouveau record sur ${a.label}`,
      detail: `1RM estimé ≈ ${String(v).replace(".", ",")} kg${gain ? ` (+${String(gain).replace(".", ",")} kg)` : ""}`,
      badge: sportLabel(a.sport) || "Musculation",
    };
  }
  if (a.kind === "wod") {
    const b = BENCHMARKS.find((x) => x.slug === a.label);
    return {
      icon: "🔥",
      title: `${p == null ? "Premier" : "Nouveau record sur le"} WOD ${b?.name ?? a.label}`,
      detail: a.text ?? "",
      badge: "CrossFit",
    };
  }
  return {
    icon: "💪",
    title: `Séance faite : ${a.label}`,
    detail: [v ? `${Math.round(v)} min` : null, a.text].filter(Boolean).join(" · "),
    badge: sportLabel(a.sport) || "Entraînement",
  };
}

/** Mon fil : mes activités + celles des personnes que je suis (la base filtre les droits). */
export async function loadFeed(supabase: ReturnType<typeof createClient>, me: string, opts: { limit?: number; onlyPR?: boolean; userId?: string } = {}) {
  let q = supabase.from("activities").select("*").order("created_at", { ascending: false }).limit(opts.limit ?? 20);
  if (opts.onlyPR) q = q.neq("kind", "seance");
  if (opts.userId) q = q.eq("user_id", opts.userId);
  const { data, error } = await q;
  if (error) return [] as FeedItem[]; // table pas encore créée (migration 0023 non lancée)
  const acts = (data ?? []) as Activity[];
  if (!acts.length) return [] as FeedItem[];
  const ids = Array.from(new Set(acts.map((a) => a.user_id)));
  const [{ data: ps }, { data: rs }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, avatar_url").in("id", ids),
    supabase.from("activity_reactions").select("activity_id, user_id, emoji").in("activity_id", acts.map((a) => a.id)),
  ]);
  const prof = new Map(((ps ?? []) as { id: string; full_name: string | null; avatar_url: string | null }[]).map((p) => [p.id, p]));
  const reacts = (rs ?? []) as { activity_id: string; user_id: string; emoji: string }[];
  return acts.map((a): FeedItem => {
    const r = reacts.filter((x) => x.activity_id === a.id);
    const counts: Record<string, number> = {};
    r.forEach((x) => (counts[x.emoji] = (counts[x.emoji] ?? 0) + 1));
    return {
      ...a,
      ...describe(a),
      name: a.user_id === me ? "Toi" : prof.get(a.user_id)?.full_name ?? "Athlète",
      avatar: prof.get(a.user_id)?.avatar_url ?? null,
      counts,
      mine: r.find((x) => x.user_id === me)?.emoji ?? null,
    };
  });
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "hier" : d < 7 ? `il y a ${d} jours` : new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
