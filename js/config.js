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

  // Logo de la charte. Vide : logotype « YANA SPORTS » écrit avec la police de l'application.
  // Quand le fichier est déposé dans charte/, écrivez son nom ici, ex. 'charte/logo.svg' (fond transparent).
  logo: '',

  // Mentions légales (page Plus). À compléter par l'association avant de diffuser l'application.
  mentions: {
    association: 'Association Yanasports',
    adresse: '',          // adresse du siège, ex. '12 rue Exemple, 97300 Cayenne'
    directeur: '',        // directeur ou directrice de la publication (en général la présidence)
    rna: '',              // numéro RNA ou SIREN, s'il existe (facultatif)
  },

  // Mesure d'audience SANS cookie — DÉSACTIVÉE.
  // Rien n'est envoyé tant que « actif » vaut false. À n'activer qu'avec l'accord
  // de la présidence, après avoir choisi un service sans cookie (ex. Cloudflare Web
  // Analytics, GoatCounter, Plausible) et mis à jour la page Confidentialité.
  mesureAudience: {
    actif: false,
    service: '',          // nom du service choisi
    script: '',           // adresse du script fourni par le service
    attributs: {},        // réglages demandés par le service (ex. { 'data-goatcounter': '…' })
  },
};
