'use strict';

const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni',
  'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
const DAGEN_IN_MAAND = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const state = {
  data: new Map(),
  huidig: null,
  filterFavorieten: false,
  favorieten: new Set(JSON.parse(localStorage.getItem('vv-favorieten') || '[]')),
};

function slaFavorietenOp() {
  localStorage.setItem('vv-favorieten', JSON.stringify([...state.favorieten].sort()));
}

function isSchrikkeljaar(j) {
  return (j % 4 === 0 && j % 100 !== 0) || j % 400 === 0;
}

function vandaagKey() {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Amsterdam',
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const [y, m, d] = fmt.format(new Date()).split('-');
  if (m === '02' && d === '29' && !isSchrikkeljaar(Number(y))) return '02-28';
  return `${m}-${d}`;
}

function verschuif(key, richting) {
  let [m, d] = key.split('-').map(Number);
  d += richting;
  if (d < 1) {
    m -= 1;
    if (m < 1) m = 12;
    d = DAGEN_IN_MAAND[m - 1];
  } else if (d > DAGEN_IN_MAAND[m - 1]) {
    m += 1;
    if (m > 12) m = 1;
    d = 1;
  }
  return `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function naarTitel(key) {
  const [m, d] = key.split('-').map(Number);
  return `${d} ${MAANDEN[m - 1]}`;
}

/* ---------- weergave ---------- */

const el = (id) => document.getElementById(id);

function toonDag(key) {
  state.huidig = key;
  const item = state.data.get(key);

  el('dag-label').textContent = item ? 'Voor vandaag' : 'Voor vandaag';
  el('dag-titel').textContent = naarTitel(key);
  el('melding').hidden = Boolean(item);

  const citaat = el('citaat');
  if (item && item.citaat) {
    el('citaat-tekst').textContent = item.citaat;
    const auteur = el('citaat-auteur');
    auteur.textContent = item.auteur ? `— ${item.auteur}` : '';
    auteur.hidden = !item.auteur;
    citaat.hidden = false;
  } else {
    citaat.hidden = true;
  }

  const tekst = el('dag-tekst');
  tekst.textContent = '';
  const paragrafen = item ? item.tekst.split('\n\n').filter(Boolean) : [];
  for (const p of paragrafen) {
    const node = document.createElement('p');
    node.textContent = p;
    tekst.appendChild(node);
  }

  const voornemen = el('voornemen');
  if (item && item.voornemen) {
    el('voornemen-tekst').textContent = item.voornemen;
    voornemen.hidden = false;
  } else {
    voornemen.hidden = true;
  }

  updateHart();
  window.scrollTo({ top: 0 });
}

function updateHart() {
  const knop = el('btn-favoriet');
  const actief = state.favorieten.has(state.huidig);
  knop.setAttribute('aria-pressed', String(actief));
  knop.setAttribute('aria-label',
    actief ? 'Verwijder deze dag uit favorieten' : 'Bewaar deze dag bij favorieten');
}

function bouwLijst() {
  const inhoud = el('lijst-inhoud');
  inhoud.textContent = '';
  const huidigeMaand = Number(state.huidig.slice(0, 2));

  const perMaand = new Map();
  for (const item of state.data.values()) {
    if (state.filterFavorieten && !state.favorieten.has(item.datum)) continue;
    const m = Number(item.datum.slice(0, 2));
    if (!perMaand.has(m)) perMaand.set(m, []);
    perMaand.get(m).push(item);
  }

  const maanden = [...perMaand.keys()].sort((a, b) => a - b);
  if (!maanden.length) {
    const p = document.createElement('p');
    p.className = 'lijst-leeg';
    p.textContent = 'Nog geen favorieten bewaard. Tik op het hartje bovenaan een dag.';
    inhoud.appendChild(p);
    return;
  }

  for (const m of maanden) {
    const kop = document.createElement('h3');
    kop.className = 'maand-kop';
    kop.textContent = MAANDEN[m - 1];
    inhoud.appendChild(kop);

    for (const item of perMaand.get(m)) {
      const knop = document.createElement('button');
      knop.className = 'dag-item' + (m === huidigeMaand ? ' huidig' : '');
      knop.type = 'button';

      const datum = document.createElement('span');
      datum.className = 'datum';
      const [_, d] = item.datum.split('-');
      datum.textContent = `${Number(d)} ${MAANDEN[m - 1].slice(0, 3)}`;

      const fragment = document.createElement('span');
      fragment.className = 'fragment';
      fragment.textContent = item.citaat || item.voornemen || item.tekst || '';

      knop.append(datum, fragment);

      if (state.favorieten.has(item.datum)) {
        const hart = document.createElement('span');
        hart.className = 'mini-hart';
        hart.textContent = '♥';
        knop.appendChild(hart);
      }

      knop.addEventListener('click', () => {
        toonDag(item.datum);
        wisselWeergave('dag');
      });
      inhoud.appendChild(knop);
    }
  }
}

function wisselWeergave(weergave) {
  const dag = el('view-dag');
  const lijst = el('view-lijst');
  if (weergave === 'lijst') {
    bouwLijst();
    dag.hidden = true;
    lijst.hidden = false;
  } else {
    lijst.hidden = true;
    dag.hidden = false;
  }
  window.scrollTo({ top: 0 });
}

/* ---------- events ---------- */

el('btn-gisteren').addEventListener('click', () => toonDag(verschuif(state.huidig, -1)));
el('btn-morgen').addEventListener('click', () => toonDag(verschuif(state.huidig, 1)));
el('btn-vandaag').addEventListener('click', () => toonDag(vandaagKey()));
el('btn-overzicht').addEventListener('click', () => {
  const inLijst = el('view-lijst').hidden === false;
  wisselWeergave(inLijst ? 'dag' : 'lijst');
});
el('btn-delen').addEventListener('click', delen);
el('btn-favoriet').addEventListener('click', () => {
  if (state.favorieten.has(state.huidig)) state.favorieten.delete(state.huidig);
  else state.favorieten.add(state.huidig);
  slaFavorietenOp();
  updateHart();
});
el('filter-alle').addEventListener('click', () => zetFilter(false));
el('filter-favorieten').addEventListener('click', () => zetFilter(true));

function zetFilter(favorieten) {
  state.filterFavorieten = favorieten;
  el('filter-alle').classList.toggle('actief', !favorieten);
  el('filter-alle').setAttribute('aria-selected', String(!favorieten));
  el('filter-favorieten').classList.toggle('actief', favorieten);
  el('filter-favorieten').setAttribute('aria-selected', String(favorieten));
  bouwLijst();
}

document.addEventListener('keydown', (e) => {
  if (el('view-lijst').hidden === false) return;
  if (e.key === 'ArrowLeft') toonDag(verschuif(state.huidig, -1));
  if (e.key === 'ArrowRight') toonDag(verschuif(state.huidig, 1));
});

let touchX = null;
document.addEventListener('touchstart', (e) => {
  touchX = e.touches[0].clientX;
}, { passive: true });
document.addEventListener('touchend', (e) => {
  if (touchX === null || el('view-lijst').hidden === false) { touchX = null; return; }
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 70) toonDag(verschuif(state.huidig, dx < 0 ? 1 : -1));
  touchX = null;
}, { passive: true });

/* ---------- delen als afbeelding ---------- */

function toast(bericht) {
  const t = el('toast');
  t.textContent = bericht;
  t.hidden = false;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { t.hidden = true; }, 2200);
}

function delen() {
  const item = state.data.get(state.huidig);
  if (!item || !item.tekst) {
    toast('Geen tekst om te delen');
    return;
  }
  const canvas = maakDeelAfbeelding(item);
  canvas.toBlob(async (blob) => {
    if (!blob) { toast('Aanmaken van afbeelding mislukt'); return; }
    const bestand = new File([blob], `voor-vandaag-${item.datum}.png`, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [bestand] })) {
      try {
        await navigator.share({
          files: [bestand],
          title: `Voor Vandaag – ${item.titel}`,
          text: item.citaat || '',
        });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard && window.ClipboardItem) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('Afbeelding gekopieerd naar klembord');
        return;
      } catch (e) { /* val door naar download */ }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = bestand.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast('Afbeelding opgeslagen als download');
  }, 'image/png');
}

function maakDeelAfbeelding(item) {
  const BREEDTE = 1080;
  const PAD = 110;
  const MAXW = BREEDTE - 2 * PAD;
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
  const SANS = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
  const KLEUR = {
    achtergrond: '#f6f1e8',
    inkt: '#2e2820',
    zacht: '#6d6353',
    accent: '#7a5c44',
    blok: '#efe6d8',
  };

  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  let tekent = false;
  let y = PAD;

  const regels = (tekst, font) => {
    ctx.font = font;
    const woorden = tekst.split(/\s+/).filter(Boolean);
    const r = [];
    let regel = '';
    for (const w of woorden) {
      const probeer = regel ? regel + ' ' + w : w;
      if (ctx.measureText(probeer).width > MAXW && regel) {
        r.push(regel);
        regel = w;
      } else {
        regel = probeer;
      }
    }
    if (regel) r.push(regel);
    return r;
  };

  function blok(tekst, font, lh, kleur, x) {
    const rs = regels(tekst, font);
    if (tekent) {
      ctx.font = font;
      ctx.fillStyle = kleur;
      ctx.textBaseline = 'top';
      rs.forEach((r, i) => ctx.fillText(r, x, y + i * lh));
    }
    y += rs.length * lh;
  }

  function tussenruimte(h) { y += h; }

  function pasOpHoogte() {
    c.width = BREEDTE;
    c.height = Math.ceil(y + PAD);
  }

  function meetHoogte(tekst, font, lh) {
    return regels(tekst, font).length * lh;
  }

  // pas 1: meten
  const labelFont = `600 26px ${SANS}`;
  const titelFont = `500 76px ${SERIF}`;
  const citaatFont = `italic 40px ${SERIF}`;
  const auteurFont = `600 26px ${SANS}`;
  const tekstFont = `36px ${SERIF}`;
  const voorLabelFont = `700 24px ${SANS}`;
  const voorTekstFont = `34px ${SERIF}`;
  const voetFont = `600 24px ${SANS}`;

  const stappen = [
    () => { blok('VOOR VANDAAG', labelFont, 34, KLEUR.zacht, PAD); tussenruimte(14); },
    () => { blok(item.titel, titelFont, 90, KLEUR.inkt, PAD); },
  ];
  if (item.citaat) {
    stappen.push(() => { tussenruimte(30); blok('\u201C' + item.citaat + '\u201D', citaatFont, 58, KLEUR.accent, PAD); });
    if (item.auteur) {
      stappen.push(() => { tussenruimte(10); blok('\u2014 ' + item.auteur.toUpperCase(), auteurFont, 34, KLEUR.zacht, PAD); });
    }
  }
  stappen.push(() => { tussenruimte(36); blok(item.tekst, tekstFont, 58, KLEUR.inkt, PAD); });
  if (item.voornemen) {
    stappen.push(() => {
      tussenruimte(40);
      const start = y;
      // hoogte vooraf meten, zodat de achtergrond vóór de tekst wordt getekend
      const hoogte = 30 + 8 + meetHoogte(item.voornemen, voorTekstFont, 54);
      if (tekent) blokAchtergrondOp(start, hoogte);
      blok('VOOR VANDAAG', voorLabelFont, 30, KLEUR.accent, PAD + 6);
      tussenruimte(8);
      blok(item.voornemen, voorTekstFont, 54, KLEUR.inkt, PAD + 6);
    });
  }

  function blokAchtergrondOp(start, h) {
    ctx.fillStyle = KLEUR.blok;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(PAD - 28, start - 18, MAXW + 56, h + 36, 24);
    else ctx.rect(PAD - 28, start - 18, MAXW + 56, h + 36);
    ctx.fill();
  }

  // pas 1: meten
  stappen.forEach((stap) => stap());
  tussenruimte(56);
  blok('Voor Vandaag \u00B7 Anonieme Overeters', voetFont, 30, KLEUR.zacht, PAD);
  pasOpHoogte();

  // pas 2: tekenen
  ctx.fillStyle = KLEUR.achtergrond;
  ctx.fillRect(0, 0, c.width, c.height);
  y = PAD;
  tekent = true;
  stappen.forEach((stap) => stap());
  tussenruimte(56);
  blok('Voor Vandaag \u00B7 Anonieme Overeters', voetFont, 30, KLEUR.zacht, PAD);

  return c;
}

/* ---------- start ---------- */

async function start() {
  const resp = await fetch('data/voor-vandaag.json');
  const entries = await resp.json();
  for (const item of entries) state.data.set(item.datum, item);
  toonDag(vandaagKey());
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js');
  }
}

start();
