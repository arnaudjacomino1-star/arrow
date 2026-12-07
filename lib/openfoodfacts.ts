// Accès à la base Open Food Facts (données ouvertes, licence ODbL).
// Les appels se font côté serveur, avec une petite mise en cache.

export interface OffFood {
  code: string;
  name: string;
  brand: string | null;
  quantity: string | null;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

const HEADERS = { "User-Agent": "ArrowAthletics/1.0 (application d'entrainement)" };
const FIELDS = "code,product_name,product_name_fr,brands,quantity,nutriments";

type RawProduct = {
  code?: string;
  product_name?: string;
  product_name_fr?: string;
  brands?: string;
  quantity?: string;
  nutriments?: Record<string, number | string | undefined>;
};

function n(v: unknown): number | null {
  const x = typeof v === "string" ? Number(v) : (v as number);
  return typeof x === "number" && Number.isFinite(x) ? x : null;
}

function toFood(p: RawProduct): OffFood | null {
  const nu = p.nutriments ?? {};
  let kcal = n(nu["energy-kcal_100g"]);
  if (kcal == null) {
    const kj = n(nu["energy_100g"]);
    if (kj != null) kcal = kj / 4.184;
  }
  const name = (p.product_name_fr || p.product_name || "").trim();
  if (!p.code || !name || kcal == null) return null;
  return {
    code: p.code,
    name,
    brand: p.brands?.split(",")[0]?.trim() || null,
    quantity: p.quantity?.trim() || null,
    kcal: Math.round(kcal),
    protein: Math.round((n(nu["proteins_100g"]) ?? 0) * 10) / 10,
    carbs: Math.round((n(nu["carbohydrates_100g"]) ?? 0) * 10) / 10,
    fat: Math.round((n(nu["fat_100g"]) ?? 0) * 10) / 10,
  };
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { headers: HEADERS, next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Open Food Facts : erreur ${res.status}`);
  return res.json();
}

/** Recherche plein texte (produits vendus en France en priorité). */
export async function searchOff(query: string): Promise<OffFood[]> {
  const url =
    `https://fr.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=15&fields=${FIELDS}`;
  const data = (await getJson(url)) as { products?: RawProduct[] };
  return (data.products ?? []).map(toFood).filter((f): f is OffFood => f !== null);
}

/** Produit par code-barres (EAN-13, EAN-8, UPC). */
export async function getOffProduct(code: string): Promise<OffFood | null> {
  const clean = code.replace(/\D/g, "");
  if (clean.length < 8) return null;
  const data = (await getJson(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}`)) as {
    status?: number;
    product?: RawProduct;
  };
  if (data.status !== 1 || !data.product) return null;
  return toFood({ ...data.product, code: data.product.code ?? clean });
}
