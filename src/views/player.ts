import { addSession, deleteSession, kvDel, kvSet, type SessionRecord } from '../db';
import { beep, isSpeaking, keepAwake, speak, stopSpeech, unlockAudio } from '../device';
import { EXERCISES, isSided, pecSecondsPerSide } from '../exercises';
import { buildPlan, SESSION_LIMIT_SECONDS, planSeconds, SESSION_LABELS, type PlanItem, type SessionType } from '../routines';
import { navigate } from '../router';
import { buildSegments, totalSeconds, type Segment } from '../segments';
import { prepSpeech, segmentSpeech } from '../speech';
import { explainLevel, refreshDoneCounts, saveSetting, settings } from '../state';
import { counts } from '../stats';
import {
  activeMs,
  advance,
  currentSegment,
  doneCount,
  finishRun,
  pause,
  remaining,
  remainingTotal,
  resume,
  resumeAfterAbsence,
  skipExercise,
  skipSegment,
  startRun,
  type RunEvent,
  type RunState,
  type SegmentEndEvent,
} from '../timer';
import { illustration } from '../illustrations';
import { app, ask, esc, fmtClock, fmtDuration, repere, show, toast, typo } from '../ui';

/** Au-delà de cette absence, la séance est mise en pause à l'heure du départ. */
export const MAX_ABSENCE_MS = 5 * 60_000;
/** La mise en place attend la fin de l'explication vocale, au plus ce délai en plus. */
const MAX_PREP_HOLD_MS = 20_000;

/** Ce qui est sauvegardé pour reprendre une séance si iOS ferme l'app. */
export interface LiveSnapshot {
  type: SessionType;
  items: PlanItem[];
  run: RunState;
  startedAt: number;
  /** Temps déjà passé à attendre la fin d'une explication vocale (ms). */
  heldMs: number;
  hiddenAt: number | null;
  savedAt: number;
}

interface Refs {
  main: HTMLElement;
  label: HTMLElement;
  hint: HTMLElement;
  time: HTMLElement;
  counter: HTMLElement;
  bar: HTMLElement;
  next: HTMLElement;
  left: HTMLElement;
  banner: HTMLElement;
  pause: HTMLButtonElement;
  step: HTMLButtonElement;
}

interface Live extends LiveSnapshot {
  timer: number;
  lastWhole: number;
  exKey: number;
  segKey: string;
  refs: Refs | null;
  /** Mise en place retenue tant que la voix explique (segment concerné, début de l'attente). */
  holdSeg: string;
  holdFrom: number;
}

let live: Live | null = null;

export const sessionActive = () => live !== null;

function snapshotOf(l: Live): LiveSnapshot {
  const { type, items, run, startedAt, heldMs, hiddenAt } = l;
  return { type, items, run, startedAt, heldMs, hiddenAt, savedAt: Date.now() };
}

function persist() {
  if (live) kvSet('live', snapshotOf(live)).catch(() => {});
}

/* ---------------- Ouverture ---------------- */

/** Le plan du moment : la phase en cours, et l'explication complète ou courte selon l'exercice. */
export const currentPlan = (type: SessionType) => buildPlan(type, settings.phase, { voice: settings.voice, explain: explainLevel });

/**
 * Ouvre une séance. `fromTap` : lancée par un toucher (le son peut démarrer tout de
 * suite). Sinon (lien direct), un écran « Démarrer » demande ce toucher.
 * Tout est synchrone jusqu'au démarrage : iOS n'autorise son et voix que dans le toucher.
 */
export function openSession(type: SessionType, fromTap: boolean) {
  const items = currentPlan(type);
  const start = () => {
    const now = Date.now();
    begin({
      type,
      items,
      run: startRun(items.map((i) => buildSegments(i.dose, i.prep)), now),
      startedAt: now,
      heldMs: 0,
      hiddenAt: null,
      savedAt: now,
    });
  };
  if (fromTap) return start();

  show(`
  <main class="ready">
    <p class="label">${fmtDuration(planSeconds(items))} · ${items.length} exercices</p>
    <h1>${SESSION_LABELS[type]}</h1>
    <p class="muted">${items.map((i) => esc(EXERCISES[i.exerciseId].name)).join(' · ')}</p>
    <button class="primary big" id="go">Démarrer</button>
    <button class="link" id="home">Retour à l’accueil</button>
  </main>`);
  app.querySelector('#go')!.addEventListener('click', start);
  app.querySelector('#home')!.addEventListener('click', () => navigate('home'));
}

function begin(snap: LiveSnapshot) {
  unlockAudio();
  keepAwake(true).then((ok) => {
    if (!ok) warnScreen();
  });
  live = { ...snap, hiddenAt: null, timer: 0, lastWhole: -1, exKey: -1, segKey: '', refs: null, holdSeg: '', holdFrom: 0 };
  live.timer = window.setInterval(tick, 200);
  persist();
  tick();
}

/**
 * L'écran ne peut pas rester allumé ici (la page hôte ou l'appareil refuse) : dit une seule
 * fois par appareil, chrono en pause. L'explication vocale reprend ensuite du début.
 */
async function warnScreen() {
  const l = live;
  if (!l || settings.screenWarned || l.run.pausedAt !== null) return;
  stopSpeech();
  control((s, now) => ({ state: pause(s, now), events: [] }));
  await ask({
    title: 'Ton écran peut s’éteindre',
    text: 'Ici, l’app ne peut pas le garder allumé, et la voix s’arrête avec lui. Avant de commencer, passe le verrouillage automatique sur « Jamais » : Réglages de l’iPhone, Luminosité et affichage.',
    actions: [{ id: 'go', label: 'Commencer', style: 'primary' }],
  });
  saveSetting('screenWarned', true).catch(() => {});
  if (live !== l) return;
  l.segKey = '';
  control((s, now) => ({ state: resume(s, now), events: [] }));
}

/** Séance retrouvée au démarrage (app fermée par iOS ou rechargée). */
export function renderResume(snap: LiveSnapshot, then: () => void) {
  const now = Date.now();
  let run = resumeAfterAbsence(snap.run, snap.hiddenAt ?? snap.savedAt, now, MAX_ABSENCE_MS).state;
  run = advance(run, now).state; // absence courte : le chrono rattrape le temps écoulé
  if (!run.finished) run = pause(run, now); // le chrono ne tourne pas pendant que l'on choisit
  const s: LiveSnapshot = { ...snap, run, hiddenAt: null };
  const done = doneCount(run);
  const total = s.items.length;

  show(`
  <main class="ready">
    <p class="label">${SESSION_LABELS[s.type]}</p>
    <h1>Séance en cours</h1>
    <p class="muted">${
      run.finished
        ? `Terminée pendant ton absence : ${done}/${total} exercices faits.`
        : `Exercice ${run.ex + 1}/${total} · ${done} fait${done > 1 ? 's' : ''} · ${run.pausedAt !== null ? 'en pause' : 'en cours'}`
    }</p>
    ${run.finished ? '' : '<button class="primary big" id="resume">Reprendre</button>'}
    ${done ? `<button class="${run.finished ? 'primary big' : 'secondary'}" id="save">Enregistrer et terminer</button>` : ''}
    <button class="link danger" id="discard">Abandonner sans enregistrer</button>
  </main>`);

  app.querySelector('#resume')?.addEventListener('click', () => begin({ ...s, run: resume(s.run, Date.now()) }));
  app.querySelector('#save')?.addEventListener('click', async () => {
    await kvDel('live');
    await saveRecord(s, finishRun(s.run), Date.now());
  });
  app.querySelector('#discard')!.addEventListener('click', async () => {
    const ok = await ask({
      title: 'Abandonner la séance ?',
      text: 'Elle ne sera pas enregistrée.',
      actions: [
        { id: 'discard', label: 'Abandonner', style: 'primary' },
        { id: 'back', label: 'Annuler', style: 'link' },
      ],
    });
    if (ok !== 'discard') return;
    await kvDel('live');
    toast('Séance abandonnée, rien n’a été enregistré.');
    then();
  });
}

/* ---------------- Boucle ---------------- */

function tick() {
  const l = live;
  // App cachée : rien n'avance ici, la règle d'absence s'applique au retour (onVisibility).
  if (!l || l.hiddenAt !== null) return;
  const now = Date.now();
  holdPrepForVoice(l, now);
  const { state, events } = advance(l.run, now);
  l.run = state;
  feedback(events);
  if (l.run.finished) return void finish(true);
  render(l, now);
}

/** Attente encore permise : la séance, attentes comprises, ne dépasse jamais 15 minutes. */
const holdBudgetMs = (l: Live) => Math.max(0, (SESSION_LIMIT_SECONDS - planSeconds(l.items)) * 1000 - l.heldMs);

/**
 * Si l'explication vocale n'est pas finie à la fin de la mise en place, le chrono
 * attend (la durée estimée de lecture peut être courte pour la voix de l'iPhone).
 */
function holdPrepForVoice(l: Live, now: number) {
  const seg = currentSegment(l.run);
  if (!seg || seg.kind !== 'prep' || l.run.pausedAt !== null || !settings.voice || !isSpeaking()) return;
  const segId = `${l.run.ex}:${l.run.seg}`;
  if (l.holdSeg !== segId) {
    l.holdSeg = segId;
    l.holdFrom = 0;
  }
  const holdAt = l.run.segStart + seg.seconds * 1000 - 500;
  if (now < holdAt) return;
  l.holdFrom ||= now;
  if (now - l.holdFrom > MAX_PREP_HOLD_MS) return;
  const wait = Math.min(now - holdAt, holdBudgetMs(l));
  if (!wait) return;
  l.heldMs += wait;
  l.run = { ...l.run, segStart: l.run.segStart + wait };
}

/** Son et flash de fin d'étape. Après un rattrapage (écran verrouillé), un seul signal. */
function feedback(events: RunEvent[]) {
  const ends = events.filter((e): e is SegmentEndEvent => e.type === 'segmentEnd');
  const last = ends.at(-1);
  if (!last) return;
  const effort = last.kind === 'work' || last.kind === 'stretch';
  flash(effort ? 'end' : 'go');
  if (settings.sound) beep(effort ? 523 : 880, settings.voice ? 0.12 : 0.25);
}

function flash(kind: 'end' | 'go') {
  const b = document.body;
  b.classList.remove('flash-end', 'flash-go');
  void b.offsetWidth;
  b.classList.add(`flash-${kind}`);
  b.addEventListener('animationend', () => b.classList.remove(`flash-${kind}`), { once: true });
}

function render(l: Live, now: number) {
  if (l.exKey !== l.run.ex || !l.refs) {
    mountExercise(l);
    l.exKey = l.run.ex;
    l.segKey = '';
  }
  const segId = `${l.run.ex}:${l.run.seg}`;
  const key = `${segId}:${l.run.pausedAt !== null}`;
  if (key !== l.segKey) {
    const segChanged = !l.segKey.startsWith(`${segId}:`);
    l.segKey = key;
    updateSegment(l, now, segChanged);
    persist();
  }
  updateClock(l, now);
}

/* ---------------- Affichage ---------------- */

/** Construit l'écran d'un exercice une seule fois (pas de clignotement de l'illustration). */
function mountExercise(l: Live) {
  const item = l.items[l.run.ex];
  const ex = EXERCISES[item.exerciseId];

  show(`
  <main class="player">
    <header class="top">
      <div>
        <p class="label">${SESSION_LABELS[l.type]} · ${l.run.ex + 1}/${l.items.length}</p>
        <p class="label" id="left"></p>
      </div>
      <button class="secondary" id="stop">Arrêter</button>
    </header>
    <p class="banner" id="banner" hidden></p>

    ${illustration(ex.illustration, `Schéma : ${ex.name}`, { crop: true })}

    <h1 class="exname">${esc(ex.name)}</h1>
    ${item.dose.note ? `<p class="note">${esc(item.dose.note)}</p>` : ''}

    <section class="clock">
      <p class="label-step" id="label" aria-live="polite"></p>
      ${item.dose.kind === 'contractRelax' ? '<p class="hint" id="hint"></p>' : '<p id="hint" hidden></p>'}
      <p class="time" id="time" aria-hidden="true"></p>
      <p class="counter" id="counter"></p>
      <div class="progress" aria-hidden="true"><div id="bar"></div></div>
      <p class="muted next" id="next"></p>
    </section>

    <ol class="cues">${ex.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
    <p class="avoid"><span class="label">À éviter</span><span>${esc(ex.avoid)}</span></p>

    <footer class="controls">
      <button class="secondary" id="pause">Pause</button>
      <button class="secondary" id="step">Étape suivante</button>
      <button class="secondary" id="skip">Exercice suivant</button>
    </footer>
  </main>`);
  window.scrollTo(0, 0);

  const $ = <T extends HTMLElement>(id: string) => app.querySelector<T>(`#${id}`)!;
  l.refs = {
    main: app.querySelector('main')!,
    label: $('label'),
    hint: $('hint'),
    time: $('time'),
    counter: $('counter'),
    bar: $('bar'),
    next: $('next'),
    left: $('left'),
    banner: $('banner'),
    pause: $('pause'),
    step: $('step'),
  };
  l.lastWhole = -1;

  l.refs.pause.addEventListener('click', () => control((s, now) => ({ state: s.pausedAt === null ? pause(s, now) : resume(s, now), events: [] })));
  // « J’y suis » ou « Exercice suivant » coupent l'explication en cours.
  l.refs.step.addEventListener('click', () =>
    control((s, now) => {
      if (currentSegment(s)?.kind === 'prep') stopSpeech();
      return skipSegment(s, now);
    }),
  );
  $('skip').addEventListener('click', () =>
    control((s, now) => {
      stopSpeech();
      return skipExercise(s, now);
    }),
  );
  $('stop').addEventListener('click', stopFlow);
}

/** Applique une action de l'utilisateur sur la séance. */
function control(action: (s: RunState, now: number) => { state: RunState; events: RunEvent[] }) {
  const l = live;
  if (!l) return;
  const now = Date.now();
  const { state, events } = action(l.run, now);
  l.run = state;
  if (l.refs) l.refs.banner.hidden = true;
  feedback(events);
  if (l.run.finished) return void finish(true);
  render(l, now);
}

function nextText(l: Live): string {
  const nextSeg = l.run.plan[l.run.ex][l.run.seg + 1];
  if (nextSeg) return nextSeg.label;
  const nextEx = l.items[l.run.ex + 1];
  return nextEx ? `exercice suivant, ${EXERCISES[nextEx.exerciseId].name}` : 'fin de séance';
}

function updateSegment(l: Live, now: number, segChanged: boolean) {
  const r = l.refs!;
  const seg = currentSegment(l.run)!;
  const paused = l.run.pausedAt !== null;
  r.main.className = `player kind-${seg.kind}${paused ? ' paused' : ''}`;
  r.label.textContent = paused ? 'En pause' : seg.label;
  r.hint.textContent = seg.hint ?? '';
  r.counter.textContent = seg.counter;
  r.next.textContent = `Ensuite : ${nextText(l)}`;
  r.pause.textContent = paused ? 'Reprendre' : 'Pause';
  r.pause.className = paused ? 'primary' : 'secondary'; // en pause, reprendre est l'action principale
  r.step.textContent = seg.kind === 'prep' ? 'J’y suis' : 'Étape suivante';

  if (segChanged && !paused) announce(l, seg);
}

function updateClock(l: Live, now: number) {
  const r = l.refs!;
  const seg = currentSegment(l.run)!;
  const left = remaining(l.run, now);
  const whole = Math.ceil(left);
  if (whole !== l.lastWhole) {
    // Décompte sonore des 3 dernières secondes, seulement sur les étapes assez longues.
    const countdown =
      settings.sound &&
      l.run.pausedAt === null &&
      seg.seconds >= 5 &&
      whole >= 1 &&
      whole <= 3 &&
      l.lastWhole > whole;
    if (countdown) beep(1200, 0.06, 0.15);
    l.lastWhole = whole;
    r.time.textContent = String(whole);
    r.left.textContent = `Reste ${fmtClock(Math.ceil(remainingTotal(l.run, now)))}`;
  }
  const segs = l.run.plan[l.run.ex];
  const total = totalSeconds(segs);
  const done = totalSeconds(segs.slice(0, l.run.seg)) + (seg.seconds - left);
  r.bar.style.width = `${Math.min(100, (done / total) * 100)}%`;
}

/**
 * Annonces vocales. Mise en place : l'explication complète (placement, consignes,
 * erreur à éviter). Ensuite, sur tous les exercices, chaque changement d'état
 * (« Tiens », « Relâche », « Change de côté »…). Une annonce coupe la précédente :
 * la voix dit toujours l'étape en cours, jamais une étape déjà passée.
 */
function announce(l: Live, seg: Segment) {
  if (!settings.voice) return;
  const item = l.items[l.run.ex];
  const text = seg.kind === 'prep' ? prepSpeech(EXERCISES[item.exerciseId], item.explain, isSided(item.dose)) : segmentSpeech(seg);
  speak(text, { interrupt: true });
}

/* ---------------- Arrêt, fin, absence ---------------- */

async function stopFlow() {
  const l = live;
  if (!l) return;
  const wasPaused = l.run.pausedAt !== null;
  if (!wasPaused) control((s, now) => ({ state: pause(s, now), events: [] }));
  const done = doneCount(l.run);
  const choice = await ask({
    title: 'Arrêter la séance ?',
    text: done
      ? `${done} exercice${done > 1 ? 's' : ''} sur ${l.items.length} fait${done > 1 ? 's' : ''}.`
      : 'Aucun exercice terminé : rien ne sera enregistré.',
    actions: done
      ? [
          { id: 'save', label: 'Enregistrer et terminer', style: 'primary' },
          { id: 'discard', label: 'Abandonner sans enregistrer', style: 'secondary' },
          { id: 'continue', label: 'Continuer la séance', style: 'link' },
        ]
      : [
          { id: 'discard', label: 'Abandonner', style: 'primary' },
          { id: 'continue', label: 'Continuer la séance', style: 'link' },
        ],
  });
  if (live !== l) return;
  if (choice === 'save') {
    l.run = finishRun(l.run);
    return finish(true);
  }
  if (choice === 'discard') return finish(false);
  if (!wasPaused) control((s, now) => ({ state: resume(s, now), events: [] }));
}

async function finish(keep: boolean) {
  const l = live;
  if (!l) return;
  live = null;
  clearInterval(l.timer);
  keepAwake(false);
  await kvDel('live');
  if (!keep) {
    stopSpeech();
    toast('Séance abandonnée, rien n’a été enregistré.');
    return navigate('home');
  }
  if (settings.sound) beep(660, 0.4);
  if (settings.voice) speak('Séance terminée');
  await saveRecord(l, l.run, Date.now());
}

async function saveRecord(s: LiveSnapshot, run: RunState, endedAt: number) {
  const record: SessionRecord = {
    startedAt: s.startedAt,
    endedAt,
    durationSec: Math.round(activeMs(run, s.startedAt, endedAt) / 1000),
    type: s.type,
    phase: settings.phase,
    exercises: s.items.map((i, k) => ({ id: i.exerciseId, status: run.statuses[k], pec: pecSecondsPerSide(EXERCISES[i.exerciseId], i.dose) })),
  };
  const id = await addSession(record);
  await refreshDoneCounts();
  renderEnd(record, id);
}

function renderEnd(record: SessionRecord, id: number) {
  const counted = counts(record);
  show(`
  <main class="end">
    ${repere()}
    <p class="label">${SESSION_LABELS[record.type]}</p>
    <h1>Séance enregistrée</h1>
    <p class="big-num">${fmtDuration(record.durationSec)}</p>
    <p class="muted">${counted ? 'Elle compte dans ta semaine.' : 'Aucun exercice fait : elle ne compte pas dans tes statistiques.'}</p>
    <ul class="results">${record.exercises
      .map(
        (e) =>
          `<li class="${e.status}"><span>${esc(EXERCISES[e.id].name)}</span><span>${e.status === 'done' ? 'Fait' : 'Sauté'}</span></li>`,
      )
      .join('')}</ul>
    <button class="primary big" id="home">Retour à l’accueil</button>
    <button class="link danger" id="del">Supprimer cette séance</button>
  </main>`);
  app.querySelector('#home')!.addEventListener('click', () => navigate('home'));
  app.querySelector('#del')!.addEventListener('click', async () => {
    const ok = await ask({
      title: 'Supprimer cette séance ?',
      text: 'Elle disparaîtra de l’historique et des statistiques.',
      actions: [
        { id: 'del', label: 'Supprimer', style: 'primary' },
        { id: 'back', label: 'Garder', style: 'link' },
      ],
    });
    if (ok !== 'del') return;
    await deleteSession(id);
    await refreshDoneCounts();
    toast('Séance supprimée.');
    navigate('home');
  });
}

/** Écran verrouillé, autre app : on note l'heure de départ et on rattrape au retour. */
export function onVisibility(visible: boolean) {
  const l = live;
  if (!l) return;
  const now = Date.now();
  if (!visible) {
    l.hiddenAt = now;
    persist();
    return;
  }
  let autoPaused = false;
  if (l.hiddenAt !== null) {
    const r = resumeAfterAbsence(l.run, l.hiddenAt, now, MAX_ABSENCE_MS);
    l.run = r.state;
    l.hiddenAt = null;
    autoPaused = r.autoPaused;
  }
  tick();
  // Après tick : l'écran a pu être reconstruit si l'exercice a changé.
  if (autoPaused && live === l && l.refs) {
    l.refs.banner.textContent = typo('Séance mise en pause pendant ton absence. Touche « Reprendre » pour continuer.');
    l.refs.banner.hidden = false;
  }
}
