/* =====================================================================
   parcours.js — les questions du simulateur de prêt professionnel
   ---------------------------------------------------------------------
   Rien ici ne calcule ni n'affiche : ce fichier dit QUELLES questions
   sont posées, dans quel ordre, et quand. `vue.js` les met en page,
   `moteur.js` fait les comptes. Même séparation que le simulateur de
   regroupement, dont l'habillage est repris à l'identique.

   LE PARCOURS (validé par Élodie le 30/11/2026)
     1. le type de financement — murs, reprise, matériel ;
     2. le montant du projet — pastilles adaptées au type, saisie libre ;
     3. les frais annexes — murs et reprise seulement, pré-calculés ;
     4. l'apport — en pourcentage du projet ou en euros ;
     5. l'entreprise — statut, ancienneté, secteur : ne changent pas le
        calcul, qualifient le dossier pour Mickael ;
     6. les coordonnées ;
     7. le résultat.
   ===================================================================== */

const ic = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

const ICONES = {
  immeuble: ic('<rect x="5.2" y="3.4" width="13.6" height="17.2" rx="1.6"/><path d="M9 7.6h2M13 7.6h2M9 11.6h2M13 11.6h2M10.4 20.6v-4h3.2v4"/>'),
  boutique: ic('<path d="M3.6 9.2 5 4.4h14l1.4 4.8"/><path d="M3.6 9.2c0 1.5 1.2 2.6 2.8 2.6s2.8-1.1 2.8-2.6c0 1.5 1.2 2.6 2.8 2.6s2.8-1.1 2.8-2.6c0 1.5 1.2 2.6 2.8 2.6s2.8-1.1 2.8-2.6"/><path d="M5 11.6v8.8h14v-8.8"/><path d="M10 20.4v-4.6h4v4.6"/>'),
  engrenage: ic('<circle cx="12" cy="12" r="3"/><path d="M12 3.2v2.4M12 18.4v2.4M3.2 12h2.4M18.4 12h2.4M5.8 5.8l1.7 1.7M16.5 16.5l1.7 1.7M5.8 18.2l1.7-1.7M16.5 7.5l1.7-1.7"/>'),
  graine: ic('<path d="M12 20.6v-8"/><path d="M12 12.6c0-4 3-6.6 7-6.6 0 4-3 6.6-7 6.6Z"/><path d="M12 15c0-3-2.3-5-5.4-5 0 3 2.3 5 5.4 5Z"/>'),
  sablier: ic('<path d="M7 3.4h10M7 20.6h10"/><path d="M8 3.4c0 4.4 8 4.6 8 8.6s-8 4.2-8 8.6"/><path d="M16 3.4c0 4.4-8 4.6-8 8.6s8 4.2 8 8.6"/>'),
  courbe: ic('<path d="M3.6 20.4h16.8"/><path d="m4.8 15.6 4.4-4.4 3.4 3 6.6-7"/><path d="M14.8 7.2h4.4v4.4"/>'),
  contrat: ic('<path d="M6 3.4h8.4l3.6 3.6v13.6H6Z"/><path d="M14.4 3.4V7H18"/><path d="M9 11.4h6M9 14.6h6M9 17.8h3.6"/>'),
  pieces: ic('<ellipse cx="9.6" cy="7.6" rx="5.4" ry="2.6"/><path d="M4.2 7.6v4c0 1.4 2.4 2.6 5.4 2.6s5.4-1.2 5.4-2.6v-4"/><path d="M9.6 14.2v2.2c0 1.4 2.4 2.6 5.4 2.6s5.4-1.2 5.4-2.6v-4c0-1.4-2.4-2.6-5.4-2.6"/>'),
  etoile: ic('<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z"/>'),
};

export const SEC = {
  PROJET: 'Votre projet',
  FIN: 'Son financement',
  ENT: 'Votre entreprise',
  COORD: 'Vos coordonnées',
};

/* Les trois financements de la première version, dans l'ordre de la page
   « Financement professionnel ». Les clés sont celles de `BAREME.TYPES`. */
export const TYPES_PRO = [
  { v: 'murs', ic: ICONES.immeuble, label: 'Murs & immobilier professionnel' },
  { v: 'reprise', ic: ICONES.boutique, label: 'Reprise d’entreprise ou fonds de commerce' },
  { v: 'materiel', ic: ICONES.engrenage, label: 'Matériel & équipements' },
  /* Ajoutés le 30/11/2026, d'après le tableau de taux d'Élodie. */
  { v: 'developpement', ic: ICONES.courbe, label: 'Développement de l’entreprise' },
  { v: 'creditbail', ic: ICONES.contrat, label: 'Crédit-bail (leasing)' },
  { v: 'tresorerie', ic: ICONES.pieces, label: 'Trésorerie' },
];

/* Ni le crédit-bail ni la trésorerie ne demandent d'apport : la question
   de l'apport ne se pose pas pour eux. */
export const SANS_APPORT = ['creditbail', 'tresorerie'];

/* Les pastilles du montant, par type. Un local, un fonds et une machine
   ne se chiffrent pas dans la même échelle : une seule rangée pour les
   trois aurait proposé 10 000 € pour des murs et 800 000 € pour un four. */
export const SUGG_MONTANT = {
  murs: [100000, 150000, 200000, 250000, 300000, 400000, 500000, 750000],
  reprise: [50000, 80000, 100000, 150000, 200000, 300000, 400000, 500000],
  materiel: [10000, 20000, 30000, 50000, 75000, 100000, 150000, 200000],
  developpement: [30000, 50000, 80000, 100000, 150000, 200000, 300000, 500000],
  creditbail: [10000, 20000, 30000, 50000, 75000, 100000, 150000, 200000],
  tresorerie: [10000, 20000, 30000, 50000, 75000, 100000, 150000],
};

/* L'apport en part du projet. Le zéro est là pour le matériel, qui se
   finance couramment sans apport. */
export const PARTS_APPORT = [0, 0.10, 0.20, 0.30, 0.40];

export const STATUTS = [
  { v: 'creation', ic: ICONES.graine, label: 'En création' },
  { v: 'moins3', ic: ICONES.sablier, label: 'En activité depuis moins de 3 ans' },
  { v: 'plus3', ic: ICONES.etoile, label: 'En activité depuis 3 ans ou plus' },
];

export const SECTEURS = [
  { v: 'commerce', label: 'Commerce' },
  { v: 'restauration', label: 'Restauration, hôtellerie' },
  { v: 'artisanat', label: 'Artisanat, BTP' },
  { v: 'sante', label: 'Santé, profession libérale' },
  { v: 'services', label: 'Services aux entreprises' },
  { v: 'industrie', label: 'Industrie, transport' },
  { v: 'autre', label: 'Autre' },
];

export function questions() {
  return [
    { id: 'type', sec: SEC.PROJET, type: 'choice', key: 'type',
      q: 'Que souhaitez-vous financer ?',
      hint: 'Un seul projet par simulation. Pour en chiffrer un second, recommencez ensuite.',
      opts: TYPES_PRO },

    { id: 'montant', sec: SEC.PROJET, type: 'montant', key: 'montant',
      q: (d) => ({ murs: 'Quel est le prix des murs ?', reprise: 'Quel est le prix de la reprise ?',
        materiel: 'Quel est le prix du matériel ?', developpement: 'Quel est le montant de l’investissement ?',
        creditbail: 'Quel est le prix du bien à financer ?', tresorerie: 'De quel montant avez-vous besoin ?' }[d.type]
        || 'Quel est le montant du projet ?'),
      hint: (d) => ({ murs: 'Le prix net vendeur du local, hors frais de notaire.',
        reprise: 'Le prix de cession du fonds ou des parts, hors droits d’enregistrement.',
        materiel: 'Le prix hors taxes du matériel.',
        developpement: 'Embauches, nouveau site, stock, agrandissement : le total du programme.',
        creditbail: 'Le prix hors taxes du véhicule ou du matériel.',
        tresorerie: 'Le besoin à couvrir : décalage de paiement, saisonnalité, commande à honorer.' }[d.type] || '')
        + ' Une pastille remplit la case, que vous pouvez corriger.',
      sugg: (d) => SUGG_MONTANT[d.type] || [] },

    /* Ni notaire ni droits sur du matériel : l'écran n'existe pas pour lui. */
    { id: 'frais', sec: SEC.PROJET, type: 'frais', key: 'frais',
      when: (d) => d.type === 'murs' || d.type === 'reprise',
      q: (d) => (d.type === 'murs' ? 'Les frais de notaire et d’acquisition' : 'Les droits d’enregistrement et frais d’acte'),
      hint: 'Nous les avons estimés d’après le prix. Corrigez-les si vous avez un chiffre plus précis.' },

    { id: 'apport', sec: SEC.FIN, type: 'apport', key: 'apport',
      when: (d) => !SANS_APPORT.includes(d.type),
      q: 'Combien apportez-vous ?',
      hint: 'Vos fonds propres : épargne de l’entreprise ou personnelle, apport des associés.' },

    { id: 'statut', sec: SEC.ENT, type: 'choice', key: 'statut',
      q: 'Où en est votre entreprise ?',
      opts: STATUTS },

    { id: 'secteur', sec: SEC.ENT, type: 'choice', key: 'secteur',
      q: 'Dans quel secteur ?',
      opts: SECTEURS },

    /* Après un rendez-vous (`__rdv`, posé par vue.js) : les coordonnées
       sont déjà connues, l'écran ne demande plus que la société. */
    { id: 'identite', sec: SEC.COORD, type: 'identite',
      q: (d) => (d.__rdv ? 'Votre société' : 'Où vous envoyer votre simulation ?'),
      hint: (d) => (d.__rdv
        ? 'Vos coordonnées sont déjà enregistrées avec votre rendez-vous.'
        : 'Mickael Rigaud vous rappelle sous 48 h ouvrées pour affiner les chiffres avec vous.') },

    { id: 'resultat', type: 'resultat' },
  ];
}
