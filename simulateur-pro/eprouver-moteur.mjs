/* =====================================================================
   eprouver-moteur.mjs — mettre le moteur à l'épreuve, pas le relire
   ---------------------------------------------------------------------
   Un garde-fou qu'on n'éprouve pas donne l'illusion du contrôle. Ce fichier
   vérifie quatre choses, dans cet ordre d'importance :

     1. le barème en place est complet, daté, et porte sa provenance ;
     2. le moteur REFUSE de calculer dès qu'UNE valeur manque, et dit
        laquelle — c'est la panne réelle : quelqu'un ajoute un type de
        financement et oublie son taux ;
     3. l'arithmétique est juste, vérifiée contre un calcul indépendant
        et contre les invariants du métier ;
     4. les cas limites qui font dire n'importe quoi à un simulateur :
        taux zéro, apport supérieur au prix, montant nul, type inconnu.

   Lancement :  node simulateur-pro/eprouver-moteur.mjs
   ===================================================================== */
import { BAREME, baremeManquant, baremePret, mensualite, plan, scenarios }
  from './moteur.js';

let echecs = 0;
const verifie = (nom, obtenu, attendu) => {
  const ok = JSON.stringify(obtenu) === JSON.stringify(attendu);
  if (!ok) {
    echecs++;
    console.log('  ECHEC  ' + nom);
    console.log('         attendu ' + JSON.stringify(attendu));
    console.log('         obtenu  ' + JSON.stringify(obtenu));
  } else console.log('  ok     ' + nom);
};
const presque = (nom, obtenu, attendu, tol = 0.01) => {
  const ok = Math.abs(obtenu - attendu) <= tol;
  if (!ok) { echecs++; console.log('  ECHEC  ' + nom + ' : attendu ~' + attendu + ', obtenu ' + obtenu); }
  else console.log('  ok     ' + nom);
};
const titre = (t) => console.log('');

/* ----------------------------------------------- 1. le barème en place */
titre();
console.log('1. le bareme indicatif pose le 27/11/2026 :');
verifie('le bareme est complet', baremeManquant(), []);
verifie('et pret a calculer', baremePret(), true);
verifie('mais PAS celui de l agence', BAREME.PROPRE_A_L_AGENCE, false);
verifie('et il porte sa source', typeof BAREME.SOURCE === 'string' && BAREME.SOURCE.length > 80, true);
verifie('et sa date', BAREME.DATE, '30/11/2026');

/* -------------------------------- 2. le refus quand une valeur manque
   ⚠ ON EPROUVE LE REFUS EN RETIRANT UNE VALEUR, pas en partant d'un barème
   vide : c'est la panne réelle. Un barème à moitié rempli afficherait des
   mensualités pour un type et rien pour un autre, ce qui est pire qu'un refus
   franc — le visiteur croirait que son projet n'est pas finançable. */
titre();
console.log('2. le refus quand une seule valeur manque :');
const tauxMurs = BAREME.TYPES.murs.taux;
BAREME.TYPES.murs.taux = null;
verifie('le taux retire est nomme', baremeManquant(), ['TYPES.murs.taux']);
verifie('le bareme n est plus pret', baremePret(), false);
const refus = scenarios({ type: 'murs', montant: 280000, apport: 60000 });
verifie('scenarios() refuse de calculer', refus.pret, false);
verifie('et ne rend aucun scenario', refus.scenarios.length, 0);
verifie('en disant ce qui manque', refus.manque, ['TYPES.murs.taux']);
BAREME.TYPES.murs.taux = tauxMurs;
verifie('le bareme restaure est de nouveau pret', baremePret(), true);

/* ------------------------------------ 3. l'arithmétique, sur le vrai barème */
titre();
console.log('3. l arithmetique sur le bareme reel :');
// un local à 280 000 €, 20 000 € de frais annexes, 60 000 € d'apport
const r = scenarios({ type: 'murs', montant: 280000, apport: 60000, fraisAnnexes: 20000 });
verifie('besoin total', r.plan.besoin, 300000);
verifie('a emprunter apres apport', r.plan.aEmprunter, 240000);
verifie('frais de dossier (1 %)', r.plan.fraisDossier, 2400);
verifie('capital emprunte', r.plan.capital, 242400);
verifie('apport attendu (20 % du prix, pas du besoin)', r.plan.apportAttendu, 56000);
verifie('l apport suffit', r.plan.apportSuffisant, true);
// recalcul independant : M = C*i / (1 - (1+i)^-n), au taux du bareme
const i2 = BAREME.TYPES.murs.taux / 12, n2 = 15 * 12;
presque('mensualite sur 15 ans, calcul independant',
        r.scenarios[1].mensualite, Math.round(242400 * i2 / (1 - (1 + i2) ** -n2)), 0);
verifie('trois durees proposees', r.scenarios.map((s) => s.annees), [10, 15, 20]);
verifie('la mensualite baisse quand la duree s allonge',
        r.scenarios[0].mensualite > r.scenarios[2].mensualite, true);
verifie('le cout du credit monte quand la duree s allonge',
        r.scenarios[0].coutCredit < r.scenarios[2].coutCredit, true);
verifie('cout total = mensualite x echeances',
        r.scenarios[1].coutTotal, r.scenarios[1].mensualite * 180);
verifie('cout du credit = cout total - capital',
        r.scenarios[1].coutCredit, r.scenarios[1].coutTotal - 242400);
verifie('la garantie affichee est celle du type', r.garantie, BAREME.TYPES.murs.garantie);

// un apport insuffisant doit se voir, sans bloquer le calcul
const pauvre = scenarios({ type: 'reprise', montant: 150000, apport: 20000 });
verifie('apport attendu sur une reprise (30 %)', pauvre.plan.apportAttendu, 45000);
verifie('l apport ne suffit pas', pauvre.plan.apportSuffisant, false);
verifie('mais la mensualite est quand meme rendue',
        pauvre.scenarios.length > 0 && pauvre.scenarios[0].mensualite > 0, true);

/* Les invariants du metier : un barème incohérent passerait tous les contrôles
   arithmétiques ci-dessus sans qu'on le voie. On ne finance pas des murs sur
   5 ans ni du matériel sur 20, et une reprise coûte plus cher que des murs —
   l'actif remis en garantie vaut ce que vaut son exploitation, là où des murs
   se revendent. */
verifie('les murs vont plus loin que le materiel',
        Math.max(...BAREME.TYPES.murs.durees) > Math.max(...BAREME.TYPES.materiel.durees), true);
verifie('la reprise est plus chere que les murs',
        BAREME.TYPES.reprise.taux > BAREME.TYPES.murs.taux, true);
verifie('chaque type propose trois durees croissantes',
        Object.values(BAREME.TYPES).every((t) =>
          t.durees.length === 3 && t.durees.every((d, k) => k === 0 || d > t.durees[k - 1])), true);

/* ------------------------------------------------------ 4. les cas limites */
titre();
console.log('4. les cas limites :');
presque('taux zero : capital / echeances, pas Infinity',
        mensualite(120000, 0, 120), 1000, 0.001);
verifie('montant nul : aucune mensualite', mensualite(0, 0.045, 120), 0);
verifie('duree nulle : aucune mensualite', mensualite(120000, 0.045, 0), 0);

const comptant = plan({ type: 'materiel', montant: 40000, apport: 50000 });
verifie('apport superieur au prix : rien a emprunter', comptant.aEmprunter, 0);
verifie('et l apport est plafonne au besoin', comptant.fondsPropres, 40000);
const zeroApport = plan({ type: 'materiel', montant: 40000, apport: 0 });
verifie('apportMin a 0 n est pas « manquant »', zeroApport.apportAttendu, 0);
verifie('et un apport nul suffit alors', zeroApport.apportSuffisant, true);

let leve = false;
try { plan({ type: 'inconnu', montant: 1, apport: 0 }); } catch { leve = true; }
verifie('un type inconnu leve une erreur au lieu de rendre n importe quoi', leve, true);

titre();
console.log(echecs === 0
  ? '--- moteur du pret professionnel : tout passe ---'
  : '--- ' + echecs + ' ECHEC(S) ---');
process.exit(echecs === 0 ? 0 : 1);
