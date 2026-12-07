// Choix des personnes à qui envoyer une séance / un cycle : moi, mes athlètes, mes groupes.
export function TargetPicker({
  athletes,
  groups,
  defaultMe = true,
}: {
  athletes: { id: string; full_name: string | null }[];
  groups: { id: string; name: string }[];
  defaultMe?: boolean;
}) {
  const box = "flex cursor-pointer items-center gap-2 rounded-md border border-night-600 px-2.5 py-1.5 text-sm has-[:checked]:border-arrow-500";
  return (
    <div className="space-y-2">
      <label className={box}>
        <input type="checkbox" name="me" defaultChecked={defaultMe} className="accent-red-500" /> Moi
      </label>
      {groups.length > 0 && (
        <div>
          <p className="label">Groupes entiers</p>
          <div className="grid gap-1 sm:grid-cols-2">
            {groups.map((g) => (
              <label key={g.id} className={box}>
                <input type="checkbox" name="group_id" value={g.id} className="accent-red-500" /> {g.name}
              </label>
            ))}
          </div>
        </div>
      )}
      {athletes.length > 0 && (
        <div>
          <p className="label">Athlètes</p>
          <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
            {athletes.map((a) => (
              <label key={a.id} className={box}>
                <input type="checkbox" name="athlete_id" value={a.id} className="accent-red-500" /> {a.full_name}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
