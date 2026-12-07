import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { paceText, vmaTarget } from "@/lib/strength";

const ZONES = [
  { pct: 60, use: "Récupération" },
  { pct: 70, use: "Endurance fondamentale (Z2)" },
  { pct: 80, use: "Allure marathon / tempo" },
  { pct: 85, use: "Allure semi / seuil bas" },
  { pct: 90, use: "Seuil / allure 10 km" },
  { pct: 95, use: "Fractionné long" },
  { pct: 100, use: "VMA (30/30, 400 m)" },
  { pct: 105, use: "Fractionné court (200 m)" },
  { pct: 110, use: "Vitesse" },
];
const REPS = ["200 m", "400 m", "800 m", "1 km", "30 s", "1 min"];

export default async function CoursePage({ searchParams }: { searchParams: { vma?: string } }) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase.from("performance_tests").select("value, date").eq("user_id", user.id).eq("test_type", "vma").order("date", { ascending: false }).limit(1);
  const saved = data?.[0] ? Number(data[0].value) : null;
  const typed = Number(String(searchParams.vma ?? "").replace(",", "."));
  const vma = typed > 5 ? typed : saved;

  return (
    <div className="space-y-6">
      <Link href="/sports" className="text-sm text-zinc-400 hover:text-white">← Sports</Link>
      <div>
        <h1 className="h1">⏱️ Allures de course</h1>
        <p className="text-sm text-zinc-400">Calculées depuis ta VMA. Dans une séance, programme un exercice en « % VMA » : l&apos;allure s&apos;affiche toute seule.</p>
      </div>
      <form className="card flex flex-wrap items-end gap-3">
        <label className="text-sm text-zinc-400">VMA (km/h)<input className="input mt-1 w-32" name="vma" inputMode="decimal" defaultValue={vma ?? ""} placeholder="16" /></label>
        <button className="btn-ghost">Calculer</button>
        <p className="text-xs text-zinc-500">{saved ? `Ta dernière VMA enregistrée : ${saved} km/h.` : "Ajoute un test VMA dans Records pour qu'elle soit retenue."} Pas de test ? Demi-Cooper : distance en 6 min ÷ 100 ≈ VMA.</p>
      </form>
      {vma ? (
        <div className="card overflow-x-auto">
          <table className="table min-w-[720px] text-sm">
            <thead>
              <tr className="text-xs text-zinc-500">
                <th className="text-left">% VMA</th>
                <th className="text-left">Usage</th>
                <th>Vitesse</th>
                <th>Allure</th>
                {REPS.map((r) => <th key={r}>{r}</th>)}
              </tr>
            </thead>
            <tbody>
              {ZONES.map((z) => {
                const kmh = (vma * z.pct) / 100;
                return (
                  <tr key={z.pct}>
                    <td className="font-semibold">{z.pct} %</td>
                    <td className="text-zinc-400">{z.use}</td>
                    <td className="text-center">{kmh.toFixed(1)} km/h</td>
                    <td className="text-center font-semibold text-arrow-400">{paceText(kmh)}</td>
                    {REPS.map((r) => <td key={r} className="text-center text-zinc-300">{vmaTarget(z.pct, vma, r)?.extra?.replace(/ par .*/, "").replace(/ en .*/, "")}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
