// Historique des connexions d'un élève : ouvertures, fermetures, sorties de l'application, fermetures forcées,
// coupures réseau, examens. Écrit par le PC de l'élève dans le dossier de sa classe :
//   Classes/<classe>/historique/<élève>.json   (chiffré sur Nuage : lisible seulement par l'élève et ses enseignants)
// Sans dossier partagé accessible, les événements attendent sur le PC (historique-en-attente.json) et partent ensuite.
// Contrairement au « journal de la séance » (suivi en direct, réseau du lycée, mémoire du PC du professeur), cet
// historique est conservé et fonctionne aussi avec Nuage, à la maison ou en 4G.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ID = /^[a-z0-9-]{1,60}$/;
const TYPES = ['connexion', 'fermeture', 'sortie', 'fermeture-forcee', 'fermeture-urgence', 'reseau', 'examen-leve', 'examen-local', 'deconnexion-prof', 'veille'];
const MAX = 3000; // événements gardés par élève (plusieurs mois)

function lireJson(f, defaut) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return defaut; } }
function ecrireJson(f, v) { fs.mkdirSync(path.dirname(f), { recursive: true }); const t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, JSON.stringify(v)); fs.renameSync(t, f); }

// dossierClasse(classeId) → chemin du dossier de la classe dans le dossier partagé (ou null)
function creerHistorique({ dossierDonnees, dossierClasse, poste = () => ({}) }) {
  const fichierAttente = () => path.join(dossierDonnees(), 'historique-en-attente.json');
  const fichierClasse = (classeId, eleveId) => { const d = dossierClasse(classeId); return d ? path.join(d, 'historique', eleveId + '.json') : null; };

  // ajoute les événements en attente au fichier de la classe (les doublons sont ignorés)
  function vider() {
    const attente = lireJson(fichierAttente(), []);
    if (!attente.length) return 0;
    const restants = [];
    const parFichier = new Map();
    for (const ev of attente) {
      const f = fichierClasse(ev.classeId, ev.eleveId);
      if (!f || !fs.existsSync(path.dirname(path.dirname(f)))) { restants.push(ev); continue; } // classe inaccessible : on garde
      if (!parFichier.has(f)) parFichier.set(f, []);
      parFichier.get(f).push(ev);
    }
    for (const [f, evs] of parFichier) {
      try {
        const h = lireJson(f, { evenements: [] });
        const vus = new Set((h.evenements || []).map((e) => e.id));
        h.evenements = [...(h.evenements || []), ...evs.filter((e) => !vus.has(e.id)).map(({ classeId, eleveId, ...e }) => e)]
          .sort((a, b) => String(a.a).localeCompare(String(b.a))).slice(-MAX);
        h.maj = new Date().toISOString();
        ecrireJson(f, h);
      } catch { restants.push(...evs); }
    }
    fs.writeFileSync(fichierAttente(), JSON.stringify(restants.slice(-2000)));
    return attente.length - restants.length;
  }

  // noter(eleve, { type, a, dureeMs, examen, detail })
  function noter(eleve, ev) {
    if (!eleve || !ID.test(eleve.classeId || '') || !ID.test(eleve.eleveId || '') || !TYPES.includes(ev.type)) return;
    const p = poste();
    const e = {
      id: crypto.randomBytes(6).toString('hex'), type: ev.type, a: ev.a && !Number.isNaN(Date.parse(ev.a)) ? new Date(ev.a).toISOString() : new Date().toISOString(),
      ...(ev.dureeMs ? { dureeMs: Math.max(0, Math.round(Number(ev.dureeMs) || 0)) } : {}), ...(ev.examen ? { examen: true } : {}),
      ...(ev.detail ? { detail: String(ev.detail).slice(0, 120) } : {}), ...(p.nom ? { poste: String(p.nom).slice(0, 60) } : {}),
      classeId: eleve.classeId, eleveId: eleve.eleveId,
    };
    const attente = lireJson(fichierAttente(), []);
    attente.push(e);
    fs.mkdirSync(dossierDonnees(), { recursive: true });
    fs.writeFileSync(fichierAttente(), JSON.stringify(attente.slice(-2000)));
    try { vider(); } catch { /* dossier momentanément indisponible : nouvel essai plus tard */ }
  }

  // Enseignant : l'historique d'un ou de tous les élèves d'une classe
  function lire(classeId, eleveIds) {
    const d = dossierClasse(classeId); if (!d) return {};
    const r = {};
    for (const id of eleveIds) {
      if (!ID.test(id)) continue;
      const h = lireJson(path.join(d, 'historique', id + '.json'), null);
      if (h && Array.isArray(h.evenements)) r[id] = h.evenements.filter((e) => e && TYPES.includes(e.type));
    }
    return r;
  }
  return { noter, vider, lire, TYPES };
}

module.exports = { creerHistorique, TYPES_HISTORIQUE: TYPES };
