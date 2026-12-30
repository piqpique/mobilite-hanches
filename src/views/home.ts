import { allMeasures, allSessions } from '../db';
import { isoDate, mondayOf } from '../dates';
import { fmtCm, measureDue, byDate } from '../measures';
import { PHASES, phaseProposal, phaseWeekShort, snoozeDate } from '../phases';
import { planSeconds, SESSION_LABELS, SESSION_TYPES, SESSIONS, suggested, type SessionType } from '../routines';
import { storageNotice } from '../platform';
import { navigate } from '../router';
import { saveSetting, setPhase, settings } from '../state';
import { doorDoneOn, lastOfDay, STRETCH_PLATEAU_MIN, weekStats, zonesDoneOn } from '../stats';
import { app, bindTabs, esc, fmtDay, fmtDayMonth, fmtDuration, fmtTime, repere, show, tabbar, toast } from '../ui';
import { currentPlan, openSession } from './player';

export async function renderHome() {
  const now = new Date();
  const today = isoDate(now);
  const [records, measures] = await Promise.all([allSessions(), allMeasures()]);
  const week = weekStats(records, mondayOf(now));
  const phase = PHASES[settings.phase];
  const proposal = phaseProposal(settings.phase, settings.phaseStart, settings.phaseSnooze, today);
  const done = lastOfDay(records, today);
  const last = byDate(measures).at(-1);
  const due = measureDue(measures, today);
  const when = doorDoneOn(records, today) ? 'demain, avant la séance' : 'avant la séance';

  const next = suggested(zonesDoneOn(records, today));
  const others = SESSION_TYPES.filter((t) => t !== next);
  const button = (t: SessionType, style: string) =>
    `<button class="${style}" data-start="${t}">${SESSION_LABELS[t]}<small>${fmtDuration(planSeconds(currentPlan(t)))} · ${SESSIONS[t].length} exercices</small></button>`;
  const minutes = Math.round(week.pecSeconds / 60);

  show(`
  <main class="home with-tabs">
    <header class="entete">
      <div class="entete-haut">
        <span class="marque" aria-label="ROBIN.PIQUET">Robin<span class="point" aria-hidden="true">.</span>Piquet</span>
        <span class="label">${esc(fmtDay(now))}</span>
      </div>
      <h1>Mobilité</h1>
      <p class="label">Phase ${settings.phase} · ${phase.name} · ${phaseWeekShort(settings.phase, settings.phaseStart, today)}</p>
    </header>
    ${storageNotice() ? `<p class="banner">${esc(storageNotice())}</p>` : ''}

    ${
      proposal
        ? `<section class="card proposal">
      <h2>Passer en phase ${proposal.next} ?</h2>
      <p>Tu as fait ${proposal.weeks} semaines en phase ${settings.phase}. Passe à la phase ${proposal.next} (${PHASES[proposal.next].name.toLowerCase()}) si :</p>
      <p class="criterion">${esc(proposal.criterion)}</p>
      <button class="secondary" id="phase-yes">C’est validé : passer en phase ${proposal.next}</button>
      <button class="link" id="phase-later">Pas encore, redemander dans 7 jours</button>
    </section>`
        : ''
    }

    ${
      done
        ? `<section class="card done-today">${repere(94)}<div><b>${next === 'hanches' ? 'Épaules faites' : next ? 'Hanches faites' : 'Mobilité du jour faite'}</b><p class="muted">${fmtTime(done.startedAt)} · ${fmtDuration(done.durationSec)}. ${
            next ? `Il reste ${next === 'hanches' ? 'les hanches' : 'les épaules'}.` : 'Une fois par jour suffit.'
          }</p></div></section>`
        : ''
    }
    <section class="actions">
      ${next ? button(next, 'primary big') : ''}
      ${others.map((t) => button(t, 'secondary')).join('')}
      ${done ? '' : '<p class="muted">Tu manques de temps ? Fais les hanches seules, par exemple juste avant ton squat, et les épaules à un autre moment.</p>'}
    </section>

    <section class="card bloc">
      <h2>Cette semaine</h2>
      <div class="stats">
        <div><span class="num">${week.days}<small>/7</small></span><span class="muted">jours · objectif ${phase.goal}</span></div>
        <div><span class="num">${week.hipDays}<small>/7</small></span><span class="muted">jours de hanches</span></div>
        <div><span class="num">${minutes}<small>/${STRETCH_PLATEAU_MIN}</small></span><span class="muted">min de porte par côté</span></div>
      </div>
      ${minutes >= STRETCH_PLATEAU_MIN ? '<p>10 min de porte atteintes : étirer plus les pectoraux cette semaine n’apporte rien.</p>' : ''}
      <button class="link" data-nav="history">Voir l’historique</button>
    </section>

    <section class="card">
      <h2>Mesure</h2>
      ${
        last
          ? `<p>Le ${esc(fmtDayMonth(last.at))} : gauche ${fmtCm(last.left)}, droite ${fmtCm(last.right)}.${due ? ` Refais-la ${when}.` : ''}</p>`
          : `<p>Prends ta mesure de départ ${when} : du sol à l’arrière de l’épaule, sur le dos. Sans elle, tu ne sauras pas si ça bouge.</p>`
      }
      <button class="secondary" id="measure">${last ? (due ? 'Refaire la mesure' : 'Voir mes mesures') : 'Prendre ma mesure de départ'}</button>
    </section>
  </main>
  ${tabbar('home')}`);

  bindTabs();
  app.querySelectorAll<HTMLButtonElement>('[data-start]').forEach((b) =>
    b.addEventListener('click', () => openSession(b.dataset.start as SessionType, true)),
  );
  app.querySelector('#measure')!.addEventListener('click', () => navigate('measure'));
  app.querySelector('#phase-yes')?.addEventListener('click', async () => {
    await setPhase(proposal!.next);
    toast(`Phase ${proposal!.next} : ${PHASES[proposal!.next].name}.`);
    renderHome();
  });
  app.querySelector('#phase-later')?.addEventListener('click', async () => {
    await saveSetting('phaseSnooze', snoozeDate(today));
    renderHome();
  });
}
