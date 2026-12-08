// ─────────────────────────────────────────────────────────────
// RÉGLAGES DE L'APPLICATION — le seul fichier à modifier.
// Rien de secret ici : la feuille est de toute façon lisible par
// toute personne qui a son lien.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  nom: 'Yanasports',

  // La feuille Google Sheets de l'association.
  // id = la partie de l'adresse entre « /d/ » et « /edit ».
  // La feuille doit être partagée en « Tous les utilisateurs disposant du lien : Lecteur ».
  feuille: {
    id: '1p146ZyhtGC3m7X5k1aGE6EAPFn7jt2mqC_MEXGDtedA',
    // Nom réel de l'onglet dans la feuille, quand il diffère du nom attendu.
    onglets: {
      Sportifs: 'Sportifs_exterieur',
    },
  },

  // Facultatif : lien « Publier sur le Web » (CSV) d'un onglet, à la place de la feuille.
  // Laisser vide ('') dans le cas normal.
  sources: {},

  // Adresse qui reçoit les signalements d'erreur (bouton « Signaler une erreur »).
  emailSignalement: 'yanasports973@gmail.com',

  // Facultatif : lien d'un formulaire (Google Forms…) à utiliser à la place de l'e-mail.
  lienSignalement: '',

  // Mentions légales (page Plus). À compléter par l'association avant de diffuser l'application.
  mentions: {
    association: 'Association Yanasports',
    adresse: '',          // adresse du siège, ex. '12 rue Exemple, 97300 Cayenne'
    directeur: '',        // directeur ou directrice de la publication (en général la présidence)
    rna: '',              // numéro RNA ou SIREN, s'il existe (facultatif)
  },
};

// Pour voir les données d'exemple fictives : ajouter ?demo à l'adresse.
