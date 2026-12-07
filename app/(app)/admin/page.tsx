import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { adminLink, adminUnlink } from "../athletes/actions";

async function setRole(formData: FormData) {
  "use server";
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("profiles")
    .update({ role: String(formData.get("role")) })
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export default async function AdminPage({ searchParams }: { searchParams: { erreur?: string } }) {
  const { supabase, user } = await requireAdmin();
  const { data } = await supabase.from("profiles").select("id, full_name, email, role, created_at").order("created_at");
  const users = (data ?? []) as (Profile & { created_at: string })[];
  const { data: ln } = await supabase.from("coach_athletes").select("coach_id, athlete_id");
  const links = (ln ?? []) as { coach_id: string; athlete_id: string }[];
  const nameOf = (id: string) => users.find((u) => u.id === id)?.full_name ?? "?";
  const coaches = users.filter((u) => u.role !== "athlete");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h1">Administration</h1>
        <p className="mt-1 text-sm text-zinc-400">Gère les rôles : un coach ou un admin peut ajouter, modifier et supprimer des exercices.</p>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Nom</th>
              <th>Email</th>
              <th>Inscrit le</th>
              <th>Rôle</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td className="font-semibold">{u.full_name}</td>
                <td className="text-zinc-400">{u.email}</td>
                <td className="text-zinc-400">{new Date(u.created_at).toLocaleDateString("fr-FR")}</td>
                <td>
                  {u.id === user.id ? (
                    <span className="chip border-arrow-500/50 text-arrow-400">Admin (toi)</span>
                  ) : (
                    <form action={setRole} className="flex gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <select name="role" defaultValue={u.role} className="input w-32 py-1">
                        <option value="athlete">Athlète</option>
                        <option value="coach">Coach</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button className="btn-ghost py-1">OK</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card space-y-4">
        <h2 className="card-title">Liens coach ↔ athlète</h2>
        {searchParams.erreur && <p className="text-sm text-arrow-400">{searchParams.erreur}</p>}
        <form action={adminLink} className="flex flex-wrap items-end gap-2">
          <div>
            <label className="label">Coach</label>
            <select name="coach_id" className="input w-56" required>
              {coaches.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Athlète</label>
            <select name="athlete_id" className="input w-56" required>
              {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
            </select>
          </div>
          <button className="btn-primary">Relier</button>
        </form>
        {links.length === 0 ? (
          <p className="text-sm text-zinc-500">Aucun lien pour l&apos;instant.</p>
        ) : (
          <ul className="divide-y divide-night-700 text-sm">
            {links.map((l) => (
              <li key={l.coach_id + l.athlete_id} className="flex items-center justify-between py-2">
                <span><span className="text-arrow-400">{nameOf(l.coach_id)}</span> suit <span className="font-semibold">{nameOf(l.athlete_id)}</span></span>
                <form action={adminUnlink}>
                  <input type="hidden" name="coach_id" value={l.coach_id} />
                  <input type="hidden" name="athlete_id" value={l.athlete_id} />
                  <button className="text-xs text-zinc-500 hover:text-arrow-400">Retirer</button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
