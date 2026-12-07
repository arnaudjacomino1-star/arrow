// Questionnaire d'aptitude à l'activité physique (inspiré du Q-AAP / PAR-Q).
// Une seule réponse « oui » = avis médical conseillé avant un effort intense.
export const QAAP_QUESTIONS = [
  { key: "coeur", text: "Un médecin t'a-t-il déjà dit que tu avais un problème cardiaque ou de l'hypertension artérielle ?" },
  { key: "poitrine", text: "Ressens-tu une douleur dans la poitrine au repos, dans la vie de tous les jours ou pendant un effort ?" },
  { key: "malaise", text: "As-tu perdu connaissance, ou eu des vertiges avec perte d'équilibre, au cours des 12 derniers mois ?" },
  { key: "chronique", text: "As-tu une autre maladie chronique diagnostiquée (asthme, diabète, épilepsie…) ?" },
  { key: "traitement", text: "Prends-tu actuellement un traitement sur ordonnance pour une maladie chronique ?" },
  { key: "articulations", text: "As-tu un problème d'os, d'articulation, de muscle, de tendon ou de ligament qui pourrait s'aggraver avec le sport ?" },
  { key: "supervision", text: "Un médecin t'a-t-il dit de ne faire du sport que sous surveillance médicale ?" },
  { key: "grossesse", text: "Es-tu enceinte, ou as-tu accouché il y a moins de 6 mois ? (si concernée)" },
] as const;

export const HEALTH_FIELDS = [
  { key: "conditions", label: "Pathologies / maladies", placeholder: "Asthme d'effort, diabète type 1, scoliose…" },
  { key: "injuries", label: "Blessures (passées ou en cours)", placeholder: "Entorse cheville droite 2023, tendinite épaule gauche…" },
  { key: "surgeries", label: "Opérations", placeholder: "Ligaments croisés genou gauche (2021)…" },
  { key: "medications", label: "Traitements en cours", placeholder: "Ventoline avant l'effort…" },
  { key: "allergies", label: "Allergies", placeholder: "Arachides, pénicilline…" },
  { key: "contraindications", label: "Contre-indications / à éviter", placeholder: "Pas de charge au-dessus de la tête, pas d'impacts…" },
  { key: "pain_now", label: "Douleurs actuelles", placeholder: "Gêne lombaire en fin de journée…" },
] as const;

export const LEVELS = [
  { slug: "debutant", label: "Débutant" },
  { slug: "intermediaire", label: "Intermédiaire" },
  { slug: "confirme", label: "Confirmé" },
  { slug: "competition", label: "Compétition" },
  { slug: "elite", label: "Haut niveau" },
] as const;

export const levelLabel = (slug: string | null | undefined) => LEVELS.find((l) => l.slug === slug)?.label ?? null;

export function qaapAlerts(qaap: Record<string, boolean> | null | undefined) {
  if (!qaap) return [];
  return QAAP_QUESTIONS.filter((q) => qaap[q.key]);
}

/** Pourcentage de complétion du compte (pour la barre de progression). */
export function profileCompletion(
  p: Record<string, unknown>,
  h: Record<string, unknown> | null
): number {
  const checks = [
    p.avatar_url,
    p.full_name,
    p.sex,
    p.birth_date,
    p.height_cm,
    p.phone,
    p.main_sport,
    p.level,
    p.goals,
    p.emergency_name && p.emergency_phone,
    h && Object.keys((h.qaap as object) ?? {}).length > 0,
    h && h.updated_at,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
