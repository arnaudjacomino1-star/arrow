import { badgeStats, computeBadges } from "@/lib/badges";
import { coachAlerts } from "@/lib/alerts";
import { InstallPrompt } from "@/components/InstallPrompt";
import { ActivityFeed, FeedEmpty } from "@/components/ActivityFeed";
import { SharePR } from "@/components/SharePR";
import { loadFeed, timeAgo } from "@/lib/feed";
import { myPeople } from "@/lib/people";
import Link from "next/link";
import { AutoSync } from "@/components/AutoSync";
import { Icon } from "@/components/Icon";
import { themeFor } from "@/lib/theme";
import { WellnessForm } from "@/components/WellnessForm";
import { acwr, wellnessColor, wellnessScore, type Wellness } from "@/lib/load";
import { requireUser } from "@/lib/auth";
import { sportLabel, statusInfo } from "@/lib/constants";
import { computeTargets } from "@/lib/nutrition";
import type { NutritionProfile, WorkoutSession } from "@/lib/types";
import { addDays, formatDate, formatMinutes, today } from "@/lib/utils";

// Carte chiffre-clé, aux couleurs de la rubrique vers laquelle elle mène
function Stat({ label, value, sub, href }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href: string }) {
  const th = themeFor(href);
  return (
    <Link href={href} className="card group overflow-hidden hover:-translate-y-0.5" style={{ borderColor: `${th.a}40` }}>
      <span className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-25 blur-2xl transition group-hover:opacity-45" style={{ background: th.a }} />
      <div className="relative flex items-start justify-between gap-2">
        <p className="label">{label}</p>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white shadow" style={{ background: `linear-gradient(135deg, ${th.a}, ${th.b})` }}>
          <Icon name={th.icon} size={16} />
        </span>
      </div>
      <p className="relative font-display text-4xl font-bold group-hover:text-white">{value}</p>
      {sub && <p className="relative mt-1 text-sm text-zinc-400">{sub}</p>}
    </Link>
  );
}

export default async function DashboardPage() {
  const { supabase, user, profile, isStaff } = await requireUser();
  const t = today();
  const dow = (new Date(`${t}T12:00:00Z`).getUTCDay() + 6) % 7;
  const weekStart = addDays(t, -dow);
  const weekEnd = addDays(weekStart, 6);

  const [{ data: weekSessions }, { data: upcoming }, { data: weights }, { data: sleep }, { data: food }, { data: np }] = await Promise.all([
    supabase.from("workout_sessions").select("*").eq("user_id", user.id).gte("date", weekStart).lte("date", weekEnd).order("date"),
    supabase.from("workout_sessions").select("*").eq("user_id", user.id).gte("date", t).eq("status", "prevue").order("date").limit(4),
    supabase.from("body_measurements").select("date, weight_kg").eq("user_id", user.id).not("weight_kg", "is", null).order("date", { ascending: false }).limit(30),
    supabase.from("sleep_logs").select("date, duration_min, quality").eq("user_id", user.id).gte("date", addDays(t, -6)),
    supabase.from("food_logs").select("kcal, protein").eq("user_id", user.id).eq("date", t),
    supabase.from("nutrition_profiles").select("*").eq("user_id", user.id).maybeSingle(),
  ]);

  const ws = (weekSessions ?? []) as WorkoutSession[];
  const done = ws.filter((s) => s.status === "faite");
  const load = done.reduce((a, s) => a + (s.rpe && s.duration_min ? s.rpe * s.duration_min : 0), 0);
  const up = (upcoming ?? []) as WorkoutSession[];
  const lastW = weights?.[0]?.weight_kg != null ? Number(weights[0].weight_kg) : null;
  const oldW = weights && weights.length > 1 ? Number(weights[weights.length - 1].weight_kg) : null;
  const sleepRows = (sleep ?? []) as { duration_min: number | null }[];
  const sleepDur = sleepRows.map((s) => s.duration_min).filter((v): v is number => v != null);
  const avgSleep = sleepDur.length ? Math.round(sleepDur.reduce((a, b) => a + b, 0) / sleepDur.length) : null;
  const kcal = (food ?? []).reduce((a: number, f: { kcal: number }) => a + Number(f.kcal), 0);
  const targets = np ? computeTargets(profile, np as NutritionProfile, lastW) : null;
  const firstName = profile.full_name?.split(" ")[0] ?? "";
  const [{ data: wl }, { data: s60 }] = await Promise.all([
    supabase.from("wellness_logs").select("*").eq("user_id", user.id).eq("date", t).maybeSingle(),
    supabase.from("workout_sessions").select("date, status, rpe, duration_min").eq("user_id", user.id).gte("date", addDays(t, -35)),
  ]);
  const well = (wl ?? null) as Wellness | null;
  const wScore = wellnessScore(well);
  const bst = await badgeStats(supabase, user.id);
  const alertList = isStaff ? await coachAlerts(supabase, (await myPeople(supabase, user.id, true)).athletes) : [];
  const urgentN = alertList.filter((a) => a.level === 2).length;
  const watchN = alertList.filter((a) => a.level === 1).length;
  const allBadges = computeBadges(bst);
  const earnedBadges = allBadges.filter((b) => b.earned);
  const nextBadge = allBadges.filter((b) => !b.earned).sort((a, b) => b.current / b.target - a.current / a.target)[0];
  // Records et fil des amis
  const [feedAll, myPRs, goalRes] = await Promise.all([
    loadFeed(supabase, user.id, { limit: 30 }),
    loadFeed(supabase, user.id, { limit: 6, onlyPR: true, userId: user.id }),
    supabase.from("goals").select("title, deadline").eq("user_id", user.id).is("achieved_at", null).order("deadline", { ascending: true, nullsFirst: false }).limit(1),
  ]);
  const friendsFeed = feedAll.filter((a) => a.user_id !== user.id).slice(0, 8);
  const monthPRs = myPRs.filter((a) => Date.parse(a.created_at) > Date.now() - 30 * 86400000).length;
  const nextGoal = (goalRes.data?.[0] ?? null) as { title: string; deadline: string | null } | null;
  const charge = acwr((s60 ?? []) as { date: string; status: string; rpe: number | null; duration_min: number | null }[], t);

  return (
    <div className="space-y-8">
      <AutoSync />
      <InstallPrompt />
      {isStaff && (urgentN > 0 || watchN > 0) && (
        <Link href="/athletes/alertes" className={`card flex items-center justify-between gap-3 transition hover:border-arrow-500 ${urgentN ? "border-red-500/50" : "border-amber-500/50"}`}>
          <span>
            <span className="block font-semibold text-white">🚨 {urgentN ? `${urgentN} athlète${urgentN > 1 ? "s" : ""} à voir en urgence` : ""}{urgentN && watchN ? " · " : ""}{watchN ? `${watchN} à surveiller` : ""}</span>
            <span className="text-xs text-zinc-400">Forme, douleurs, charge, séances manquées</span>
          </span>
          <span className="text-arrow-400">→</span>
        </Link>
      )}
      {/* Bandeau d'accueil */}
      <div className="relative overflow-hidden rounded-3xl p-6 shadow-2xl md:p-8" style={{ background: "linear-gradient(120deg, rgb(var(--a)), rgb(var(--b)))" }}>
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <p className="relative font-display text-sm font-semibold uppercase tracking-[0.25em] text-white/80">
          {formatDate(t, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="relative font-display text-4xl font-bold uppercase tracking-wide text-white drop-shadow md:text-5xl">Salut {firstName} 👊</h1>
        <div className="relative mt-4 flex flex-wrap gap-2">
          <Link href="/badges" className="rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-black/35">
            🔥 {bst.weekStreak} semaine{bst.weekStreak > 1 ? "s" : ""} d&apos;affilée
          </Link>
          <Link href="/records" className="rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-black/35">
            🏆 {monthPRs} record{monthPRs > 1 ? "s" : ""} ce mois-ci
          </Link>
          {nextGoal && (
            <Link href="/objectifs" className="rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-black/35">
              🎯 {nextGoal.title}
            </Link>
          )}
          <Link href="/amis" className="rounded-full bg-black/25 px-3 py-1.5 text-sm font-semibold text-white backdrop-blur hover:bg-black/35">
            👥 {friendsFeed.length ? `${friendsFeed.length} nouveauté${friendsFeed.length > 1 ? "s" : ""} chez tes potes` : "Ajouter des amis"}
          </Link>
        </div>
      </div>

      {/* Records et fil des potes */}
      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="card-title">🏆 Mes derniers records</h2>
            <Link href="/records" className="text-xs text-arrow-400 hover:underline">Tout voir →</Link>
          </div>
          {myPRs.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-400">Pas encore de record battu. Coche tes séries en séance ou ajoute un test dans Records : dès que tu fais mieux, ça s&apos;affiche ici.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {myPRs.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2">
                  <span className="text-2xl">{a.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-white">{a.title.replace(/^Record battu : |^Nouveau record sur /, "")}</span>
                    <span className="block truncate text-xs text-zinc-400">{a.detail}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[11px] text-zinc-500">{timeAgo(a.created_at)}</span>
                    <SharePR id={a.id} label="📤" />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="card-title">🔥 Chez tes potes</h2>
            <Link href="/amis" className="text-xs text-arrow-400 hover:underline">Amis et classement →</Link>
          </div>
          <div className="mt-3">
            <ActivityFeed items={friendsFeed} me={user.id} empty={<FeedEmpty />} />
          </div>
        </div>
      </div>

      {!well ? (
        <div className="card border-violet-500/50">
          <h2 className="card-title mb-1">☀️ Comment tu te sens ce matin ?</h2>
          <p className="mb-3 text-sm text-zinc-400">10 secondes pour que ton coach adapte la séance du jour.</p>
          <WellnessForm back="/tableau-de-bord" compact />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Stat
            href="/forme"
            label="Forme du jour"
            value={<span style={{ color: wellnessColor(wScore).color }}>{wScore} %</span>}
            sub={wellnessColor(wScore).label + (well.pain ? ` · douleur : ${well.pain}` : "")}
          />
          <Stat
            href="/forme"
            label="Charge (ACWR)"
            value={<span style={{ color: charge.zone.color }}>{charge.ratio ?? "—"}</span>}
            sub={charge.zone.label}
          />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Link href="/badges" className="card transition hover:border-arrow-500">
          <p className="text-sm text-zinc-400">🔥 Série en cours</p>
          <p className="font-display text-3xl font-bold text-white">
            {bst.weekStreak} <span className="text-base font-normal text-zinc-400">semaine{bst.weekStreak > 1 ? "s" : ""}</span>
            {bst.dayStreak > 1 && <span className="text-base font-normal text-zinc-400"> · {bst.dayStreak} jours</span>}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            {earnedBadges.length} badge{earnedBadges.length > 1 ? "s" : ""} {earnedBadges.slice(-5).map((b) => b.icon).join(" ")}
            {nextBadge ? ` · prochain : ${nextBadge.icon} ${nextBadge.title} (${nextBadge.current}/${nextBadge.target})` : ""}
          </p>
        </Link>
        <Link href="/seances/generer" className="card transition hover:border-arrow-500">
          <p className="text-sm text-zinc-400">⚡ Pas de séance prévue ?</p>
          <p className="font-display text-xl font-bold text-white">Générer une séance</p>
          <p className="mt-1 text-xs text-zinc-500">Objectif, durée et matériel : l&apos;appli s&apos;occupe du reste.</p>
        </Link>
        <Link href="/rapport" className="card transition hover:border-arrow-500">
          <p className="text-sm text-zinc-400">📊 Ma semaine</p>
          <p className="font-display text-xl font-bold text-white">Rapport hebdo</p>
          <p className="mt-1 text-xs text-zinc-500">Volume, records, forme et sommeil des 7 derniers jours.</p>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          href="/seances"
          label="Séances cette semaine"
          value={<>{done.length}<span className="text-xl text-zinc-500"> / {ws.filter((s) => s.status !== "annulee").length}</span></>}
          sub={load ? `Charge : ${load} UA` : "Faites / prévues"}
        />
        <Stat
          href="/nutrition"
          label="Calories aujourd'hui"
          value={<>{Math.round(kcal)}<span className="text-xl text-zinc-500">{targets ? ` / ${targets.kcal}` : " kcal"}</span></>}
          sub={targets ? `Objectif protéines : ${targets.protein} g` : "Configure tes paramètres nutrition"}
        />
        <Stat
          href="/corps"
          label="Poids"
          value={lastW ? <>{lastW.toFixed(1)}<span className="text-xl text-zinc-500"> kg</span></> : "—"}
          sub={lastW && oldW ? `${lastW - oldW >= 0 ? "+" : ""}${(lastW - oldW).toFixed(1)} kg sur les 30 dernières mesures` : "Ajoute ta première pesée"}
        />
        <Stat
          href="/sommeil"
          label="Sommeil moyen (7 j)"
          value={formatMinutes(avgSleep)}
          sub={avgSleep != null && avgSleep < 420 ? "En dessous de 7 h : priorité récup !" : "Repère : 7 à 9 h"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <div className="flex items-center justify-between">
            <h2 className="card-title">Prochaines séances</h2>
            <Link href="/seances" className="text-sm text-arrow-400 hover:underline">Calendrier →</Link>
          </div>
          {up.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500">Aucune séance prévue. <Link href="/seances" className="text-arrow-400">Programme la prochaine</Link>.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {up.map((s) => (
                <li key={s.id}>
                  <Link href={`/seances/${s.id}`} className="flex items-center justify-between rounded-lg border border-night-600 bg-night-950/50 px-3 py-2.5 hover:border-arrow-500">
                    <span>
                      <span className="block font-semibold">{s.title}</span>
                      <span className="text-xs text-zinc-400">{sportLabel(s.sport)}</span>
                    </span>
                    <span className="text-sm capitalize" style={{ color: statusInfo(s.status).color }}>
                      {s.date === t ? "Aujourd'hui" : formatDate(s.date, { weekday: "short", day: "numeric", month: "short" })}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <h2 className="card-title">Raccourcis</h2>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/catalogue" className="btn-ghost justify-start py-3">📚 Catalogue</Link>
            <Link href="/seances" className="btn-ghost justify-start py-3">🗓️ Nouvelle séance</Link>
            <Link href="/nutrition" className="btn-ghost justify-start py-3">🥗 Ajouter un repas</Link>
            <Link href="/corps" className="btn-ghost justify-start py-3">⚖️ Pesée</Link>
            <Link href="/sommeil" className="btn-ghost justify-start py-3">😴 Ma nuit</Link>
            <Link href="/profil" className="btn-ghost justify-start py-3">👤 Profil</Link>
            {isStaff && <Link href="/athletes" className="btn-ghost col-span-2 justify-start py-3">🧑‍🤝‍🧑 Mes athlètes & groupes</Link>}
          </div>
          <p className="mt-4 text-xs text-zinc-500">
            Bientôt : connexion aux applis santé (phase III).
          </p>
        </div>
      </div>
    </div>
  );
}
