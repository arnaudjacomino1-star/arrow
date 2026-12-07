import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseForm } from "@/components/ExerciseForm";
import { requireStaff } from "@/lib/auth";
import type { Exercise } from "@/lib/types";
import { saveExercise } from "../../actions";

export default async function ModifierExercicePage({ params }: { params: { id: string } }) {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("exercises").select("*").eq("id", params.id).maybeSingle();
  if (!data) notFound();
  const ex = data as Exercise;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href={`/catalogue/${ex.id}`} className="text-sm text-zinc-400 hover:text-white">← {ex.name}</Link>
      <h1 className="h1">Modifier l&apos;exercice</h1>
      <ExerciseForm action={saveExercise} exercise={ex} />
    </div>
  );
}
