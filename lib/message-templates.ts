// Modèles de messages rapides. {prenom} est remplacé par le prénom de chaque destinataire.
export const MESSAGE_TEMPLATES: { label: string; text: string; staff?: boolean }[] = [
  { label: "👏 Bravo", text: "Bravo {prenom} pour ta séance, super boulot ! Continue comme ça 💪", staff: true },
  { label: "📅 Séance dispo", text: "Salut {prenom}, ta séance est dans ton calendrier. Pense à noter tes charges et ton RPE à la fin 👍", staff: true },
  { label: "☀️ Forme", text: "Hello {prenom}, pense à remplir ta forme du matin (10 secondes) pour que j'adapte tes séances.", staff: true },
  { label: "🩹 Douleur ?", text: "{prenom}, j'ai vu une douleur signalée : où exactement, et depuis quand ? On adapte la séance si besoin.", staff: true },
  { label: "😴 Récup", text: "{prenom}, ta charge monte vite : on lève le pied 2-3 jours, priorité au sommeil et à la récup.", staff: true },
  { label: "🎯 Tests", text: "Salut {prenom}, batterie de tests la semaine prochaine : arrive reposé(e) et bien échauffé(e) !", staff: true },
  { label: "🏆 Record", text: "Énorme ce record {prenom} 🚀 Fier de toi !", staff: true },
  { label: "👍 Merci", text: "Merci coach 🙏" },
  { label: "✅ Séance faite", text: "Séance faite ✅ Sensations bonnes, RPE noté." },
  { label: "🤕 Gêne", text: "Coach, j'ai une petite gêne aujourd'hui, on peut adapter la séance ?" },
];
