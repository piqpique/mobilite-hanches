/**
 * Version Claude : rassemble dist-claude/ en un seul fichier HTML (scripts, styles,
 * polices et schémas dedans). À lancer après `vite build --mode claude`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-claude';
let html = readFileSync(join(dir, 'index.html'), 'utf8');
const read = (href) => readFileSync(join(dir, href.replace(/^\.\//, '')), 'utf8');

const scripts = [];
html = html
  .replace(/\s*<link rel="(?:icon|apple-touch-icon)"[^>]*>/g, '')
  .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (_, href) => `<style>\n${read(href)}</style>`)
  .replace(/\s*<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) => {
    scripts.push(read(src).replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '\\x3C!--'));
    return '';
  })
  .replace(/^<!doctype html>/i, '<!DOCTYPE html>')
  .replace(
    /<title>[^<]*<\/title>/,
    () => `<title>Mobilité épaules et hanches</title>
    <meta name="claude:search" content="Application de mobilité des épaules et des hanches, 15 minutes par séance au plus. Séances guidées avec chrono et voix : extension du haut du dos, bras croisé, étirement du petit pectoral à la porte à 90° et 150°, Y à plat ventre, puis bascule 90/90, grenouille et cossack squat. Historique par semaine, mesure de la position des épaules tous les 14 jours, sources PubMed." />`,
  )
  .replace(/<\/body>/, () => `${scripts.map((s) => `<script type="module">${s}</script>`).join('\n')}\n  </body>`);

const left = [...html.matchAll(/(?:src|href)="(\.\/[^"]*)"/g)].map((m) => m[1]);
if (!scripts.length || left.length) throw new Error(`Fichiers non intégrés : ${left.join(', ') || 'aucun script'}`);
writeFileSync(join(dir, 'mobilite.html'), html);
console.log(`dist-claude/mobilite.html : ${Math.round(Buffer.byteLength(html) / 1024)} Ko`);
