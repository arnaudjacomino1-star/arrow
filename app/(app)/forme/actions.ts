"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { num, str, today } from "@/lib/utils";

const back = (fd: FormData) => {
  const b = String(fd.get("back") ?? "/forme");
  return b.startsWith("/") ? b : "/forme";
};

export async function saveWellness(formData: FormData) {
  const { supabase, user } = await requireUser();
  const v = (k: string) => {
    const n = num(formData.get(k));
    return n != null && n >= 1 && n <= 5 ? n : null;
  };
  const { error } = await supabase.from("wellness_logs").upsert(
    {
      user_id: user.id,
      date: str(formData.get("date")) ?? today(),
      sleep: v("sleep"),
      energy: v("energy"),
      soreness: v("soreness"),
      stress: v("stress"),
      mood: v("mood"),
      pain: str(formData.get("pain")),
      note: str(formData.get("note")),
    },
    { onConflict: "user_id,date" }
  );
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
  redirect(back(formData));
}

export async function addInjury(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("injuries").insert({
    user_id: str(formData.get("user_id")) ?? user.id,
    zone: str(formData.get("zone")) ?? "autre",
    side: str(formData.get("side")),
    kind: str(formData.get("kind")),
    severity: num(formData.get("severity")),
    date_start: str(formData.get("date_start")) ?? today(),
    expected_return: str(formData.get("expected_return")),
    notes: str(formData.get("notes")),
  });
  if (error) throw new Error(error.message);
  revalidatePath(back(formData));
  redirect(back(formData));
}

export async function updateInjury(formData: FormData) {
  const { supabase } = await requireUser();
  const status = str(formData.get("status")) ?? "active";
  const { error } = await supabase
    .from("injuries")
    .update({
      status,
      expected_return: str(formData.get("expected_return")),
      notes: str(formData.get("notes")),
      date_end: status === "guerie" ? str(formData.get("date_end")) ?? today() : null,
    })
    .eq("id", String(formData.get("id")));
  if (error) throw new Error(error.message);
  revalidatePath(back(formData));
  redirect(back(formData));
}

export async function deleteInjury(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("injuries").delete().eq("id", String(formData.get("id")));
  revalidatePath(back(formData));
  redirect(back(formData));
}
