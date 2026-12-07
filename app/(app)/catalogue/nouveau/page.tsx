import Link from "next/link";
import { ExerciseForm } from "@/components/ExerciseForm";
import { requireStaff } from "@/lib/auth";
import { saveExercise } from "../actions";

export default async function NouvelExercicePage() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <Link href="/catalogue" className="text-sm text-zinc-400 hover:text-white">← Catalogue</Link>
      <h1 className="h1">Nouvel exercice</h1>
      <ExerciseForm action={saveExercise} />
    </div>
  );
}
