import { toCsv } from '../csv';
import { allMeasures, allSessions } from '../db';
import { isoDate } from '../dates';
import { EXERCISES, type Phase } from '../exercises';
import { PHASE_LIST, PHASES, phaseWeekLabel } from '../phases';
import { IN_CLAUDE, saveFile, where } from '../platform';
import { saveSetting, setPhase, settings } from '../state';
import { app, ask, bindTabs, esc, show, tabbar, toast } from '../ui';

/** Ce que l'app fait des données, selon l'endroit où elle tourne. */
const STORAGE_TEXT = {
  claude: 'Tes séances sont gardées dans cette page Claude, dans un espace que toi seul peux lire.',
  navigateur: IN_CLAUDE
    ? 'La base de la page ne répond pas : tes séances sont gardées dans ce navigateur, et rangées dans la page à la prochaine visite.'
    : 'Tes séances restent sur ce téléphone, rien n’est envoyé ailleurs.',
  memoire: 'Le stockage est bloqué ici : tes séances seront perdues en quittant la page. Exporte-les avant de partir.',
};

export function renderSettings() {
  const today = isoDate(new Date());
  const flag = (key: 'sound' | 'voice' | 'fullExplanations', label: string) =>
    `<label class="row">${label}<input type="checkbox" data-flag="${key}" ${settings[key] ? 'checked' : ''}></label>`;

  show(`
  <main class="with-tabs settings-page">
    <h1>Réglages</h1>

    <section class="card settings">
      <h2>Phase</h2>
      <label>Phase actuelle
        <select id="phase">${PHASE_LIST.map(
          (p) => `<option value="${p}" ${p === settings.phase ? 'selected' : ''}>${p}. ${PHASES[p].name}</option>`,
        ).join('')}</select>
      </label>
      <p class="muted">${phaseWeekLabel(settings.phase, settings.phaseStart, today)}. ${esc(PHASES[settings.phase].what)}</p>
      ${settings.phase === 3 ? '<button class="secondary" id="back2">Ma mesure remonte : revenir en phase 2</button>' : ''}
    </section>

    <section class="card settings">
      <h2>Son et voix</h2>
      ${flag('sound', 'Son')}
      ${flag('voice', 'Annonces vocales')}
      ${flag('fullExplanations', 'Explication complète à chaque fois')}
      <p class="muted">La voix annonce chaque étape. Elle explique l’exercice en entier les 3 premières fois, puis dit seulement son nom et l’erreur à éviter.</p>
      ${settings.screenWarned ? '<p class="muted">Ici, l’écran ne reste pas allumé tout seul, et la voix s’arrête avec lui. Passe le verrouillage automatique sur « Jamais » avant ta séance (Réglages de l’iPhone, Luminosité et affichage).</p>' : ''}
    </section>

    <section class="card settings">
      <h2>Données</h2>
      <p class="muted">${STORAGE_TEXT[where]}</p>
      <button class="secondary" id="export">Exporter séances et mesures (CSV)</button>
    </section>

    <p class="version">Version du ${esc(__BUILD__)}</p>
  </main>
  ${tabbar('settings')}`);

  bindTabs();

  const change = async (p: Phase) => {
    await setPhase(p);
    toast(`Phase ${p} : ${PHASES[p].name}.`);
    renderSettings();
  };
  app.querySelector<HTMLSelectElement>('#phase')!.addEventListener('change', (e) =>
    change(Number((e.target as HTMLSelectElement).value) as Phase),
  );
  app.querySelector('#back2')?.addEventListener('click', async () => {
    const ok = await ask({
      title: 'Revenir en phase 2 ?',
      text: 'La séance complète reprend, 5 jours par semaine, pour au moins 6 semaines.',
      actions: [
        { id: 'yes', label: 'Revenir en phase 2', style: 'primary' },
        { id: 'no', label: 'Annuler', style: 'link' },
      ],
    });
    if (ok === 'yes') await change(2);
  });
  app.querySelectorAll<HTMLInputElement>('[data-flag]').forEach((c) =>
    c.addEventListener('change', () => saveSetting(c.dataset.flag as 'sound' | 'voice' | 'fullExplanations', c.checked)),
  );
  app.querySelector('#export')!.addEventListener('click', exportCsv);
}

async function exportCsv() {
  const [records, measures] = await Promise.all([allSessions(), allMeasures()]);
  if (!records.length && !measures.length) return toast('Rien à exporter pour l’instant.');
  const name = `mobilite-${isoDate(new Date())}.csv`;
  const ok = await saveFile(name, toCsv(records, measures, (id) => EXERCISES[id]?.name ?? id), 'text/csv');
  toast(ok ? `Export prêt : ${name}` : 'Fichier non enregistré.');
}
