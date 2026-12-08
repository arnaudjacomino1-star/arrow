"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { Food } from "@/lib/types";
import { num, str, today } from "@/lib/utils";

export async function saveNutritionProfile(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("nutrition_profiles").upsert({
    user_id: user.id,
    goal: str(formData.get("goal")) ?? "maintien",
    activity_level: str(formData.get("activity_level")) ?? "modere",
    morphology: str(formData.get("morphology")) ?? "mesomorphe",
    sport_type: str(formData.get("sport_type")) ?? "mixte",
    custom_kcal: num(formData.get("custom_kcal")),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);

  // Infos physiques stockées sur le profil
  const profileUpdate: Record<string, unknown> = {};
  const sex = str(formData.get("sex"));
  const birth = str(formData.get("birth_date"));
  const height = num(formData.get("height_cm"));
  if (sex) profileUpdate.sex = sex;
  if (birth) profileUpdate.birth_date = birth;
  if (height) profileUpdate.height_cm = height;
  if (Object.keys(profileUpdate).length) await supabase.from("profiles").update(profileUpdate).eq("id", user.id);

  // Poids saisi ici = nouvelle mesure du jour
  const weight = num(formData.get("weight_kg"));
  const currentWeight = num(formData.get("current_weight"));
  if (weight && weight !== currentWeight) {
    await supabase.from("body_measurements").insert({ user_id: user.id, date: today(), weight_kg: weight });
  }
  revalidatePath("/nutrition");
}

export async function addFoodLog(formData: FormData) {
  const { supabase, user } = await requireUser();
  const grams = num(formData.get("grams"));
  if (!grams || grams <= 0) throw new Error("Indique une quantité en grammes.");
  const { data } = await supabase.from("foods").select("*").eq("id", String(formData.get("food_id"))).single();
  if (!data) throw new Error("Aliment introuvable.");
  const f = data as Food;
  const k = grams / 100;
  const { error } = await supabase.from("food_logs").insert({
    user_id: user.id,
    date: str(formData.get("date")) ?? today(),
    meal: str(formData.get("meal")) ?? "dejeuner",
    food_id: f.id,
    name: f.name,
    grams,
    kcal: Number(f.kcal_100g) * k,
    protein: Number(f.protein_100g) * k,
    carbs: Number(f.carbs_100g) * k,
    fat: Number(f.fat_100g) * k,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/nutrition");
}

export async function addManualLog(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("food_logs").insert({
    user_id: user.id,
    date: str(formData.get("date")) ?? today(),
    meal: str(formData.get("meal")) ?? "dejeuner",
    name: str(formData.get("name")) ?? "Repas",
    grams: num(formData.get("grams")) ?? 0,
    kcal: num(formData.get("kcal")) ?? 0,
    protein: num(formData.get("protein")) ?? 0,
    carbs: num(formData.get("carbs")) ?? 0,
    fat: num(formData.get("fat")) ?? 0,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/nutrition");
}

export async function deleteFoodLog(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("food_logs").delete().eq("id", String(formData.get("id")));
  revalidatePath("/nutrition");
}

export async function createFood(formData: FormData) {
  const { supabase, user } = await requireUser();
  const name = str(formData.get("name"));
  const kcal = num(formData.get("kcal_100g"));
  if (!name || kcal == null) throw new Error("Nom et calories pour 100 g obligatoires.");
  const { error } = await supabase.from("foods").insert({
    name,
    kcal_100g: kcal,
    protein_100g: num(formData.get("protein_100g")) ?? 0,
    carbs_100g: num(formData.get("carbs_100g")) ?? 0,
    fat_100g: num(formData.get("fat_100g")) ?? 0,
    owner_id: user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/nutrition");
}

/** Ajoute au journal un produit Open Food Facts (et le garde dans « Mes aliments » pour la prochaine fois). */
export async function addOffFood(formData: FormData) {
  const { supabase, user } = await requireUser();
  const grams = num(formData.get("grams"));
  if (!grams || grams <= 0) throw new Error("Indique une quantité en grammes.");
  const code = str(formData.get("code"));
  const name = str(formData.get("name")) ?? "Produit";
  const brand = str(formData.get("brand"));
  const per100 = {
    kcal_100g: num(formData.get("kcal")) ?? 0,
    protein_100g: num(formData.get("protein")) ?? 0,
    carbs_100g: num(formData.get("carbs")) ?? 0,
    fat_100g: num(formData.get("fat")) ?? 0,
  };

  // Réutilise l'aliment s'il existe déjà avec ce code-barres
  let foodId: string | null = null;
  if (code) {
    const { data: existing } = await supabase.from("foods").select("id").eq("barcode", code).limit(1);
    foodId = existing?.[0]?.id ?? null;
  }
  if (!foodId) {
    const { data: created, error } = await supabase
      .from("foods")
      .insert({ name: brand ? `${name} (${brand})` : name, brand, barcode: code, owner_id: user.id, ...per100 })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    foodId = created.id as string;
  }

  const k = grams / 100;
  const { error } = await supabase.from("food_logs").insert({
    user_id: user.id,
    date: str(formData.get("date")) ?? today(),
    meal: str(formData.get("meal")) ?? "dejeuner",
    food_id: foodId,
    name: brand ? `${name} (${brand})` : name,
    grams,
    kcal: per100.kcal_100g * k,
    protein: per100.protein_100g * k,
    carbs: per100.carbs_100g * k,
    fat: per100.fat_100g * k,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/nutrition");
}

// ---------- Copier un repas / une journée ----------
type LogRow = { name: string; food_id: string | null; grams: number; kcal: number; protein: number; carbs: number; fat: number; meal: string };

export async function copyMeal(formData: FormData) {
  const { supabase, user } = await requireUser();
  const from = String(formData.get("from"));
  const to = String(formData.get("to"));
  const meal = String(formData.get("meal") ?? "");
  let q = supabase.from("food_logs").select("name, food_id, grams, kcal, protein, carbs, fat, meal").eq("user_id", user.id).eq("date", from);
  if (meal) q = q.eq("meal", meal);
  const { data } = await q;
  const rows = (data ?? []) as LogRow[];
  if (rows.length) await supabase.from("food_logs").insert(rows.map((r) => ({ ...r, user_id: user.id, date: to })));
  revalidatePath("/nutrition");
}

// ---------- Repas favoris ----------
export async function saveFavorite(formData: FormData) {
  const { supabase, user } = await requireUser();
  const date = String(formData.get("date"));
  const meal = String(formData.get("meal"));
  const name = String(formData.get("name") ?? "").trim() || "Mon repas";
  const { data } = await supabase.from("food_logs").select("name, food_id, grams, kcal, protein, carbs, fat").eq("user_id", user.id).eq("date", date).eq("meal", meal);
  if (!data?.length) return;
  await supabase.from("meal_favorites").insert({ user_id: user.id, name, items: data });
  revalidatePath("/nutrition");
}

export async function addFavorite(formData: FormData) {
  const { supabase, user } = await requireUser();
  const { data: fav } = await supabase.from("meal_favorites").select("items").eq("id", String(formData.get("id"))).single();
  const items = ((fav?.items ?? []) as Omit<LogRow, "meal">[]).slice(0, 40);
  if (items.length)
    await supabase.from("food_logs").insert(
      items.map((i) => ({ ...i, user_id: user.id, date: String(formData.get("date")), meal: String(formData.get("meal") ?? "dejeuner") }))
    );
  revalidatePath("/nutrition");
}

export async function deleteFavorite(formData: FormData) {
  const { supabase } = await requireUser();
  await supabase.from("meal_favorites").delete().eq("id", String(formData.get("id")));
  revalidatePath("/nutrition");
}
