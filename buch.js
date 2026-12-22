'use strict';

/* ==========================================================================
   Die Chronik der Sabine – oder: Der vierte Stern
   Zentrale Buch-, Page-Curl-, Audio-, Synchronisations- & Atmosphärensteuerung
   ========================================================================== */

const $ = id => document.getElementById(id);
const finale = $('finale');
const finaleSparksCanvas = $('finale-sparks');
const greetLine1 = document.querySelector('.greet-1');
const greetLine2 = document.querySelector('.greet-2');
const greetFlourish = document.querySelector('.greet-flourish');
const greeting = story[9].split('\n\n').pop();
const breakAt = greeting.lastIndexOf(' ');
if (greetLine1) greetLine1.textContent = greeting.slice(0, breakAt);
if (greetLine2) greetLine2.textContent = greeting.slice(breakAt + 1);
const scrollOverlay = $('scroll-overlay');
const scrollWrap = $('scroll-wrap');
const scrollClosedHit = $('scroll-closed-hit');
const scrollContent = $('scroll-content');
const scrollContinueBtn = $('scroll-continue');
const scrollSoundTestBtn = $('scroll-sound-test');
const scrollSoundStatus = $('scroll-sound-status');
const scrollTapHint = $('scroll-tap-hint');
const cover = $('cover');
const book = $('book');
const spread = $('spread');
const voice = $('voice');
const hint = $('hint');
const nav = document.querySelector('nav');
const main = document.querySelector('main');
const prevBtn = $('prev');
const nextBtn = $('next');
const pauseBtn = $('pause');
const pauseLabel = $('pause-label');
const repeatBtn = $('repeat');
const muteBtn = $('mute');
const homeBtn = $('home');
const fsBtn = $('fs');
const cornerCue = $('corner-cue');
const tableBgCanvas = $('table-bg');
const ambientCanvas = $('ambient');
const candleGlowEl = $('candle-glow');

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const isCoarse = matchMedia('(pointer: coarse)');
const num = i => String(i).padStart(2, '0');

/* ==========================================================================
   Vollbildmodus (iPad Safari & Desktop – immer sanft, ohne schwarzen Blitz)
   ========================================================================== */

function canFullscreen() {
  const el = document.documentElement;
  return Boolean(
    (document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
    (el.requestFullscreen || el.webkitRequestFullscreen)
  );
}

function isFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function enterFullscreen() {
  if (!canFullscreen() || isFullscreen()) return;
  const el = document.documentElement;
  try {
    const req = el.requestFullscreen
      ? el.requestFullscreen({ navigationUI: 'hide' })
      : el.webkitRequestFullscreen?.();
    if (req && typeof req.catch === 'function') req.catch(() => {});
  } catch (_) {}
}

function exitFullscreen() {
  if (!isFullscreen()) return;
  try {
    const res = document.exitFullscreen
      ? document.exitFullscreen()
      : document.webkitExitFullscreen?.();
    if (res && typeof res.catch === 'function') res.catch(() => {});
  } catch (_) {}
}

function updateFsButton() {
  if (!fsBtn) return;
  const supported = canFullscreen();
  fsBtn.hidden = !supported;
  if (!supported) return;
  const active = isFullscreen();
  fsBtn.setAttribute('aria-pressed', String(active));
  fsBtn.title = active ? 'Vollbild beenden' : 'Vollbild';
  fsBtn.setAttribute('aria-label', fsBtn.title);
}

if (fsBtn) {
  fsBtn.onclick = () => (isFullscreen() ? exitFullscreen() : enterFullscreen());
}
function onFullscreenChange() {
  updateFsButton();
  sized();
  if (typeof renderWideTable === 'function') renderWideTable();
  if (typeof setTableZoom === 'function') setTableZoom(n >= 0 ? computeOpenTableZoom() : 1);
  resizeAmbient();
  // Falls die Buchgröße nach Eintritt in den Vollbildmodus gewachsen ist, Text-Seitenumbruch sauber nachziehen
  if (n >= 0) handleResize();
}
document.addEventListener('fullscreenchange', onFullscreenChange);
document.addEventListener('webkitfullscreenchange', onFullscreenChange);
updateFsButton();

/* Zentrale, leicht anpassbare Zeitmarken (Sekunden) abgestimmt auf audio/00–09.mp3 */
const CUES = {
  // audio/07.mp3 (33s): Ohana-Moment
  ohanaGather: 2.0,       // "Zwischen all den kleinen Lichtern fanden vier Sterne zueinander."
  ohanaWord: 13.85,       // "Ohana."
  ohanaRest: 15.85,       // "Das heißt Familie."
  ohanaLetterHint: 28.6,  // "Unter dem Wort klebte ein Brief mit einem roten Siegel."

  // audio/08.mp3 (73.6s): Brief & Spa-Enthüllung + exakte Absatz-Startzeiten für automatisches Weiterblättern
  letterParas: [0, 2.0, 7.8, 19.0, 44.0, 52.35, 63.0, 67.1, 70.8, 72.1],
  letterEnd: 73.59,
  spaReveal: 52.35,       // "Ich schenke dir eine Auszeit. Nur für dich."

  // audio/09.mp3 (34s): Schluss & 4 Sterne + Lumi-Stern & Weihnachtsgruß
  finalParas: [0, 5.8, 17.0, 19.6, 23.0, 26.4],
  finalEnd: 34.0,
  finalCount: [11.9, 12.9, 13.9, 14.9], // "Eins, zwei, drei, vier."
  finalLumi: 19.6,                      // "Und Lumi! Natürlich, und Lumi."
  finalGreeting: 31.6                   // "Frohe Weihnachten, Sabine."
};

/* Innere Einzelblatt-Grenzen in assets/Buch.webp (ohne grünen Deckel, Goldecken, Stapel & Bändchen) */
const PAGE_INSET = {
  left: 0.068,
  right: 0.068,
  top: 0.032,
  bottom: 0.123
};

/* Neutrale Bildbeschreibungen (Abschnitt 08 erst nach Siegelöffnung sichtbar) */
const descriptions = [
  '',
  'Brian, Leander und Annabell vor der gläsernen Pyramide in Paris',
  'Sabine neben einem hohen Stein unter Pinien mit Sonnenhut',
  'Sabine in einer Bucht mit kleinem Boot',
  'Sabine mit Brille im Abendlicht',
  'Sabine gemeinsam mit Loki',
  'Sabine lächelnd zwischen farbigen Lichtern',
  'Sabine im roten Kleid unter vier goldenen Sternen',
  'Ein ruhiger Ort voller Wärme und Kerzenlicht'
];

/* Zustand */
let n = -1;
let k = 0;
let pages = [];
let single = false;
let compactLand = false;
let opened = false;
let busy = false;
let drag = null;
let muted = false;
let serial = 0;
let missing = false;
let autoplayBlocked = false;
let hasTurnedOnce = false;
let generation = 0;
let imgCache = [];
let fallbackTimers = [];
let spaRevealed = false;
let spaReady = false;
let spaHintVisible = false;
let letterAutoAllowed = true;
let letterAudioFinished = false;
let spaNextTimer = null;
let ohanaPhase = 0; // 0: start, 1: gathered, 2: word, 3: rest, 4: letterHint
let finalLitCount = 0;
let finalLumiShown = false;
let finalLumiSettled = false;
let cueFrame = 0;
let finaleSparksRaf = 0;
let closedBookScale = 1;
let seekToken = 0;

const previewAudio = new Audio();
previewAudio.muted = true;
previewAudio.preload = 'metadata';

/* ==========================================================================
   SVG-Ornamente & Vier goldene Sterne (+ 5. kleiner Lumi-Stern auf Seite 09)
   ========================================================================== */

const STAR_PATH = 'M20 0L23 19L35 10L26 22L40 26L26 29L35 42L23 33L20 52L17 33L5 42L14 29L0 26L14 22L5 10L17 19Z';

function fourthStarLight(sectionIdx) {
  const levels = { '-1': 0.26, 0: 0.34, 1: 0.44, 2: 0.52, 3: 0.60, 4: 0.68, 5: 0.76, 6: 0.86, 7: 1, 8: 1, 9: 1 };
  return levels[sectionIdx] !== undefined ? levels[sectionIdx] : 1;
}

function stars(sectionIdx, extraClass = '') {
  const light = fourthStarLight(sectionIdx);
  const svg = `<svg viewBox="0 0 40 52"><path d="${STAR_PATH}"/></svg>`;
  const row = `<span class="stars ${extraClass}" aria-hidden="true" style="--light:${light}">${svg.repeat(4)}</span>`;
  if (extraClass.includes('final-stars')) {
    return `<span class="stars-group" aria-hidden="true">${row}<span class="lumi-row"><span class="lumi-star" data-lumi-star="1">${svg}</span></span></span>`;
  }
  return row;
}

function sealEmblemSvg() {
  return `<svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.45"/>
    <g transform="translate(22 10) scale(0.5)"><path d="${STAR_PATH}"/></g>
    <g transform="translate(9 26) scale(0.36)"><path d="${STAR_PATH}"/></g>
    <g transform="translate(41 26) scale(0.36)"><path d="${STAR_PATH}"/></g>
    <g transform="translate(24.5 34) scale(0.38)"><path d="${STAR_PATH}"/></g>
  </svg>`;
}

function fallbackOrnamentHtml(sectionIdx) {
  return `<div class="art-fallback" role="img" aria-label="Ornamentale Buchseite mit vier goldenen Sternen">
    ${stars(sectionIdx)}
    <svg class="art-fallback-orn" viewBox="0 0 100 20" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
      <path d="M5 10H95M50 3L57 10L50 17L43 10Z"/>
    </svg>
  </div>`;
}

$('crest').innerHTML = stars(-1);

/* ==========================================================================
   Größenberechnung & Responsives Layout
   ========================================================================== */

function sized() {
  const w = main.clientWidth;
  const h = main.clientHeight;
  single = w / h < 1.04 || w < 670;
  compactLand = !single && h < 470;
  document.body.classList.toggle('single', single);
  document.body.classList.toggle('compact-land', compactLand);
  document.body.classList.toggle('is-cover', n < 0);

  let bw, bh;
  if (single) {
    closedBookScale = 1;
    bw = Math.min(w * 0.992, h * 0.78);
    bh = Math.min(h * 0.985, bw * 1.62);
  } else {
    // Großes, perfekt lesbares offenes Buch mit genügend Rand für Kerze, Torte, Ingwertee & Kompass
    const ratio = w / Math.max(1, h);
    const widthFactor = ratio < 1.56 ? 0.81 : 0.72;
    bw = Math.min(w * widthFactor, h * 1.40);
    bh = Math.min(h * 0.92, bw / 1.48);
    bw = bh * 1.48;
    // Im geschlossenen Start-/Endzustand liegt das Buch etwas kleiner mittig auf dem herausgezoomten Tisch
    closedBookScale = ratio < 1.56 ? 0.71 : 0.78;
  }

  book.style.width = Math.round(bw) + 'px';
  book.style.height = Math.round(bh) + 'px';

  // Geschlossenen Einband exakt auf das Startmaß von animateCover (closedBookScale) abstimmen -> 0px Sprung!
  if (single) {
    cover.style.width = Math.round(bw) + 'px';
    cover.style.height = Math.round(bh) + 'px';
  } else {
    cover.style.width = Math.round(bw * 0.5 * closedBookScale) + 'px';
    cover.style.height = Math.round(bh * closedBookScale) + 'px';
  }

  let fontSize;
  if (single) {
    fontSize = Math.max(17, Math.min(22, bw * 0.044));
  } else if (compactLand) {
    fontSize = Math.max(15, Math.min(18.5, bw * 0.024));
  } else {
    fontSize = Math.max(15.5, Math.min(24.5, Math.min(bw * 0.0176, bh * 0.0278)));
  }
  book.style.setProperty('--size', fontSize.toFixed(2) + 'px');
}

/* ==========================================================================
   Seitenbau & Mehrseiten-Pagination (ohne Seiteneffekte)
   ========================================================================== */

function artHtml(i, extra = {}) {
  const imgClass = 'art-img' + (i === 5 ? ' is-photo' : '');
  const src = extra.src || `bilder/${num(i)}.jpg`;
  const alt = extra.alt || descriptions[i];
  const imgTag = `<img class="${imgClass}" draggable="false" alt="${alt}" src="${src}">`;
  if (extra.spaVeil) {
    const stateClass = spaRevealed ? 'is-revealed' : 'is-veiled';
    const readyClass = spaReady ? ' is-ready' : '';
    const hintClass = spaHintVisible ? ' is-visible' : '';
    return `<div class="art"><div class="spa-wrap ${stateClass}" data-spa-wrap="1">
      ${imgTag}
      <button type="button" class="spa-veil${readyClass}" aria-label="Die vier Sterne berühren, um das Geschenk zu enthüllen">
        <span class="spa-veil-cluster">
          <span class="spa-sparkles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          ${stars(8)}
        </span>
        <span class="spa-veil-note">Für dich …</span>
        <span class="spa-tap-hint${hintClass}" data-spa-hint="1">Berühre die Sterne, um dein Geschenk zu sehen.</span>
      </button>
    </div></div>`;
  }
  return `<div class="art">${imgTag}</div>`;
}

function centerHtml(html) {
  return `<div class="art centered">${html}</div>`;
}

function titleHtml() {
  const [a, b] = story[0].split('\n');
  return `<h1>${a}</h1><em>${b}</em>`;
}

function envelopeHtml() {
  return `<button type="button" class="letterbox" aria-label="Rotes Wachssiegel berühren und Brief öffnen">
    <span class="envelope-flap" aria-hidden="true"></span>
    <span class="seal">${sealEmblemSvg()}</span>
  </button>
  <div class="note">Berühre das Siegel.</div>`;
}

function paragraphHtml(t, sectionIdx, paraIdx) {
  if (sectionIdx === 8 && paraIdx === 0) return `<p class="salutation">${t}</p>`;
  if (t === 'Dein Brian') return `<p class="signature">${t}</p>`;
  if (t === 'In Liebe.') return `<p class="in-love">${t}</p>`;
  if (sectionIdx === 8 && t.startsWith('Ich schenke')) return `<p class="gift-para" data-gift-para="1">${t}</p>`;
  return `<p>${t}</p>`;
}

function ohanaFullHtml(paragraphs) {
  return `<div class="ohana-stage" data-ohana-stage="full">
    <p>${paragraphs[0]}</p>
    <p>${paragraphs[1]}</p>
    <div class="ohana-center">
      ${stars(7, 'ohana-stars')}
      <div class="ohana-word is-hidden" data-ohana-word="1">${paragraphs[2]}</div>
    </div>
    <p class="ohana-reveal is-hidden" data-ohana-rest="1">${paragraphs[3]}</p>
    <p class="ohana-reveal is-hidden" data-ohana-hint="1">${paragraphs[4]}</p>
  </div>`;
}

function ohanaSoloHtml(word) {
  return `<div class="ohana-stage ohana-solo" data-ohana-stage="solo">
    <div class="ohana-center">
      ${stars(7, 'ohana-stars')}
      <div class="ohana-word" data-ohana-word="1">${word}</div>
    </div>
  </div>`;
}

function computePagesFor(sectionIdx, isOpened) {
  const result = [];
  if (sectionIdx < 0 || sectionIdx >= story.length) return result;

  const probe = document.createElement('div');
  probe.className = 'folio';
  probe.style.visibility = 'hidden';
  probe.style.pointerEvents = 'none';
  book.append(probe);

  const holder = document.createElement('div');
  holder.className = 'copy' + (sectionIdx === 8 && isOpened ? ' letter' : '');
  probe.append(holder);

  const limit = Math.max(120, probe.clientHeight - 4);

  function fits(html) {
    holder.style.fontSize = '';
    holder.innerHTML = html;
    return holder.scrollHeight <= limit;
  }

  function fitSingleSpread(fullHtml) {
    if (single) return null;
    for (const scale of [1, 0.94, 0.89, 0.84, 0.80]) {
      holder.style.fontSize = scale === 1 ? '' : (scale + 'em');
      holder.innerHTML = fullHtml;
      if (holder.scrollHeight <= limit) {
        holder.style.fontSize = '';
        return scale;
      }
    }
    holder.style.fontSize = '';
    return null;
  }

  function paraStartTime(idx) {
    if (sectionIdx === 9) {
      const arr = CUES.finalParas;
      return idx >= 0 && idx < arr.length ? arr[idx] : CUES.finalEnd;
    }
    const arr = CUES.letterParas;
    return idx >= 0 && idx < arr.length ? arr[idx] : CUES.letterEnd;
  }
  function paraEndTime(idx) {
    if (sectionIdx === 9) {
      const arr = CUES.finalParas;
      return idx + 1 < arr.length ? arr[idx + 1] : CUES.finalEnd;
    }
    const arr = CUES.letterParas;
    return idx + 1 < arr.length ? arr[idx + 1] : CUES.letterEnd;
  }

  function pack(items, left, options = {}) {
    const heading = options.heading || '';
    const extraMeta = options.meta || {};
    const trackTime = (sectionIdx === 8 && isOpened) || sectionIdx === 9;
    let firstOverrideUsed = false;
    let buf = heading;
    let pageAutoAt = null;
    let pageAudioStart = null;
    function markAuto(tSec) {
      if (!trackTime || pageAutoAt !== null) return;
      pageAudioStart = Math.max(0, tSec);
      if (!firstOverrideUsed && typeof options.firstAutoOverride === 'number') {
        firstOverrideUsed = true;
        pageAutoAt = options.firstAutoOverride;
        return;
      }
      firstOverrideUsed = true;
      pageAutoAt = Math.max(0, tSec - 0.65);
    }
    function flush() {
      if (buf) {
        const pageObj = { left, html: buf, section: sectionIdx, ...extraMeta };
        if (trackTime && pageAutoAt !== null) {
          pageObj.autoAt = result.length === 0 ? 0 : Number(pageAutoAt.toFixed(2));
          pageObj.audioStart = result.length === 0 ? 0 : Number((pageAudioStart ?? 0).toFixed(2));
        }
        result.push(pageObj);
      }
      buf = '';
      pageAutoAt = null;
      pageAudioStart = null;
    }
    for (const item of items) {
      const pHtml = item.html;
      if (buf && !fits(buf + pHtml)) flush();
      if (fits(buf + pHtml)) {
        markAuto(paraStartTime(item.idx));
        buf += pHtml;
        continue;
      }
      if (fits(pHtml)) {
        flush();
        markAuto(paraStartTime(item.idx));
        buf = pHtml;
        continue;
      }
      const raw = item.raw;
      const totalChars = Math.max(1, raw.length);
      const t0 = paraStartTime(item.idx);
      const t1 = paraEndTime(item.idx);
      let consumed = 0;
      let words = '';
      for (const word of raw.split(' ')) {
        const nextWords = words ? words + ' ' + word : word;
        const nextHtml = paragraphHtml(nextWords, sectionIdx, item.idx);
        if (!fits(buf + nextHtml) && words) {
          markAuto(t0 + (t1 - t0) * (consumed / totalChars));
          buf += paragraphHtml(words, sectionIdx, item.idx);
          flush();
          consumed += words.length + 1;
          words = word;
        } else {
          words = nextWords;
        }
      }
      if (words) {
        markAuto(t0 + (t1 - t0) * (consumed / totalChars));
        buf += paragraphHtml(words, sectionIdx, item.idx);
      }
    }
    flush();
  }

  const a = story[sectionIdx].split('\n\n');
  const orn = centerHtml(stars(sectionIdx, sectionIdx === 9 ? 'final-stars' : ''));

  if (sectionIdx === 0) {
    const items = a.slice(1).map((raw, i) => ({ raw, idx: i + 1, html: paragraphHtml(raw, 0, i + 1) }));
    const left0 = centerHtml(titleHtml() + stars(0));
    const all0 = items.map(x => x.html).join('');
    const sc0 = !single ? fitSingleSpread(all0) : null;
    if (sc0 !== null) {
      result.push({ left: left0, html: all0, section: 0, fontScale: sc0 });
    } else {
      pack(items, left0, {
        heading: single ? `<div class="centered" style="margin-bottom:0.8em">${titleHtml() + stars(0)}</div>` : ''
      });
    }
  } else if (sectionIdx === 9) {
    const items = a.slice(0, -1).map((raw, i) => ({ raw, idx: i, html: paragraphHtml(raw, 9, i) }));
    const all9 = items.map(x => x.html).join('');
    const sc9 = !single ? fitSingleSpread(all9) : null;
    if (sc9 !== null) {
      result.push({ left: orn, html: all9, section: 9, isFinal: true, fontScale: sc9, autoAt: 0, audioStart: 0 });
    } else {
      pack(items, orn, {
        heading: single ? stars(9, 'final-stars') : '',
        meta: { isFinal: true }
      });
    }
  } else if (sectionIdx === 8 && !isOpened) {
    result.push({ left: orn, html: envelopeHtml(), seal: true, section: 8 });
  } else if (sectionIdx === 8) {
    const parisAt = a.findIndex(x => x.startsWith('Wenn ich das Bild aus Paris'));
    const splitAt = a.findIndex(x => x.startsWith('Ich schenke'));
    const crest = `<div class="letter-crest" aria-hidden="true">${stars(8)}</div>`;

    // Teil 1: Anrede & persönliche Worte ("Liebe Sabine," .. "dass du es spürst.")
    const part1 = [];
    const salAndFirst = paragraphHtml(a[0], 8, 0) + paragraphHtml(a[1], 8, 1);
    if (fits(crest + salAndFirst)) {
      part1.push({ raw: a[0] + ' ' + a[1], idx: 0, html: salAndFirst });
      for (let i = 2; i < parisAt; i++) part1.push({ raw: a[i], idx: i, html: paragraphHtml(a[i], 8, i) });
    } else {
      for (let i = 0; i < parisAt; i++) part1.push({ raw: a[i], idx: i, html: paragraphHtml(a[i], 8, i) });
    }
    pack(part1, orn, { heading: crest, meta: { letterPart: 1 } });

    // Teil 2: Paris-Absatz mit dem Paris-Bild (Louvre + Brian, Leander, Annabell) auf der linken Seite
    if (parisAt >= 0) {
      const parisArt = artHtml(1);
      if (single) {
        result.push({
          image: true,
          left: parisArt,
          section: 8,
          isParisArt: true,
          autoAt: Number(Math.max(0.5, paraStartTime(parisAt) - 0.65).toFixed(2)),
          audioStart: paraStartTime(parisAt)
        });
      }
      const parisItems = [{ raw: a[parisAt], idx: parisAt, html: paragraphHtml(a[parisAt], 8, parisAt) }];
      pack(parisItems, parisArt, {
        meta: { letterPart: 2, isParisPage: !single },
        firstAutoOverride: single ? Number((paraStartTime(parisAt) + 4.2).toFixed(2)) : undefined
      });
    }

    // Teil 3: "Du bist unser Fels in der Brandung..." mit dem gemalten Küstenfelsen-Bild von Sabine
    const part3 = [];
    for (let i = (parisAt >= 0 ? parisAt + 1 : 0); i < splitAt; i++) {
      part3.push({ raw: a[i], idx: i, html: paragraphHtml(a[i], 8, i) });
    }
    if (part3.length) {
      const felsArt = artHtml(8, {
        src: 'bilder/fels.jpg',
        alt: 'Sabine auf den Felsen am Meer in der Abenddämmerung'
      });
      const felsStart = paraStartTime(part3[0].idx);
      if (single) {
        result.push({
          image: true,
          left: felsArt,
          section: 8,
          isFelsArt: true,
          autoAt: Number(Math.max(0.5, felsStart - 0.65).toFixed(2)),
          audioStart: felsStart
        });
      }
      pack(part3, felsArt, {
        meta: { letterPart: 3, isFelsPage: !single },
        firstAutoOverride: single ? Number((felsStart + 3.2).toFixed(2)) : undefined
      });
    }

    // Teil 4: Spa-Geschenk & Unterschrift ("Ich schenke dir..." .. "Dein Brian") + funkelnde Sterne
    const spaArt = artHtml(8, { spaVeil: true });
    const closingGroup = paragraphHtml(a[a.length - 2], 8, a.length - 2) + paragraphHtml(a[a.length - 1], 8, a.length - 1);
    const part4 = [];
    for (let i = splitAt; i < a.length - 2; i++) {
      part4.push({ raw: a[i], idx: i, html: paragraphHtml(a[i], 8, i) });
    }
    part4.push({ raw: a[a.length - 2] + ' ' + a[a.length - 1], idx: a.length - 2, html: closingGroup });
    pack(part4, spaArt, { meta: { letterPart: 4, isSpaPage: !single } });
    // Auf schmalen Geräten erscheint die funkelnde Spa-Sternenseite direkt NACH dem Brief-Text
    if (single) {
      result.push({
        image: true,
        left: spaArt,
        section: 8,
        isSpaPage: true,
        autoAt: Number((CUES.letterEnd - 0.6).toFixed(2)),
        audioStart: CUES.spaReveal
      });
    }
  } else if (sectionIdx === 7) {
    const imgArt = artHtml(7);
    if (single) result.push({ image: true, left: imgArt, section: 7, audioStart: 0 });

    const combinedHtml = ohanaFullHtml(a);
    const sc7 = !single ? fitSingleSpread(combinedHtml) : (fits(combinedHtml) ? 1 : null);
    if (sc7 !== null) {
      result.push({ left: imgArt, html: combinedHtml, ohana: 'full', section: 7, audioStart: 0, fontScale: sc7 });
    } else {
      const introItems = a.slice(0, 2).map((raw, i) => ({ raw, idx: i, html: paragraphHtml(raw, 7, i) }));
      pack(introItems, imgArt, { meta: { ohanaPart: 'intro', audioStart: 0 } });
      result.push({ left: imgArt, html: ohanaSoloHtml(a[2]), ohana: 'solo', ohanaPart: 'solo', section: 7, audioStart: CUES.ohanaWord });
      const outroItems = a.slice(3).map((raw, i) => ({ raw, idx: i + 3, html: paragraphHtml(raw, 7, i + 3) }));
      pack(outroItems, imgArt, { meta: { ohanaPart: 'outro', audioStart: CUES.ohanaRest } });
    }
  } else {
    const imgArt = artHtml(sectionIdx);
    if (single) result.push({ image: true, left: imgArt, section: sectionIdx });
    const items = a.map((raw, i) => ({ raw, idx: i, html: paragraphHtml(raw, sectionIdx, i) }));
    const allHtml = items.map(x => x.html).join('');
    const sc = !single ? fitSingleSpread(allHtml) : null;
    if (sc !== null) {
      result.push({ left: imgArt, html: allHtml, section: sectionIdx, fontScale: sc });
    } else {
      pack(items, imgArt);
    }
  }

  probe.remove();
  return result;
}

function split() {
  sized();
  pages = computePagesFor(n, opened);
}

function renderPageMarkup(page, sectionIdx, pageIdx, totalPages, isOpened, isPreview = false) {
  const left = single && !page.image ? '' : page.left;
  const copyClasses = [
    'copy',
    sectionIdx === 8 && isOpened ? 'letter' : '',
    (sectionIdx === 9 || page.ohana === 'solo' || page.seal) ? 'centered' : ''
  ].filter(Boolean).join(' ');
  const scaleStyle = page.fontScale && page.fontScale < 1 ? ` style="font-size:${page.fontScale}em"` : '';

  const right = page.image ? '' : `<div class="folio"><div class="${copyClasses}"${scaleStyle}>${page.html}</div></div>`;
  const showTip = !isPreview && !hasTurnedOnce && sectionIdx === 0 && pageIdx === totalPages - 1;
  const tipHtml = showTip ? '<span class="tip">Zum Umblättern die Seite ziehen.</span>' : '';
  return left + right + tipHtml;
}

function attachImageFallbacks(container, sectionIdx) {
  container.querySelectorAll('img').forEach(img => {
    const fallback = () => {
      if (!img.isConnected) return;
      const box = document.createElement('div');
      box.innerHTML = fallbackOrnamentHtml(sectionIdx);
      img.replaceWith(box.firstElementChild);
    };
    img.onerror = fallback;
    if (img.complete && !img.naturalWidth) fallback();
  });
}

/* ==========================================================================
   Audio-Management (zuverlässig, iOS-Safari-fest, niemals doppelte Stimmen)
   ========================================================================== */

function clearSpaNextTimer() {
  if (spaNextTimer) {
    clearTimeout(spaNextTimer);
    spaNextTimer = null;
  }
}

function clearFallbackTimers() {
  for (const t of fallbackTimers) clearTimeout(t);
  fallbackTimers = [];
  clearSpaNextTimer();
}

function scheduleFallback(fn, ms) {
  const id = setTimeout(fn, ms);
  fallbackTimers.push(id);
}

function ui() {
  $('close-label').hidden = !onLastPage() || !(muted || missing || autoplayBlocked);
  const hasSrc = Boolean(voice.getAttribute('src'));
  const playing = hasSrc && !voice.paused && !voice.ended && !missing;
  pauseLabel.textContent = missing ? 'Ohne Aufnahme' : playing ? 'Pause' : 'Abspielen';
  pauseBtn.classList.toggle('is-playing', playing);
  pauseBtn.classList.toggle('needs-tap', autoplayBlocked && !playing && !missing && !muted && hasSrc);
  pauseBtn.disabled = repeatBtn.disabled = missing || !hasSrc;
  pauseBtn.setAttribute('aria-label', missing ? 'Keine Aufnahme vorhanden' : playing ? 'Wiedergabe pausieren' : 'Wiedergabe starten');
  muteBtn.textContent = muted ? 'Ton an' : 'Ton aus';
  muteBtn.setAttribute('aria-label', muted ? 'Ton einschalten' : 'Ton ausschalten');
}

function playVoice() {
  const id = ++serial;
  autoplayBlocked = false;
  const p = voice.play();
  if (p && typeof p.then === 'function') {
    p.then(() => {
      if (id === serial) {
        autoplayBlocked = false;
        ui();
      }
    }).catch(() => {
      if (id !== serial) return;
      if (voice.error) {
        missing = true;
        onAudioUnavailable();
      } else {
        autoplayBlocked = true;
        onAudioUnavailable();
      }
      ui();
    });
  }
}

function stopVoice(keepPipeline = false) {
  cancelAnimationFrame(cueFrame);
  cueFrame = 0;
  serial++;
  seekToken++;
  autoplayBlocked = false;
  voice.pause();
  if (!keepPipeline) {
    voice.removeAttribute('src');
    voice.load();
  }
  missing = false;
  ui();
}

function seekVoiceTo(targetSec, resumeIfUnmuted = true) {
  if (missing || !voice.getAttribute('src')) return;
  const sec = Math.max(0, Number(targetSec) || 0);
  const mySeek = ++seekToken;

  const trySetTime = () => {
    if (mySeek !== seekToken) return false;
    try {
      const maxT = Number.isFinite(voice.duration) && voice.duration > 0.5 ? voice.duration - 0.15 : sec;
      const clamped = Math.min(sec, maxT);
      if (Math.abs(voice.currentTime - clamped) > 0.35 || clamped === 0) {
        voice.currentTime = clamped;
      }
      return Math.abs(voice.currentTime - clamped) <= 0.6;
    } catch (_) {
      return false;
    }
  };

  const finalize = () => {
    if (mySeek !== seekToken) return;
    const ok = trySetTime();
    if (!ok && sec > 0) {
      // iPad Safari: falls Byte-Range erst beim canplay vollständig seekbar ist, einmal sauber nachsetzen
      voice.addEventListener('canplay', () => {
        if (mySeek !== seekToken) return;
        trySetTime();
        syncCuesFromAudio();
      }, { once: true });
    }
    if (resumeIfUnmuted && !muted && (voice.paused || voice.ended)) {
      playVoice();
    }
    syncCuesFromAudio();
    ui();
  };

  if (voice.readyState >= 1) {
    finalize();
  } else {
    voice.addEventListener('loadedmetadata', finalize, { once: true });
  }
}

function startSectionAudio(sectionIdx, isOpened, startTime = 0) {
  if (sectionIdx < 0 || (sectionIdx === 8 && !isOpened)) {
    stopVoice(false);
    return;
  }
  // Auf iPad/Safari kein removeAttribute+load vor direktem Quellenwechsel -> verhindert Media-Session-Flash im Vollbild!
  stopVoice(true);
  const mySeek = ++seekToken;
  voice.src = `audio/${num(sectionIdx)}.mp3`;
  try { voice.currentTime = 0; } catch (_) {}

  if (startTime > 0) {
    const applyStartSeek = () => {
      if (mySeek !== seekToken) return;
      try {
        const maxT = Number.isFinite(voice.duration) && voice.duration > 0.5 ? voice.duration - 0.15 : startTime;
        const clamped = Math.min(startTime, maxT);
        if (Math.abs(voice.currentTime - clamped) > 0.35) {
          voice.currentTime = clamped;
        }
      } catch (_) {}
      syncCuesFromAudio();
    };
    voice.addEventListener('loadedmetadata', applyStartSeek, { once: true });
    voice.addEventListener('canplay', applyStartSeek, { once: true });
  }
  if (!muted) {
    playVoice();
  }
  ui();
  // Auf Desktop Metadaten der nächsten MP3 sanft vorladen; auf iPad/Touch keine zweite parallele Audio-Pipeline öffnen
  const nextIdx = sectionIdx + 1;
  if (!isCoarse.matches && nextIdx <= 9 && nextIdx !== 8) {
    previewAudio.src = `audio/${num(nextIdx)}.mp3`;
  }
}

function onAudioUnavailable() {
  if (n === 7) startOhanaFallback();
  if (n === 8 && opened) startSpaHintFallback();
  if (n === 9) startFinalFallback();
}

voice.addEventListener('error', () => {
  if (voice.error && voice.getAttribute('src')) {
    missing = true;
    onAudioUnavailable();
    ui();
  }
});
voice.addEventListener('play', () => {
  autoplayBlocked = false;
  ui();
});
voice.addEventListener('pause', ui);
voice.addEventListener('playing', watchFinale);
voice.addEventListener('ended', () => {
  watchFinale();
  ui();
  if (n === 8 && opened) {
    letterAudioFinished = true;
    let didAutoAdvance = false;
    if (letterAutoAllowed && !busy && !drag && k < pages.length - 1) {
      turn(1, null, 0, true, 0.84, true);
      didAutoAdvance = true;
    }
    if (!spaRevealed) {
      spaReady = true;
      applySpaState();
      // 1 Sekunde nach Ende des vorgelesenen Briefes erscheint der sanfte Hinweis unter den funkelnden Sternen
      scheduleFallback(() => {
        if (n === 8 && opened && !spaRevealed) {
          spaHintVisible = true;
          applySpaState();
        }
      }, didAutoAdvance ? 1200 : 1000);
    } else {
      // Bild war schon vor Audioende aufgedeckt -> 4 Sekunden danach automatisch weiterblättern
      maybeSchedulePostLetterTurn();
    }
  }
  if (n >= 0 && n < 9 && can(1)) {
    nextBtn.classList.remove('nudge');
    requestAnimationFrame(() => {
      if (n >= 0 && n < 9 && can(1)) nextBtn.classList.add('nudge');
    });
  }
});
voice.addEventListener('timeupdate', syncCuesFromAudio);

pauseBtn.onclick = () => {
  if (voice.paused || voice.ended) {
    muted = false;
    if (voice.ended) {
      voice.currentTime = 0;
      resetCurrentSectionCueState();
    }
    playVoice();
  } else {
    voice.pause();
  }
  ui();
};

repeatBtn.onclick = () => {
  muted = false;
  autoplayBlocked = false;
  voice.currentTime = 0;
  resetCurrentSectionCueState();
  playVoice();
  ui();
};

muteBtn.onclick = () => {
  muted = !muted;
  if (muted) {
    voice.pause();
    onAudioUnavailable();
  } else if (!missing && voice.getAttribute('src')) {
    if (voice.ended) {
      voice.currentTime = 0;
      resetCurrentSectionCueState();
    }
    playVoice();
  }
  ui();
};

/* ==========================================================================
   Emotionale Höhepunkte: Audio-Synchronisation & Fallback-Choreografie
   ========================================================================== */

function resetCurrentSectionCueState() {
  clearFallbackTimers();
  if (n === 7) {
    ohanaPhase = 0;
    applyOhanaPhase();
    if (muted || missing || autoplayBlocked) startOhanaFallback();
  } else if (n === 8 && opened) {
    spaRevealed = false;
    spaReady = false;
    spaHintVisible = false;
    letterAutoAllowed = true;
    letterAudioFinished = false;
    if (k !== 0) {
      k = 0;
      draw({ fromFlip: true });
    } else {
      applySpaState();
    }
    if (muted || missing || autoplayBlocked) startSpaHintFallback();
  } else if (n === 9) {
    finalLitCount = 0;
    finalLumiShown = false;
    finalLumiSettled = false;
    if (k !== 0) {
      k = 0;
      draw({ fromFlip: true });
    } else {
      applyFinalState();
    }
    if (muted || missing || autoplayBlocked) startFinalFallback();
  }
}

function applyOhanaPhase() {
  const starsEl = spread.querySelector('.ohana-stars');
  const wordEl = spread.querySelector('[data-ohana-word]');
  const restEl = spread.querySelector('[data-ohana-rest]');
  const hintEl = spread.querySelector('[data-ohana-hint]');

  if (starsEl) {
    starsEl.classList.toggle('gathered', ohanaPhase >= 1);
    starsEl.classList.toggle('radiant', ohanaPhase >= 2);
  }
  if (wordEl) {
    wordEl.classList.toggle('is-hidden', ohanaPhase < 2);
    wordEl.classList.toggle('is-shown', ohanaPhase >= 2);
  }
  if (restEl) {
    restEl.classList.toggle('is-hidden', ohanaPhase < 3);
    restEl.classList.toggle('is-shown', ohanaPhase >= 3);
  }
  if (hintEl) {
    hintEl.classList.toggle('is-hidden', ohanaPhase < 4);
    hintEl.classList.toggle('is-shown', ohanaPhase >= 4);
  }
}

function startOhanaFallback() {
  clearFallbackTimers();
  if (reduced.matches) {
    ohanaPhase = 4;
    applyOhanaPhase();
    return;
  }
  if (ohanaPhase < 1) scheduleFallback(() => { if (n === 7 && ohanaPhase < 1) { ohanaPhase = 1; applyOhanaPhase(); } }, 900);
  if (ohanaPhase < 2) scheduleFallback(() => { if (n === 7 && ohanaPhase < 2) { ohanaPhase = 2; applyOhanaPhase(); } }, 2100);
  if (ohanaPhase < 3) scheduleFallback(() => { if (n === 7 && ohanaPhase < 3) { ohanaPhase = 3; applyOhanaPhase(); } }, 4100);
  if (ohanaPhase < 4) scheduleFallback(() => { if (n === 7 && ohanaPhase < 4) { ohanaPhase = 4; applyOhanaPhase(); } }, 5200);
}

function applySpaState() {
  const wrap = spread.querySelector('[data-spa-wrap]');
  if (wrap) {
    wrap.classList.toggle('is-veiled', !spaRevealed);
    wrap.classList.toggle('is-revealed', spaRevealed);
  }
  const veil = spread.querySelector('.spa-veil');
  if (veil) {
    veil.classList.toggle('is-ready', spaReady || spaHintVisible);
  }
  const hintEl = spread.querySelector('[data-spa-hint]');
  if (hintEl) {
    hintEl.classList.toggle('is-visible', spaHintVisible && !spaRevealed);
  }
  const giftPara = spread.querySelector('[data-gift-para]');
  if (giftPara) {
    giftPara.classList.toggle('gift-lit', spaReady || spaRevealed);
  }
}

function startSpaHintFallback() {
  if (spaRevealed) return;
  spaReady = true;
  applySpaState();
  if (reduced.matches) {
    spaHintVisible = true;
    applySpaState();
    return;
  }
  scheduleFallback(() => {
    if (n === 8 && opened && !spaRevealed) {
      spaHintVisible = true;
      applySpaState();
    }
  }, 2400);
}

function maybeSchedulePostLetterTurn() {
  if (n !== 8 || !opened) return;
  if (voice.ended || (Number.isFinite(voice.duration) && voice.duration > 1 && voice.currentTime >= voice.duration - 0.15)) {
    letterAudioFinished = true;
  }
  if (!letterAudioFinished || !spaRevealed) return;
  if (spaNextTimer) return;
  const id = generation;
  spaNextTimer = setTimeout(function attemptTurn() {
    spaNextTimer = null;
    if (id !== generation || n !== 8 || !opened || !letterAudioFinished || !spaRevealed) return;
    if (busy || drag) {
      spaNextTimer = setTimeout(attemptTurn, 220);
      return;
    }
    if (k === pages.length - 1 && can(1)) {
      turn(1, null, 0, true, 0.84, true);
    }
  }, 4000);
}

function revealSpaNow() {
  if (spaRevealed) return;
  spaRevealed = true;
  spaReady = true;
  applySpaState();
  // Fall 2: Sprecher ist schon fertig & Bild wird jetzt angeklickt -> genau 4 Sekunden danach automatisch weiterblättern
  // (Fall 1: Bild wird während des Vorlesens angeklickt -> erst nach Ende des Sprechers + 4 Sekunden automatisch weiterblättern)
  maybeSchedulePostLetterTurn();
}

function applyFinalState() {
  const svgs = spread.querySelectorAll('.final-stars svg');
  svgs.forEach((svg, idx) => {
    svg.classList.toggle('star-lit', idx < finalLitCount);
  });
  const lumi = spread.querySelector('[data-lumi-star]');
  if (lumi) {
    lumi.classList.toggle('is-shown', finalLumiShown);
    lumi.classList.toggle('is-settled', finalLumiShown && finalLumiSettled);
  }
}

function startFinalFallback() {
  clearFallbackTimers();
  if (reduced.matches) {
    finalLitCount = 4;
    finalLumiShown = true;
    applyFinalState();
    return;
  }
  [700, 1250, 1800, 2350].forEach((ms, idx) => {
    scheduleFallback(() => {
      if (n === 9 && finalLitCount < idx + 1) {
        finalLitCount = idx + 1;
        applyFinalState();
      }
    }, ms);
  });
  scheduleFallback(() => {
    if (n === 9 && !finalLumiShown) {
      finalLumiShown = true;
      applyFinalState();
    }
  }, 3150);
}

function syncCuesFromAudio() {
  if (missing || muted || !voice.getAttribute('src')) return;
  const t = voice.currentTime;

  if (n === 7) {
    let targetPhase = 0;
    if (t >= CUES.ohanaLetterHint) targetPhase = 4;
    else if (t >= CUES.ohanaRest) targetPhase = 3;
    else if (t >= CUES.ohanaWord) targetPhase = 2;
    else if (t >= CUES.ohanaGather) targetPhase = 1;
    if (targetPhase > ohanaPhase) {
      ohanaPhase = targetPhase;
      applyOhanaPhase();
    }
  } else if (n === 8 && opened) {
    if (t >= CUES.spaReveal && !spaReady) {
      spaReady = true;
      applySpaState();
      if (!pages[k]?.isSpaPage && !letterAutoAllowed && can(1)) {
        nextBtn.classList.remove('nudge');
        requestAnimationFrame(() => {
          if (n === 8 && can(1)) nextBtn.classList.add('nudge');
        });
      }
    }
    // Automatisches Weiterblättern innerhalb des mehrseitigen Briefes (Abschnitt 08) passend zur Erzählerstimme
    if (
      letterAutoAllowed &&
      !busy &&
      !drag &&
      !voice.paused &&
      k < pages.length - 1
    ) {
      const nextP = pages[k + 1];
      if (nextP && typeof nextP.autoAt === 'number' && t >= nextP.autoAt) {
        turn(1, null, 0, true, 0.84, true);
      }
    }
    // Safari-Absicherung: Falls timeupdate am Ende der Aufnahme ankommt, Timer für das Weiterblättern absichern
    if (
      !letterAudioFinished &&
      Number.isFinite(voice.duration) &&
      voice.duration > 5 &&
      t >= voice.duration - 0.12
    ) {
      letterAudioFinished = true;
      if (spaRevealed) maybeSchedulePostLetterTurn();
    }
  } else if (n === 9) {
    let lit = 0;
    for (let i = 0; i < CUES.finalCount.length; i++) {
      if (t >= CUES.finalCount[i]) lit = i + 1;
    }
    if (lit > finalLitCount) {
      finalLitCount = lit;
      applyFinalState();
    }
    if (t >= CUES.finalLumi && !finalLumiShown) {
      finalLumiShown = true;
      finalLumiSettled = false;
      applyFinalState();
    }
    // Falls Abschnitt 09 mehrere Unterseiten hat (z. B. "Die nächsten Seiten sind noch leer"), passend zum Audio weiterblättern
    if (
      !busy &&
      !drag &&
      !voice.paused &&
      k < pages.length - 1
    ) {
      const nextP = pages[k + 1];
      if (nextP && typeof nextP.autoAt === 'number' && t >= nextP.autoAt) {
        turn(1, null, 0, true, 0.84, true);
      }
    }
  }
}

/* ==========================================================================
   Zeichnen der aktuellen Buchseite
   ========================================================================== */

function draw(options = {}) {
  const p = pages[k];
  if (!p) return;

  spread.innerHTML = renderPageMarkup(p, n, k, pages.length, opened, false);
  attachImageFallbacks(spread, n);

  const canGoNext = can(1);
  nextBtn.hidden = !canGoNext;
  nextBtn.classList.remove('nudge');
  cornerCue.hidden = !canGoNext;
  cornerCue.classList.toggle('intro-peek', !hasTurnedOnce && n === 0 && k === pages.length - 1);

  if (p.seal) {
    const sealBtn = spread.querySelector('.letterbox');
    if (sealBtn) sealBtn.onclick = unseal;
  }

  if (n === 7) {
    if (p.ohana === 'solo') {
      ohanaPhase = Math.max(ohanaPhase, 2);
    }
    applyOhanaPhase();
    const stage = spread.querySelector('[data-ohana-stage]');
    if (stage) {
      stage.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        if (ohanaPhase < 4) {
          ohanaPhase = 4;
          applyOhanaPhase();
        }
      });
    }
  }

  if (n === 8 && opened) {
    if (p.isSpaPage && !spaRevealed) {
      if (voice.ended) {
        spaReady = true;
        if (!spaHintVisible) {
          scheduleFallback(() => {
            if (n === 8 && opened && !spaRevealed) {
              spaHintVisible = true;
              applySpaState();
            }
          }, 1000);
        }
      } else if (muted || missing || autoplayBlocked || voice.paused) {
        startSpaHintFallback();
      }
    }
    applySpaState();
    const veilBtn = spread.querySelector('.spa-veil');
    if (veilBtn) {
      veilBtn.onclick = e => {
        e.stopPropagation();
        revealSpaNow();
      };
    }
    if (k === pages.length - 1 && spaRevealed && (letterAudioFinished || voice.ended)) {
      maybeSchedulePostLetterTurn();
    }
  }

  const last = onLastPage();
  $('close-label').hidden = !last || !(muted || missing || autoplayBlocked);
  homeBtn.title = last ? 'Buch zuklappen' : 'Zum Einband';
  homeBtn.setAttribute('aria-label', homeBtn.title);
  if (n === 9) {
    requestAnimationFrame(watchFinale);
    applyFinalState();
  }

  if (!reduced.matches && !options.fromFlip && (n === 0 || n === 9 || (n === 8 && opened))) {
    spread.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 480, easing: 'ease-out' });
  }

  ui();
}

function enter(sectionIdx, back = false, skipAudio = false, suppressFade = false) {
  clearFallbackTimers();
  n = sectionIdx;
  if (sectionIdx < 8) {
    opened = false;
    spaRevealed = false;
    spaReady = false;
    spaHintVisible = false;
    letterAutoAllowed = true;
    letterAudioFinished = false;
  }
  if (sectionIdx === 8) {
    letterAutoAllowed = !back;
    letterAudioFinished = false;
  }
  if (sectionIdx === 7) {
    ohanaPhase = back || reduced.matches ? 4 : 0;
  }
  if (sectionIdx === 9) {
    finalLitCount = back || reduced.matches ? 4 : 0;
    finalLumiShown = back || reduced.matches;
    finalLumiSettled = back || reduced.matches;
  }

  split();
  k = back ? pages.length - 1 : 0;
  draw({ fromFlip: skipAudio || suppressFade });

  if (!skipAudio) {
    const startAt = typeof pages[k]?.audioStart === 'number' ? pages[k].audioStart : 0;
    startSectionAudio(n, opened, startAt);
  }

  if (n === 7 && !back && (muted || missing || autoplayBlocked)) startOhanaFallback();
  if (n === 9 && !back && (muted || missing || autoplayBlocked)) startFinalFallback();

  imgCache = [];
  const preloadSet = [n - 1, n + 1];
  if (n === 8) preloadSet.push(1);
  for (const j of preloadSet) {
    if (j >= 1 && j <= 8) {
      const m = new Image();
      m.src = `bilder/${num(j)}.jpg`;
      imgCache.push(m);
    }
  }
  if (n === 7 || n === 8) {
    const fm = new Image();
    fm.src = 'bilder/fels.jpg';
    imgCache.push(fm);
  }
}

/* ==========================================================================
   Buch realistisch öffnen, schließen & Wachssiegel brechen
   ========================================================================== */

function cleanupOpenStages() {
  main.querySelectorAll('.open-stage').forEach(el => el.remove());
  book.style.visibility = '';
}

function stopFinaleWriting() {
  if (finaleSparksRaf) {
    cancelAnimationFrame(finaleSparksRaf);
    finaleSparksRaf = 0;
  }
  if (finaleSparksCanvas) {
    const fctx = finaleSparksCanvas.getContext('2d');
    if (fctx) fctx.clearRect(0, 0, finaleSparksCanvas.width, finaleSparksCanvas.height);
  }
}

function startFinaleWriting() {
  stopFinaleWriting();
  if (!greetLine1 || !greetLine2) return;

  if (reduced.matches) {
    greetLine1.style.setProperty('--write-p', '115%');
    greetLine2.style.setProperty('--write-p', '115%');
    if (greetFlourish) {
      greetFlourish.style.setProperty('--flourish-off', '0');
      greetFlourish.classList.add('is-done');
    }
    return;
  }

  greetLine1.style.setProperty('--write-p', '0%');
  greetLine2.style.setProperty('--write-p', '0%');
  if (greetFlourish) {
    greetFlourish.style.setProperty('--flourish-off', '340');
    greetFlourish.classList.remove('is-done');
  }

  const fctx = finaleSparksCanvas ? finaleSparksCanvas.getContext('2d') : null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let cw = window.innerWidth;
  let ch = window.innerHeight;
  if (finaleSparksCanvas && fctx) {
    finaleSparksCanvas.width = Math.round(cw * dpr);
    finaleSparksCanvas.height = Math.round(ch * dpr);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const sparks = [];
  const startTime = performance.now();
  const id = generation;

  function spawnSpark(x, y, burst = 1) {
    for (let i = 0; i < burst; i++) {
      const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.4;
      const spd = 0.35 + Math.random() * 1.45;
      sparks.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 14,
        vx: Math.cos(ang) * spd - 0.15,
        vy: Math.sin(ang) * spd - 0.25,
        size: 1.5 + Math.random() * 3.2,
        life: 0,
        maxLife: 38 + Math.random() * 44,
        star: Math.random() < 0.45,
        rot: Math.random() * Math.PI
      });
    }
  }

  function drawMiniStar(c, x, y, r, alpha, rot) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    c.fillStyle = `rgba(255, 240, 178, ${alpha.toFixed(3)})`;
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 === 0 ? r * 1.9 : r * 0.42;
      const a = (i * Math.PI) / 4;
      if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  function tickFinale(now) {
    if (id !== generation || finale.hidden || document.hidden) {
      finaleSparksRaf = 0;
      return;
    }

    const elapsed = (now - startTime) * 0.001;
    let penX = null;
    let penY = null;

    // Phase 1: "Frohe Weihnachten," handgeschrieben (0.25s .. 2.00s)
    if (elapsed >= 0.25 && elapsed <= 2.05) {
      const p1 = Math.min(1, (elapsed - 0.25) / 1.75);
      const ease1 = p1 < 0.5 ? 2 * p1 * p1 : 1 - Math.pow(-2 * p1 + 2, 2) / 2;
      greetLine1.style.setProperty('--write-p', (ease1 * 114).toFixed(1) + '%');
      const r1 = greetLine1.getBoundingClientRect();
      if (r1.width > 10) {
        penX = r1.left + r1.width * (0.04 + 0.92 * ease1);
        penY = r1.top + r1.height * 0.54 + Math.sin(elapsed * 22) * (r1.height * 0.14);
        spawnSpark(penX, penY, 2);
      }
    } else if (elapsed > 2.05) {
      greetLine1.style.setProperty('--write-p', '115%');
    }

    // Phase 2: "Sabine." handgeschrieben (2.10s .. 3.25s)
    if (elapsed >= 2.10 && elapsed <= 3.30) {
      const p2 = Math.min(1, (elapsed - 2.10) / 1.15);
      const ease2 = p2 < 0.5 ? 2 * p2 * p2 : 1 - Math.pow(-2 * p2 + 2, 2) / 2;
      greetLine2.style.setProperty('--write-p', (ease2 * 114).toFixed(1) + '%');
      const r2 = greetLine2.getBoundingClientRect();
      if (r2.width > 10) {
        penX = r2.left + r2.width * (0.14 + 0.74 * ease2);
        penY = r2.top + r2.height * 0.54 + Math.sin(elapsed * 24) * (r2.height * 0.13);
        spawnSpark(penX, penY, 2);
      }
    } else if (elapsed > 3.30) {
      greetLine2.style.setProperty('--write-p', '115%');
    }

    // Phase 3: Goldener Kalligrafie-Schnörkel darunter (3.25s .. 4.05s)
    if (greetFlourish) {
      if (elapsed >= 3.25 && elapsed <= 4.10) {
        const p3 = Math.min(1, (elapsed - 3.25) / 0.8);
        greetFlourish.style.setProperty('--flourish-off', ((1 - p3) * 340).toFixed(1));
        const rf = greetFlourish.getBoundingClientRect();
        if (rf.width > 10) {
          penX = rf.left + rf.width * (0.06 + 0.88 * p3);
          penY = rf.top + rf.height * 0.5 + Math.sin(p3 * Math.PI * 3) * 6;
          if (Math.random() < 0.65) spawnSpark(penX, penY, 1);
        }
      } else if (elapsed > 4.10) {
        greetFlourish.style.setProperty('--flourish-off', '0');
        if (!greetFlourish.classList.contains('is-done')) {
          greetFlourish.classList.add('is-done');
          const rf = greetFlourish.getBoundingClientRect();
          if (rf.width > 10) spawnSpark(rf.left + rf.width * 0.5, rf.top + rf.height * 0.48, 8);
        }
      }
    }

    // Zeichnen der Schreibspitze & fliegenden Sternfunken
    if (fctx) {
      fctx.clearRect(0, 0, cw, ch);

      if (penX !== null && penY !== null) {
        const glow = fctx.createRadialGradient(penX, penY, 0, penX, penY, 22);
        glow.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
        glow.addColorStop(0.35, 'rgba(255, 214, 102, 0.5)');
        glow.addColorStop(1, 'rgba(255, 185, 62, 0)');
        fctx.fillStyle = glow;
        fctx.beginPath();
        fctx.arc(penX, penY, 22, 0, Math.PI * 2);
        fctx.fill();
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life++;
        if (s.life >= s.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.012;
        s.vx *= 0.99;
        s.rot += 0.03;

        const q = s.life / s.maxLife;
        const alpha = Math.sin(q * Math.PI) * (1 - q * 0.25);
        if (s.star) {
          drawMiniStar(fctx, s.x, s.y, s.size, alpha, s.rot);
        } else {
          const g = fctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 2.4);
          g.addColorStop(0, `rgba(255, 248, 210, ${alpha.toFixed(3)})`);
          g.addColorStop(0.5, `rgba(255, 206, 92, ${(alpha * 0.55).toFixed(3)})`);
          g.addColorStop(1, 'rgba(255, 180, 56, 0)');
          fctx.fillStyle = g;
          fctx.beginPath();
          fctx.arc(s.x, s.y, s.size * 2.4, 0, Math.PI * 2);
          fctx.fill();
        }
      }
    }

    if (elapsed < 5.6 || sparks.length > 0) {
      finaleSparksRaf = requestAnimationFrame(tickFinale);
    } else {
      finaleSparksRaf = 0;
    }
  }

  finaleSparksRaf = requestAnimationFrame(tickFinale);
}

function closeBook() {
  stopFinaleWriting();
  finale.hidden = true;
  main.inert = nav.inert = false;
  generation++;
  clearFallbackTimers();
  cleanupFlipLayers();
  cleanupOpenStages();
  drag = null;
  busy = false;
  n = -1;
  k = 0;
  opened = false;
  spaRevealed = false;
  spaReady = false;
  spaHintVisible = false;
  letterAutoAllowed = true;
  letterAudioFinished = false;
  ohanaPhase = 0;
  finalLitCount = 0;
  finalLumiShown = false;
  finalLumiSettled = false;
  stopVoice();
  document.body.classList.add('is-cover');
  book.hidden = true;
  nav.hidden = true;
  cover.hidden = false;
  cover.classList.add('is-enchanted');
  if (hint) hint.hidden = true;
  sized();
  easeTableZoomTo(1, reduced.matches ? 0 : 760);
  cover.focus({ preventScroll: true });
}

function onLastPage() {
  return n === 9 && k === pages.length - 1;
}

// Nur die letzte Seite schließen. Der Audiotakt bleibt auch nach einer Pause maßgeblich.
function watchFinale() {
  cancelAnimationFrame(cueFrame);
  cueFrame = 0;
  if (!onLastPage() || !finale.hidden || muted || missing || document.hidden) return;
  if (!voice.ended && voice.paused) return;
  if (!busy && !drag && (voice.ended || voice.currentTime >= CUES.finalGreeting)) {
    finishStory();
    return;
  }
  cueFrame = requestAnimationFrame(watchFinale);
}

function finishStory() {
  if (busy || drag || !finale.hidden) return;
  clearFallbackTimers();
  main.inert = nav.inert = true;
  finale.hidden = false;
  finale.focus({ preventScroll: true });
  startFinaleWriting();
  if (reduced.matches) {
    setTableZoom(1);
    showClosedCover();
  } else {
    animateCover(true);
  }
}

function showClosedCover() {
  n = -1;
  busy = false;
  document.body.classList.add('is-cover');
  book.hidden = nav.hidden = true;
  cover.hidden = false;
  cover.classList.add('is-enchanted');
  sized();
  setTableZoom(1);
  // Die letzten gesprochenen Worte vollständig ausklingen lassen.
}

$('restart').onclick = closeBook;
homeBtn.onclick = () => (onLastPage() ? finishStory() : closeBook());

function begin() {
  if (n !== -1 || busy || !finale.hidden) return;
  // Vollbild sofort synchron im Benutzer-Klick/Tap anfordern (Voraussetzung für iPad Safari)
  enterFullscreen();
  document.body.classList.remove('is-cover');
  cover.classList.remove('is-enchanted');
  if (hint) hint.hidden = true;

  if (reduced.matches) {
    cover.hidden = true;
    book.hidden = false;
    nav.hidden = false;
    enter(0, false, false, true);
    setTableZoom(computeOpenTableZoom());
    return;
  }

  // Buch unsichtbar vorbereiten, während der geschlossene Einband noch sichtbar bleibt -> 0 ms Aussetzer/Blinken!
  book.style.visibility = 'hidden';
  book.hidden = false;
  nav.hidden = false;
  enter(0, false, false, true);
  animateCover(false);
}

function animateCover(closing) {
  busy = true;
  const id = generation;
  const bookW = book.clientWidth;
  const bookH = book.clientHeight;
  const spreadMarkup = spread.innerHTML;
  const embossClone = cover.querySelector('.emboss').cloneNode(true);

  const stage = document.createElement('div');
  stage.className = 'open-stage';
  stage.inert = true;
  stage.style.position = 'absolute';
  stage.style.width = bookW + 'px';
  stage.style.height = bookH + 'px';
  stage.style.setProperty('--size', getComputedStyle(book).getPropertyValue('--size'));

  if (!single) {
    // Doppelseite: Das dicke Buch liegt geschlossen mittig (rechte Hälfte zentriert durch -25% Shift),
    // der schwere Ledereinband schwenkt um den echten Buchrücken 180° nach links auf (bzw. beim Finale zu),
    // während das ganze Buch geschmeidig in die Tischmitte gleitet!
    const baseRight = document.createElement('div');
    baseRight.className = 'open-base';
    baseRight.style.clipPath = 'inset(0 0 0 50%)';
    baseRight.innerHTML = spreadMarkup;

    const baseShadow = document.createElement('div');
    baseShadow.className = 'open-base-shadow';
    baseRight.append(baseShadow);

    const lid = document.createElement('div');
    lid.className = 'open-lid';
    lid.style.left = '50%';
    lid.style.width = '50%';

    const lidFront = document.createElement('div');
    lidFront.className = 'open-lid-front';
    lidFront.append(embossClone);
    const frontShade = document.createElement('div');
    frontShade.className = 'open-lid-shade';
    lidFront.append(frontShade);

    const lidBack = document.createElement('div');
    lidBack.className = 'open-lid-back';
    const backInner = document.createElement('div');
    backInner.className = 'open-lid-back-inner';
    backInner.style.width = bookW + 'px';
    backInner.style.height = bookH + 'px';
    backInner.innerHTML = spreadMarkup;
    const backShade = document.createElement('div');
    backShade.className = 'open-lid-shade';
    lidBack.append(backInner, backShade);

    lid.append(lidFront, lidBack);
    stage.append(baseRight, lid);

    const duration = closing ? 2050 : 1260;
    const openZoom = computeOpenTableZoom();
    const startScale = closedBookScale;
    cancelTableZoomAnim();

    function applyPose(eased) {
      setTableZoom(1 + (openZoom - 1) * eased);
      const angle = -eased * 180;
      const shiftX = -25 * (1 - eased);
      const bookScale = startScale + (1 - startScale) * eased;
      const lift = Math.sin(eased * Math.PI);

      stage.style.transform = `scale(${bookScale.toFixed(4)}) translateX(${shiftX.toFixed(2)}%)`;
      lid.style.transform = `rotateY(${angle.toFixed(2)}deg)`;

      frontShade.style.background = `linear-gradient(90deg, rgba(16,8,2,${(0.08 + lift * 0.25).toFixed(3)}) 0%, rgba(255,235,180,${(lift * 0.14).toFixed(3)}) 45%, rgba(12,6,1,${(lift * 0.34).toFixed(3)}) 100%)`;
      backShade.style.background = `linear-gradient(270deg, rgba(36,18,4,${(lift * 0.36).toFixed(3)}) 0%, rgba(255,244,210,${(lift * 0.1).toFixed(3)}) 35%, transparent 75%)`;

      const shadowReach = Math.max(0, 1 - eased * 1.15);
      baseShadow.style.background = `linear-gradient(90deg, rgba(22,10,2,${(0.58 * shadowReach).toFixed(3)}) 50%, rgba(28,14,3,${(0.32 * shadowReach).toFixed(3)}) ${(50 + 38 * shadowReach).toFixed(1)}%, transparent ${(56 + 44 * shadowReach).toFixed(1)}%)`;
    }

    // Startpose sofort synchron setzen, BEVOR Einband/Buch versteckt werden -> kein einziger leerer Frame!
    applyPose(closing ? 1 : 0);
    main.append(stage);
    cover.hidden = true;
    book.style.visibility = 'hidden';

    const fromTime = performance.now();

    function tickOpen(now) {
      if (id !== generation) {
        stage.remove();
        book.style.visibility = '';
        return;
      }
      const q = Math.min(1, Math.max(0, (now - fromTime) / duration));
      const progress = q < 0.5
        ? 4 * q * q * q
        : 1 - Math.pow(-2 * q + 2, 3) / 2;
      applyPose(closing ? 1 - progress : progress);

      if (q < 1) {
        requestAnimationFrame(tickOpen);
      } else {
        book.style.visibility = '';
        stage.remove();
        if (closing) showClosedCover();
        else busy = false;
      }
    }

    requestAnimationFrame(tickOpen);
  } else {
    // Einzelseite (Smartphone): Der schwere Buchdeckel klappt um die linke Bindung nach links auf / zu
    const base = document.createElement('div');
    base.className = 'open-base';
    base.innerHTML = spreadMarkup;
    const baseShadow = document.createElement('div');
    baseShadow.className = 'open-base-shadow';
    base.append(baseShadow);

    const lid = document.createElement('div');
    lid.className = 'open-lid';
    lid.style.left = '0';
    lid.style.width = '100%';

    const lidFront = document.createElement('div');
    lidFront.className = 'open-lid-front';
    lidFront.append(embossClone);
    const frontShade = document.createElement('div');
    frontShade.className = 'open-lid-shade';
    lidFront.append(frontShade);

    const lidBack = document.createElement('div');
    lidBack.className = 'open-lid-back';
    lidBack.style.background = 'linear-gradient(90deg, #1b3824, #102516)';
    lid.append(lidFront, lidBack);

    stage.append(base, lid);

    const duration = closing ? 2050 : 980;

    function applyMobilePose(eased) {
      const angle = -eased * 165;
      const lift = Math.sin(eased * Math.PI);
      lid.style.transform = `rotateY(${angle.toFixed(2)}deg)`;
      frontShade.style.background = `rgba(12,6,1,${(lift * 0.3).toFixed(3)})`;
      const shadowReach = Math.max(0, 1 - eased * 1.1);
      baseShadow.style.background = `linear-gradient(90deg, rgba(22,10,2,${(0.55 * shadowReach).toFixed(3)}) 0%, rgba(28,14,3,${(0.24 * shadowReach).toFixed(3)}) ${(70 * shadowReach).toFixed(1)}%, transparent 98%)`;
    }

    applyMobilePose(closing ? 1 : 0);
    main.append(stage);
    cover.hidden = true;
    book.style.visibility = 'hidden';

    const fromTime = performance.now();

    function tickOpenMobile(now) {
      if (id !== generation) {
        stage.remove();
        book.style.visibility = '';
        return;
      }
      const q = Math.min(1, Math.max(0, (now - fromTime) / duration));
      const progress = q < 0.5
        ? 4 * q * q * q
        : 1 - Math.pow(-2 * q + 2, 3) / 2;
      applyMobilePose(closing ? 1 - progress : progress);

      if (q < 1) {
        requestAnimationFrame(tickOpenMobile);
      } else {
        book.style.visibility = '';
        stage.remove();
        if (closing) showClosedCover();
        else busy = false;
      }
    }

    requestAnimationFrame(tickOpenMobile);
  }
}

cover.onclick = begin;
if (hint) hint.onclick = begin;

function unseal() {
  if (busy || opened || n !== 8) return;
  opened = true;
  spaRevealed = false;
  spaReady = false;
  spaHintVisible = false;
  letterAutoAllowed = true;
  letterAudioFinished = false;
  const overlay = spread.cloneNode(true);
  overlay.removeAttribute('id');
  overlay.className = 'layer';
  overlay.style.cssText = 'z-index:9;pointer-events:none';
  book.append(overlay);

  split();
  k = 0;
  draw({ fromFlip: true });
  startSectionAudio(8, true);

  if (reduced.matches) {
    overlay.remove();
    return;
  }

  busy = true;
  const id = generation;
  const sealEl = overlay.querySelector('.seal');
  const flapEl = overlay.querySelector('.envelope-flap');
  const envEl = overlay.querySelector('.letterbox');
  const noteEl = overlay.querySelector('.note');
  const letterEl = spread.querySelector('.letter');

  if (sealEl) {
    sealEl.animate(
      [
        { transform: 'scale(1) rotate(0deg)', opacity: 1 },
        { transform: 'scale(1.16) rotate(-14deg) translateY(-8px)', opacity: 0.9, offset: 0.45 },
        { transform: 'scale(0.82) rotate(-28deg) translateY(-28px)', opacity: 0 }
      ],
      { duration: 500, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
    );
  }
  if (noteEl) {
    noteEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 360, fill: 'forwards' });
  }

  if (flapEl) {
    flapEl.animate(
      [
        { transform: 'rotateX(0deg)' },
        { transform: 'rotateX(172deg)', filter: 'brightness(1.06)' }
      ],
      { delay: 280, duration: 660, easing: 'cubic-bezier(0.32, 0.08, 0.24, 1)', fill: 'forwards' }
    );
  }

  if (letterEl) {
    letterEl.animate(
      [
        { opacity: 0, transform: 'scaleY(0.88) translateY(10px)' },
        { opacity: 1, transform: 'scaleY(1) translateY(0)' }
      ],
      { delay: 480, duration: 920, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
    );
  }

  const finishAnim = (envEl || overlay).animate(
    [
      { opacity: 1, transform: 'rotate(-2.4deg) translateY(0)' },
      { opacity: 1, transform: 'rotate(-1.2deg) translateY(0)', offset: 0.56 },
      { opacity: 0, transform: 'rotate(2deg) translateY(14%) scale(0.96)' }
    ],
    { duration: 1460, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' }
  );

  overlay.animate(
    [
      { opacity: 1 },
      { opacity: 1, offset: 0.62 },
      { opacity: 0 }
    ],
    { duration: 1480, fill: 'forwards' }
  );

  finishAnim.finished.then(() => {
    overlay.remove();
    if (id === generation) busy = false;
  }).catch(() => {
    overlay.remove();
    if (id === generation) busy = false;
  });
}

/* ==========================================================================
   Echtes weiches Einzelblatt-Umblättern (Page-Curl Geometrie ohne Cover)
   ========================================================================== */

function can(d) {
  if (n < 0) return false;
  if (d < 0) return true;
  if (pages[k]?.seal) return false;
  return k < pages.length - 1 || n < 9;
}

function peekTarget(d) {
  if (!can(d)) return null;
  if (k + d >= 0 && k + d < pages.length) {
    return {
      close: false,
      sameSection: true,
      section: n,
      pageIdx: k + d,
      pages,
      opened
    };
  }
  if (n + d < 0) {
    return { close: true, sameSection: false, section: -1 };
  }
  const targetSection = n + d;
  const targetOpened = targetSection === 8 ? (d < 0 ? opened : false) : false;
  const targetPages = computePagesFor(targetSection, targetOpened);
  return {
    close: false,
    sameSection: false,
    section: targetSection,
    pageIdx: d < 0 ? targetPages.length - 1 : 0,
    pages: targetPages,
    opened: targetOpened
  };
}

function cleanupFlipLayers() {
  book.querySelectorAll('.curl-stage').forEach(el => el.remove());
  spread.style.visibility = '';
}

/* Sutherland-Hodgman Halbebenen-Clipping eines Polygons: keepSide = +1 behält dot >= 0, -1 behält dot <= 0 */
function clipPolyHalfPlane(poly, mx, my, nx, ny, keepSide) {
  const out = [];
  const len = poly.length;
  if (!len) return out;
  for (let i = 0; i < len; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % len];
    const da = ((a.x - mx) * nx + (a.y - my) * ny) * keepSide;
    const db = ((b.x - mx) * nx + (b.y - my) * ny) * keepSide;
    const inA = da >= -1e-4;
    const inB = db >= -1e-4;
    if (inA && inB) {
      out.push(b);
    } else if (inA && !inB) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    } else if (!inA && inB) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(b);
    }
  }
  return out;
}

function polyToCss(poly) {
  if (!poly || poly.length < 3) return 'polygon(0px 0px, 0px 0px, 0px 0px)';
  return 'polygon(' + poly.map(p => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ') + ')';
}

function reflectPoint(p, mx, my, nx, ny) {
  const d = (p.x - mx) * nx + (p.y - my) * ny;
  return { x: p.x - 2 * d * nx, y: p.y - 2 * d * ny };
}

function clampToSpine(px, py, spineX, cy, otherY, pw, diag) {
  let dx = px - spineX;
  let dy = py - cy;
  let dist = Math.hypot(dx, dy);
  if (dist > pw && dist > 1e-4) {
    const s = pw / dist;
    px = spineX + dx * s;
    py = cy + dy * s;
  }
  dx = px - spineX;
  dy = py - otherY;
  dist = Math.hypot(dx, dy);
  if (dist > diag && dist > 1e-4) {
    const s = diag / dist;
    px = spineX + dx * s;
    py = otherY + dy * s;
  }
  return { x: px, y: py };
}

function makeSingleSheetInner(bookW, bookH, offsetX, offsetY, innerHtml, sectionIdx) {
  const inner = document.createElement('div');
  inner.className = 'curl-sheet-inner';
  inner.style.width = bookW + 'px';
  inner.style.height = bookH + 'px';
  inner.style.left = (-offsetX) + 'px';
  inner.style.top = (-offsetY) + 'px';
  if (innerHtml) {
    inner.innerHTML = innerHtml;
    attachImageFallbacks(inner, sectionIdx);
  }
  return inner;
}

function createFlipRig(d, grabNormY = 0.84) {
  const target = peekTarget(d);
  if (!target) return null;

  const bookW = book.clientWidth;
  const bookH = book.clientHeight;
  const padT = bookH * PAGE_INSET.top;
  const padB = bookH * PAGE_INSET.bottom;
  const ph = bookH - padT - padB;

  if (target.pages?.[target.pageIdx]?.isSpaPage) {
    target.pages[target.pageIdx].left = artHtml(8, { spaVeil: true });
  }
  const targetHtml = target.close
    ? ''
    : renderPageMarkup(target.pages[target.pageIdx], target.section, target.pageIdx, target.pages.length, target.opened, true);
  const currentHtml = spread.innerHTML;

  const stage = document.createElement('div');
  stage.className = 'curl-stage';
  stage.inert = true;

  const topGrab = grabNormY < 0.42;
  const cy = topGrab ? 0 : ph;
  const otherY = topGrab ? ph : 0;

  let rig;

  if (!single) {
    const padL = bookW * PAGE_INSET.left;
    const spineX = bookW * 0.5;
    const pw = spineX - padL;
    const activeLeft = d > 0 ? spineX : padL;
    const otherLeft = d > 0 ? padL : spineX;

    const underLayer = document.createElement('div');
    underLayer.className = 'curl-sheet';
    underLayer.style.left = activeLeft + 'px';
    underLayer.style.top = padT + 'px';
    underLayer.style.width = pw + 'px';
    underLayer.style.height = ph + 'px';
    if (!target.close) {
      underLayer.append(makeSingleSheetInner(bookW, bookH, activeLeft, padT, targetHtml, target.section));
    } else {
      const blank = document.createElement('div');
      blank.className = 'curl-back-blank';
      underLayer.append(blank);
    }
    const underShadow = document.createElement('div');
    underShadow.className = 'curl-under-shadow';
    underLayer.append(underShadow);

    const frontLayer = document.createElement('div');
    frontLayer.className = 'curl-sheet';
    frontLayer.style.left = activeLeft + 'px';
    frontLayer.style.top = padT + 'px';
    frontLayer.style.width = pw + 'px';
    frontLayer.style.height = ph + 'px';
    frontLayer.append(makeSingleSheetInner(bookW, bookH, activeLeft, padT, currentHtml, n));
    const frontShade = document.createElement('div');
    frontShade.className = 'curl-shade';
    frontLayer.append(frontShade);

    const backWrap = document.createElement('div');
    backWrap.className = 'curl-back-wrap';
    backWrap.style.left = '0px';
    backWrap.style.top = '0px';
    backWrap.style.width = bookW + 'px';
    backWrap.style.height = bookH + 'px';

    const backPage = document.createElement('div');
    backPage.className = 'curl-back-page';
    backPage.style.width = pw + 'px';
    backPage.style.height = ph + 'px';
    if (!target.close) {
      backPage.append(makeSingleSheetInner(bookW, bookH, otherLeft, padT, targetHtml, target.section));
    } else {
      const blank = document.createElement('div');
      blank.className = 'curl-back-blank';
      backPage.append(blank);
    }
    const backShade = document.createElement('div');
    backShade.className = 'curl-shade';
    backWrap.append(backPage, backShade);

    stage.append(underLayer, frontLayer, backWrap);
    book.append(stage);

    rig = {
      mode: 'double',
      d,
      target,
      stage,
      underLayer,
      underShadow,
      frontLayer,
      frontShade,
      backWrap,
      backPage,
      backShade,
      bookW,
      bookH,
      padL,
      padT,
      spineX,
      pw,
      ph,
      activeLeft,
      cy,
      otherY,
      topGrab,
      diag: Math.hypot(pw, ph)
    };
  } else {
    const pw = bookW * (1 - PAGE_INSET.right * 2);
    const activeLeft = 0;

    const reverseSingle = d < 0;
    const bottomHtml = reverseSingle ? currentHtml : targetHtml;
    const bottomSec = reverseSingle ? n : target.section;
    const topHtml = reverseSingle ? targetHtml : currentHtml;
    const topSec = reverseSingle ? target.section : n;

    const underLayer = document.createElement('div');
    underLayer.className = 'curl-sheet';
    underLayer.style.left = activeLeft + 'px';
    underLayer.style.top = padT + 'px';
    underLayer.style.width = pw + 'px';
    underLayer.style.height = ph + 'px';
    if (bottomHtml) {
      underLayer.append(makeSingleSheetInner(bookW, bookH, activeLeft, padT, bottomHtml, bottomSec));
    } else {
      const blank = document.createElement('div');
      blank.className = 'curl-back-blank';
      underLayer.append(blank);
    }
    const underShadow = document.createElement('div');
    underShadow.className = 'curl-under-shadow';
    underLayer.append(underShadow);

    const frontLayer = document.createElement('div');
    frontLayer.className = 'curl-sheet';
    frontLayer.style.left = activeLeft + 'px';
    frontLayer.style.top = padT + 'px';
    frontLayer.style.width = pw + 'px';
    frontLayer.style.height = ph + 'px';
    if (topHtml) {
      frontLayer.append(makeSingleSheetInner(bookW, bookH, activeLeft, padT, topHtml, topSec));
    } else {
      const blank = document.createElement('div');
      blank.className = 'curl-back-blank';
      frontLayer.append(blank);
    }
    const frontShade = document.createElement('div');
    frontShade.className = 'curl-shade';
    frontLayer.append(frontShade);

    const backWrap = document.createElement('div');
    backWrap.className = 'curl-back-wrap';
    backWrap.style.left = '0px';
    backWrap.style.top = '0px';
    backWrap.style.width = bookW + 'px';
    backWrap.style.height = bookH + 'px';

    const backPage = document.createElement('div');
    backPage.className = 'curl-back-page';
    backPage.style.width = pw + 'px';
    backPage.style.height = ph + 'px';
    const blankBack = document.createElement('div');
    blankBack.className = 'curl-back-blank';
    backPage.append(blankBack);
    const backShade = document.createElement('div');
    backShade.className = 'curl-shade';
    backWrap.append(backPage, backShade);

    stage.append(underLayer, frontLayer, backWrap);
    book.append(stage);

    rig = {
      mode: 'single',
      reverseSingle,
      d,
      target,
      stage,
      underLayer,
      underShadow,
      frontLayer,
      frontShade,
      backWrap,
      backPage,
      backShade,
      bookW,
      bookH,
      padL: 0,
      padT,
      spineX: 0,
      pw,
      ph,
      activeLeft: 0,
      cy,
      otherY,
      topGrab,
      diag: Math.hypot(pw, ph)
    };
  }

  return rig;
}

function poseRig(rig, r, pointerNormY = null) {
  const clampedR = Math.max(0, Math.min(1, r));
  const effR = rig.mode === 'single' && rig.reverseSingle ? (1 - clampedR) : clampedR;
  const { pw, ph, cy, otherY, topGrab, diag, activeLeft, padT } = rig;

  const isRightToLeft = rig.mode === 'single' ? true : rig.d > 0;
  const cornerX = isRightToLeft ? pw : 0;
  const localSpineX = isRightToLeft ? 0 : pw;

  const liftSign = topGrab ? 1 : -1;
  const arcLift = Math.sin(effR * Math.PI) * ph * 0.17 * liftSign;
  let targetPx;
  if (isRightToLeft) {
    targetPx = pw - effR * (2 * pw);
  } else {
    targetPx = effR * (2 * pw);
  }
  let targetPy = cy + arcLift;
  if (pointerNormY !== null && effR > 0.01 && effR < 0.99) {
    const ptrY = Math.max(-ph * 0.15, Math.min(ph * 1.15, pointerNormY * ph));
    const blend = Math.sin(effR * Math.PI);
    targetPy += ((ptrY - cy) * 0.34 * blend - arcLift * 0.55) * (rig.grip ?? 1);
  }

  if (effR <= 0.002) {
    rig.underLayer.style.clipPath = 'polygon(0px 0px, 0px 0px, 0px 0px)';
    rig.frontLayer.style.clipPath = `polygon(0px 0px, ${pw}px 0px, ${pw}px ${ph}px, 0px ${ph}px)`;
    rig.backWrap.style.clipPath = 'polygon(0px 0px, 0px 0px, 0px 0px)';
    rig.underShadow.style.opacity = '0';
    rig.frontShade.style.opacity = '0';
    rig.backShade.style.opacity = '0';
    return;
  }

  if (effR >= 0.998) {
    rig.underLayer.style.clipPath = `polygon(0px 0px, ${pw}px 0px, ${pw}px ${ph}px, 0px ${ph}px)`;
    rig.frontLayer.style.clipPath = 'polygon(0px 0px, 0px 0px, 0px 0px)';
    if (rig.mode === 'double') {
      const destLeft = isRightToLeft ? rig.padL : rig.spineX;
      rig.backWrap.style.clipPath = `polygon(${destLeft}px ${padT}px, ${destLeft + pw}px ${padT}px, ${destLeft + pw}px ${padT + ph}px, ${destLeft}px ${padT + ph}px)`;
      rig.backPage.style.transform = `translate(${destLeft.toFixed(1)}px, ${padT.toFixed(1)}px) rotate(0rad)`;
    } else {
      rig.backWrap.style.clipPath = 'polygon(0px 0px, 0px 0px, 0px 0px)';
    }
    rig.underShadow.style.opacity = '0';
    rig.frontShade.style.opacity = '0';
    rig.backShade.style.opacity = '0';
    return;
  }

  const P = clampToSpine(targetPx, targetPy, localSpineX, cy, otherY, pw, diag);

  const mx = (cornerX + P.x) * 0.5;
  const my = (cy + P.y) * 0.5;
  const dx = cornerX - P.x;
  const dy = cy - P.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return;
  const nx = dx / dist;
  const ny = dy / dist;

  const rect = [
    { x: 0, y: 0 },
    { x: pw, y: 0 },
    { x: pw, y: ph },
    { x: 0, y: ph }
  ];
  const polyUnder = clipPolyHalfPlane(rect, mx, my, nx, ny, 1);
  const polyFlat = clipPolyHalfPlane(rect, mx, my, nx, ny, -1);

  rig.underLayer.style.clipPath = polyToCss(polyUnder);
  rig.frontLayer.style.clipPath = polyToCss(polyFlat);

  const polyBackGlobal = polyUnder.map(pt => {
    const ref = reflectPoint(pt, mx, my, nx, ny);
    return { x: activeLeft + ref.x, y: padT + ref.y };
  });
  rig.backWrap.style.clipPath = polyToCss(polyBackGlobal);

  let oBackLocal, uVec;
  if (isRightToLeft) {
    oBackLocal = reflectPoint({ x: pw, y: 0 }, mx, my, nx, ny);
    const refSpineTop = reflectPoint({ x: 0, y: 0 }, mx, my, nx, ny);
    uVec = { x: refSpineTop.x - oBackLocal.x, y: refSpineTop.y - oBackLocal.y };
  } else {
    oBackLocal = reflectPoint({ x: pw, y: 0 }, mx, my, nx, ny);
    const refOuterTop = reflectPoint({ x: 0, y: 0 }, mx, my, nx, ny);
    uVec = { x: refOuterTop.x - oBackLocal.x, y: refOuterTop.y - oBackLocal.y };
  }
  const backAngle = Math.atan2(uVec.y, uVec.x);
  const backTx = activeLeft + oBackLocal.x;
  const backTy = padT + oBackLocal.y;
  rig.backPage.style.transform = `translate(${backTx.toFixed(2)}px, ${backTy.toFixed(2)}px) rotate(${backAngle.toFixed(5)}rad)`;

  const bend = Math.sin(effR * Math.PI);
  const foldAngle = Math.atan2(ny, nx);
  const shadeIntensity = Math.min(1, bend * 1.45);
  const rollW = Math.max(26, Math.min(72, pw * 0.16 * (0.55 + 0.55 * bend)));
  const castW = Math.max(24, Math.min(82, pw * 0.19 * (0.45 + 0.65 * bend)));

  const underW = rig.underLayer.clientWidth || pw;
  const underH = rig.underLayer.clientHeight || ph;
  const uShiftX = mx - underW * 0.5;
  const uShiftY = my - underH * 0.5;
  rig.underShadow.style.opacity = (shadeIntensity * 0.92).toFixed(3);
  rig.underShadow.style.transform = `translate(${uShiftX.toFixed(1)}px, ${uShiftY.toFixed(1)}px) rotate(${foldAngle.toFixed(4)}rad)`;
  rig.underShadow.style.background = `linear-gradient(90deg, transparent 50%, rgba(28,12,2,0.46) 50%, rgba(42,20,4,0.24) calc(50% + ${(castW * 0.35).toFixed(1)}px), rgba(42,20,4,0.06) calc(50% + ${(castW * 0.78).toFixed(1)}px), transparent calc(50% + ${castW.toFixed(1)}px))`;

  rig.frontShade.style.opacity = (shadeIntensity * 0.55).toFixed(3);
  rig.frontShade.style.transform = `translate(${uShiftX.toFixed(1)}px, ${uShiftY.toFixed(1)}px) rotate(${foldAngle.toFixed(4)}rad)`;
  rig.frontShade.style.background = `linear-gradient(270deg, transparent 50%, rgba(58,32,6,0.26) 50%, rgba(84,48,12,0.08) calc(50% + ${(rollW * 0.6).toFixed(1)}px), transparent calc(50% + ${(rollW * 1.1).toFixed(1)}px))`;

  const bShiftX = (activeLeft + mx) - rig.bookW * 0.5;
  const bShiftY = (padT + my) - rig.bookH * 0.5;
  rig.backShade.style.opacity = (shadeIntensity * 0.95).toFixed(3);
  rig.backShade.style.transform = `translate(${bShiftX.toFixed(1)}px, ${bShiftY.toFixed(1)}px) rotate(${foldAngle.toFixed(4)}rad)`;
  rig.backShade.style.background = `linear-gradient(270deg, transparent 50%, rgba(52,26,4,0.34) 50%, rgba(255,248,224,0.42) calc(50% + ${(rollW * 0.28).toFixed(1)}px), rgba(255,242,205,0.22) calc(50% + ${(rollW * 0.56).toFixed(1)}px), rgba(74,42,10,0.12) calc(50% + ${(rollW * 0.95).toFixed(1)}px), transparent calc(50% + ${(rollW * 1.45).toFixed(1)}px))`;
}

function teardownRig(rig) {
  if (!rig) return;
  rig.stage?.remove();
  spread.style.visibility = '';
}

function commitTarget(target, d, audioAlreadyStarted) {
  hasTurnedOnce = true;
  if (target.close) {
    closeBook();
    return;
  }
  if (target.sameSection) {
    k = target.pageIdx;
    draw({ fromFlip: true });
    return;
  }
  enter(target.section, d < 0, audioAlreadyStarted);
}

function syncManualSubpageAudio(targetPage) {
  if (!targetPage || typeof targetPage.audioStart !== 'number') return;
  const targetTime = targetPage.audioStart;
  if (n === 8 && opened) {
    letterAudioFinished = false;
    if (targetTime < CUES.spaReveal) spaReady = false;
  }
  if (n === 9) {
    if (targetTime < CUES.finalCount[0]) {
      finalLitCount = 0;
      finalLumiShown = false;
      finalLumiSettled = false;
    } else if (targetTime >= CUES.finalLumi) {
      finalLitCount = 4;
      finalLumiShown = true;
      finalLumiSettled = true;
    }
  }
  seekVoiceTo(targetTime, !muted);
}

function turn(d, rig = null, startR = 0, commit = true, grabNormY = 0.84, isAuto = false) {
  if (busy || !can(d)) {
    teardownRig(rig);
    return;
  }
  const target = rig ? rig.target : peekTarget(d);
  if (!target) {
    teardownRig(rig);
    return;
  }

  // Wenn Sabine im Brief manuell zurückblättert, respektieren wir das und blättern nicht gegen sie an
  if (!isAuto && commit && n === 8 && opened) {
    clearSpaNextTimer();
    if (d < 0) letterAutoAllowed = false;
    else if (d > 0) letterAutoAllowed = true;
  }

  // Auf Abschnitt 09: beim Weiterblättern zur nächsten Unterseite bleibt der Lumi-Stern ruhig eingebunden
  if (commit && target.sameSection && n === 9 && finalLumiShown) {
    finalLumiSettled = true;
  }

  const targetPage = target.pages?.[target.pageIdx];

  if (reduced.matches) {
    teardownRig(rig);
    if (commit) {
      if (target.sameSection && !isAuto) syncManualSubpageAudio(targetPage);
      commitTarget(target, d, false);
    }
    return;
  }

  busy = true;
  const id = generation;
  if (!rig) {
    rig = createFlipRig(d, grabNormY);
    if (!rig) {
      busy = false;
      return;
    }
    poseRig(rig, startR, null);
  }

  let audioStartedEarly = false;
  if (commit) {
    if (!target.sameSection) {
      if (target.close) {
        stopVoice();
      } else {
        const startAt = typeof targetPage?.audioStart === 'number' ? targetPage.audioStart : 0;
        startSectionAudio(target.section, target.opened, startAt);
        audioStartedEarly = true;
      }
    } else if (!isAuto) {
      // Manuelles Vor- oder Zurückblättern innerhalb eines mehrseitigen Abschnitts (z. B. Brief / Schluss):
      // Audio springt direkt zur passenden Stelle der neu aufgeschlagenen Seite!
      syncManualSubpageAudio(targetPage);
    }
  }

  const endR = commit ? 1 : 0;
  const fromTime = performance.now();
  const duration = commit ? Math.max(280, (1 - startR) * 820) : Math.max(220, startR * 400);

  function tick(now) {
    if (id !== generation) {
      teardownRig(rig);
      return;
    }
    const q = Math.min(1, Math.max(0, (now - fromTime) / duration));
    const eased = q < 0.5
      ? 2 * q * q
      : 1 - Math.pow(-2 * q + 2, 2) / 2;
    rig.grip = Math.max(0, 1 - q * 4);
    poseRig(rig, startR + (endR - startR) * eased, rig.releaseY ?? null);

    if (q < 1) {
      requestAnimationFrame(tick);
    } else {
      teardownRig(rig);
      busy = false;
      if (commit) {
        commitTarget(target, d, audioStartedEarly);
      }
    }
  }

  requestAnimationFrame(tick);
}

nextBtn.onclick = () => turn(1);
prevBtn.onclick = () => turn(-1);

/* ==========================================================================
   Touch-, Maus- und Tastatursteuerung
   ========================================================================== */

book.addEventListener('pointerdown', e => {
  if (busy || drag || e.button !== 0 || e.target.closest('button')) return;
  const rect = book.getBoundingClientRect();
  const normY = Math.max(0.08, Math.min(0.95, (e.clientY - rect.top) / Math.max(1, rect.height)));
  drag = {
    x: e.clientX,
    y: e.clientY,
    normY,
    id: e.pointerId,
    t: performance.now(),
    r: 0,
    d: 0,
    rig: null
  };
  try {
    book.setPointerCapture(e.pointerId);
  } catch (_) {}
});

book.addEventListener('pointermove', e => {
  if (!drag && e.pointerType === 'mouse' && n >= 0 && can(1)) {
    const rect = book.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    cornerCue.classList.toggle('is-peeking', rx > 0.78 && ry > 0.68);
  }

  const a = drag;
  if (!a || e.pointerId !== a.id) return;
  const dx = a.x - e.clientX;
  const dy = a.y - e.clientY;

  if (!a.d) {
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.1) return;
    const dir = Math.sign(dx);
    if (!can(dir)) {
      drag = null;
      return;
    }
    a.d = dir;
    if (!reduced.matches) {
      a.rig = createFlipRig(dir, a.normY);
    }
  }

  const rect = book.getBoundingClientRect();
  const padT = rect.height * PAGE_INSET.top;
  const ph = rect.height * (1 - PAGE_INSET.top - PAGE_INSET.bottom);
  const pointerNormY = (e.clientY - rect.top - padT) / Math.max(1, ph);

  const span = book.clientWidth * (single ? 0.84 : 0.76);
  a.r = Math.min(0.99, Math.max(0, (dx * a.d) / Math.max(120, span)));
  if (a.rig && !reduced.matches) {
    a.rig.releaseY = pointerNormY;
    poseRig(a.rig, a.r, pointerNormY);
  }
});

book.addEventListener('pointerleave', () => {
  cornerCue.classList.remove('is-peeking');
});

book.addEventListener('pointerup', e => {
  const a = drag;
  if (!a || a.id !== e.pointerId) return;
  drag = null;

  if (a.d) {
    const dt = Math.max(1, performance.now() - a.t);
    const fastFlick = a.r > 0.11 && dt < 270;
    const commit = a.r >= 0.3 || fastFlick;
    turn(a.d, a.rig, a.r, commit, a.normY);
  } else if (Math.abs(e.clientX - a.x) < 10 && Math.abs(e.clientY - a.y) < 10) {
    const rect = book.getBoundingClientRect();
    const f = (a.x - rect.left) / rect.width;
    if (f < 0.21) turn(-1, null, 0, true, a.normY);
    else if (f > 0.79) turn(1, null, 0, true, a.normY);
  }
});

function cancelDrag() {
  if (!drag) return;
  teardownRig(drag.rig);
  drag = null;
}
book.addEventListener('pointercancel', cancelDrag);
book.addEventListener('lostpointercapture', cancelDrag);

document.addEventListener('keydown', e => {
  if (e.repeat || !finale.hidden) return;
  if (n < 0) return;
  if (drag || busy) return;

  if (e.key === 'ArrowRight') {
    e.preventDefault();
    turn(1);
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault();
    turn(-1);
  } else if (e.code === 'Space' && !e.target.closest('button')) {
    e.preventDefault();
    if (!pauseBtn.disabled) pauseBtn.click();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!voice.paused) voice.pause();
    stopAmbient();
  } else {
    startAmbient();
    requestAnimationFrame(watchFinale);
  }
});

/* Resize & Ausrichtungswechsel: Leseposition und laufendes Audio exakt erhalten! */
let resizeTimer = null;
function handleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    if (n < 0) {
      sized();
      setTableZoom(1);
      renderWideTable();
      resizeAmbient();
      return;
    }
    if (busy || drag) {
      handleResize();
      return;
    }
    const oldPage = pages[k];
    const oldLen = pages.length;
    const ratio = k / Math.max(1, oldLen - 1);
    split();

    let nextIdx = -1;
    if (oldPage) {
      const snippet = (oldPage.html || '').replace(/<[^>]*>/g, '').trim().slice(0, 28);
      nextIdx = pages.findIndex(p =>
        oldPage.seal ? p.seal :
        oldPage.ohanaPart ? p.ohanaPart === oldPage.ohanaPart || p.ohana === 'full' :
        oldPage.ohana ? p.ohana === oldPage.ohana || Boolean(p.ohana) :
        oldPage.isParisArt ? p.isParisArt || p.isParisPage :
        oldPage.isFelsArt ? p.isFelsArt || p.isFelsPage :
        oldPage.isSpaPage && oldPage.image ? p.isSpaPage :
        oldPage.image ? p.image :
        snippet && (p.html || '').replace(/<[^>]*>/g, '').includes(snippet)
      );
    }
    k = nextIdx >= 0 ? nextIdx : Math.min(pages.length - 1, Math.round(ratio * (pages.length - 1)));
    draw({ fromFlip: true });
    setTableZoom(n >= 0 ? computeOpenTableZoom() : 1);
    renderWideTable();
    resizeAmbient();
  }, 150);
}

window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(handleResize);
}

/* ==========================================================================
   Grafisch verbreiterter Holztisch (3-Slice ohne Verzerrung von Torte/Kerze/Tee)
   + flüssiger Kamerazoom beim Auf- & Zuklappen + Atmosphäre (Kerze, Dampf, Funken)
   ========================================================================== */

const SRC_TABLE_W = 1672;
const SRC_TABLE_H = 941;
const SLICE_L = 385;   // Links: Kerze, Torte, Tannenzweige (immer 100 % proportional, nie oval)
const SLICE_R = 437;   // Rechts: Ingwertee, Ingwer, Kompass, Tannenzweige (immer 100 % proportional)
const TABLE_ORIGIN_Y = 0.5;

// Original-Pixelkoordinaten in assets/Tisch.webp (1672x941)
const CANDLE_SRC = { x: 140.8, y: 0.104 * SRC_TABLE_H, side: 'left' };
const TEA_SRC = { x: 1458, y: 0.355 * SRC_TABLE_H, side: 'right' };

let tableZoom = 1;
let tableZoomRaf = 0;
let tableImgReady = false;
const tableImg = new Image();
tableImg.src = 'assets/Tisch.webp';
const tableBgCtx = tableBgCanvas ? tableBgCanvas.getContext('2d') : null;
const featherCanvas = document.createElement('canvas');
const featherCtx = featherCanvas.getContext('2d');

function getTableMetrics(vw, vh) {
  const aspect = vw / Math.max(1, vh);
  // Hochformat (Smartphone): klassischer proportionaler Cover-Zuschnitt
  if (vw <= vh) {
    const s = Math.max(vw / SRC_TABLE_W, vh / SRC_TABLE_H);
    const drawW = SRC_TABLE_W * s;
    const drawH = SRC_TABLE_H * s;
    return {
      mode: 'cover',
      extraWood: 0,
      curW: SRC_TABLE_W,
      s,
      drawW,
      drawH,
      ox: (vw - drawW) * 0.5,
      oy: (vh - drawH) * 0.5
    };
  }
  // Sehr breites Querformat (16:9 / Ultrawide): 3-Slice-Holzmitte, immer 1:1 proportional (sx === sy)
  if (aspect >= 1.72) {
    const extraWood = Math.max(220, Math.round(SRC_TABLE_H * aspect - SRC_TABLE_W));
    const curW = SRC_TABLE_W + extraWood;
    const s = Math.max(vw / curW, vh / SRC_TABLE_H);
    const drawW = curW * s;
    const drawH = SRC_TABLE_H * s;
    return {
      mode: 'wide',
      extraWood,
      curW,
      s,
      drawW,
      drawH,
      ox: (vw - drawW) * 0.5,
      oy: (vh - drawH) * 0.5
    };
  }
  // iPad Querformat (4:3 / 1,44) & 16:10 Laptop:
  // Kompletter Tisch in voller Breite sichtbar (ganze Kerze, ganze Torte, ganzes Teeglas, 100 % rund!),
  // oben & unten nahtlos mit echter Walnussholz-Maserung ergänzt!
  const s = vw / SRC_TABLE_W;
  const drawW = vw;
  const drawH = SRC_TABLE_H * s;
  return {
    mode: 'fitWidth',
    extraWood: 0,
    curW: SRC_TABLE_W,
    s,
    drawW,
    drawH,
    ox: 0,
    oy: (vh - drawH) * 0.5
  };
}

function renderWideTable() {
  if (!tableBgCanvas || !tableBgCtx || !tableImgReady) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cw = Math.max(1, Math.round(vw * dpr));
  const ch = Math.max(1, Math.round(vh * dpr));
  if (tableBgCanvas.width !== cw || tableBgCanvas.height !== ch) {
    tableBgCanvas.width = cw;
    tableBgCanvas.height = ch;
  }
  tableBgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  tableBgCtx.imageSmoothingEnabled = true;
  tableBgCtx.imageSmoothingQuality = 'high';
  tableBgCtx.fillStyle = '#1b0c04';
  tableBgCtx.fillRect(0, 0, vw, vh);

  const m = getTableMetrics(vw, vh);

  if (m.mode === 'fitWidth') {
    // 1) Durchgehende echte Walnussholz-Planken über die gesamte Höhe (nahtlos oben & unten auf 4:3-iPad)
    const plankSrcX = 410;
    const plankSrcW = 850;
    const plankSrcY = 170;
    const plankSrcH = 600;
    tableBgCtx.drawImage(tableImg, plankSrcX, plankSrcY, plankSrcW, plankSrcH, 0, 0, vw, vh);
    // Sanfte dunkle Rand-Vignette oben & unten (gemütliches Kerzenlicht-Ambiente)
    const edgeShade = tableBgCtx.createLinearGradient(0, 0, 0, vh);
    edgeShade.addColorStop(0, 'rgba(12, 5, 1, 0.52)');
    edgeShade.addColorStop(0.22, 'rgba(12, 5, 1, 0.08)');
    edgeShade.addColorStop(0.78, 'rgba(12, 5, 1, 0.08)');
    edgeShade.addColorStop(1, 'rgba(12, 5, 1, 0.54)');
    tableBgCtx.fillStyle = edgeShade;
    tableBgCtx.fillRect(0, 0, vw, vh);

    // 2) Komplettes Original-Tischbild 1:1 proportional in die Mitte setzen mit weichem Übergang oben/unten
    if (m.oy > 2 && featherCtx) {
      const fw = Math.max(1, Math.round(m.drawW * dpr));
      const fh = Math.max(1, Math.round(m.drawH * dpr));
      if (featherCanvas.width !== fw || featherCanvas.height !== fh) {
        featherCanvas.width = fw;
        featherCanvas.height = fh;
      }
      featherCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      featherCtx.globalCompositeOperation = 'source-over';
      featherCtx.clearRect(0, 0, m.drawW, m.drawH);
      featherCtx.imageSmoothingEnabled = true;
      featherCtx.imageSmoothingQuality = 'high';
      featherCtx.drawImage(tableImg, 0, 0, SRC_TABLE_W, SRC_TABLE_H, 0, 0, m.drawW, m.drawH);

      // Weiche vertikale Ausblendung der obersten & untersten 24 px -> unsichtbarer Übergang ins Holz!
      const fadePx = Math.min(28, m.drawH * 0.06);
      const fadeFrac = fadePx / Math.max(1, m.drawH);
      const maskGrad = featherCtx.createLinearGradient(0, 0, 0, m.drawH);
      maskGrad.addColorStop(0, 'rgba(0,0,0,0)');
      maskGrad.addColorStop(fadeFrac, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(1 - fadeFrac, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
      featherCtx.globalCompositeOperation = 'destination-in';
      featherCtx.fillStyle = maskGrad;
      featherCtx.fillRect(0, 0, m.drawW, m.drawH);
      featherCtx.globalCompositeOperation = 'source-over';

      tableBgCtx.drawImage(featherCanvas, 0, 0, fw, fh, m.ox, m.oy, m.drawW, m.drawH);
    } else {
      tableBgCtx.drawImage(tableImg, 0, 0, SRC_TABLE_W, SRC_TABLE_H, m.ox, m.oy, m.drawW, m.drawH);
    }
    return;
  }

  if (m.mode === 'cover') {
    tableBgCtx.drawImage(tableImg, 0, 0, SRC_TABLE_W, SRC_TABLE_H, m.ox, m.oy, m.drawW, m.drawH);
    return;
  }

  const srcMidW = SRC_TABLE_W - SLICE_L - SLICE_R;
  const dstMidW = srcMidW + m.extraWood;
  const dL = SLICE_L * m.s;
  const dM = dstMidW * m.s;
  const dR = SLICE_R * m.s;

  // 1) Linker Bereich (Kerze, Schokoladentorte, Teller) – 100 % unverzerrt (sx === sy)
  tableBgCtx.drawImage(tableImg, 0, 0, SLICE_L, SRC_TABLE_H, m.ox, m.oy, dL + 0.8, m.drawH);
  // 2) Mittlere reine Holzplanken – sanft verbreitert entlang der horizontalen Maserung
  tableBgCtx.drawImage(tableImg, SLICE_L, 0, srcMidW, SRC_TABLE_H, m.ox + dL, m.oy, dM + 0.8, m.drawH);
  // 3) Rechter Bereich (Ingwertee, Ingwer, Kompass) – 100 % unverzerrt (sx === sy)
  tableBgCtx.drawImage(tableImg, SRC_TABLE_W - SLICE_R, 0, SLICE_R, SRC_TABLE_H, m.ox + dL + dM, m.oy, dR + 0.8, m.drawH);
}

tableImg.onload = () => {
  tableImgReady = true;
  renderWideTable();
  setTableZoom(n >= 0 ? computeOpenTableZoom() : 1);
};

function computeOpenTableZoom() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (single || vw <= vh) return 1;
  const m = getTableMetrics(vw, vh);
  const bw = book.clientWidth || vw * 0.76;
  const bookHalfPx = bw * 0.5 + vw * 0.01;
  // Abstand vom Tisch-Mittelpunkt zum rechten Rand des Tortentellers (328px) bzw. linken Rand des Teeglases (1341px)
  const plateRightX = m.ox + 328 * m.s;
  const teaLeftX = m.ox + (1341 + m.extraWood) * m.s;
  const clearHalfPx = Math.max(80, Math.min(vw * 0.5 - plateRightX, teaLeftX - vw * 0.5));
  const needed = bookHalfPx / clearHalfPx;
  // Sanfter Kamerazoom (ca. 1,14–1,20x): spürbares Hineinzoomen, während Kerze, Torte, Tee & Kompass schön sichtbar bleiben!
  return Math.max(1.12, Math.min(1.20, needed * 0.80));
}

function setTableZoom(z) {
  tableZoom = Math.max(1, z);
  if (tableBgCanvas) {
    tableBgCanvas.style.transform = `scale(${tableZoom.toFixed(4)})`;
  }
}

function cancelTableZoomAnim() {
  if (tableZoomRaf) {
    cancelAnimationFrame(tableZoomRaf);
    tableZoomRaf = 0;
  }
}

function easeTableZoomTo(targetZ, duration = 760) {
  cancelTableZoomAnim();
  if (duration <= 0 || Math.abs(targetZ - tableZoom) < 0.001) {
    setTableZoom(targetZ);
    return;
  }
  const startZ = tableZoom;
  const startT = performance.now();
  function step(now) {
    const q = Math.min(1, Math.max(0, (now - startT) / duration));
    const eased = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
    setTableZoom(startZ + (targetZ - startZ) * eased);
    if (q < 1) tableZoomRaf = requestAnimationFrame(step);
    else tableZoomRaf = 0;
  }
  tableZoomRaf = requestAnimationFrame(step);
}

let ambientRaf = 0;
let dustParticles = [];
let steamWisps = [];
let coverEdgeSparks = [];
let lastShadowUpdate = 0;
let lastFrame = 0;
const ctx = ambientCanvas ? ambientCanvas.getContext('2d') : null;

function tableToViewport(srcPos, vw, vh) {
  const m = getTableMetrics(vw, vh);
  const px = srcPos.side === 'right' ? (srcPos.x + m.extraWood) : srcPos.x;
  const ux = m.ox + px * m.s;
  const uy = m.oy + srcPos.y * m.s;
  const zx = vw * 0.5;
  const zy = vh * TABLE_ORIGIN_Y;
  const scale = m.s * tableZoom;
  return {
    x: zx + (ux - zx) * tableZoom,
    y: zy + (uy - zy) * tableZoom,
    sx: scale,
    sy: scale
  };
}

function initSteamWisps() {
  steamWisps = Array.from({ length: 14 }, (_, idx) => ({
    age: idx / 14,
    speed: 0.0032 + Math.random() * 0.0022,
    driftAmp: 14 + Math.random() * 14,
    driftFreq: 2.6 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2,
    baseOffsetX: (Math.random() - 0.5) * 34,
    baseRadius: 16 + Math.random() * 15
  }));
}

function resizeAmbient() {
  if (!ambientCanvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth;
  const h = window.innerHeight;
  ambientCanvas.width = Math.round(w * dpr);
  ambientCanvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const count = w < 640 ? 6 : 12;
  if (dustParticles.length !== count) {
    dustParticles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.9 + Math.random() * 1.35,
      vx: (Math.random() - 0.35) * 0.13,
      vy: -0.05 - Math.random() * 0.15,
      phase: Math.random() * Math.PI * 2,
      speed: 0.004 + Math.random() * 0.007
    }));
  }
  if (!steamWisps.length) initSteamWisps();
}

function tickAmbient(now) {
  if (!ctx || reduced.matches || document.hidden) {
    ambientRaf = 0;
    return;
  }
  const dt = lastFrame ? Math.min(3, (now - lastFrame) * 0.06) : 1;
  lastFrame = now;
  const t = now * 0.001;
  const w = window.innerWidth;
  const h = window.innerHeight;
  ctx.clearRect(0, 0, w, h);

  // Organisches, lebendiges Kerzenflackern (mit sanften Zugluft-Momenten & Schattenwurf)
  const draft = Math.pow(0.5 + 0.5 * Math.sin(t * 1.85 + Math.sin(t * 0.73) * 1.4), 3);
  const rawFlicker =
    0.76 +
    0.16 * Math.sin(t * 6.4) +
    0.11 * Math.sin(t * 12.9 + 1.3) +
    0.08 * Math.cos(t * 19.7 + 0.5) +
    0.06 * Math.sin(t * 2.9) -
    0.22 * draft * (0.55 + 0.45 * Math.sin(t * 15.2));
  const flicker = Math.max(0.46, Math.min(1.22, rawFlicker));
  const swayX = (Math.sin(t * 4.8) * 2.4 + Math.sin(t * 10.6) * 1.3 + Math.cos(t * 17.1) * 0.65) * (1 + 0.55 * draft);
  const stretchY = 1 + 0.14 * Math.sin(t * 8.1 + 0.8) + 0.08 * Math.cos(t * 15.4) - 0.12 * draft;

  const candle = tableToViewport(CANDLE_SRC, w, h);
  const candleVisible = candle.x > -80 && candle.x < w + 80 && candle.y > -80 && candle.y < h + 80;
  if (candleVisible) {
    const unit = (candle.sx + candle.sy) * 0.5;
    const fx = candle.x + swayX * unit;
    const fy = candle.y - (stretchY - 1) * 16 * unit;

    // 1) Weiter, spürbar flackernder Lichtschein über Tisch, Kuchen & linkem Buchrand
    const tableR = 440 * unit * (0.86 + 0.22 * flicker);
    const tableGrad = ctx.createRadialGradient(fx, fy + 22 * unit, 8 * unit, fx, fy + 22 * unit, tableR);
    tableGrad.addColorStop(0, `rgba(255, 214, 122, ${(0.34 * flicker).toFixed(3)})`);
    tableGrad.addColorStop(0.28, `rgba(255, 168, 62, ${(0.19 * flicker).toFixed(3)})`);
    tableGrad.addColorStop(0.62, `rgba(224, 118, 28, ${(0.075 * flicker).toFixed(3)})`);
    tableGrad.addColorStop(1, 'rgba(220, 118, 28, 0)');
    ctx.fillStyle = tableGrad;
    ctx.beginPath();
    ctx.arc(fx, fy + 22 * unit, tableR, 0, Math.PI * 2);
    ctx.fill();

    // 2) Sanftes Gegen-Schattenatmen am dunklen rechten/unteren Tischrand (verstärkt die Licht-Illusion)
    const dimAlpha = Math.max(0, (1.12 - flicker) * 0.24);
    if (dimAlpha > 0.01) {
      const shadeGrad = ctx.createRadialGradient(fx, fy, tableR * 0.45, fx, fy, Math.max(w, h) * 1.15);
      shadeGrad.addColorStop(0, 'rgba(10, 4, 0, 0)');
      shadeGrad.addColorStop(1, `rgba(10, 4, 0, ${dimAlpha.toFixed(3)})`);
      ctx.fillStyle = shadeGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // 3) Innerer Lichthof rund um die Kerzenflamme
    const haloR = 78 * unit * (0.86 + 0.24 * flicker);
    const haloGrad = ctx.createRadialGradient(fx, fy, 2 * unit, fx, fy, haloR);
    haloGrad.addColorStop(0, `rgba(255, 248, 206, ${(0.56 * flicker).toFixed(3)})`);
    haloGrad.addColorStop(0.38, `rgba(255, 196, 76, ${(0.30 * flicker).toFixed(3)})`);
    haloGrad.addColorStop(1, 'rgba(255, 146, 30, 0)');
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.arc(fx, fy, haloR, 0, Math.PI * 2);
    ctx.fill();

    // 4) Lebendig tanzende Kerzenflamme
    ctx.save();
    ctx.translate(fx, fy + 8 * unit);
    ctx.rotate(swayX * 0.055);
    ctx.scale(1 / Math.sqrt(Math.max(0.7, stretchY)), Math.max(0.75, stretchY));
    const flameH = 31 * unit;
    const flameW = 11 * unit;
    const flameGrad = ctx.createRadialGradient(0, -flameH * 0.35, 1 * unit, 0, -flameH * 0.35, flameH * 0.95);
    flameGrad.addColorStop(0, `rgba(255, 254, 236, ${(0.78 * Math.min(1.15, flicker)).toFixed(3)})`);
    flameGrad.addColorStop(0.42, `rgba(255, 212, 102, ${(0.48 * flicker).toFixed(3)})`);
    flameGrad.addColorStop(1, 'rgba(255, 132, 22, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(0, 6 * unit);
    ctx.bezierCurveTo(flameW, 2 * unit, flameW * 0.85, -flameH * 0.65, 0, -flameH);
    ctx.bezierCurveTo(-flameW * 0.85, -flameH * 0.65, -flameW, 2 * unit, 0, 6 * unit);
    ctx.fill();
    ctx.restore();
  }

  if (now - lastShadowUpdate > 42) {
    lastShadowUpdate = now;
    if (candleGlowEl) {
      candleGlowEl.hidden = !candleVisible;
      const gx = Math.round(candle.x + swayX * 2.2);
      const gy = Math.round(candle.y - (stretchY - 1) * 14);
      candleGlowEl.style.setProperty('--flame', gx + 'px ' + gy + 'px');
      const glowOp = Math.max(0.28, Math.min(1, 0.25 + 0.72 * flicker));
      candleGlowEl.style.setProperty('--candle-glow', glowOp.toFixed(3));
    }
    if (candleVisible) {
      // Sichtbar tanzender Buchschatten weg von der Kerze (nach rechts-unten), auch auf iPad
      const sx = (12.5 - swayX * 2.35).toFixed(1) + 'px';
      const sy = (17.5 + (1.05 - flicker) * 10.5).toFixed(1) + 'px';
      const sb = (14.5 + (1.15 - flicker) * 11.0).toFixed(1) + 'px';
      document.documentElement.style.setProperty('--book-sx', sx);
      document.documentElement.style.setProperty('--book-sy', sy);
      document.documentElement.style.setProperty('--book-sb', sb);
    }
  }

  const tea = tableToViewport(TEA_SRC, w, h);
  const teaVisible = tea.x > -90 && tea.x < w + 90 && tea.y > -90 && tea.y < h + 120;
  if (teaVisible) {
    const unit = (tea.sx + tea.sy) * 0.5;
    const riseHeight = 250 * unit;

    // 1) Drei geschwungene, lebendig wabernde S-förmige Dampf-Schleier (Safari/iPad-kompatibel ohne ctx.filter)
    ctx.save();
    ctx.lineCap = 'round';
    const strandPasses = [
      { mult: 2.05, alphaMul: 0.34 },
      { mult: 1.32, alphaMul: 0.48 },
      { mult: 0.72, alphaMul: 0.56 }
    ];
    for (let strand = 0; strand < 3; strand++) {
      const baseOff = (strand - 1) * 19 * unit;
      const ph = strand * 2.15 + t * (1.55 + strand * 0.25);
      const hStrand = (195 + strand * 26) * unit;
      const x0 = tea.x + baseOff + Math.sin(ph) * 7 * unit;
      const y0 = tea.y + 4 * unit;
      const cx1 = tea.x + baseOff + Math.sin(ph + 1.35) * 26 * unit;
      const cy1 = tea.y - hStrand * 0.34;
      const cx2 = tea.x + baseOff - Math.sin(ph + 2.65) * 30 * unit;
      const cy2 = tea.y - hStrand * 0.68;
      const x1 = tea.x + baseOff + Math.sin(ph + 4.0) * 22 * unit;
      const y1 = tea.y - hStrand;

      for (const pass of strandPasses) {
        const gradStrand = ctx.createLinearGradient(tea.x, tea.y, tea.x, tea.y - hStrand);
        gradStrand.addColorStop(0, 'rgba(255, 248, 232, 0)');
        gradStrand.addColorStop(0.20, `rgba(255, 248, 232, ${(0.17 * pass.alphaMul).toFixed(3)})`);
        gradStrand.addColorStop(0.58, `rgba(252, 242, 222, ${(0.12 * pass.alphaMul).toFixed(3)})`);
        gradStrand.addColorStop(1, 'rgba(250, 240, 218, 0)');
        ctx.strokeStyle = gradStrand;
        ctx.lineWidth = (18 + strand * 3) * unit * pass.mult;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(cx1, cy1, cx2, cy2, x1, y1);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 2) 14 aufsteigende, deutlich wabernde Dampfwölkchen
    for (const s of steamWisps) {
      s.age += s.speed * dt;
      if (s.age >= 1) {
        s.age = 0;
        s.baseOffsetX = (Math.random() - 0.5) * 38;
        s.phase = Math.random() * Math.PI * 2;
      }
      const p = s.age;
      const env = Math.sin(p * Math.PI) * (1 - p * 0.22);
      const sx = tea.x + (s.baseOffsetX + Math.sin(p * s.driftFreq * Math.PI + s.phase + t * 1.45) * s.driftAmp * (0.48 + p)) * unit;
      const sy = tea.y - p * riseHeight;
      const rad = (s.baseRadius + p * 42) * unit;
      const alpha = 0.21 * env;

      if (alpha > 0.004) {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.scale(0.8 + p * 0.38, 1.38);
        const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
        sg.addColorStop(0, `rgba(255, 248, 232, ${alpha.toFixed(3)})`);
        sg.addColorStop(0.48, `rgba(250, 240, 220, ${(alpha * 0.52).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(248, 236, 214, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  for (const p of dustParticles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.phase += p.speed * dt;
    if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
    if (p.x < -10) p.x = w + 10;
    if (p.x > w + 10) p.x = -10;

    const alpha = 0.07 + 0.22 * (0.5 + 0.5 * Math.sin(p.phase));
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.4);
    grad.addColorStop(0, `rgba(255, 224, 145, ${alpha.toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 200, 100, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Magisches goldenes Rand-Funkeln rund um das geschlossene Buch (nur außerhalb der Ränder!)
  if (n === -1 && !cover.hidden && cover.classList.contains('is-enchanted') && (!scrollOverlay || scrollOverlay.hidden) && !busy) {
    const cr = cover.getBoundingClientRect();
    if (cr.width > 40 && cr.height > 40) {
      if (!coverEdgeSparks.length) {
        coverEdgeSparks = Array.from({ length: 24 }, (_, idx) => ({
          age: idx / 24,
          speed: 0.0055 + Math.random() * 0.0055,
          side: idx % 4, // 0: oben, 1: rechts, 2: unten, 3: links
          pos: Math.random(),
          drift: 14 + Math.random() * 24,
          tangential: (Math.random() - 0.5) * 14,
          size: 2.2 + Math.random() * 3.4,
          star: idx % 3 !== 0,
          rot: Math.random() * Math.PI
        }));
      }
      for (const sp of coverEdgeSparks) {
        sp.age += sp.speed * dt;
        if (sp.age >= 1) {
          sp.age = 0;
          sp.side = Math.floor(Math.random() * 4);
          sp.pos = Math.random();
          sp.drift = 14 + Math.random() * 26;
          sp.tangential = (Math.random() - 0.5) * 14;
          sp.size = 2.2 + Math.random() * 3.6;
          sp.rot = Math.random() * Math.PI;
        }
        const p = sp.age;
        const env = Math.sin(p * Math.PI);
        const alpha = env * 0.92;
        if (alpha <= 0.02) continue;

        const padX = cr.width * 0.016;
        const padY = cr.height * 0.016;
        let bx, by, nx, ny;
        if (sp.side === 0) { bx = cr.left + padX + sp.pos * (cr.width - padX * 2); by = cr.top + padY; nx = 0; ny = -1; }
        else if (sp.side === 1) { bx = cr.right - padX; by = cr.top + padY + sp.pos * (cr.height - padY * 2); nx = 1; ny = 0; }
        else if (sp.side === 2) { bx = cr.left + padX + sp.pos * (cr.width - padX * 2); by = cr.bottom - padY; nx = 0; ny = 1; }
        else { bx = cr.left + padX; by = cr.top + padY + sp.pos * (cr.height - padY * 2); nx = -1; ny = 0; }

        const sx = bx + nx * (sp.drift * p) + (nx === 0 ? sp.tangential * p : 0);
        const sy = by + ny * (sp.drift * p) + (ny === 0 ? sp.tangential * p : 0) - 4 * p;

        if (sp.star) {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(sp.rot + p * 0.8);
          ctx.fillStyle = `rgba(255, 240, 184, ${alpha.toFixed(3)})`;
          ctx.shadowColor = `rgba(255, 198, 72, ${(alpha * 0.9).toFixed(3)})`;
          ctx.shadowBlur = 8;
          const r = sp.size * (0.75 + 0.35 * env);
          ctx.beginPath();
          for (let i = 0; i < 8; i++) {
            const rad = i % 2 === 0 ? r : r * 0.26;
            const ang = (i * Math.PI) / 4;
            const px = Math.cos(ang) * rad;
            const py = Math.sin(ang) * rad;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          const rad = sp.size * 2.4;
          const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad);
          sg.addColorStop(0, `rgba(255, 250, 214, ${alpha.toFixed(3)})`);
          sg.addColorStop(0.45, `rgba(255, 204, 86, ${(alpha * 0.55).toFixed(3)})`);
          sg.addColorStop(1, 'rgba(255, 178, 48, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.arc(sx, sy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  ambientRaf = requestAnimationFrame(tickAmbient);
}

function startAmbient() {
  if (reduced.matches || document.hidden || ambientRaf || !ctx) return;
  lastFrame = 0;
  resizeAmbient();
  ambientRaf = requestAnimationFrame(tickAmbient);
}

function stopAmbient() {
  if (ambientRaf) {
    cancelAnimationFrame(ambientRaf);
    ambientRaf = 0;
  }
}

reduced.addEventListener?.('change', () => {
  if (reduced.matches) stopAmbient();
  else startAmbient();
});

/* ==========================================================================
   Mittelalterliche Eingangs-Schriftrolle (Rascheln, "Für Sabine", iPad-Ton-Check)
   Spielt über echtes <audio>-WAV (derselbe iPadOS-Medienkanal wie die MP3s,
   funktioniert dadurch auf iPad Safari auch bei aktivem Lautlos-Schalter!)
   ========================================================================== */

function buildWavDataUri(samples, sampleRate) {
  const numSamples = samples.length;
  const buf = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buf);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);
  for (let i = 0; i < numSamples; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, Math.round(v * 32767), true);
  }
  const bytes = new Uint8Array(buf);
  let bin = '';
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return 'data:audio/wav;base64,' + btoa(bin);
}

let chimeAudio = null;
let rustleAudio = null;

function getChimeAudio() {
  if (chimeAudio) return chimeAudio;
  try {
    const sr = 22050;
    const dur = 1.35;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    const notes = [
      { f: 523.25, t0: 0.00 }, // C5
      { f: 659.25, t0: 0.11 }, // E5
      { f: 783.99, t0: 0.22 }, // G5
      { f: 1046.5, t0: 0.33 }  // C6
    ];
    for (const note of notes) {
      const start = Math.floor(note.t0 * sr);
      for (let i = start; i < len; i++) {
        const dt = (i - start) / sr;
        const env = Math.min(1, dt / 0.018) * Math.exp(-dt * 3.1);
        // Warmer Harfenklang (Grundton + weiche 2. & 3. Oberschwingung)
        const s =
          Math.sin(2 * Math.PI * note.f * dt) * 0.72 +
          Math.sin(2 * Math.PI * note.f * 2 * dt) * 0.20 * Math.exp(-dt * 4) +
          Math.sin(2 * Math.PI * note.f * 3 * dt) * 0.08 * Math.exp(-dt * 6);
        out[i] += s * env * 0.28;
      }
    }
    chimeAudio = new Audio(buildWavDataUri(out, sr));
    chimeAudio.setAttribute('playsinline', '');
    chimeAudio.setAttribute('webkit-playsinline', '');
    chimeAudio.preload = 'auto';
  } catch (_) {}
  return chimeAudio;
}

function getRustleAudio() {
  if (rustleAudio) return rustleAudio;
  try {
    const sr = 16000;
    const dur = 0.52;
    const len = Math.floor(sr * dur);
    const out = new Float32Array(len);
    let lp = 0;
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const q = i / len;
      const env = Math.sin(q * Math.PI) * (0.65 + 0.35 * Math.sin(q * 22));
      const white = Math.random() * 2 - 1;
      // Einfacher Bandpass (weiches Pergamentrascheln)
      lp = lp * 0.72 + white * 0.28;
      const bp = lp - prev * 0.65;
      prev = lp;
      out[i] = bp * env * 0.32;
    }
    rustleAudio = new Audio(buildWavDataUri(out, sr));
    rustleAudio.setAttribute('playsinline', '');
    rustleAudio.setAttribute('webkit-playsinline', '');
    rustleAudio.preload = 'auto';
  } catch (_) {}
  return rustleAudio;
}

function playPaperRustle() {
  if (muted) return;
  const a = getRustleAudio();
  if (!a) return;
  try {
    a.currentTime = 0;
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
}

function playWarmChime() {
  const a = getChimeAudio();
  if (!a) return;
  try {
    a.currentTime = 0;
    const p = a.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch (_) {}
}

function ensureAudioCtx() {
  // Bereitet die HTML5-Tonprüfung vor, ohne auf iPadOS durch WebAudio-Silent-Mode blockiert zu werden
  getChimeAudio();
}

function initScrollIntro() {
  if (!scrollOverlay || !scrollWrap) return;
  let scrollOpened = false;
  let scrollOpenedAt = 0;
  let scrollDismissed = false;

  function openScroll(e) {
    if (e && e.stopPropagation) e.stopPropagation();
    if (scrollOpened) return;
    scrollOpened = true;
    scrollOpenedAt = performance.now();
    playPaperRustle();
    scrollWrap.classList.remove('is-closed');
    scrollWrap.classList.add('is-open');
    if (scrollContent) scrollContent.hidden = false;
    if (scrollTapHint) scrollTapHint.classList.add('is-hidden');
  }

  function dismissScroll() {
    if (scrollDismissed) return;
    scrollDismissed = true;
    // Synchron im Tap-Handler Vollbild auf dem iPad anfordern & Audio freischalten
    enterFullscreen();
    ensureAudioCtx();
    scrollOverlay.classList.add('is-leaving');
    cover.classList.add('is-enchanted');
    setTimeout(() => {
      scrollOverlay.hidden = true;
      cover.focus({ preventScroll: true });
    }, reduced.matches ? 40 : 620);
  }

  if (scrollClosedHit) scrollClosedHit.onclick = openScroll;
  if (scrollTapHint) scrollTapHint.onclick = openScroll;
  scrollWrap.addEventListener('click', e => {
    if (!scrollOpened) {
      openScroll(e);
      return;
    }
    if (performance.now() - scrollOpenedAt < 700) return;
    if (e.target.closest('#scroll-sound-test')) return;
    if (e.target.closest('#scroll-continue')) return;
    // Auch einfaches Weiter-Tippen auf die offene Schriftrolle führt direkt zum Buch
    dismissScroll();
  });

  if (scrollContinueBtn) {
    scrollContinueBtn.onclick = e => {
      e.stopPropagation();
      dismissScroll();
    };
  }

  if (scrollSoundTestBtn) {
    scrollSoundTestBtn.onclick = e => {
      e.stopPropagation();
      muted = false;
      playWarmChime();
      if (scrollSoundStatus) {
        scrollSoundStatus.textContent = 'Wenn du den sanften Klang hörst, ist der Ton perfekt eingestellt.';
      }
    };
  }
}

sized();
startAmbient();
initScrollIntro();
