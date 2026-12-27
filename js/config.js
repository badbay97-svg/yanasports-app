// ─────────────────────────────────────────────────────────────
// RÉGLAGES DE L'APPLICATION (textes, contact, mentions).
// Les adresses de la feuille sont dans config/sources.json
// et les règles de classement dans config/regles-classement.json.
// Rien de secret ici.
// ─────────────────────────────────────────────────────────────

export const CONFIG = {
  nom: 'Yanasports',

  // Adresse qui reçoit les signalements d'erreur (bouton « Signaler une erreur »).
  emailSignalement: 'yanasports973@gmail.com',

  // Facultatif : lien d'un formulaire (Google Forms…) à utiliser à la place de l'e-mail.
  lienSignalement: '',

  // Mentions légales (page Plus). À compléter par l'association avant de diffuser l'application.
  mentions: {
    association: 'Association Yanasports',
    adresse: '',          // vide : non affichée (choix de l'association, 27 décembre 2026)
    rna: '',              // numéro RNA ou SIREN, s'il existe (facultatif)
  },

  // Mesure d'audience sans cookie, avec GoatCounter (goatcounter.com). Fonctionnement : js/audience.js.
  // code : le nom choisi à l'inscription (« yanasports » pour yanasports.goatcounter.com).
  // Vide : rien n'est envoyé, et la page Confidentialité n'en parle pas.
  mesureAudience: { code: 'yanasports', site: 'www.yana-sports.com' },
};
