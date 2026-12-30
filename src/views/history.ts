import { allMeasures, allSessions, deleteSession, type SessionRecord } from '../db';
import { parseIso } from '../dates';
import { EXERCISES } from '../exercises';
import { PHASES } from '../phases';
import { SESSION_LABELS } from '../routines';
import { refreshDoneCounts, settings } from '../state';
import { counts, streak, STRETCH_PLATEAU_MIN, totalsByExercise, weeklySeries, type WeekStats } from '../stats';
import { app, ask, bindTabs, esc, fmtDay, fmtDayMonth, fmtMinutes, fmtTime, show, tabbar, toast } from '../ui';
import { storageNotice } from '../platform';
import { navigate } from '../router';
import { byDate, fmtCm } from '../measures';
import { trendHtml } from './measure';

const nameOf = (id: string) => EXERCISES[id]?.name ?? id;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;
const PAGE = 8;
const shortDate = (iso: string) => {
  const d = parseIso(iso);
  return `${d.getDate()}/${d.getMonth() + 1}`;
};
let showAll = false;

interface ChartOpts {
  id: string;
  title: string;
  series: WeekStats[];
  value: (w: WeekStats) => number;
  max: number;
  goal: number;
  describe: (w: WeekStats, current: boolean) => string;
}

/** Barres par semaine : une seule série par graphique, valeurs au toucher et dans le tableau. */
function chart(o: ChartOpts): string {
  const last = o.series.length - 1;
  const goalAt = (o.goal / o.max) * 100;
  return `
  <section class="card">
    <h2>${esc(o.title)}</h2>
    <div class="chart">
      <div class="yaxis" aria-hidden="true"><span style="bottom:100%">${o.max}</span><span class="goal-tick" style="bottom:${goalAt}%">${o.goal}</span><span style="bottom:0">0</span></div>
      <div class="scroll">
        <div class="plot" style="width:${o.series.length * 40}px">
          <div class="grid" style="bottom:100%"></div>
          <div class="goal" style="bottom:${goalAt}%"></div>
          ${o.series
            .map((w, i) => {
              const text = esc(o.describe(w, i === last));
              return `<button class="col${i === last ? ' on' : ''}" data-chart="${o.id}" data-text="${text}" aria-label="${text}">
                <span class="bar" style="height:${Math.min(100, (o.value(w) / o.max) * 100)}%"></span>
                <span class="x">${shortDate(w.week)}</span>
              </button>`;
            })
            .join('')}
        </div>
      </div>
    </div>
    <p class="readout" id="readout-${o.id}" aria-live="polite">${esc(o.describe(o.series[last], true))}</p>
  </section>`;
}

const minutes = (w: WeekStats) => Math.round(w.pecSeconds / 60);

function sessionRow(r: SessionRecord): string {
  const done = r.exercises.filter((e) => e.status === 'done').length;
  return `<li>
    <div>
      <b>${esc(SESSION_LABELS[r.type])} <span class="muted">${done}/${r.exercises.length}${counts(r) ? '' : ', non comptée'}</span></b>
      <span class="muted">${esc(fmtDay(r.startedAt))} · ${fmtTime(r.startedAt)} · ${fmtMinutes(r.durationSec)}</span>
    </div>
    <button class="link danger" data-del="${r.id}" aria-label="Supprimer la séance du ${esc(fmtDay(r.startedAt))} à ${fmtTime(r.startedAt)}">Supprimer</button>
  </li>`;
}

export async function renderHistory() {
  const now = new Date();
  const [records, measures] = await Promise.all([allSessions(), allMeasures()]);
  const goal = PHASES[settings.phase].goal;
  const last = byDate(measures).at(-1);

  const measureCard = `
    <section class="card">
      <h2>Mesure</h2>
      ${last ? `<p>Dernière, le ${esc(fmtDayMonth(last.at))} : gauche ${fmtCm(last.left)}, droite ${fmtCm(last.right)}.</p>${trendHtml(measures)}` : '<p>Pas encore de mesure.</p>'}
      <button class="link" id="measure">${last ? 'Voir ou ajouter une mesure' : 'Prendre ma mesure de départ'}</button>
    </section>`;

  const notice = storageNotice() ? `<p class="banner">${esc(storageNotice())}</p>` : '';

  if (!records.length) {
    show(`
    <main class="with-tabs history">
      <h1>Historique</h1>
      ${notice}
      <section class="card"><p>Aucune séance enregistrée.</p><p class="muted">Ta première séance s’affichera ici, avec tes jours et tes minutes par semaine.</p></section>
      ${measureCard}
    </main>${tabbar('history')}`);
    bindTabs();
    app.querySelector('#measure')!.addEventListener('click', () => navigate('measure'));
    return;
  }

  const series = weeklySeries(records, now, settings.protocolStart);
  const cur = series[series.length - 1];
  const days = streak(records, now);
  const totals = totalsByExercise(records, nameOf);
  const recent = [...records].sort((a, b) => b.startedAt - a.startedAt);
  const shown = showAll ? recent : recent.slice(0, PAGE);
  const weekOf = (w: WeekStats, current: boolean) => `Semaine du ${fmtDayMonth(parseIso(w.week))}${current ? ' (en cours)' : ''}`;

  show(`
  <main class="with-tabs history">
    <h1>Historique</h1>
      ${notice}

    <section class="card bloc">
      <h2>Cette semaine</h2>
      <div class="stats">
        <div><span class="num">${cur.days}<small>/7</small></span><span class="muted">jours · objectif ${goal}</span></div>
        <div><span class="num">${cur.hipDays}<small>/7</small></span><span class="muted">jours de hanches</span></div>
        <div><span class="num">${minutes(cur)}<small>/${STRETCH_PLATEAU_MIN}</small></span><span class="muted">min de porte par côté</span></div>
      </div>
      <p>${days ? `<b>${plural(days, 'jour')}</b> d’affilée.` : 'Pas de série en cours : une séance aujourd’hui en démarre une.'}</p>
    </section>

    ${chart({
      id: 'days',
      title: `Jours par semaine · objectif ${goal}`,
      series,
      value: (w) => w.days,
      max: 7,
      goal,
      describe: (w, c) => `${weekOf(w, c)} : ${plural(w.days, 'jour')} sur 7.`,
    })}

    ${chart({
      id: 'pec',
      title: 'Porte, minutes par côté',
      series,
      value: minutes,
      max: Math.max(14, ...series.map(minutes)),
      goal: STRETCH_PLATEAU_MIN,
      describe: (w, c) => `${weekOf(w, c)} : ${minutes(w)} min par côté. Au-delà de ${STRETCH_PLATEAU_MIN}, aucun gain de plus.`,
    })}

    <details class="card">
      <summary>Voir les chiffres par semaine</summary>
      <table>
        <thead><tr><th>Semaine du</th><th>Jours</th><th>Hanches</th><th>Porte (min)</th></tr></thead>
        <tbody>${[...series]
          .reverse()
          .map((w) => `<tr><td>${esc(fmtDayMonth(parseIso(w.week)))}</td><td>${w.days}</td><td>${w.hipDays}</td><td>${minutes(w)}</td></tr>`)
          .join('')}</tbody>
      </table>
    </details>

    ${measureCard}

    <section class="card">
      <h2>Total par exercice</h2>
      ${
        totals.length
          ? `<ul class="totals">${totals.map((t) => `<li><span>${esc(t.name)}</span><span class="count">${t.count}</span></li>`).join('')}</ul>`
          : '<p class="muted">Aucun exercice terminé pour l’instant.</p>'
      }
    </section>

    <section class="card">
      <h2>Séances</h2>
      <ul class="sessions">${shown.map(sessionRow).join('')}</ul>
      ${!showAll && recent.length > PAGE ? `<button class="link" id="more">Tout afficher (${recent.length})</button>` : ''}
    </section>
  </main>
  ${tabbar('history')}`);

  bindTabs();
  app.querySelector('#measure')!.addEventListener('click', () => navigate('measure'));
  app.querySelectorAll<HTMLElement>('.scroll').forEach((s) => (s.scrollLeft = s.scrollWidth));
  app.querySelectorAll<HTMLButtonElement>('.col').forEach((b) => {
    const show = () => {
      const id = b.dataset.chart!;
      app.querySelectorAll(`.col[data-chart="${id}"]`).forEach((c) => c.classList.toggle('on', c === b));
      app.querySelector(`#readout-${id}`)!.textContent = b.dataset.text!;
    };
    b.addEventListener('click', show);
    b.addEventListener('mouseenter', show);
    b.addEventListener('focus', show);
  });
  app.querySelector('#more')?.addEventListener('click', () => {
    showAll = true;
    keepScroll(renderHistory);
  });
  app.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      const ok = await ask({
        title: 'Supprimer cette séance ?',
        text: 'Elle disparaîtra de l’historique et des statistiques.',
        actions: [
          { id: 'del', label: 'Supprimer', style: 'primary' },
          { id: 'back', label: 'Garder', style: 'link' },
        ],
      });
      if (ok !== 'del') return;
      await deleteSession(Number(b.dataset.del));
      await refreshDoneCounts();
      toast('Séance supprimée.');
      keepScroll(renderHistory);
    }),
  );
}

async function keepScroll(render: () => Promise<void>) {
  const y = window.scrollY;
  await render();
  window.scrollTo(0, y);
}
