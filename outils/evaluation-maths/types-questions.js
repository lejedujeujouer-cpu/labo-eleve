// Petits exercices (côté élève) : vrai/faux, réponse courte, texte à trous, relier, remettre dans l'ordre,
// trier dans des colonnes, plusieurs nombres, expression. Utilisé par l'entraînement et par les évaluations.
//   html(x, rep)                       → le contenu de la question (rep : réponse déjà donnée, ou undefined)
//   brancher(racine, x, rep, changer)   → rend la question interactive ; changer(nouvelleReponse) à chaque modification
//   repondu(x, rep) / complet(x, rep)   → au moins un élément / tous les éléments répondus
//   corriger(racine, x, detail)         → marque chaque élément juste ou faux et fige la question
// Format des réponses : vf ['v','f',…] · court 'texte' · trous ['mot',…] · relier [indice de droite pour chaque gauche]
//   ordre [indices des éléments, dans l'ordre choisi] · trier [indice de colonne pour chaque élément] · multi ['12',…] · expression 'texte'
(function () {
  const TYPES = ['vf', 'court', 'trous', 'relier', 'ordre', 'trier', 'multi', 'expression'];
  const ech = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tm = (t) => (window.Equations && window.Equations.texteAvecMaths ? window.Equations.texteAvecMaths(t) : ech(t));
  const maths = (t) => { try { return window.Equations && String(t || '').trim() ? window.Equations.rendre(String(t)) : ech(t); } catch { return ech(t); } };
  const COULEURS = ['#7c3aed', '#0891b2', '#d97706', '#db2777', '#059669', '#2563eb', '#dc2626', '#65a30d'];
  const liste = (rep, n) => Array.from({ length: n }, (_v, i) => (Array.isArray(rep) && rep[i] !== undefined && rep[i] !== null ? String(rep[i]) : ''));
  const nbElements = (x) => ({ vf: x.affirmations?.length, trous: x.segments?.filter((s) => s === null).length, relier: x.gauche?.length, ordre: x.elements?.length, trier: x.elements?.length, multi: x.champs?.length }[x.type] || 1);
  const gere = (type) => TYPES.includes(type);

  function repondu(x, rep) {
    if (rep === 'jsp') return true;
    if (x.type === 'court' || x.type === 'expression') return typeof rep === 'string' && rep.trim() !== '';
    return Array.isArray(rep) && rep.some((v) => String(v ?? '').trim() !== '');
  }
  function complet(x, rep) {
    if (x.type === 'court' || x.type === 'expression') return repondu(x, rep);
    if (x.type === 'ordre') return Array.isArray(rep) && rep.length === x.elements.length;
    return Array.isArray(rep) && liste(rep, nbElements(x)).every((v) => v.trim() !== '');
  }
  const aide = {
    vf: 'Pour chaque affirmation, choisis Vrai ou Faux.',
    court: 'Écris ta réponse (un mot ou quelques mots).',
    trous: 'Complète chaque trou.',
    relier: 'Clique sur un élément de gauche, puis sur l’élément de droite qui va avec. Clique de nouveau pour défaire.',
    ordre: 'Remets dans l’ordre : glisse les éléments, ou utilise les flèches ▲ ▼.',
    trier: 'Clique sur une étiquette, puis sur la colonne où elle va (ou fais-la glisser).',
    multi: 'Donne chaque réponse (avec une virgule si besoin).',
    expression: 'Écris l’expression (ex. 2 + 3n). Le signe × peut être omis : 3n = 3 × n.',
  };

  function html(x, rep) {
    const n = nbElements(x);
    if (x.type === 'vf') {
      const r = liste(rep, n);
      return `<div class="tq tq-vf">${x.affirmations.map((a, i) => `<div class="tq-vf-ligne" data-el="${i}"><span class="tq-vf-texte">${tm(a)}</span>
        <span class="tq-vf-choix"><button type="button" class="tq-btn ${r[i] === 'v' ? 'choisi' : ''}" data-vf="v">Vrai</button><button type="button" class="tq-btn ${r[i] === 'f' ? 'choisi' : ''}" data-vf="f">Faux</button></span></div>`).join('')}</div><p class="aide">${aide.vf}</p>`;
    }
    if (x.type === 'court') return `<div class="tq tq-court"><input class="tq-champ" data-el="0" type="text" autocomplete="off" spellcheck="false" value="${ech(typeof rep === 'string' && rep !== 'jsp' ? rep : '')}" placeholder="Ta réponse"></div><p class="aide">${aide.court}</p>`;
    if (x.type === 'trous') {
      const r = liste(rep, n); let k = -1;
      return `<div class="tq tq-trous">${x.segments.map((s) => { if (s !== null) return `<span>${tm(s)}</span>`; k++;
        return x.options ? `<select class="tq-trou" data-el="${k}"><option value="">…</option>${x.options.map((o) => `<option ${r[k] === o ? 'selected' : ''}>${ech(o)}</option>`).join('')}</select>`
          : `<input class="tq-trou" data-el="${k}" type="text" autocomplete="off" spellcheck="false" size="${Math.max(6, Math.min(18, (r[k] || '').length + 2))}" value="${ech(r[k])}">`; }).join('')}</div><p class="aide">${aide.trous}</p>`;
    }
    if (x.type === 'relier') return `<div class="tq tq-relier"><svg class="tq-liens" aria-hidden="true"></svg>
        <div class="tq-col">${x.gauche.map((g, i) => `<button type="button" class="tq-item tq-g" data-g="${i}"><span class="tq-pastille"></span><span>${tm(g)}</span></button>`).join('')}</div>
        <div class="tq-col">${x.droite.map((d, j) => `<button type="button" class="tq-item tq-d" data-d="${j}"><span class="tq-pastille"></span><span>${tm(d)}</span></button>`).join('')}</div></div><p class="aide">${aide.relier}</p>`;
    if (x.type === 'ordre') {
      const ordre = Array.isArray(rep) && rep.length === x.elements.length ? rep.map(Number) : x.elements.map((_e, i) => i);
      return `<ol class="tq tq-ordre">${ordre.map((i, pos) => `<li class="tq-item" draggable="true" data-pos="${pos}" data-e="${i}"><span class="tq-rang">${pos + 1}</span><span class="tq-ordre-texte">${tm(x.elements[i])}</span>
        <span class="tq-fleches"><button type="button" class="tq-btn petit" data-monter="${pos}" ${pos ? '' : 'disabled'} aria-label="Monter">▲</button><button type="button" class="tq-btn petit" data-descendre="${pos}" ${pos < ordre.length - 1 ? '' : 'disabled'} aria-label="Descendre">▼</button></span></li>`).join('')}</ol><p class="aide">${aide.ordre}</p>`;
    }
    if (x.type === 'trier') {
      const r = liste(rep, n);
      const puce = (e) => `<button type="button" class="tq-puce" draggable="true" data-e="${e}">${tm(x.elements[e])}</button>`;
      return `<div class="tq tq-trier"><div class="tq-reserve" data-c="">${x.elements.map((_e, i) => i).filter((i) => r[i] === '').map(puce).join('') || '<span class="tq-vide">Tout est rangé ✔</span>'}</div>
        <div class="tq-colonnes" style="--n:${x.categories.length}">${x.categories.map((c, k) => `<div class="tq-colonne" data-c="${k}"><div class="tq-colonne-titre">${tm(c)}</div><div class="tq-colonne-corps">${x.elements.map((_e, i) => i).filter((i) => r[i] === String(k)).map(puce).join('')}</div></div>`).join('')}</div></div><p class="aide">${aide.trier}</p>`;
    }
    if (x.type === 'multi') {
      const r = liste(rep, n);
      return `<div class="tq tq-multi">${x.champs.map((c, i) => `<label class="tq-multi-ligne"><span class="tq-etiquette">${tm(c.etiquette || `Réponse ${i + 1}`)}</span><input class="tq-champ" data-el="${i}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${ech(r[i])}" placeholder="ex. 12,5">${c.unite ? `<b>${ech(c.unite)}</b>` : ''}</label>`).join('')}</div><p class="aide">${aide.multi}</p>`;
    }
    if (x.type === 'expression') return `<div class="tq tq-expression"><label class="tq-multi-ligne">${x.etiquette ? `<span class="tq-etiquette">${tm(x.etiquette)}</span>` : ''}<input class="tq-champ champ-maths" data-el="0" type="text" autocomplete="off" spellcheck="false" value="${ech(typeof rep === 'string' && rep !== 'jsp' ? rep : '')}" placeholder="ex. 2 + 3${ech(x.lettre || 'x')}"></label><div class="apercu-maths tq-apercu"></div></div><p class="aide">${aide.expression}</p>`;
    return '';
  }

  // Rend la question interactive. Les clics modifient la page sur place (pas de nouvel affichage : les champs gardent le curseur).
  function brancher(racine, x, rep0, changer) {
    const n = nbElements(x);
    let rep = rep0 === 'jsp' ? undefined : rep0;
    const envoyer = (v) => { rep = v; changer(v); };
    const fige = () => racine.querySelector('.tq')?.classList.contains('fige');
    if (x.type === 'vf') racine.querySelectorAll('.tq-vf-ligne').forEach((l) => l.querySelectorAll('[data-vf]').forEach((b) => b.addEventListener('click', () => {
      if (fige()) return;
      const r = liste(rep, n); r[+l.dataset.el] = b.dataset.vf;
      l.querySelectorAll('[data-vf]').forEach((y) => y.classList.toggle('choisi', y === b));
      envoyer(r);
    })));
    if (x.type === 'court' || x.type === 'expression') {
      const c = racine.querySelector('.tq-champ'), ap = racine.querySelector('.tq-apercu');
      const apercu = () => { if (ap) ap.innerHTML = /[\/^√]/.test(c.value) ? maths(c.value) : ''; };
      apercu();
      c.addEventListener('input', () => { apercu(); envoyer(c.value); });
    }
    if (x.type === 'trous' || x.type === 'multi') racine.querySelectorAll('[data-el]').forEach((c) => c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input', () => {
      const r = liste(rep, n); r[+c.dataset.el] = c.value;
      if (c.tagName === 'INPUT' && x.type === 'trous') c.size = Math.max(6, Math.min(18, c.value.length + 2));
      envoyer(r);
    }));
    if (x.type === 'relier') {
      const zone = racine.querySelector('.tq-relier'), svg = zone.querySelector('.tq-liens');
      let choisi = null;
      const dessiner = () => {
        const r = liste(rep, n), z = zone.getBoundingClientRect();
        zone.querySelectorAll('.tq-g, .tq-d').forEach((b) => { b.classList.remove('relie', 'choisi'); b.style.removeProperty('--c'); });
        let traits = '';
        r.forEach((d, i) => {
          if (d === '') return;
          const g = zone.querySelector(`[data-g="${i}"]`), dr = zone.querySelector(`[data-d="${d}"]`); if (!g || !dr) return;
          const coul = COULEURS[i % COULEURS.length];
          for (const b of [g, dr]) { b.classList.add('relie'); b.style.setProperty('--c', coul); }
          const a = g.getBoundingClientRect(), b = dr.getBoundingClientRect();
          traits += `<line x1="${a.right - z.left}" y1="${a.top + a.height / 2 - z.top}" x2="${b.left - z.left}" y2="${b.top + b.height / 2 - z.top}" stroke="${coul}" stroke-width="3" stroke-linecap="round"/>`;
        });
        if (choisi !== null) zone.querySelector(`[data-g="${choisi}"]`)?.classList.add('choisi');
        svg.setAttribute('viewBox', `0 0 ${z.width} ${z.height}`); svg.innerHTML = traits;
      };
      zone.querySelectorAll('.tq-g').forEach((b) => b.addEventListener('click', () => {
        if (fige()) return;
        const i = +b.dataset.g, r = liste(rep, n);
        if (r[i] !== '') { r[i] = ''; choisi = i; envoyer(r); } else choisi = choisi === i ? null : i;
        dessiner();
      }));
      zone.querySelectorAll('.tq-d').forEach((b) => b.addEventListener('click', () => {
        if (fige()) return;
        const j = b.dataset.d, r = liste(rep, n);
        const deja = r.indexOf(j);
        if (choisi === null) { if (deja >= 0) { r[deja] = ''; choisi = deja; envoyer(r); dessiner(); } return; }
        if (deja >= 0) r[deja] = '';
        r[choisi] = j; choisi = null; envoyer(r); dessiner();
      }));
      requestAnimationFrame(dessiner);
      new ResizeObserver(() => dessiner()).observe(zone);
      x._redessiner = dessiner;
    }
    if (x.type === 'ordre') {
      const ol = racine.querySelector('.tq-ordre');
      const ordreActuel = () => [...ol.querySelectorAll('[data-e]')].map((li) => li.dataset.e);
      const remettre = (ordre) => { ol.outerHTML = html(x, ordre).replace(/<p class="aide">.*<\/p>$/s, ''); brancher(racine, x, ordre, changer); };
      const deplacer = (de, vers) => { const o = ordreActuel(); const [e] = o.splice(de, 1); o.splice(vers, 0, e); envoyer(o); remettre(o); };
      ol.querySelectorAll('[data-monter]').forEach((b) => b.addEventListener('click', () => { if (!fige()) deplacer(+b.dataset.monter, +b.dataset.monter - 1); }));
      ol.querySelectorAll('[data-descendre]').forEach((b) => b.addEventListener('click', () => { if (!fige()) deplacer(+b.dataset.descendre, +b.dataset.descendre + 1); }));
      let tire = null;
      ol.querySelectorAll('li').forEach((li) => {
        li.addEventListener('dragstart', (e) => { if (fige()) { e.preventDefault(); return; } tire = +li.dataset.pos; li.classList.add('tire'); e.dataTransfer.effectAllowed = 'move'; });
        li.addEventListener('dragend', () => li.classList.remove('tire'));
        li.addEventListener('dragover', (e) => { e.preventDefault(); li.classList.add('survol'); });
        li.addEventListener('dragleave', () => li.classList.remove('survol'));
        li.addEventListener('drop', (e) => { e.preventDefault(); if (tire !== null && tire !== +li.dataset.pos) deplacer(tire, +li.dataset.pos); tire = null; });
      });
    }
    if (x.type === 'trier') {
      const zone = racine.querySelector('.tq-trier');
      let choisi = null;
      const placer = (e, c) => { const r = liste(rep, n); r[e] = c; envoyer(r); const z = document.createElement('div'); z.innerHTML = html(x, r); zone.replaceWith(z.firstElementChild); brancher(racine, x, r, changer); };
      zone.querySelectorAll('.tq-puce').forEach((p) => {
        p.addEventListener('click', (ev) => { ev.stopPropagation(); if (fige()) return; zone.querySelectorAll('.tq-puce').forEach((y) => y.classList.toggle('choisi', y === p && choisi !== +p.dataset.e)); choisi = choisi === +p.dataset.e ? null : +p.dataset.e; });
        p.addEventListener('dragstart', (ev) => { if (fige()) { ev.preventDefault(); return; } ev.dataTransfer.setData('text/plain', p.dataset.e); });
      });
      zone.querySelectorAll('[data-c]').forEach((c) => {
        c.addEventListener('click', () => { if (choisi !== null && !fige()) placer(choisi, c.dataset.c); });
        c.addEventListener('dragover', (ev) => { ev.preventDefault(); c.classList.add('survol'); });
        c.addEventListener('dragleave', () => c.classList.remove('survol'));
        c.addEventListener('drop', (ev) => { ev.preventDefault(); c.classList.remove('survol'); const e = ev.dataTransfer.getData('text/plain'); if (e !== '' && !fige()) placer(+e, c.dataset.c); });
      });
    }
  }

  // Après la correction : chaque élément en vert ou en rouge, et la question ne bouge plus.
  function corriger(racine, x, detail) {
    const t = racine.querySelector('.tq'); if (!t) return;
    t.classList.add('fige');
    const marquer = (el, ok) => el && el.classList.add(ok ? 'tq-juste' : 'tq-faux');
    const d = Array.isArray(detail) ? detail : [];
    if (x.type === 'vf') racine.querySelectorAll('.tq-vf-ligne').forEach((l) => marquer(l, d[+l.dataset.el]));
    if (x.type === 'court' || x.type === 'expression') marquer(racine.querySelector('.tq-champ'), d[0]);
    if (x.type === 'trous' || x.type === 'multi') racine.querySelectorAll('[data-el]').forEach((c) => marquer(c, d[+c.dataset.el]));
    if (x.type === 'relier') racine.querySelectorAll('.tq-g').forEach((b) => marquer(b, d[+b.dataset.g]));
    if (x.type === 'ordre') racine.querySelectorAll('.tq-ordre li').forEach((li) => marquer(li, d[+li.dataset.pos]));
    if (x.type === 'trier') racine.querySelectorAll('.tq-puce').forEach((p) => marquer(p, d[+p.dataset.e]));
    racine.querySelectorAll('.tq input, .tq select, .tq button').forEach((c) => { c.disabled = true; });
    racine.querySelectorAll('.tq [draggable]').forEach((c) => { c.draggable = false; });
  }

  window.TypesQuestions = { TYPES, gere, html, brancher, repondu, complet, corriger };
})();
