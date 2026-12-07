import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { MEALS } from "@/lib/constants";
import {
  ACTIVITY_LABELS,
  GOAL_LABELS,
  MORPHO_LABELS,
  SPORT_TYPE_LABELS,
  computeTargets,
} from "@/lib/nutrition";
import type { Food, FoodLog, NutritionProfile } from "@/lib/types";
import { addDays, formatDate, isValidISODate, today, withParams } from "@/lib/utils";
import { addFoodLog, addManualLog, addOffFood, createFood, deleteFoodLog, saveNutritionProfile } from "./actions";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { getOffProduct, searchOff, type OffFood } from "@/lib/openfoodfacts";

const DEFAULT_NP: NutritionProfile = {
  user_id: "",
  goal: "maintien",
  activity_level: "modere",
  morphology: "mesomorphe",
  sport_type: "mixte",
  custom_kcal: null,
};

function Bar({ label, value, target, unit, color }: { label: string; value: number; target?: number; unit: string; color: string }) {
  const pct = target ? Math.min(100, (value / target) * 100) : 0;
  const over = target != null && value > target * 1.05;
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="font-semibold">{label}</span>
        <span className={over ? "text-arrow-400" : "text-zinc-400"}>
          {Math.round(value)}
          {target ? ` / ${target}` : ""} {unit}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-night-700">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function OffItem({ f, date, highlight = false }: { f: OffFood; date: string; highlight?: boolean }) {
  return (
    <li className={`rounded-lg border p-3 ${highlight ? "border-arrow-500/60 bg-arrow-600/10" : "border-night-600 bg-night-950/50"}`}>
      <div className="flex justify-between gap-2 text-sm">
        <span>
          <span className="font-semibold">{f.name}</span>
          {f.brand && <span className="text-zinc-500"> · {f.brand}</span>}
          {f.quantity && <span className="text-zinc-600"> · {f.quantity}</span>}
        </span>
        <span className="whitespace-nowrap text-zinc-400">{f.kcal} kcal/100 g</span>
      </div>
      <p className="text-xs text-zinc-500">P {f.protein} · G {f.carbs} · L {f.fat}</p>
      <form action={addOffFood} className="mt-2 flex gap-2">
        <input type="hidden" name="code" value={f.code} />
        <input type="hidden" name="name" value={f.name} />
        <input type="hidden" name="brand" value={f.brand ?? ""} />
        <input type="hidden" name="kcal" value={f.kcal} />
        <input type="hidden" name="protein" value={f.protein} />
        <input type="hidden" name="carbs" value={f.carbs} />
        <input type="hidden" name="fat" value={f.fat} />
        <input type="hidden" name="date" value={date} />
        <input className="input w-20 py-1.5" name="grams" inputMode="decimal" placeholder="g" required />
        <select className="input py-1.5" name="meal" defaultValue="dejeuner">
          {MEALS.map((m) => <option key={m.slug} value={m.slug}>{m.label}</option>)}
        </select>
        <button className="btn-primary px-3 py-1.5">+</button>
      </form>
    </li>
  );
}

export default async function NutritionPage({ searchParams }: { searchParams: { d?: string; q?: string; code?: string } }) {
  const { supabase, user, profile } = await requireUser();
  const date = isValidISODate(searchParams.d) ? searchParams.d : today();
  const q = searchParams.q?.trim();

  const [{ data: npData }, { data: weightData }, { data: logsData }, { data: weekData }] = await Promise.all([
    supabase.from("nutrition_profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase.from("body_measurements").select("weight_kg, date").eq("user_id", user.id).not("weight_kg", "is", null).order("date", { ascending: false }).limit(1),
    supabase.from("food_logs").select("*").eq("user_id", user.id).eq("date", date).order("created_at"),
    supabase.from("food_logs").select("date, kcal, protein").eq("user_id", user.id).gte("date", addDays(date, -6)).lte("date", date),
  ]);

  const np = (npData ?? DEFAULT_NP) as NutritionProfile;
  const weight = weightData?.[0]?.weight_kg ? Number(weightData[0].weight_kg) : null;
  const targets = computeTargets(profile, np, weight);
  const logs = (logsData ?? []) as FoodLog[];
  const total = logs.reduce(
    (acc, l) => ({ kcal: acc.kcal + Number(l.kcal), protein: acc.protein + Number(l.protein), carbs: acc.carbs + Number(l.carbs), fat: acc.fat + Number(l.fat) }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  // Recherche d'aliments, ou aliments récents
  let foods: Food[] = [];
  if (q) {
    const { data } = await supabase.from("foods").select("*").ilike("name", `%${q}%`).order("name").limit(15);
    foods = (data ?? []) as Food[];
  } else {
    const { data: recent } = await supabase.from("food_logs").select("food_id").eq("user_id", user.id).not("food_id", "is", null).order("created_at", { ascending: false }).limit(40);
    const ids = Array.from(new Set((recent ?? []).map((r: { food_id: string }) => r.food_id))).slice(0, 8);
    if (ids.length) {
      const { data } = await supabase.from("foods").select("*").in("id", ids);
      foods = (data ?? []) as Food[];
    }
  }

  // Open Food Facts : recherche géante + code-barres
  let offResults: OffFood[] = [];
  let offError = "";
  let scanned: OffFood | null = null;
  let scannedMissing = false;
  if (q) {
    try {
      offResults = await searchOff(q);
    } catch {
      offError = "La base Open Food Facts ne répond pas pour l'instant. Réessaie dans un moment.";
    }
  }
  if (searchParams.code) {
    try {
      scanned = await getOffProduct(searchParams.code);
      scannedMissing = !scanned;
    } catch {
      offError = "La base Open Food Facts ne répond pas pour l'instant. Réessaie dans un moment.";
    }
  }

  // 7 derniers jours
  const week = Array.from({ length: 7 }, (_, i) => addDays(date, i - 6)).map((d) => ({
    date: d,
    kcal: (weekData ?? []).filter((r: { date: string }) => r.date === d).reduce((a: number, r: { kcal: number }) => a + Number(r.kcal), 0),
  }));
  const weekMax = Math.max(targets?.kcal ?? 0, ...week.map((w) => w.kcal), 1);
  const current = { d: searchParams.d, q: searchParams.q };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="h1">Nutrition</h1>
        <div className="flex items-center gap-2">
          <Link href={withParams("/nutrition", current, { d: addDays(date, -1) })} className="btn-ghost px-3">←</Link>
          <span className="min-w-[170px] text-center font-display text-lg font-semibold capitalize">
            {date === today() ? "Aujourd'hui" : formatDate(date, { weekday: "long", day: "numeric", month: "long" })}
          </span>
          <Link href={withParams("/nutrition", current, { d: addDays(date, 1) })} className="btn-ghost px-3">→</Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Objectifs du jour */}
          <div className="card">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 className="card-title">Objectifs du jour</h2>
              {targets && (
                <p className="text-xs text-zinc-500">
                  Métabolisme de base {targets.bmr} kcal · Dépense estimée {targets.tdee} kcal · {GOAL_LABELS[np.goal]}
                </p>
              )}
            </div>
            {!targets && (
              <p className="mt-3 rounded-lg border border-violet-500/40 bg-violet-500/10 p-3 text-sm text-violet-200">
                Complète sexe, date de naissance, taille et poids dans « Mes paramètres » pour calculer tes macros.
              </p>
            )}
            <div className="mt-5 grid gap-6 md:grid-cols-[180px_1fr] md:items-center">
              <div className="relative mx-auto h-40 w-40">
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="#261745" strokeWidth="9" />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="url(#kcal)"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${Math.min(1, targets ? total.kcal / targets.kcal : 0) * 263.9} 263.9`}
                  />
                  <defs>
                    <linearGradient id="kcal">
                      <stop offset="0" stopColor="#7c3aed" />
                      <stop offset="1" stopColor="#ef4444" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-3xl font-bold">{Math.round(total.kcal)}</span>
                  <span className="text-xs text-zinc-400">{targets ? `/ ${targets.kcal} kcal` : "kcal"}</span>
                  {targets && (
                    <span className={`mt-1 text-xs font-semibold ${targets.kcal - total.kcal < 0 ? "text-arrow-400" : "text-emerald-400"}`}>
                      {targets.kcal - total.kcal >= 0 ? `reste ${Math.round(targets.kcal - total.kcal)}` : `+${Math.round(total.kcal - targets.kcal)}`}
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-4">
                <Bar label="Protéines" value={total.protein} target={targets?.protein} unit="g" color="#ef4444" />
                <Bar label="Glucides" value={total.carbs} target={targets?.carbs} unit="g" color="#8b5cf6" />
                <Bar label="Lipides" value={total.fat} target={targets?.fat} unit="g" color="#eab308" />
              </div>
            </div>
          </div>

          {/* Journal par repas */}
          {MEALS.map((meal) => {
            const items = logs.filter((l) => l.meal === meal.slug);
            const kcal = items.reduce((a, l) => a + Number(l.kcal), 0);
            return (
              <div key={meal.slug} className="card">
                <div className="flex items-center justify-between">
                  <h2 className="card-title">{meal.label}</h2>
                  <span className="text-sm text-zinc-400">{Math.round(kcal)} kcal</span>
                </div>
                {items.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-500">Rien pour l&apos;instant.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-night-700">
                    {items.map((l) => (
                      <li key={l.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                        <span>
                          <span className="font-semibold">{l.name}</span>
                          {Number(l.grams) > 0 && <span className="text-zinc-500"> · {Number(l.grams)} g</span>}
                        </span>
                        <span className="flex items-center gap-3 text-zinc-400">
                          <span className="hidden sm:inline">P {Math.round(l.protein)} · G {Math.round(l.carbs)} · L {Math.round(l.fat)}</span>
                          <span className="w-16 text-right font-semibold text-zinc-200">{Math.round(l.kcal)} kcal</span>
                          <form action={deleteFoodLog}>
                            <input type="hidden" name="id" value={l.id} />
                            <button className="text-zinc-500 hover:text-arrow-400" aria-label="Supprimer">✕</button>
                          </form>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}

          {/* Historique 7 jours */}
          <div className="card">
            <h2 className="card-title">7 derniers jours</h2>
            <div className="mt-4 flex h-40 items-end gap-2">
              {week.map((w) => (
                <Link key={w.date} href={withParams("/nutrition", current, { d: w.date })} className="group flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] text-zinc-400">{w.kcal ? Math.round(w.kcal) : ""}</span>
                  <div
                    className={`w-full rounded-t-md ${w.date === date ? "bg-gradient-to-t from-violet-600 to-arrow-500" : "bg-night-600 group-hover:bg-violet-600/70"}`}
                    style={{ height: `${Math.max(2, (w.kcal / weekMax) * 110)}px` }}
                  />
                  <span className="text-[11px] capitalize text-zinc-500">{formatDate(w.date, { weekday: "short" })}</span>
                </Link>
              ))}
            </div>
            {targets && <p className="mt-2 text-xs text-zinc-500">Objectif : {targets.kcal} kcal / jour</p>}
          </div>
        </div>

        {/* Colonne de droite : ajout */}
        <aside className="space-y-6">
          <div className="card space-y-3">
            <h2 className="card-title">Ajouter un aliment</h2>
            <BarcodeScanner date={date} />
            {offError && <p className="text-xs text-arrow-400">{offError}</p>}
            {scanned && (
              <ul>
                <OffItem f={scanned} date={date} highlight />
              </ul>
            )}
            {scannedMissing && (
              <p className="rounded-lg border border-violet-500/40 bg-violet-500/10 p-3 text-sm text-violet-200">
                Produit {searchParams.code} introuvable dans Open Food Facts. Crée-le avec « Créer un aliment » plus bas (valeurs de l&apos;étiquette).
              </p>
            )}
            <form action="/nutrition" className="flex gap-2">
              {searchParams.d && <input type="hidden" name="d" value={searchParams.d} />}
              <input className="input" name="q" defaultValue={q} placeholder="Rechercher (riz, skyr, barre protéinée…)" />
              <button className="btn-ghost">OK</button>
            </form>
            <p className="text-xs uppercase tracking-wider text-zinc-500">{q ? `Résultats pour « ${q} »` : "Récents"}</p>
            {foods.length === 0 && (
              <p className="text-sm text-zinc-500">{q ? "Aucun aliment trouvé. Crée-le ci-dessous." : "Recherche un aliment pour commencer."}</p>
            )}
            <ul className="space-y-2">
              {foods.map((f) => (
                <li key={f.id} className="rounded-lg border border-night-600 bg-night-950/50 p-3">
                  <div className="flex justify-between text-sm">
                    <span className="font-semibold">{f.name}</span>
                    <span className="text-zinc-400">{Math.round(f.kcal_100g)} kcal/100 g</span>
                  </div>
                  <p className="text-xs text-zinc-500">P {f.protein_100g} · G {f.carbs_100g} · L {f.fat_100g}</p>
                  <form action={addFoodLog} className="mt-2 flex gap-2">
                    <input type="hidden" name="food_id" value={f.id} />
                    <input type="hidden" name="date" value={date} />
                    <input className="input w-20 py-1.5" name="grams" inputMode="decimal" placeholder="g" required />
                    <select className="input py-1.5" name="meal" defaultValue="dejeuner">
                      {MEALS.map((m) => <option key={m.slug} value={m.slug}>{m.label}</option>)}
                    </select>
                    <button className="btn-primary px-3 py-1.5">+</button>
                  </form>
                </li>
              ))}
            </ul>
            {q && (
              <>
                <p className="pt-2 text-xs uppercase tracking-wider text-zinc-500">Open Food Facts — produits du commerce</p>
                {offResults.length === 0 && !offError ? (
                  <p className="text-sm text-zinc-500">Aucun produit trouvé. Essaie avec la marque (ex : « skyr danone »).</p>
                ) : (
                  <ul className="space-y-2">
                    {offResults.map((f) => <OffItem key={f.code} f={f} date={date} />)}
                  </ul>
                )}
                <p className="text-[11px] text-zinc-600">Données Open Food Facts (licence ODbL), à vérifier avec l&apos;étiquette.</p>
              </>
            )}
          </div>

          <details className="card">
            <summary className="cursor-pointer font-display font-semibold uppercase tracking-wide text-violet-400">Saisie rapide (restaurant, repas…)</summary>
            <form action={addManualLog} className="mt-4 space-y-2">
              <input type="hidden" name="date" value={date} />
              <input className="input" name="name" placeholder="Nom" required />
              <div className="grid grid-cols-2 gap-2">
                <input className="input" name="kcal" inputMode="decimal" placeholder="kcal" required />
                <select className="input" name="meal" defaultValue="dejeuner">
                  {MEALS.map((m) => <option key={m.slug} value={m.slug}>{m.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input className="input" name="protein" inputMode="decimal" placeholder="Prot. g" />
                <input className="input" name="carbs" inputMode="decimal" placeholder="Gluc. g" />
                <input className="input" name="fat" inputMode="decimal" placeholder="Lip. g" />
              </div>
              <button className="btn-primary w-full">Ajouter</button>
            </form>
          </details>

          <details className="card">
            <summary className="cursor-pointer font-display font-semibold uppercase tracking-wide text-violet-400">Créer un aliment</summary>
            <form action={createFood} className="mt-4 space-y-2">
              <input className="input" name="name" placeholder="Nom de l'aliment" required />
              <p className="text-xs text-zinc-500">Valeurs pour 100 g (voir l&apos;étiquette)</p>
              <div className="grid grid-cols-2 gap-2">
                <input className="input" name="kcal_100g" inputMode="decimal" placeholder="kcal" required />
                <input className="input" name="protein_100g" inputMode="decimal" placeholder="Protéines g" />
                <input className="input" name="carbs_100g" inputMode="decimal" placeholder="Glucides g" />
                <input className="input" name="fat_100g" inputMode="decimal" placeholder="Lipides g" />
              </div>
              <button className="btn-primary w-full">Créer</button>
            </form>
          </details>

          <details className="card" open={!targets}>
            <summary className="cursor-pointer font-display font-semibold uppercase tracking-wide text-violet-400">Mes paramètres</summary>
            <form action={saveNutritionProfile} className="mt-4 space-y-3">
              <input type="hidden" name="current_weight" value={weight ?? ""} />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="label">Sexe</label>
                  <select className="input" name="sex" defaultValue={profile.sex ?? ""}>
                    <option value="">—</option>
                    <option value="homme">Homme</option>
                    <option value="femme">Femme</option>
                  </select>
                </div>
                <div>
                  <label className="label">Naissance</label>
                  <input className="input" type="date" name="birth_date" defaultValue={profile.birth_date ?? ""} />
                </div>
                <div>
                  <label className="label">Taille (cm)</label>
                  <input className="input" name="height_cm" inputMode="decimal" defaultValue={profile.height_cm ?? ""} />
                </div>
                <div>
                  <label className="label">Poids (kg)</label>
                  <input className="input" name="weight_kg" inputMode="decimal" defaultValue={weight ?? ""} />
                </div>
              </div>
              <div>
                <label className="label">Objectif</label>
                <select className="input" name="goal" defaultValue={np.goal}>
                  {Object.entries(GOAL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Activité</label>
                <select className="input" name="activity_level" defaultValue={np.activity_level}>
                  {Object.entries(ACTIVITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Morphologie</label>
                <select className="input" name="morphology" defaultValue={np.morphology}>
                  {Object.entries(MORPHO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Type de sport</label>
                <select className="input" name="sport_type" defaultValue={np.sport_type}>
                  {Object.entries(SPORT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Calories imposées (optionnel)</label>
                <input className="input" name="custom_kcal" inputMode="numeric" defaultValue={np.custom_kcal ?? ""} placeholder="Laisser vide = calcul auto" />
              </div>
              <button className="btn-primary w-full">Enregistrer</button>
              <p className="text-xs text-zinc-500">
                Estimation Mifflin-St Jeor ajustée à ton objectif. C&apos;est un point de départ : ajuste selon l&apos;évolution de ton poids sur 2-3 semaines.
              </p>
            </form>
          </details>
        </aside>
      </div>
    </div>
  );
}
