import { GENERAL_LEVELS, TENNIS_ADULT_LEVELS, TENNIS_LEVELS } from "@/lib/constants";

export function LevelSelect({ name = "level", defaultValue = "" }: { name?: string; defaultValue?: string | null }) {
  return (
    <select className="input" name={name} defaultValue={defaultValue ?? ""}>
      <option value="">Niveau…</option>
      <optgroup label="Tennis jeunes (Galaxie)">
        {TENNIS_LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
      </optgroup>
      <optgroup label="Tennis adultes">
        {TENNIS_ADULT_LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
      </optgroup>
      <optgroup label="Général">
        {GENERAL_LEVELS.map((l) => <option key={l.slug} value={l.slug}>{l.label}</option>)}
      </optgroup>
    </select>
  );
}
