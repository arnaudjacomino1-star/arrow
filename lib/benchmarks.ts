// WODs de référence CrossFit (« Girls », « Heroes » et classiques).
// type : "time" = For Time (plus petit = mieux) · "reps" = AMRAP / max (plus grand = mieux) · "load" = charge max
export interface Benchmark {
  slug: string;
  name: string;
  family: "Girls" | "Heroes" | "Classiques";
  type: "time" | "reps" | "load";
  format: string; // format de bloc Arrow (for_time, amrap, ladder…)
  duration_sec?: number;
  cap_sec?: number;
  rx: string;
  scaled?: string;
}

export const BENCHMARKS: Benchmark[] = [
  { slug: "fran", name: "Fran", family: "Girls", type: "time", format: "ladder", cap_sec: 600, rx: "21-15-9 : Thrusters 43/30 kg + Pull-ups", scaled: "Thrusters 30/20 kg + tractions élastique" },
  { slug: "grace", name: "Grace", family: "Girls", type: "time", format: "for_time", cap_sec: 600, rx: "30 Clean & jerks 61/43 kg", scaled: "30 C&J 40/25 kg" },
  { slug: "isabel", name: "Isabel", family: "Girls", type: "time", format: "for_time", cap_sec: 600, rx: "30 Snatchs 61/43 kg", scaled: "30 power snatchs 35/25 kg" },
  { slug: "diane", name: "Diane", family: "Girls", type: "time", format: "ladder", cap_sec: 900, rx: "21-15-9 : Deadlifts 102/70 kg + Handstand push-ups", scaled: "Deadlifts 70/50 kg + HSPU sur box / pike push-ups" },
  { slug: "elizabeth", name: "Elizabeth", family: "Girls", type: "time", format: "ladder", cap_sec: 900, rx: "21-15-9 : Squat cleans 61/43 kg + Ring dips", scaled: "Cleans 40/30 kg + dips sur banc" },
  { slug: "helen", name: "Helen", family: "Girls", type: "time", format: "rft", cap_sec: 1200, rx: "3 tours : 400 m course · 21 KB swings 24/16 kg · 12 Pull-ups" },
  { slug: "karen", name: "Karen", family: "Girls", type: "time", format: "for_time", cap_sec: 900, rx: "150 Wall balls 9/6 kg (cible 3 / 2,7 m)" },
  { slug: "annie", name: "Annie", family: "Girls", type: "time", format: "ladder", cap_sec: 900, rx: "50-40-30-20-10 : Double unders + Sit-ups", scaled: "Simple unders ×2" },
  { slug: "jackie", name: "Jackie", family: "Girls", type: "time", format: "for_time", cap_sec: 1200, rx: "1000 m rameur · 50 Thrusters 20/15 kg · 30 Pull-ups" },
  { slug: "nancy", name: "Nancy", family: "Girls", type: "time", format: "rft", cap_sec: 1500, rx: "5 tours : 400 m course · 15 Overhead squats 43/30 kg" },
  { slug: "kelly", name: "Kelly", family: "Girls", type: "time", format: "rft", cap_sec: 2400, rx: "5 tours : 400 m course · 30 Box jumps 61/51 cm · 30 Wall balls 9/6 kg" },
  { slug: "chelsea", name: "Chelsea", family: "Girls", type: "reps", format: "emom", duration_sec: 1800, rx: "EMOM 30 min : 5 Pull-ups · 10 Push-ups · 15 Air squats (score = tours réussis)" },
  { slug: "cindy", name: "Cindy", family: "Girls", type: "reps", format: "amrap", duration_sec: 1200, rx: "AMRAP 20 min : 5 Pull-ups · 10 Push-ups · 15 Air squats" },
  { slug: "mary", name: "Mary", family: "Girls", type: "reps", format: "amrap", duration_sec: 1200, rx: "AMRAP 20 min : 5 HSPU · 10 Pistols alternés · 15 Pull-ups" },
  { slug: "murph", name: "Murph", family: "Heroes", type: "time", format: "for_time", cap_sec: 4200, rx: "1,6 km course · 100 Pull-ups · 200 Push-ups · 300 Air squats · 1,6 km course (gilet 9/6 kg)", scaled: "Sans gilet, en 20 tours de 5/10/15" },
  { slug: "dt", name: "DT", family: "Heroes", type: "time", format: "rft", cap_sec: 1200, rx: "5 tours : 12 Deadlifts · 9 Hang power cleans · 6 Push jerks (70/47 kg)" },
  { slug: "randy", name: "Randy", family: "Heroes", type: "time", format: "for_time", cap_sec: 600, rx: "75 Power snatchs 34/25 kg" },
  { slug: "jt", name: "JT", family: "Heroes", type: "time", format: "ladder", cap_sec: 1200, rx: "21-15-9 : HSPU · Ring dips · Push-ups" },
  { slug: "michael", name: "Michael", family: "Heroes", type: "time", format: "rft", cap_sec: 2700, rx: "3 tours : 800 m course · 50 Back extensions · 50 Sit-ups" },
  { slug: "filthy50", name: "Filthy Fifty", family: "Classiques", type: "time", format: "chipper", cap_sec: 2400, rx: "50 reps de : box jumps, jumping pull-ups, KB swings, walking lunges, K2E, push press 20 kg, back extensions, wall balls, burpees, double unders" },
  { slug: "fight-gone-bad", name: "Fight Gone Bad", family: "Classiques", type: "reps", format: "intervals", duration_sec: 1020, rx: "3 tours de 1 min par station : wall balls · SDHP 34 kg · box jumps · push press 34 kg · rameur (cal) — 1 min repos" },
  { slug: "1rm-clean-jerk", name: "1RM Clean & Jerk", family: "Classiques", type: "load", format: "series", rx: "Monter jusqu'à son max en épaulé-jeté" },
  { slug: "crossfit-total", name: "CrossFit Total", family: "Classiques", type: "load", format: "series", rx: "1RM Back squat + 1RM Strict press + 1RM Deadlift (somme)" },
];

export const benchmark = (slug: string) => BENCHMARKS.find((b) => b.slug === slug) ?? null;

/** "3:45" → 225 s · "18+7" ou "18 tours 7" → 18×1000+7 (pour trier un AMRAP) · "120" → 120. */
export function parseScore(type: Benchmark["type"], raw: string): number | null {
  const s = raw.trim().replace(",", ".");
  if (!s) return null;
  if (type === "time") {
    const p = s.split(":").map(Number);
    if (p.some((x) => !Number.isFinite(x))) return null;
    return p.reduce((a, x) => a * 60 + x, 0);
  }
  if (type === "reps") {
    if (/tour|round|\+/i.test(s)) {
      const n = s.match(/\d+/g)?.map(Number) ?? [];
      if (n.length) return n[0] * 1000 + (n[1] ?? 0);
    }
  }
  const n = Number(s.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}
