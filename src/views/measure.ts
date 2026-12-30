import { MEASURE_STEPS } from '../content';
import { addMeasure, allMeasures, allSessions, deleteMeasure, kvDel, kvGet, kvSet } from '../db';
import { illustration } from '../illustrations';
import { byDate, fmtCm, fmtDelta, measureDue, parseCm, trend, type Measure } from '../measures';
import { isoDate } from '../dates';
import { doiUrl, SOURCES } from '../sources';
import { doorDoneOn } from '../stats';
import { app, ask, bindTabs, esc, fmtDay, show, tabbar, toast } from '../ui';

type Side = 'left' | 'right';

const VERDICTS = {
  bruit: 'Moins de 1 cm d’écart des deux côtés : c’est la marge d’erreur de la mesure, pas un changement.',
  baisse: 'Au moins 1 cm de moins sur un côté : l’épaule se rapproche du sol.',
  hausse: 'Au moins 1 cm de plus sur un côté. Refais la mesure demain avant d’en tirer quoi que ce soit.',
  mixte: 'Les deux côtés bougent en sens inverse d’au moins 1 cm. Refais la mesure demain, même sol, même heure.',
};

/** Écart depuis la première mesure, en une phrase ; vide s'il n'y en a qu'une. */
export function trendHtml(list: Measure[]): string {
  const t = trend(list);
  if (!t) return '';
  return `<p>Depuis le départ : gauche ${fmtDelta(t.left)}, droite ${fmtDelta(t.right)}.</p><p class="muted">${VERDICTS[t.verdict]}</p>`;
}

export async function renderMeasure() {
  const [measures, records] = await Promise.all([allMeasures(), allSessions()]);
  const list = byDate(measures);
  const today = isoDate(new Date());
  // Raison de ne pas mesurer maintenant ; vide si c'est le bon moment.
  const wait = !measureDue(list, today)
    ? 'Ta dernière mesure a moins de 14 jours : trop tôt pour voir un changement.'
    : doorDoneOn(records, today)
      ? 'Tu as déjà fait la porte aujourd’hui, et l’étirement rapproche l’épaule du sol. Mesure plutôt demain, avant la séance.'
      : '';
  // Ce qui est tapé survit à un passage dans l'appareil photo, même si iOS ferme l'app.
  const draft = await kvGet<Record<Side, string>>('draft', { left: '', right: '' });
  const field = (id: Side, label: string) =>
    `<label for="${id}">${label}<span class="cm"><input id="${id}" type="text" inputmode="decimal" autocomplete="off" placeholder="0,0" value="${esc(draft[id])}" aria-describedby="measure-error">cm</span></label>`;

  show(`
  <main class="with-tabs measure">
    <h1>Mesure</h1>
    <p>La seule façon de savoir si tes épaules bougent. Une fois tous les 14 jours, avant la séance, même sol, même heure.</p>
    ${illustration('mesure.svg', 'Mesure : distance entre le sol et l’arrière de l’épaule, à gauche et à droite, sur le dos')}
    <ol class="cues">${MEASURE_STEPS.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>

    <section class="card settings" id="measure-form">
      <h2>Nouvelle mesure</h2>
      ${field('left', 'Gauche')}
      ${field('right', 'Droite')}
      <p class="error" id="measure-error" role="alert" hidden></p>
      <button class="${wait ? 'secondary' : 'primary'}" type="button" id="measure-save">Enregistrer la mesure</button>
      ${wait ? `<p class="muted" id="measure-wait">${wait}</p>` : ''}
    </section>

    ${
      list.length
        ? `<section class="card">
      <h2>Tes mesures</h2>
      ${trendHtml(list)}
      <ul class="sessions">${[...list]
        .reverse()
        .map(
          (m) => `<li><div><b>G ${fmtCm(m.left)} · D ${fmtCm(m.right)}</b><span class="muted">${esc(fmtDay(m.at))}</span></div>
          <button class="link danger" data-del="${m.id}" aria-label="Supprimer la mesure du ${esc(fmtDay(m.at))}">Supprimer</button></li>`,
        )
        .join('')}</ul>
    </section>`
        : ''
    }

    <section class="card">
      <h2>Comment la lire</h2>
      <p>Compare-toi à toi-même, jamais à un seuil. Dans une étude sur 90 personnes, la moyenne est d’environ 6 cm et le seuil de 2,6 cm classe tout le monde « raccourci ».</p>
      <p>Toujours avant la séance : juste après la porte, l’acromion de 34 joueurs de baseball était 8 mm plus bas. L’étude ne dit pas combien de temps ça tient.</p>
      <p class="refs">${(['lewis2007', 'higuchi2021'] as const)
        .map((id) => `<a href="${doiUrl(id)}" target="_blank" rel="noopener">${esc(SOURCES[id].ref)}</a>`)
        .join(' · ')}</p>
    </section>
    <button class="link" data-nav="home">Retour à l’accueil</button>
  </main>
  ${tabbar('home')}`);
  bindTabs();

  // Un bouton plutôt qu'un envoi de formulaire : une page isolée (artifact) bloque les formulaires.
  const input = (id: Side) => app.querySelector<HTMLInputElement>(`#${id}`)!;
  const save = async () => {
    const left = parseCm(input('left').value);
    const right = parseCm(input('right').value);
    const err = app.querySelector<HTMLElement>('#measure-error')!;
    if (left === null || right === null) {
      err.hidden = false;
      err.textContent = 'Écris les deux distances en centimètres, entre 0,5 et 20. Exemple : 6,2.';
      input(left === null ? 'left' : 'right').focus();
      return;
    }
    const first = !list.length;
    await addMeasure({ at: Date.now(), left, right });
    await kvDel('draft');
    toast(first ? 'Mesure de départ enregistrée. Prochaine dans 14 jours.' : 'Mesure enregistrée.');
    await renderMeasure();
    window.scrollTo(0, 0);
  };
  app.querySelector('#measure-save')!.addEventListener('click', save);
  app.querySelectorAll<HTMLInputElement>('#measure-form input').forEach((i) => {
    i.addEventListener('input', () => kvSet('draft', { left: input('left').value, right: input('right').value }));
    i.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save();
    });
  });
  app.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) =>
    b.addEventListener('click', async () => {
      const ok = await ask({
        title: 'Supprimer cette mesure ?',
        text: 'Elle disparaîtra de l’historique et de l’export.',
        actions: [
          { id: 'del', label: 'Supprimer', style: 'primary' },
          { id: 'back', label: 'Garder', style: 'link' },
        ],
      });
      if (ok !== 'del') return;
      await deleteMeasure(Number(b.dataset.del));
      toast('Mesure supprimée.');
      const y = window.scrollY;
      await renderMeasure();
      window.scrollTo(0, y);
    }),
  );
}
