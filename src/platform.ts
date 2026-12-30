/**
 * Ce qui change entre l'app installée (PWA, hors ligne) et la version ouverte dans Claude.
 * MODE est fixé à la construction : le code de l'autre version n'est pas embarqué.
 */
import { idbWorks, memoryStore, useStore } from './db';
import { pickStore, type OnError, type Where } from './store-claude';

export const IN_CLAUDE = import.meta.env.MODE === 'claude';

/** Où vont les séances : base de l'artifact, navigateur, ou nulle part. */
export let where: Where = 'navigateur';

export async function initPlatform(onError: OnError) {
  if (IN_CLAUDE) {
    // Demandé d'avance : au moment d'exporter, la réponse est déjà là.
    window.claude?.use('downloads').catch(() => null);
    const picked = await pickStore(onError);
    useStore(picked.store);
    where = picked.where;
  } else if (!(await idbWorks())) {
    useStore(memoryStore());
    where = 'memoire';
  }
}

/** À dire à l'accueil et dans l'historique quand les séances ne vont pas au bon endroit. */
export function storageNotice(): string {
  if (where === 'memoire') return 'Le stockage est bloqué ici : rien ne sera gardé. Exporte tes séances avant de partir (Réglages).';
  if (IN_CLAUDE && where === 'navigateur')
    return 'La page Claude ne répond pas : ton historique peut manquer ici. Ce que tu fais maintenant est gardé sur cet appareil, puis rangé à ta prochaine visite.';
  return '';
}

/** Enregistre un fichier : partage iOS, téléchargement, ou boîte de Claude. false : refusé ou impossible. */
export async function saveFile(name: string, text: string, type: string): Promise<boolean> {
  if (IN_CLAUDE) {
    const downloads = await window.claude?.use('downloads').catch(() => null);
    if (!downloads) return false;
    return downloads.save({ filename: name, data: text }).then(
      () => true,
      () => false,
    );
  }
  const file = new File([text], name, { type });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
