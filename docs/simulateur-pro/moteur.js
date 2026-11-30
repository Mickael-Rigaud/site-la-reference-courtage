/* =====================================================================
   moteur.js — ce que le simulateur de prêt professionnel calcule
   ---------------------------------------------------------------------
   Rien ici ne touche à l'écran. Ce fichier prend les réponses et rend des
   nombres ; `vue.js` les met en page. Les deux se relisent donc
   séparément, et une erreur de calcul ne se cache pas derrière une
   question de mise en forme. C'est la séparation déjà en place dans
   `simulateur-regroupement/`, et il n'y a aucune raison d'en changer.

   CE QU'IL REND, ET POURQUOI DANS CET ORDRE
   Mickael, 27/11/2026, après avoir choisi entre quatre formes possibles :
   « la mensualité d'un projet chiffré ». Le dirigeant arrive avec un
   montant — un local à 280 000 €, un fonds de commerce à 150 000 € — et
   veut savoir ce que ça coûte par mois. `scenarios()` rend donc, pour
   chaque durée praticable : la mensualité, le coût total et le coût du
   crédit, toujours ensemble.

   ⚠ LE COÛT TOTAL N'EST JAMAIS OPTIONNEL, pour la même raison que sur le
   regroupement : une mensualité seule laisse croire qu'allonger la durée
   est gratuit. Ici c'est encore plus vrai — sur du matériel, passer de
   3 à 7 ans change peu la mensualité et beaucoup le coût.
   ===================================================================== */

/* =====================================================================
   ⚠ BLOC À VALIDER PAR MICKAEL — AUCUN DE CES CHIFFRES N'EST DE MOI
   ---------------------------------------------------------------------
   Tant que `VALIDE` vaut false, le parcours fonctionne mais AUCUN MONTANT
   n'est affiché : l'écran montre les questions, récapitule le projet, et
   dit en toutes lettres que le barème n'est pas encore renseigné.

   C'est volontairement structurel. Un barème oublié ne doit pas pouvoir
   se publier en silence et engager l'agence sur des mensualités
   inventées — et sur du financement professionnel, un taux inventé n'est
   pas une approximation, c'est une annonce commerciale fausse.

   Passer `VALIDE` à true est un geste délibéré, à faire le jour où les
   nombres ci-dessous sont les siens. `baremeManquant()` dit exactement
   lesquels manquent, pour qu'on n'ait pas à les chercher.
   ===================================================================== */
export const BAREME = {
  /* `VALIDE` dit seulement que le barème est COMPLET et utilisable. La
     provenance, elle, est portée par `PROPRE_A_L_AGENCE` ci-dessous : un seul
     drapeau pour ces deux questions aurait obligé à mentir sur l'une ou à
     bloquer sur l'autre. */
  VALIDE: true,
  DATE: '30/11/2026',

  /* ⚠ CE NE SONT PAS LES TAUX DE L'AGENCE, ET L'ÉCRAN DOIT LE DIRE.
     Mickael, 27/11 : « je ne sais pas trop les critères ni le barème ». Les
     valeurs ci-dessous viennent de la Banque de France et de relevés de marché,
     pas de ses banques partenaires. Ce drapeau n'est pas décoratif : il commande
     la mention affichée à côté du résultat. Le jour où les partenaires
     communiquent leur grille, on remplace les nombres, on passe ce drapeau à
     `true`, et la mention disparaît d'elle-même.
     C'est le chemin qu'a suivi le simulateur de regroupement : fourchettes de
     marché d'abord, taux de l'agence ensuite. */
  PROPRE_A_L_AGENCE: false,
  /* ⚠ 30/11/2026 : LE MILIEU DES FOURCHETTES D'ÉLODIE. Elle a relevé un
     tableau de taux indicatifs par type de financement (immobilier pro
     3,2-4,2 %, développement 3,5-4,5 %, équipement 3,8-6,0 %, crédit-bail
     4,0-6,5 %, trésorerie 4,5-10 %) et a choisi le MILIEU de chaque
     fourchette. La reprise n'y figure pas : elle garde 5 %. Ce ne sont
     toujours pas les taux des partenaires de Mickael. */
  SOURCE: 'Taux indicatifs de marché, non contractuels : milieu des fourchettes '
    + 'relevées le 30/11/2026 (immobilier professionnel 3,2-4,2 %, développement '
    + '3,5-4,5 %, équipement 3,8-6,0 %, crédit-bail 4,0-6,5 %, trésorerie 4,5-10 %). '
    + 'Reprise : 5 %, repère Banque de France majoré pour une TPE.',

  /* ------------------------------------------------------------------
     LES TROIS FINANCEMENTS DE LA PREMIÈRE VERSION
     ------------------------------------------------------------------
     Mickael, 27/11/2026 : les trois qu'il traite le plus souvent, parmi
     les sept annoncés sur la page « Financement professionnel ». Les
     quatre autres — création, développement/trésorerie, SCI,
     crédit-bail — viendront ensuite : ajouter une entrée ici et une
     ligne dans `parcours.js` suffira, le reste du moteur ne bouge pas.

     Pour chaque type :
       `taux`       taux annuel hors assurance, en décimal (0.0490 = 4,90 %)
       `durees`     les durées proposées au visiteur, en années, de la
                    plus courte à la plus longue. L'écran les montre côte
                    à côte et il choisit.
       `apportMin`  la part du projet que la banque attend en fonds
                    propres, en décimal (0.20 = 20 %). Sert à dire si
                    l'apport saisi suffit, pas à bloquer le calcul.
       `fraisDossier` frais de dossier, en décimal du montant emprunté.
       `garantie`   ce que la banque prend en garantie — texte affiché,
                    pas un calcul. Il engage l'agence : c'est le sien.
     ------------------------------------------------------------------ */
  TYPES: {
    /* Banque de France, crédits immobiliers aux entreprises : 3,60 % en
       juillet 2026, toutes tailles confondues. Relevés de marché pour les murs
       d'une TPE : 3,5 à 5 %. Retenu : 4,20 %. */
    murs: {
      intitule: 'Murs & immobilier professionnel',
      // ⚠ 4,20 % EST LA VALEUR DE MICKAEL, ET C'EST UN ARBITRAGE, PAS UN CALCUL.
      //   Validée le 27/11, passée à 3,70 % le 30/11 avec l'accord d'Élodie
      //   (le milieu de la fourchette 3,2–4,2 % relevée sur le marché), puis
      //   rendue à 4,20 % le même jour par Mickael : « laisse 4.20% ». Ce sont
      //   ses conditions commerciales, c'est lui qui tranche — et un taux
      //   annoncé trop bas fait venir en rendez-vous un prospect déçu.
      taux: 0.0420,
      durees: [10, 15, 20],
      apportMin: 0.20,
      fraisDossier: 0.01,
      garantie: 'hypothèque ou privilège de prêteur de deniers sur les murs, '
        + 'et caution du dirigeant',
    },
    /* La reprise est le dossier le plus cher et le plus court : l'actif remis
       en garantie — un fonds de commerce — vaut ce que vaut son exploitation,
       là où des murs se revendent. Relevés : 3,5 à 6 %. Retenu : 5 %.
       L'apport de 30 % est la moyenne constatée sur les reprises de PME. */
    reprise: {
      intitule: 'Reprise d’entreprise ou fonds de commerce',
      taux: 0.0500,
      durees: [5, 7, 10],
      apportMin: 0.30,
      fraisDossier: 0.01,
      garantie: 'nantissement du fonds de commerce et caution du dirigeant, '
        + 'souvent complétés par une garantie Bpifrance',
    },
    /* ⚠ APPORT À ZÉRO, ET C'EST VOULU. Le matériel se finance couramment sans
       apport, parce que le bien lui-même sert de garantie — c'est tout le
       principe du gage et du crédit-bail. `baremeManquant()` traite donc le
       zéro comme une valeur, jamais comme un trou.
       Banque de France, crédits d'équipement : 3,79 % en juillet 2026.
       Relevés de marché : 2,8 à 6,5 %. Retenu : 4,50 %. */
    materiel: {
      intitule: 'Matériel & équipements',
      taux: 0.0490,   // milieu de 3,8-6,0 % (30/11)
      durees: [3, 5, 7],
      apportMin: 0,
      fraisDossier: 0.01,
      garantie: 'gage sur le matériel financé, ou crédit-bail',
    },
    /* ------------------------------------------------------------------
       LES TROIS TYPES AJOUTÉS LE 30/11/2026 (Élodie, d'après son tableau)
       ------------------------------------------------------------------
       ⚠ L'APPORT DU DÉVELOPPEMENT (20 %) N'EST PAS DANS SON TABLEAU : c'est
       l'autofinancement que les banques demandent couramment sur un
       investissement de croissance. À faire valider par Mickael.
       Le crédit-bail et la trésorerie n'ont pas d'apport : l'écran ne pose
       pas la question (voir parcours.js). */
    developpement: {
      intitule: 'Développement de l’entreprise',
      taux: 0.0400,   // milieu de 3,5-4,5 %
      durees: [5, 7, 10],
      apportMin: 0.20,
      fraisDossier: 0.01,
      garantie: 'nantissement des actifs financés ou caution du dirigeant, '
        + 'selon la solidité financière de l’entreprise',
    },
    /* ⚠ UN CRÉDIT-BAIL N'EST PAS UN PRÊT : on paie des loyers, et une option
       d'achat en fin de contrat. Le calcul ci-dessous le traite comme un prêt
       amortissable sans valeur résiduelle — un ordre de grandeur des loyers,
       que l'écran présente comme tel. */
    creditbail: {
      intitule: 'Crédit-bail (leasing)',
      taux: 0.0525,   // milieu de 4,0-6,5 %
      durees: [3, 4, 5],
      apportMin: 0,
      fraisDossier: 0.01,
      garantie: 'aucune garantie séparée en général : le bien reste la propriété '
        + 'du bailleur jusqu’à la levée de l’option d’achat',
    },
    /* Trois mois à trois ans dans le tableau ; le moteur compte en années
       entières, d'où 1, 2 et 3 ans. Le découvert et la ligne de crédit, qui
       ne s'amortissent pas, ne se simulent pas ici. */
    tresorerie: {
      intitule: 'Trésorerie',
      taux: 0.0725,   // milieu de 4,5-10 %
      durees: [1, 2, 3],
      apportMin: 0,
      fraisDossier: 0.01,
      garantie: 'caution du dirigeant, souvent complétée par une garantie Bpifrance',
    },
  },
};

/* Les clés attendues dans chaque type : une seule liste, pour que
   `baremeManquant()` et la relecture humaine ne puissent pas diverger. */
const CLES_TYPE = ['taux', 'durees', 'apportMin', 'fraisDossier', 'garantie'];

/**
 * Ce qui manque encore dans le barème, en clair.
 *
 * ⚠ ON NE SE CONTENTE PAS DE `VALIDE`. Un barème à moitié rempli avec
 * `VALIDE: true` afficherait des mensualités pour un type et rien pour un
 * autre, ce qui est pire qu'un refus franc : le visiteur croirait que son
 * projet n'est pas finançable. Cette fonction est donc la vraie porte, et
 * `VALIDE` n'en est que l'interrupteur volontaire.
 *
 * @returns {string[]} les chemins manquants, vide si le barème est complet
 */
export function baremeManquant() {
  const manque = [];
  if (!BAREME.DATE) manque.push('DATE');
  for (const [cle, t] of Object.entries(BAREME.TYPES)) {
    for (const champ of CLES_TYPE) {
      const v = t[champ];
      const vide = v === null || v === undefined
        || (Array.isArray(v) && v.length === 0)
        || (typeof v === 'string' && v.trim() === '');
      // `apportMin: 0` est une valeur légitime (aucun apport exigé) :
      // seul `null` compte comme manquant, jamais le zéro.
      if (vide) manque.push(`TYPES.${cle}.${champ}`);
    }
  }
  return manque;
}

/** Le barème est-il utilisable pour afficher des montants ? */
export function baremePret() {
  return BAREME.VALIDE === true && baremeManquant().length === 0;
}

/**
 * La mensualité d'un prêt amortissable à échéances constantes.
 *
 * ⚠ LE TAUX ZÉRO EST TRAITÉ À PART. La formule générale divise par
 * `1 - (1+i)^-n`, qui vaut 0 quand i vaut 0 : sans ce cas, un barème à
 * 0 % rendrait `Infinity` et l'écran afficherait « Infinity € par mois ».
 * Ça n'arrivera sans doute jamais sur du professionnel, mais une division
 * par zéro ne se corrige pas après coup, elle se prévient.
 *
 * @param {number} capital  le montant emprunté, frais compris
 * @param {number} tauxAnnuel  taux annuel en décimal
 * @param {number} mois  nombre d'échéances
 * @returns {number} la mensualité, non arrondie
 */
export function mensualite(capital, tauxAnnuel, mois) {
  if (!(capital > 0) || !(mois > 0)) return 0;
  const i = tauxAnnuel / 12;
  if (i === 0) return capital / mois;
  return (capital * i) / (1 - Math.pow(1 + i, -mois));
}

/**
 * Le plan de financement : ce qui reste à emprunter une fois l'apport posé.
 *
 * @param {object} p
 * @param {string} p.type  'murs' | 'reprise' | 'materiel'
 * @param {number} p.montant  le prix du projet
 * @param {number} p.apport  les fonds propres apportés
 * @param {number} [p.fraisAnnexes]  notaire, agence, droits d'enregistrement…
 */
export function plan({ type, montant, apport, fraisAnnexes = 0 }) {
  const t = BAREME.TYPES[type];
  if (!t) throw new Error(`type de financement inconnu : ${type}`);

  const besoin = Math.max(0, Math.round(montant + fraisAnnexes));
  const fondsPropres = Math.max(0, Math.min(Math.round(apport), besoin));
  const aEmprunter = besoin - fondsPropres;
  // les frais de dossier se financent avec le reste, comme en pratique
  const frais = t.fraisDossier === null
    ? null : Math.round(aEmprunter * t.fraisDossier);
  const capital = frais === null ? null : aEmprunter + frais;

  // l'apport attendu se calcule sur le prix du projet, pas sur le besoin
  // total : les frais annexes sont presque toujours payés en propre, et
  // les compter dans l'assiette gonflerait artificiellement l'exigence.
  const apportAttendu = t.apportMin === null
    ? null : Math.round(montant * t.apportMin);

  return {
    type,
    intitule: t.intitule,
    besoin,
    fondsPropres,
    aEmprunter,
    fraisDossier: frais,
    capital,
    apportAttendu,
    apportSuffisant: apportAttendu === null ? null : fondsPropres >= apportAttendu,
    partApport: besoin > 0 ? fondsPropres / besoin : 0,
  };
}

/**
 * Un scénario par durée praticable : mensualité, coût total, coût du crédit.
 *
 * ⚠ RIEN N'EST RENDU TANT QUE LE BARÈME N'EST PAS COMPLET. La fonction
 * rend alors `{ pret: false, manque: [...] }`, et c'est à l'écran de le
 * dire. Rendre un tableau vide aurait laissé croire à « aucune solution ».
 */
export function scenarios(p) {
  const manque = baremeManquant();
  if (!baremePret()) return { pret: false, manque, scenarios: [] };

  const base = plan(p);
  const t = BAREME.TYPES[base.type];
  const liste = t.durees.map((annees) => {
    const mois = annees * 12;
    const m = Math.round(mensualite(base.capital, t.taux, mois));
    const total = m * mois;
    return {
      annees,
      mois,
      mensualite: m,
      coutTotal: total,
      coutCredit: total - base.capital,
    };
  });
  return { pret: true, manque: [], plan: base, taux: t.taux,
           garantie: t.garantie, date: BAREME.DATE, scenarios: liste };
}

/* =====================================================================
   Les frais annexes, pré-calculés (30/11/2026)
   ---------------------------------------------------------------------
   Le visiteur ne les connaît presque jamais, et un plan de financement
   qui les oublie annonce un besoin trop bas. On propose donc un chiffre,
   que l'écran présente comme CALCULÉ ET MODIFIABLE.

   ⚠ CE SONT DES ESTIMATIONS DE MÉTIER, PAS DES CHIFFRES DE L'AGENCE :
     murs     8 % du prix — droits de mutation sur un local professionnel
              ancien et émoluments du notaire, ordre de grandeur courant ;
     reprise  droits d'enregistrement d'une cession de fonds de commerce,
              barème légal : 0 % jusqu'à 23 000 €, 3 % de 23 000 à
              200 000 €, 5 % au-delà. Les honoraires de l'acte s'ajoutent
              selon le rédacteur et ne sont pas comptés ;
     matériel aucun.
   Mickael peut les corriger ici sans toucher à l'écran.
   ===================================================================== */
export const FRAIS_ANNEXES = {
  murs: { taux: 0.08 },
  reprise: { bareme: [[23000, 0], [200000, 0.03], [Infinity, 0.05]] },
  materiel: null,
};

export function fraisAnnexesEstimes(type, montant) {
  const r = FRAIS_ANNEXES[type];
  const m = Number(montant) || 0;
  if (!r || m <= 0) return 0;
  if (r.taux) return Math.round(m * r.taux);
  let total = 0, bas = 0;
  for (const [haut, t] of r.bareme) {
    if (m > bas) total += (Math.min(m, haut) - bas) * t;
    bas = haut;
  }
  return Math.round(total);
}

/* =====================================================================
   Le feu (30/11/2026)
   ---------------------------------------------------------------------
   ⚠ IL NE PORTE QUE SUR L'APPORT, ET L'ÉCRAN LE DIT. Une banque juge un
   dossier professionnel sur les bilans, le prévisionnel, l'expérience du
   dirigeant : rien de tout cela n'est demandé ici. Le seul critère que le
   simulateur peut vérifier honnêtement est la part de fonds propres.
   Vert : l'apport atteint ce qui est attendu. Orange : il est en dessous.
   Jamais de rouge — on n'a pas de quoi fermer une porte.
   ===================================================================== */
export function feu(planCalcule) {
  if (!planCalcule || planCalcule.apportSuffisant === null) return null;
  return planCalcule.apportSuffisant ? 'vert' : 'orange';
}
