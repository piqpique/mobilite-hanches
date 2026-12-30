import './style.css';
import { kvGet, requestPersistence } from './db';
import { initPlatform } from './platform';
import { SESSION_TYPES, type SessionType } from './routines';
import { currentView, navigate, registerView } from './router';
import { loadSettings } from './state';
import { app, esc, toast } from './ui';
import { initUpdates } from './update';
import { renderHistory } from './views/history';
import { renderHome } from './views/home';
import { renderMeasure } from './views/measure';
import { onVisibility, openSession, renderResume, sessionActive, type LiveSnapshot } from './views/player';
import { renderProtocol } from './views/protocol';
import { renderSettings } from './views/settings';

initUpdates(sessionActive);
registerView('home', renderHome);
registerView('protocol', renderProtocol);
registerView('history', renderHistory);
registerView('settings', renderSettings);
registerView('measure', renderMeasure);

async function boot() {
  await initPlatform((kept) =>
    toast(kept ? 'La page Claude ne répond pas. Gardé sur cet appareil, rangé à ta prochaine visite.' : 'Non enregistré : la page Claude ne répond pas.'),
  );
  requestPersistence();
  await loadSettings();

  // Lien direct vers une séance (raccourci, rappel) : ?seance=complete, hanches ou epaules
  const seance = new URLSearchParams(location.search).get('seance') as SessionType | null;
  const asked = seance && SESSION_TYPES.includes(seance) ? seance : null;
  if (asked) history.replaceState(null, '', location.pathname);
  const launch = () => (asked ? openSession(asked, false) : navigate('home'));

  // Séance interrompue (iOS a fermé l'app, ou mise à jour) : on propose de la reprendre.
  const snap = await kvGet<LiveSnapshot | null>('live', null);
  if (snap) return renderResume(snap, launch);
  return launch();
}

document.addEventListener('visibilitychange', () => {
  const visible = document.visibilityState === 'visible';
  if (sessionActive()) return onVisibility(visible);
  // Au retour, l'accueil se met à jour (jour, séance faite).
  if (visible && currentView() === 'home' && app.querySelector('main.home')) renderHome();
});

boot().catch((e) => {
  app.innerHTML = `<main><h1>Erreur</h1><pre>${esc(String(e))}</pre></main>`;
});
