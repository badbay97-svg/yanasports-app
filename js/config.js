// ─────────────────────────────────────────────────────────────
// RÉGLAGES DE L'APPLICATION — le seul fichier à modifier.
// Rien de secret ici : ces liens sont publics par nature.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  nom: 'Yanasports',

  // Liens « Publier sur le Web » (format CSV) de chaque onglet du Google Sheets.
  // Tant qu'un lien est vide (''), l'application utilise le fichier d'exemple
  // du dossier donnees/ (données fictives).
  sources: {
    Sports: '',
    Competitions: '',
    Equipes: '',
    Alias: '',
    Lieux: '',
    Matchs: '',
    Classements: '',
    Actus: '',
    Sportifs: '',
    Rencontres: '',
    Sources: '',
  },

  // Adresse qui reçoit les signalements d'erreur (bouton « Signaler une erreur »).
  // À remplacer par l'adresse de l'association.
  emailSignalement: 'contact@exemple.org',

  // Facultatif : lien d'un formulaire (Google Forms…) à utiliser à la place de l'e-mail.
  lienSignalement: '',
};
