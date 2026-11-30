/* =====================================================================
   vue.js — ce que le visiteur voit du simulateur de prêt professionnel
   ---------------------------------------------------------------------
   Ce fichier pose des éléments dans la page et lit ce qu'on y saisit. Il
   ne décide d'aucun chiffre : tout vient de `moteur.js`, toutes les
   questions de `parcours.js`.

   ⚠ LES CLASSES CSS SONT CELLES DU SIMULATEUR DE REGROUPEMENT (`rg-*`),
   et ce n'est pas un oubli de renommage. `faire-pro.py` emprunte sa
   feuille telle quelle : les deux simulateurs de l'agence restent ainsi
   identiques à l'œil, et une retouche de l'un profite à l'autre. Les
   quelques éléments propres au pro sont en `pro-*`, dans
   `habillage-pro.css`.
   ===================================================================== */
import { questions, TYPES_PRO, STATUTS, SECTEURS, PARTS_APPORT, SANS_APPORT } from './parcours.js?v=a5845ec8';
import { BAREME, scenarios, fraisAnnexesEstimes, feu as feuDe } from './moteur.js?v=a5845ec8';

const $ = (s) => document.querySelector(s);
const R = {};              // les réponses, au fil du parcours
let pas = 0;               // où l'on en est dans la liste visible

/* =====================================================================
   LA SUITE D'UNE PRISE DE RENDEZ-VOUS (30/11/2026, demande de Mickael :
   un rendez-vous « Financement professionnel » se complète avec CE
   simulateur, plus avec le questionnaire générique).

   ⚠ MÊME CLÉ, MÊME FORME QUE LES SIMULATEURS IMMOBILIER ET REGROUPEMENT.
   `lrc-preparation` est écrite par la page de rendez-vous ET par
   `/preparer/` (le lien du mail). Une seconde clé aurait donné deux
   chemins qui dérivent.

   ⚠ LES COORDONNÉES SONT REPRISES, LA SOCIÉTÉ NON. Le formulaire de
   rendez-vous ne demande ni la société ni le SIRET : l'écran des
   coordonnées reste donc, réduit à ces deux champs.

   ⚠ `prepa` PART AVEC LA SIMULATION. C'est lui qui fait rattacher l'étude
   au dossier du rendez-vous (`fn_dossier_courtage_ouvert`, deux heures) ;
   sans lui, le CRM ouvre un second dossier « Financement pro » à côté du
   « Rendez-vous ». Il vaut aussi quand le stockage est refusé
   (navigation privée) : le visiteur ressaisit alors son e-mail, et le
   serveur retrouve quand même le dossier par cette adresse.
   ===================================================================== */
const PREPA_URL = (() => {
  try { return new URLSearchParams(location.search).get('prepa') === '1'; } catch (e) { return false; }
})();
const PREPARATION = (() => {
  try {
    const brut = sessionStorage.getItem('lrc-preparation');
    const o = brut ? JSON.parse(brut) : null;
    return (o && typeof o === 'object') ? o : null;
  } catch (e) { return null; }
})();
const texte = (v) => (v === undefined || v === null) ? '' : String(v).trim();
if (PREPARATION && texte(PREPARATION.email)) {
  R.prenom = texte(PREPARATION.prenom);
  R.nom = texte(PREPARATION.nom);
  R.email = texte(PREPARATION.email);
  R.telephone = texte(PREPARATION.telephone);
  /* Le consentement a été exigé par le formulaire de rendez-vous ; on le
     reprend, seulement quand une adresse prouve qu'il est allé au bout. */
  R.consent = true;
  R.__rdv = true;                       // lu par parcours.js et l'écran des coordonnées
  R.__quand = texte(PREPARATION.quand);
}

/* ------------------------------------------------------------------ */
/* Mise en forme — mêmes règles que le regroupement                    */
/* ------------------------------------------------------------------ */
const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/* Une insécable ordinaire entre les milliers, pas la fine de
   `toLocaleString` : elle se voyait à peine (voir le regroupement). */
const INSECABLE = ' ';
const milliers = (n, o) => n.toLocaleString('fr-FR', o).split(' ').join(INSECABLE);
const eur = (n) => (n == null || !isFinite(n)) ? '—' : milliers(Math.round(n)) + INSECABLE + '€';
/* ⚠ LES ZÉROS NE S'EFFACENT QU'APRÈS LA VIRGULE : « 20 » sans décimale
   devenait « 2 % » (vu le 30/11 sur l'écran d'apport). */
const pct = (x, dec = 2) => {
  if (x == null || !isFinite(x)) return '—';
  let t = (x * 100).toFixed(dec);
  if (t.includes('.')) t = t.replace(/0+$/, '').replace(/\.$/, '');
  return t.replace('.', ',') + INSECABLE + '%';
};
/* Un taux s'écrit toujours avec ses deux décimales : « 4,20 % ». */
const tauxFr = (x) => (x * 100).toFixed(2).replace('.', ',') + INSECABLE + '%';
const nombre = (v) => {
  const t = String(v == null ? '' : v).replace(/[^\d,.-]/g, '').replace(',', '.');
  const n = parseFloat(t);
  return isFinite(n) ? n : null;
};
const separerMilliers = (c) => c.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/* Reformate un champ de montant sans faire sauter le curseur : on compte
   les chiffres à sa gauche et on le replace après le même nombre. */
function formaterMontant(el) {
  const avant = el.value;
  const curseur = el.selectionStart;
  const aGauche = avant.slice(0, curseur).replace(/\D/g, '').length;
  const chiffres = avant.replace(/\D/g, '');
  const apres = chiffres ? separerMilliers(chiffres) : '';
  if (apres === avant) return;
  el.value = apres;
  let vus = 0, pos = 0;
  while (pos < apres.length && vus < aGauche) { if (/\d/.test(apres[pos])) vus++; pos++; }
  try { el.setSelectionRange(pos, pos); } catch (e) { /* champ non sélectionnable */ }
}

/* « 1 an », « 2 ans » : la trésorerie se simule sur un an. */
const ans = (n) => n + (n > 1 ? ' ans' : ' an');
/* Le SIRET : 14 chiffres, affichés « 123 456 789 00012 » — le SIREN de
   9 chiffres, puis le numéro d'établissement de 5. On n'enregistre que les
   chiffres. */
const siretLisible = (c) => {
  const d = String(c || '').replace(/\D/g, '').slice(0, 14);
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9), d.slice(9)].filter(Boolean).join(' ');
};
const libelle = (liste, v) => (liste.find((x) => x.v === v) || {}).label || '';

/* ------------------------------------------------------------------ */
/* Les questions réellement posées                                     */
/* ------------------------------------------------------------------ */
const TOUTES = questions();
const visibles = () => TOUTES.filter((q) => !q.when || q.when(R));
const val = (f) => (typeof f === 'function' ? f(R) : f);

/* Les frais annexes suivent le prix TANT QUE le visiteur ne les a pas
   touchés : revenir changer le montant ne doit pas laisser des frais
   calculés sur l'ancien prix. Une fois corrigés à la main, on n'y touche
   plus — c'est son chiffre. */
function preremplirFrais() {
  if (R.fraisSaisi) return;
  R.frais = (R.type === 'murs' || R.type === 'reprise') ? fraisAnnexesEstimes(R.type, R.montant) : 0;
}

/** Les réponses dans la forme qu'attend le moteur. */
function pourLeMoteur() {
  preremplirFrais();
  return {
    type: R.type,
    montant: Number(R.montant) || 0,
    apport: SANS_APPORT.includes(R.type) ? 0 : (Number(R.apport) || 0),
    fraisAnnexes: (R.type === 'murs' || R.type === 'reprise') ? (Number(R.frais) || 0) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Le fil d'Ariane                                                     */
/* ------------------------------------------------------------------ */
function dessinerRail() {
  const liste = visibles();
  const sections = [];
  liste.forEach((q, i) => {
    if (!q.sec) return;
    const d = sections[sections.length - 1];
    if (!d || d.nom !== q.sec) sections.push({ nom: q.sec, de: i, a: i });
    else d.a = i;
  });
  $('#rail').innerHTML = sections.map((s) => {
    const etat = pas > s.a ? 'done' : (pas >= s.de ? 'cur' : '');
    const n = s.a - s.de + 1;
    return `<li class="${etat}"><span class="rdot"></span>
      <span class="rlbl">${esc(s.nom)}<small>${n} question${n > 1 ? 's' : ''}</small></span></li>`;
  }).join('') + `<li class="rfin ${pas >= liste.length - 1 ? 'cur' : ''}">
      <span class="rdot"></span><span class="rlbl">Votre simulation</span></li>`;
}

/* ------------------------------------------------------------------ */
/* Les écrans                                                          */
/* ------------------------------------------------------------------ */
function ecranChoice(q) {
  const v = R[q.key];
  /* Les secteurs n'ont pas d'icône : une liste de sept pictogrammes
     inventés se lit moins vite que sept mots. */
  return `<div class="options">` + q.opts.map((o) => `
    <button type="button" class="opt${v === o.v ? ' sel' : ''}" data-v="${esc(o.v)}">
      ${o.ic ? `<span class="ic">${o.ic}</span>` : ''}<span>${esc(o.label)}</span>
    </button>`).join('') + `</div>`;
}

/* Un champ en euros et ses pastilles. Partagé par le montant, les frais
   et l'apport : une seule façon de saisir un montant dans tout le
   parcours. */
function champEuros({ cle, lab, valeur, sugg = [], libSugg = eur, badge = '' }) {
  return `<div class="field">
    <label class="lab" for="f-${esc(cle)}">${esc(lab)} <span class="req">€</span>${badge}</label>
    <input class="in" id="f-${esc(cle)}" data-euros="${esc(cle)}" inputmode="numeric" autocomplete="off"
           placeholder="0" value="${valeur == null ? '' : esc(separerMilliers(String(Math.round(valeur))))}">
    ${sugg.length ? `<div class="rg-sugg">${sugg.map((x) => `
      <button type="button" class="rg-sugg-pil${Number(valeur) === Math.round(x.v ?? x) ? ' sel' : ''}"
              data-sugg="${esc(cle)}" data-v="${Math.round(x.v ?? x)}">${esc(libSugg(x))}</button>`).join('')}
    </div>` : ''}
  </div>`;
}

function ecranMontant(q) {
  return champEuros({ cle: 'montant', lab: 'Prix du projet', valeur: R.montant, sugg: val(q.sugg) });
}

function ecranFrais() {
  preremplirFrais();
  const badge = R.fraisSaisi ? '' : ' <span class="rg-calcule">calculé pour vous</span>';
  const mot = R.type === 'murs'
    ? 'Estimés à 8 % du prix : droits de mutation et émoluments du notaire sur un local ancien.'
    : 'Droits d’enregistrement d’une cession de fonds de commerce, au barème légal. Les honoraires de l’acte s’y ajoutent.';
  return `<div class="rg-modifiable"><b>Ce montant est modifiable.</b> ${esc(mot)}</div>`
    + champEuros({ cle: 'frais', lab: 'Frais annexes', valeur: R.frais, badge });
}

/* L'apport, en pourcentage ou en euros : les pastilles parlent en part
   du projet — c'est ainsi que les banques le formulent — et posent le
   montant correspondant dans la case. */
function ecranApport() {
  const t = BAREME.TYPES[R.type] || {};
  const attendu = Math.round((Number(R.montant) || 0) * (t.apportMin || 0));
  const sugg = PARTS_APPORT.map((p) => ({ v: (Number(R.montant) || 0) * p, p }));
  const repere = t.apportMin
    ? `Les banques attendent généralement <b>${esc(pct(t.apportMin, 0))}</b> du ${R.type === 'developpement' ? 'programme' : 'prix'} sur ce type de projet, soit <b>${esc(eur(attendu))}</b>.`
    : 'Le matériel se finance couramment <b>sans apport</b> : le bien financé sert lui-même de garantie.';
  return `<div class="pro-repere">${repere}</div>`
    + champEuros({ cle: 'apport', lab: 'Votre apport', valeur: R.apport, sugg,
      libSugg: (x) => (x.p === 0 ? 'Aucun' : pct(x.p, 0) + ' · ' + eur(x.v)) });
}

function ecranIdentite() {
  const champ = (cle, lab, type, ac) => `<div class="field">
    <label class="lab" for="id-${cle}">${lab}</label>
    <input class="in" id="id-${cle}" data-id="${cle}" type="${type}" autocomplete="${ac}"
           value="${R[cle] == null ? '' : esc(R[cle])}">
  </div>`;
  /* Après un rendez-vous : les coordonnées et l'accord sont déjà donnés,
     il ne reste que la société et son SIRET. */
  const coordonnees = R.__rdv ? '' : `<div class="rg-duo">
      ${champ('prenom', 'Prénom', 'text', 'given-name')}
      ${champ('nom', 'Nom', 'text', 'family-name')}
      ${champ('email', 'E-mail', 'email', 'email')}
      ${champ('telephone', 'Téléphone', 'tel', 'tel')}
    </div>`;
  const accord = R.__rdv ? '' : `<div class="field">
      <label class="lab" style="display:flex;gap:10px;align-items:flex-start;font-weight:500">
        <input type="checkbox" id="rgpd" style="margin-top:3px" ${R.consent ? 'checked' : ''}>
        <span>J’accepte que mes réponses soient utilisées pour étudier mon projet et me recontacter. Elles ne sont ni vendues ni cédées.</span>
      </label>
    </div>`;
  return `${coordonnees}
    <!-- La société et son SIRET (30/11/2026, Élodie : « je veux aussi
         demander le siret de l'entreprise qui demande le prêt avec la
         société »). Une entreprise en création n'a pas encore de SIRET :
         pour elle le champ est facultatif, et le dit. -->
    <div class="rg-duo">
      ${champ('societe', 'Nom de la société', 'text', 'organization')}
      <div class="field">
        <label class="lab" for="id-siret">SIRET${R.statut === 'creation' ? ' <span class="pro-facultatif">(si déjà immatriculée)</span>' : ''}</label>
        <input class="in" id="id-siret" data-siret="1" type="text" inputmode="numeric" autocomplete="off"
               placeholder="123 456 789 00012" maxlength="17" value="${R.siret ? esc(siretLisible(R.siret)) : ''}">
      </div>
    </div>
    ${accord}`;
}

/* Le rappel du rendez-vous, en tête de chaque écran : sans lui, le
   simulateur qui s'ouvre à la place de la confirmation se lirait comme
   une étape obligatoire de plus. Même texte que le regroupement. */
function rappelRdvHtml() {
  if (!R.__rdv) return '';
  const quand = texte(R.__quand);
  return `<div class="rg-rdv">
    <span class="rg-rdv-coche" aria-hidden="true">&#10003;</span>
    <span><b>Votre demande de rendez-vous est enregistrée${quand ? ' pour le ' + esc(quand) : ''}.</b>
    Ces questions servent à préparer l’échange : Mickael Rigaud arrive avec des chiffres plutôt qu’avec des questions.</span>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Le résultat                                                         */
/* ------------------------------------------------------------------ */
const FEUX = {
  vert: { titre: 'Votre plan de financement tient la route',
    mot: 'Votre apport atteint ce que les banques attendent sur ce type de projet. Reste à décrocher les meilleures conditions.' },
  orange: { titre: 'Votre apport est à renforcer',
    mot: 'Il est en dessous de ce que les banques attendent habituellement. Ce n’est pas rédhibitoire : une garantie Bpifrance, un prêt d’honneur ou un autre montage peuvent compenser.' },
};

function feuHtml(couleur) {
  return `<div class="lrc-feu on-${couleur} fixe" role="img" aria-label="Avis : ${couleur}">
    <div class="boitier"><div class="lampe rouge"><i></i></div><div class="lampe orange"><i></i></div>
    <div class="lampe vert"><i></i></div></div><div class="mat"></div></div>`;
}

/* La durée affichée : celle que le visiteur a choisie, sinon celle du
   milieu — ni la plus chère par mois, ni la plus chère au total. */
function dureeRetenue(s) {
  const liste = s.scenarios;
  return liste.find((x) => x.annees === R.__duree) || liste[Math.floor(liste.length / 2)];
}

function dureesHtml(s, choisi) {
  return `<div class="rg-durees">
    <h3>Choisissez votre durée</h3>
    <p class="rg-note" style="margin:0 0 12px">Plus la durée est courte, moins vous payez d’intérêts ; plus elle est longue, plus la mensualité s’allège.</p>
    <div class="rg-durees-grille">${s.scenarios.map((x) => {
      const on = x.annees === choisi.annees;
      return `<button type="button" class="rg-duree${on ? ' sel' : ''}" data-duree="${x.annees}" aria-pressed="${on}">
        <span class="rg-duree-ans">${ans(x.annees)}</span>
        <span class="rg-duree-mensu">${esc(eur(x.mensualite))}<small> / mois</small></span>
        <span class="rg-duree-ligne"><span>Intérêts</span><b>${esc(eur(x.coutCredit))}</b></span>
        <span class="rg-duree-ligne"><span>Total</span><b>${esc(eur(x.coutTotal))}</b></span>
        <span class="rg-duree-choix">${on ? 'Durée affichée' : 'Choisir cette durée'}</span>
      </button>`;
    }).join('')}</div>
  </div>`;
}

function planHtml(p) {
  const ligne = (l, v, fort) => `<div class="pro-ligne${fort ? ' pro-fort' : ''}"><span>${esc(l)}</span><b>${esc(v)}</b></div>`;
  return `<div class="pro-plan">
    <h3>Votre plan de financement</h3>
    ${ligne('Prix du projet', eur(Number(R.montant) || 0))}
    ${p.besoin > (Number(R.montant) || 0) ? ligne('Frais annexes', eur(p.besoin - (Number(R.montant) || 0))) : ''}
    ${ligne('Besoin total', eur(p.besoin), true)}
    ${SANS_APPORT.includes(R.type) ? '' : ligne('Votre apport', '− ' + eur(p.fondsPropres))}
    ${ligne('Reste à emprunter', eur(p.aEmprunter), true)}
    ${p.fraisDossier ? ligne('Frais de dossier, financés avec le prêt', eur(p.fraisDossier)) : ''}
    ${ligne('Montant du prêt', eur(p.capital), true)}
  </div>`;
}

function modifierHtml() {
  return `<div class="rg-modifier">
    <span>Une information à corriger ?</span>
    <button type="button" class="rg-modifier-btn" data-modifier="0">Modifier mes réponses</button>
  </div>`;
}

function suiteHtml() {
  const etapes = [
    'Mickael Rigaud reprend votre projet et vos chiffres — sous 48 h ouvrées.',
    'Il prépare le dossier (prévisionnel, garanties) et le présente aux banques les mieux placées pour votre activité.',
    'Aucun honoraire n’est dû avant le déblocage des fonds, et l’étude ne vous engage à rien.',
  ];
  return `<div class="rg-suite"><b>Voici comment on avance</b>
    <div class="rg-suite-mot">Ces chiffres sont une estimation : le montage réel se travaille, et c’est là que se gagnent les meilleures conditions.</div>
    <ol>${etapes.map((e) => `<li>${esc(e)}</li>`).join('')}</ol></div>`;
}

function ecranResultat() {
  const d = pourLeMoteur();
  const s = scenarios(d);

  /* ⚠ SANS BARÈME, AUCUN MONTANT — mais la demande part quand même :
     le visiteur a répondu et laissé ses coordonnées (voir moteur.js). */
  if (!s.pret) {
    envoyerAuCrm(null, null);
    return `<div class="rg-resultat rg-neutre">
      <div class="rg-bandeau"><div class="rg-bandeau-txt"><h2>Votre demande est enregistrée</h2>
        <p>Mickael Rigaud vous rappelle avec la mensualité, la durée et le coût de votre financement.</p></div></div>
      ${suiteHtml()}${modifierHtml()}</div>`;
  }

  const choisi = dureeRetenue(s);
  /* Pas de question d'apport, pas de feu : un vert « votre apport atteint
     ce qui est attendu » n'aurait aucun sens sur une trésorerie. */
  const sansApport = SANS_APPORT.includes(d.type);
  const couleur = sansApport ? null : feuDe(s.plan);
  const bail = d.type === 'creditbail';
  envoyerAuCrm(s, choisi, couleur);
  const F = FEUX[couleur];

  const cartes = [
    [bail ? 'Loyer mensuel estimé' : 'Mensualité', eur(choisi.mensualite), true],
    [bail ? 'Montant financé' : 'Montant du prêt', eur(s.plan.capital), false],
    ['Intérêts', eur(choisi.coutCredit), false],
  ].map(([l, n, pivot]) => `<div class="rg-chiffre${pivot ? ' rg-pivot' : ''}">
      <span class="rg-lab">${esc(l)}</span><span class="rg-val">${esc(n)}</span></div>`).join('');

  const apportMot = s.plan.apportAttendu
    ? `Votre apport : <b>${esc(eur(s.plan.fondsPropres))}</b>, pour <b>${esc(eur(s.plan.apportAttendu))}</b> attendus (${esc(pct(BAREME.TYPES[d.type].apportMin, 0))} du ${d.type === 'developpement' ? 'programme' : 'prix'}).`
    : `Votre apport : <b>${esc(eur(s.plan.fondsPropres))}</b>. Aucun apport n’est exigé en général sur du matériel.`;

  return `<div class="rg-resultat rg-${couleur || 'neutre'}">
    <div class="rg-bandeau">${F ? feuHtml(couleur) : ''}
      <div class="rg-bandeau-txt"><h2>${esc(F ? F.titre : 'Voici ce que donnerait votre financement')}</h2>
      <p>${esc(F ? F.mot : (bail
        ? 'Un ordre de grandeur de vos loyers : le contrat réel dépend aussi de l’option d’achat en fin de location.'
        : 'Calculé au taux indicatif du marché. Mickael Rigaud affinera avec vous selon la banque retenue.'))}</p>
      ${sansApport ? '' : `<p class="rg-quotite">${apportMot}</p>`}</div>
    </div>
    <div class="rg-chiffres">${cartes}</div>
    <p class="rg-note pro-sur">${esc(libelle(TYPES_PRO, d.type))} · sur ${ans(choisi.annees)} · taux de ${esc(tauxFr(s.taux))} hors assurance.</p>
    ${dureesHtml(s, choisi)}
    ${planHtml(s.plan)}
    <div class="pro-garantie"><b>Garantie habituellement demandée</b><span>${esc(s.garantie.charAt(0).toUpperCase() + s.garantie.slice(1))}.</span></div>
    ${suiteHtml()}
    ${modifierHtml()}
    <div>
      ${BAREME.PROPRE_A_L_AGENCE ? '' : `<div class="rg-note"><b>Taux indicatifs de marché, non contractuels.</b> Le taux obtenu dépend de la banque, de votre activité et de vos bilans.</div>`}
      <div class="rg-note">Simulation au ${esc(BAREME.DATE)}, hors assurance emprunteur, frais de dossier inclus.
      Estimation non contractuelle : elle ne constitue ni une offre de prêt ni un accord de financement.
      Un crédit vous engage et doit être remboursé : vérifiez vos capacités de remboursement avant de vous engager.</div>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* L'envoi au CRM                                                      */
/* ------------------------------------------------------------------ */
const CRM = 'https://qnidmkufauzguultdmky.supabase.co/functions/v1/simulateur-courtage';
let envoye = false;
let derniereEmpreinte = null;
/* La durée choisie n'entre pas dans l'empreinte : cliquer une autre carte
   de durée ne doit pas ouvrir un nouveau dossier à chaque clic. */
const empreinte = () => JSON.stringify(Object.keys(R).filter((k) => !k.startsWith('__')).sort().map((k) => [k, R[k]]));

/* Le message de l'agence : de quoi il s'agit, qui appelle, ce qu'il faut
   retenir — dans cet ordre. Tables et styles en ligne, pas d'aplat sur
   un bouton : mêmes règles que le récapitulatif du regroupement. */
function recapHtml(s, choisi, couleur) {
  const qui = [R.prenom, R.nom].filter(Boolean).join(' ').trim() || 'Sans nom';
  const ton = { vert: '#1B8A4B', orange: '#C77A08' }[couleur] || '#0A6F86';
  const tel = String(R.telephone || '').replace(/[^0-9+]/g, '');
  const ligne = (k, v, gras) => (v ? `<tr>
    <td style="padding:6px 14px 6px 0;color:#4A6579;font-size:13.5px;white-space:nowrap">${esc(k)}</td>
    <td style="padding:6px 0;color:#15384E;font-size:14px${gras ? ';font-weight:700' : ''}">${v}</td></tr>` : '');
  const bloc = (titre, corps) => `<div style="font-size:11.5px;letter-spacing:.09em;text-transform:uppercase;color:#8CA2B3;font-weight:700;margin:20px 0 6px">${titre}</div>
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%">${corps}</table>`;
  const p = s && s.plan;

  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;max-width:640px;margin:0 auto">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${ton};border-radius:14px 14px 0 0">
    <tr><td style="padding:16px 20px">
      <div style="font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.82);font-weight:700">Simulateur &mdash; Financement professionnel</div>
      <div style="font-size:21px;font-weight:700;color:#FFFFFF;margin-top:3px">${esc(qui)}${R.societe ? ' &middot; ' + esc(R.societe) : ''}</div>
      <div style="font-size:13.5px;color:rgba(255,255,255,.92);margin-top:2px">${esc(libelle(TYPES_PRO, R.type))}${couleur ? ' &middot; ' + (couleur === 'vert' ? 'apport suffisant' : 'apport à renforcer') : ''}</div>
    </td></tr>
  </table>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFFCF6;border:1px solid #EADFCE;border-top:0;border-radius:0 0 14px 14px">
    <tr><td style="padding:18px 20px">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
        ${ligne('Téléphone', tel ? `<a href="tel:${esc(tel)}" style="color:#F4801C;text-decoration:none;font-weight:700;font-size:16px">${esc(R.telephone)}</a>` : '')}
        ${ligne('E-mail', R.email ? `<a href="mailto:${esc(R.email)}" style="color:#0A6F86;text-decoration:none">${esc(R.email)}</a>` : '')}
        ${ligne('Société', esc(R.societe || ''))}
        ${ligne('SIRET', R.siret ? `<a href="https://annuaire-entreprises.data.gouv.fr/etablissement/${esc(R.siret)}" style="color:#0A6F86;text-decoration:none">${esc(siretLisible(R.siret))}</a> <span style="color:#8CA2B3">(fiche officielle)</span>` : (R.statut === 'creation' ? '<span style="color:#8CA2B3">pas encore immatriculée</span>' : ''))}
        ${ligne('Entreprise', esc(libelle(STATUTS, R.statut)))}
        ${ligne('Secteur', esc(libelle(SECTEURS, R.secteur)))}
      </table>
      ${p ? bloc('Son projet', [
        ligne('Prix', esc(eur(Number(R.montant) || 0)), true),
        ligne('Frais annexes', p.besoin > (Number(R.montant) || 0) ? esc(eur(p.besoin - (Number(R.montant) || 0))) + (R.fraisSaisi ? '' : ' <span style="color:#8CA2B3">(estimés)</span>') : ''),
        ligne('Apport', esc(eur(p.fondsPropres)) + (p.apportAttendu ? ' <span style="color:#8CA2B3">(attendu ' + esc(eur(p.apportAttendu)) + ')</span>' : '')),
        ligne('Montant du prêt', esc(eur(p.capital)) + ' <span style="color:#8CA2B3">(dont ' + esc(eur(p.fraisDossier)) + ' de frais de dossier)</span>', true),
      ].join('')) : ''}
      ${choisi ? bloc('Ce que donnerait le prêt', [
        ligne('Durée retenue', ans(choisi.annees), true),
        ligne('Mensualité', esc(eur(choisi.mensualite)), true),
        ligne('Coût du crédit', esc(eur(choisi.coutCredit))),
        ligne('Autres durées', s.scenarios.filter((x) => x.annees !== choisi.annees)
          .map((x) => ans(x.annees) + ' : ' + esc(eur(x.mensualite)) + '/mois').join(' &middot; ')),
      ].join('')) : `<div style="margin-top:16px;padding:12px 14px;border:1px solid #F3C3B5;background:#FDF1EE;border-radius:10px;font-size:13.5px;color:#C0472B"><b>Aucun montant calculé</b> &mdash; le barème n’est pas renseigné.</div>`}
      <div style="margin-top:16px;font-size:12px;color:#8CA2B3;line-height:1.5">${s ? 'Taux de ' + esc(tauxFr(s.taux)) + (BAREME.PROPRE_A_L_AGENCE ? '' : ' (indicatif de marché)') + ' au ' + esc(BAREME.DATE) + ', hors assurance.' : ''}</div>
    </td></tr>
  </table>
</div>`;
}

function envoyerAuCrm(s, choisi, couleur) {
  if (!R.consent) return;
  if (!R.email && !R.telephone) return;
  const e = empreinte();
  if (e === derniereEmpreinte) return;
  const miseAJour = envoye;
  derniereEmpreinte = e;
  envoye = true;

  const recap = (miseAJour
    ? '<p style="font-family:Arial,sans-serif;font-size:14px;color:#C77A08;font-weight:700;margin:0 0 12px">Mise à jour : le client a corrigé ses réponses après avoir vu son résultat. Cette version remplace la précédente.</p>'
    : '') + recapHtml(s, choisi, couleur);
  const qui = [R.prenom, R.nom].filter(Boolean).join(' ') || R.email || R.telephone;
  const p = s && s.plan;

  /* ⚠ DES CLÉS QUE LE CRM SAIT DÉJÀ LIRE (`fn_fields_whitelist` écarte en
     silence toutes les autres). Le statut, le secteur et la société n'ont
     pas de ligne dans la fiche : ils voyagent dans le récapitulatif, qui
     est enregistré avec le dossier et part dans le mail de l'agence. */
  const reponses = {
    projet: libelle(TYPES_PRO, R.type),
    budget: eur(Number(R.montant) || 0),
    apport: p ? eur(p.fondsPropres) : '',
    duree_souhaitee: choisi ? ans(choisi.annees) : '',
  };

  fetch(CRM, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      prenom: R.prenom || '',
      nom_famille: R.nom || '',
      email: R.email || '',
      telephone: R.telephone || '',
      /* Les valeurs du schéma du CRM pour un dossier pro — les mêmes que
         pose la prise de rendez-vous (`rdv-courtage`). */
      type_financement: 'Crédit professionnel',
      objectif: 'Professionnel',
      reponses,
      feu: couleur || '',
      verdict: couleur ? FEUX[couleur].titre : '',
      mensualite: choisi ? String(choisi.mensualite) : '',
      emprunt: p ? String(p.capital) : '',
      message: recap,
      subject: `Financement pro${miseAJour ? ' (mise à jour)' : ''} — ${qui}${R.societe ? ' (' + R.societe + ')' : ''}`,
      html: recap,
      consent: R.consent === true,
      consent_text: 'J’accepte que mes réponses soient utilisées pour étudier mon projet et me recontacter. Elles ne sont ni vendues ni cédées.',
      source_url: location.href,
      /* Rattache l'étude au dossier du rendez-vous (voir en tête). */
      prepa: PREPA_URL || R.__rdv === true,
    }),
  }).catch(() => { /* pas de nouvel essai : la requête a pu passer, un doublon serait pire */ });
}

/* ------------------------------------------------------------------ */
/* L'arrivée des chiffres                                              */
/* ------------------------------------------------------------------ */
/* Les montants montent jusqu'à leur valeur — sauf pour qui a demandé à
   son appareil de limiter les animations. Puis on vérifie qu'aucun ne
   dépasse de sa carte, une fois la police posée. */
function ajusterChiffres() {
  document.querySelectorAll('#stage .rg-chiffre').forEach((carte) => {
    const v = carte.querySelector('.rg-val');
    if (!v) return;
    v.style.fontSize = '';
    const cs = getComputedStyle(carte);
    const place = carte.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    let taille = parseFloat(getComputedStyle(v).fontSize);
    let garde = 24;
    while (v.scrollWidth > place + 0.5 && taille > 14 && garde-- > 0) { taille -= 1; v.style.fontSize = taille + 'px'; }
  });
}
let minuteur = null;
window.addEventListener('resize', () => { clearTimeout(minuteur); minuteur = setTimeout(ajusterChiffres, 120); });

function animerResultat() {
  const doux = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fin = () => { ajusterChiffres(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajusterChiffres); };
  if (doux) { fin(); return; }
  document.querySelectorAll('#stage .rg-val').forEach((el) => {
    const texte = el.textContent;
    const m = texte.match(/^(\D*?)(\d[\d   ,.]*\d|\d)(\D*)$/);
    if (!m) return;
    const cible = parseFloat(m[2].replace(/[  \s.]/g, '').replace(',', '.'));
    if (!isFinite(cible) || cible === 0) return;
    const depart = performance.now();
    const tic = (t) => {
      const k = Math.min(1, (t - depart) / 700);
      el.textContent = m[1] + milliers(cible * (1 - Math.pow(1 - k, 3)), { maximumFractionDigits: 0 }) + m[3];
      if (k < 1) requestAnimationFrame(tic); else el.textContent = texte;
    };
    requestAnimationFrame(tic);
  });
  /* Minuterie de secours : en rendu suspendu (onglet en arrière-plan),
     requestAnimationFrame ne tourne pas et le chiffre resterait figé. */
  setTimeout(() => {
    document.querySelectorAll('#stage .rg-val').forEach((el) => { if (el.dataset.final) el.textContent = el.dataset.final; });
    fin();
  }, 950);
}

/* ------------------------------------------------------------------ */
/* Le moteur d'affichage                                               */
/* ------------------------------------------------------------------ */
function peindre() {
  const liste = visibles();
  pas = Math.max(0, Math.min(pas, liste.length - 1));
  const q = liste[pas];

  $('#sec').textContent = q.sec || '';
  $('#sec').style.display = q.sec ? '' : 'none';   // pas de pastille vide sur le résultat
  $('#cnt').textContent = q.type === 'resultat' ? '' : `${pas + 1} / ${liste.length - 1}`;
  $('#bar').style.width = Math.round(pas * 100 / (liste.length - 1)) + '%';
  $('#back').style.display = pas > 0 ? '' : 'none';
  if (q.type === 'resultat') R.__correction = false;

  const corps = q.type === 'choice' ? ecranChoice(q)
    : q.type === 'montant' ? ecranMontant(q)
    : q.type === 'frais' ? ecranFrais()
    : q.type === 'apport' ? ecranApport()
    : q.type === 'identite' ? ecranIdentite()
    : ecranResultat();

  const intitule = val(q.q);
  const hint = val(q.hint);
  $('#stage').innerHTML = rappelRdvHtml() + (R.__correction && q.type !== 'resultat'
      ? '<button type="button" class="rg-vers-resultat" data-vers-resultat="1">Revoir mon résultat &rarr;</button>' : '')
    + (intitule ? `<h2>${esc(intitule)}</h2>` : '')
    + (hint ? `<div class="hint">${esc(hint)}</div>` : '')
    + `<div class="pro-erreur" id="erreur" role="alert"></div>`
    + corps;

  $('#nav').style.display = (q.type === 'choice' || q.type === 'resultat') ? 'none' : '';
  $('#next').textContent = q.type === 'identite' ? 'Voir ma simulation' : 'Continuer';

  dessinerRail();
  if (q.type === 'resultat') {
    document.querySelectorAll('#stage .rg-val').forEach((el) => { el.dataset.final = el.textContent; });
    animerResultat();
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* Ce qui manque pour avancer, dit en clair. Un « Continuer » qui ne fait
   rien sans expliquer pourquoi est le pire des boutons. */
function manque(q) {
  if (q.type === 'montant' && !(Number(R.montant) > 0)) return 'Indiquez le prix du projet pour continuer.';
  if (q.type === 'apport' && R.apport == null) return 'Indiquez votre apport, ou choisissez « Aucun ».';
  if (q.type === 'apport' && Number(R.apport) > Number(R.montant) + (Number(R.frais) || 0)) return 'L’apport dépasse le besoin total : vérifiez le montant.';
  if (q.type === 'identite' && !R.__rdv) {
    if (!String(R.prenom || '').trim()) return 'Indiquez votre prénom.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(R.email || '').trim())) return 'Indiquez une adresse e-mail valide.';
    if (String(R.telephone || '').replace(/\D/g, '').length < 9) return 'Indiquez un numéro de téléphone.';
    if (!R.consent) return 'Cochez la case d’accord pour recevoir votre simulation.';
  }
  if (q.type === 'identite') {
    if (!String(R.societe || '').trim()) return 'Indiquez le nom de votre société.';
    const siret = String(R.siret || '');
    if (R.statut !== 'creation' && !siret) return 'Indiquez le SIRET de votre société.';
    if (siret && siret.length !== 14) return 'Le SIRET compte 14 chiffres.';
  }
  return '';
}

function avancer() {
  const liste = visibles();
  const q = liste[pas];
  const m = manque(q);
  if (m) { const el = $('#erreur'); el.textContent = m; el.classList.add('on'); return; }
  if (pas < liste.length - 1) { pas++; peindre(); }
}

/* ------------------------------------------------------------------ */
/* Les gestes                                                          */
/* ------------------------------------------------------------------ */
$('#stage').addEventListener('click', (e) => {
  const q = visibles()[pas];

  const dur = e.target.closest('[data-duree]');
  if (dur) {
    R.__duree = Number(dur.getAttribute('data-duree'));
    const y = window.scrollY;
    peindre();
    requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
    return;
  }
  const mod = e.target.closest('[data-modifier]');
  if (mod) { R.__correction = true; pas = Number(mod.getAttribute('data-modifier')); peindre(); return; }
  if (e.target.closest('[data-vers-resultat]')) { pas = visibles().length - 1; peindre(); return; }

  const opt = e.target.closest('.opt');
  if (opt) {
    const avant = R[q.key];
    R[q.key] = opt.getAttribute('data-v');
    /* Changer de type change l'échelle des montants et l'existence des
       frais : on repart d'un prix vide plutôt que de garder 750 000 €
       pour une machine. */
    if (q.key === 'type' && avant && avant !== R.type) {
      delete R.montant; delete R.apport; delete R.frais; delete R.fraisSaisi;
    }
    peindre();
    pas++;
    peindre();
    return;
  }

  const sugg = e.target.closest('[data-sugg]');
  if (sugg) {
    const cle = sugg.getAttribute('data-sugg');
    const v = Number(sugg.getAttribute('data-v'));
    R[cle] = v;
    if (cle === 'frais') R.fraisSaisi = true;
    const champ = document.getElementById('f-' + cle);
    if (champ) champ.value = separerMilliers(String(v));
    document.querySelectorAll(`#stage [data-sugg="${cle}"]`).forEach((b) =>
      b.classList.toggle('sel', Number(b.getAttribute('data-v')) === v));
    $('#erreur').classList.remove('on');
  }
});

$('#stage').addEventListener('input', (e) => {
  const el = e.target;
  const cle = el.getAttribute('data-euros');
  if (cle) {
    formaterMontant(el);
    const n = nombre(el.value);
    R[cle] = n;
    if (cle === 'frais') {
      R.fraisSaisi = true;
      const b = el.closest('.field').querySelector('.rg-calcule');
      if (b) b.remove();
    }
    document.querySelectorAll(`#stage [data-sugg="${cle}"]`).forEach((b) =>
      b.classList.toggle('sel', Number(b.getAttribute('data-v')) === n));
    $('#erreur').classList.remove('on');
    return;
  }
  if (el.hasAttribute('data-siret')) {
    R.siret = el.value.replace(/\D/g, '').slice(0, 14);
    el.value = siretLisible(R.siret);
    $('#erreur').classList.remove('on');
    return;
  }
  const id = el.getAttribute('data-id');
  if (id) { R[id] = el.value; $('#erreur').classList.remove('on'); return; }
  if (el.id === 'rgpd') R.consent = el.checked;
});
$('#stage').addEventListener('change', (e) => { if (e.target.id === 'rgpd') R.consent = e.target.checked; });

/* Entrée dans un champ vaut « Continuer ». */
$('#stage').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('input.in')) { e.preventDefault(); avancer(); }
});

$('#next').addEventListener('click', avancer);
$('#back').addEventListener('click', () => { if (pas > 0) { pas--; peindre(); } });

/* Une poignée de mise au point, sur le poste de travail seulement : sur le
   site publié, elle permettrait d'afficher un résultat aux couleurs de
   l'agence avec des réponses fabriquées. */
if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  window.__lrc = {
    R, BAREME, peindre,
    allerA: (id) => { pas = visibles().findIndex((q) => q.id === id); peindre(); },
    repondre: (obj) => { Object.assign(R, obj); peindre(); },
  };
}

peindre();
