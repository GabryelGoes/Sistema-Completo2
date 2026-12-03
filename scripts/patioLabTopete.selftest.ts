import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patioBoardTopeteTopRadiusClass } from '../components/patio/PatioBoardLabTopete.tsx';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const patio = fs.readFileSync(path.join(root, 'components/views/PatioView.tsx'), 'utf8');
const topete = fs.readFileSync(path.join(root, 'components/patio/PatioBoardLabTopete.tsx'), 'utf8');

assert(patio.includes('PatioBoardLabTopete'), 'PatioView importa o topete');
assert(patio.includes('showLabTopete'), 'flag showLabTopete no card');
assert(patio.includes('gap-0 p-0'), 'shell sem padding quando há topete (full-bleed)');
assert(patio.includes('contentBodyClass'), 'padding no corpo abaixo do topete');
assert(patio.includes('patioBoardTopeteTopRadiusClass'), 'cantos superiores do card');
assert(
  /showLabTopete[\s\S]{0,280}border-violet-500\/75/.test(patio),
  'aro violeta no card com topete'
);
assert(topete.includes('Laboratório'), 'texto Laboratório');
assert(topete.includes('bg-violet-600'), 'cor chapada');
assert(topete.includes('h-6') && topete.includes('h-7 sm:h-8'), 'topete mais baixo');
assert(topete.includes('w-full') && topete.includes('self-stretch'), 'segue largura do card');
assert(!topete.includes('bg-gradient'), 'sem gradiente');
assert(!/shadow-/.test(topete), 'sem sombra');
assert(topete.includes('font-semibold uppercase') && topete.includes('tracking-wide'), 'fonte do botão de etapa');
assert(
  patioBoardTopeteTopRadiusClass('rounded-[2rem] sm:rounded-[2.25rem]') ===
    'rounded-t-[2rem] sm:rounded-t-[2.25rem]',
  'radius superior do card'
);

console.log('patioLabTopete.selftest: ok');
