import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const patio = fs.readFileSync(path.join(root, 'components/views/PatioView.tsx'), 'utf8');
const topete = fs.readFileSync(path.join(root, 'components/patio/PatioBoardLabTopete.tsx'), 'utf8');

assert(patio.includes('PatioBoardLabTopete'), 'PatioView importa o topete');
assert(patio.includes('showLabTopete'), 'flag showLabTopete no card');
assert(
  patio.includes('originTintOverlay') &&
    !/originTintOverlay[\s\S]{0,200}violet/.test(patio.split('originTintOverlay')[1]?.slice(0, 400) ?? ''),
  'overlay do card com lab não usa véu violeta'
);
assert(topete.includes('Laboratório'), 'topete traz o texto Laboratório');
assert(!/Flask|Beaker|flask|beaker/.test(topete), 'topete sem ícone de laboratório');
assert(topete.includes('from-[#9B6CFF]') || topete.includes('7C3AED'), 'gradiente violeta no topete');

const css = fs.readFileSync(path.join(root, 'index.css'), 'utf8');
assert(css.includes('animate-patio-board-card-in'), 'CSS da cascata dos cards do pátio');
assert(patio.includes('boardCascadeGen') && patio.includes('animate-patio-board-card-in'), 'cascata ligada no PatioView');

console.log('patioLabTopete.selftest: ok');
