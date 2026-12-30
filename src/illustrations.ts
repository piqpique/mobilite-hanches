import { esc } from './ui';

/**
 * Illustrations intégrées au code en SVG : elles prennent les polices de la charte
 * (Archivo, Fragment Mono) et restent disponibles hors ligne.
 * alignee.svg et enroulee.svg sont les figures du design system, telles quelles.
 */
const files = import.meta.glob<string>('./illustrations/*.svg', { query: '?raw', import: 'default', eager: true });

/** Hauteur du bandeau de titre des schémas (unités du dessin). */
const CROP = 36;

export function illustration(file: string, label: string, opts: { crop?: boolean } = {}): string {
  let svg = files[`./illustrations/${file}`] ?? '';
  // Pendant la séance, le titre du schéma répète une consigne : on le coupe pour agrandir le dessin.
  if (opts.crop)
    svg = svg
      .replace(/<text(?: [^>]*)? x="24" y="28"[^>]*>[^<]*<\/text>/, '')
      .replace(/viewBox="0 0 (\d+) (\d+)" width="\d+" height="\d+"/, (_, w: string, h: string) => `viewBox="0 ${CROP} ${w} ${Number(h) - CROP}"`);
  return `<figure class="illus" role="img" aria-label="${esc(label)}">${svg}</figure>`;
}
