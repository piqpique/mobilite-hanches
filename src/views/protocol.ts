import { SQUAT, CAUSES, DOSE, DOUBTS, EXCLUDED, LIMITS, NOT_BEFORE, STOP, STOP_AFTER, type Point } from '../content';
import { doseFor, EXERCISES, type Dose, type Exercise, type Phase } from '../exercises';
import { illustration } from '../illustrations';
import { PHASE_LIST, PHASES } from '../phases';
import { buildPlan, itemSeconds, planSeconds, SESSION_LABELS, SESSION_TYPES, type PlanItem, type SessionType } from '../routines';
import { workSeconds } from '../segments';
import { doiUrl, SOURCES, type SourceId } from '../sources';
import { settings } from '../state';
import { bindTabs, esc, fmtClock, fmtDuration, show, tabbar } from '../ui';

/** Dose en une ligne : « 3 × (5 s + 15 s) par côté » (poussée + étirement). */
export function doseText(d: Dose): string {
  switch (d.kind) {
    case 'holds':
      return d.positions
        ? `${d.positions.length} niveaux × ${d.reps}, tenue ${d.hold} s`
        : `${d.sets ?? 1} × ${d.reps}, tenue ${d.hold} s`;
    case 'sideHold':
      return `${d.seconds} s par côté`;
    case 'contractRelax':
      return `${d.cycles} × (${d.push} s + ${d.stretch} s)${d.both ? '' : ' par côté'}`;
    case 'alternate':
      return `${d.reps} par côté, tenue ${d.hold} s`;
  }
}

/** Le détail minuté d'un exercice, repos compris. */
function doseSteps(d: Dose): string[] {
  switch (d.kind) {
    case 'holds': {
      const block = `${d.reps} répétitions : tenue ${d.hold} s, relâche ${d.rest} s`;
      return d.positions
        ? [`Par niveau (${d.positions.join(', ')}), ${block}`, '5 s pour changer de niveau']
        : [`Série de ${block}`, `${d.setRest} s entre les ${d.sets} séries`];
    }
    case 'sideHold':
      return [`${d.seconds} s à gauche`, `${d.switchSeconds} s pour changer de côté`, `${d.seconds} s à droite`];
    case 'alternate':
      return [`${d.reps} fois à gauche et ${d.reps} fois à droite, en alternant`, `Tenue ${d.hold} s, ${d.move} s pour changer de côté`];
    case 'contractRelax':
      if (d.both) return [`${d.cycles} fois : pousse ${d.push} s, puis étire ${d.stretch} s`, 'Les deux côtés en même temps'];
      return [
        `À gauche, ${d.cycles} fois : pousse ${d.push} s, puis étire ${d.stretch} s`,
        `${d.switchSeconds} s pour changer de côté`,
        `À droite, ${d.cycles} fois : pousse ${d.push} s, puis étire ${d.stretch} s`,
      ];
  }
}

const refs = (ids: SourceId[]) =>
  ids.length
    ? `<p class="refs">${ids
        .map((id) => `<a href="${doiUrl(id)}" target="_blank" rel="noopener">${esc(SOURCES[id].ref)}</a>`)
        .join(' · ')}</p>`
    : '';

const point = (p: Point) => `<li><div><b>${esc(p.title)}</b><p>${esc(p.text)}</p>${refs(p.sources)}</div></li>`;

/** Tableau minuté d'une séance : début, exercice, dose, durée. Temps des premières séances (explication complète). */
function timetable(type: SessionType): string {
  const items = buildPlan(type, settings.phase, { voice: true });
  let t = 0;
  const row = (i: PlanItem) => {
    const start = t;
    t += itemSeconds(i);
    const ex = EXERCISES[i.exerciseId];
    return `<li>
      <span class="at">${fmtClock(start)}</span>
      <span class="what"><b>${esc(ex.name)}</b><span class="muted">${doseText(i.dose)}</span></span>
      <span class="dur">${fmtClock(itemSeconds(i))}</span>
    </li>`;
  };
  const short = planSeconds(buildPlan(type, settings.phase, { voice: true, explain: () => 'short' }));
  return `
    <h2>${SESSION_LABELS[type]} · ${fmtDuration(planSeconds(items))}</h2>
    <ol class="timeline">${items.map(row).join('')}</ol>
    <p class="muted">Mises en place comprises. ${fmtDuration(short)} après trois séances, quand la voix abrège.</p>`;
}

function exerciseCard(ex: Exercise): string {
  const dose = doseFor(ex, settings.phase);
  return `
  <details class="card exo" id="exo-${ex.id}">
    <summary><span class="exo-name">${esc(ex.name)}</span><span class="exo-dose">${doseText(dose)} · ${fmtClock(workSeconds(dose))}</span></summary>
    <div class="exo-body">
      ${illustration(ex.illustration, `Schéma : ${ex.name}`)}
      <p>${esc(ex.why)}</p>
      <ol class="cues">${ex.cues.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
      <p class="avoid"><span class="label">À éviter</span><span>${esc(ex.avoid)}</span></p>
      <h2>Minutage</h2>
      <ul class="plain">${doseSteps(dose)
        .map((s) => `<li>${esc(s)}</li>`)
        .join('')}</ul>
      <h2>Progression</h2>
      <p>${esc(ex.progress)}</p>
      <h2>Pourquoi celui-là et pas l’autre</h2>
      <p>${esc(ex.instead)}</p>
      ${refs(ex.sources)}
    </div>
  </details>`;
}

/** Section repliée : la page reste courte, le détail est à un toucher. */
const fold = (title: string, sub: string, body: string) => `
  <details class="card exo">
    <summary><span class="exo-name">${esc(title)}</span><span class="exo-dose">${esc(sub)}</span></summary>
    <div class="exo-body">${body}</div>
  </details>`;

const FIGURES = `
  <div class="duo" tabindex="0" role="group" aria-label="Épaules alignées et enroulées, de profil">
    <div>${illustration('enroulee.svg', 'Épaules enroulées, de profil')}<p><b>Enroulée</b>Acromion devant l’oreille, omoplate basculée, petit pectoral raccourci.</p></div>
    <div>${illustration('alignee.svg', 'Épaules alignées, de profil')}<p><b>Alignée</b>Acromion sous l’oreille, omoplate à plat sur la cage.</p></div>
  </div>
  <p class="caption">Proportions schématiques.</p>`;

const phasePoint = (p: Phase) => {
  const i = PHASES[p];
  return `<li><div><b>${i.name}${i.weeks ? `, ${i.weeks} semaines` : ''}</b><p>${esc(i.what)} Objectif : ${i.goal} jours par semaine.</p><p class="muted">${
    i.weeks ? 'Pour passer à la suite. ' : ''
  }${esc(i.criterion)}</p></div></li>`;
};

export function renderProtocol() {
  const exercises = buildPlan('complete', settings.phase, { voice: true }).map((i) => EXERCISES[i.exerciseId]);
  const ids = Object.keys(SOURCES) as SourceId[];

  show(`
  <main class="with-tabs protocol">
    <h1>Protocole</h1>
    <p>Ouvrir le haut du dos, libérer l’arrière d’épaule, étirer les pectoraux à deux angles, puis faire tenir l’omoplate. Ensuite les hanches : tourner, étirer, puis s’en servir debout. Dans cet ordre.</p>

    <section class="card">${SESSION_TYPES.map(timetable).join('')}<p class="muted">Côté gauche d’abord, à chaque fois. « Épaules seules » garde l’essentiel : la porte et le Y.</p></section>

    <h2 class="sep">Les exercices</h2>
    ${exercises.map(exerciseCard).join('')}

    <h2 class="sep">Arrête si</h2>
    <section class="card bloc"><ul class="plain">${STOP.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p>${esc(STOP_AFTER)}</p></section>

    <h2 class="sep">Les raisons</h2>
    ${fold('Ce qui limite ton squat', 'Hanche, cheville, os : le test de la cale', `<ol class="points">${SQUAT.map(point).join('')}</ol>`)}
    ${fold(
      'Pourquoi les épaules s’enroulent',
      `${CAUSES.length} causes, de la plus solide à la plus fragile`,
      `${FIGURES}<ol class="points">${CAUSES.map(point).join('')}</ol><h2>${esc(DOUBTS.title)}</h2><p>${esc(DOUBTS.text)}</p>${refs(DOUBTS.sources)}`,
    )}
    ${fold('Pourquoi cette dose', '2 min de porte par côté, 45 s de grenouille, 5 jours par semaine', `<ol class="points">${DOSE.map(point).join('')}</ol>`)}
    ${fold('Les phases', '2 semaines, 6 semaines, puis entretien', `<ol class="points">${PHASE_LIST.map(phasePoint).join('')}</ol>`)}
    ${fold(
      'Écartés, et pourquoi',
      EXCLUDED.map((e) => e.what).join(', '),
      `<ul class="excluded">${EXCLUDED.map((e) => `<li><b>${esc(e.what)}</b><span>${esc(e.why)}</span></li>`).join('')}</ul>`,
    )}
    ${fold(
      'Ce que la séance ne règle pas',
      'Ton programme, la force du haut du dos, une cheville raide, une douleur, ta structure',
      `<ul class="plain">${LIMITS.map((s) => `<li>${esc(s)}</li>`).join('')}</ul><p>${esc(NOT_BEFORE)}</p>${refs(['gutierrez2019', 'warneke2024force', 'fjerstad2018'])}`,
    )}
    ${fold(
      'Les études',
      `${ids.length} articles, PubMed`,
      `<ul class="sources">${ids
        .map(
          (id) =>
            `<li><a href="${doiUrl(id)}" target="_blank" rel="noopener">${esc(SOURCES[id].ref)}</a><p class="muted">${esc(SOURCES[id].finding)}</p></li>`,
        )
        .join('')}</ul>`,
    )}
  </main>
  ${tabbar('protocol')}`);
  bindTabs();
}
