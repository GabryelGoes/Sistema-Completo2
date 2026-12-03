import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  patioBoardLabTopeteDotBgClass,
  patioBoardTopeteTopRadiusClass,
  pickPatioBoardLabTopeteStageStatus,
} from '../components/patio/PatioBoardLabTopete.tsx';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const patio = fs.readFileSync(path.join(root, 'components/views/PatioView.tsx'), 'utf8');
const topete = fs.readFileSync(path.join(root, 'components/patio/PatioBoardLabTopete.tsx'), 'utf8');

assert(patio.includes('PatioBoardLabTopete'), 'PatioView importa o topete');
assert(patio.includes('showLabTopete'), 'flag showLabTopete no card');
assert(patio.includes('labStageStatus'), 'passa etapa do lab para o topete');
assert(patio.includes('pickPatioBoardLabTopeteStageStatus'), 'escolhe etapa da bolinha');
assert(patio.includes('gap-0 p-0'), 'shell sem padding quando há topete (full-bleed)');
assert(patio.includes('contentBodyClass'), 'padding no corpo abaixo do topete');
assert(
  patio.includes("showLabTopete\n            ? 'border-2 border-violet-500/75 dark:border-violet-400/70'"),
  'aro violeta fixo no card com topete (sem aro verde)'
);
assert(!patio.includes("showLabTopete\n            ? originReady"), 'topete não troca aro por verde quando pronto');
assert(topete.includes('Laboratório'), 'texto Laboratório');
assert(topete.includes('bg-violet-600'), 'cor chapada');
assert(topete.includes('animate-patio-lab-topete-dot-ping'), 'pulso na bolinha de pronto');
assert(topete.includes('animate-patio-lab-topete-dot-core'), 'núcleo pulsante da bolinha');
const css = fs.readFileSync(path.join(root, 'index.css'), 'utf8');
assert(css.includes('patio-lab-topete-dot-ping'), 'CSS do pulso da bolinha');
assert(css.includes('patio-lab-topete-dot-core'), 'CSS do núcleo da bolinha');
assert(topete.includes('AGUARDANDO_AVALIACAO'), 'esconde bolinha em aguardando avaliação');
assert(topete.includes('PRONTO_PRA_RETIRADA'), 'pulsa em pronto pra retirada');
assert(topete.includes('w-full') && topete.includes('self-stretch'), 'segue largura do card');
assert(!topete.includes('bg-gradient'), 'sem gradiente');
assert(
  patioBoardTopeteTopRadiusClass('rounded-[2rem] sm:rounded-[2.25rem]') ===
    'rounded-t-[2rem] sm:rounded-t-[2.25rem]',
  'radius superior do card'
);

assert(pickPatioBoardLabTopeteStageStatus(['AGUARDANDO_AVALIACAO']) === null, 'só aguardando → sem bolinha');
assert(
  pickPatioBoardLabTopeteStageStatus(['AGUARDANDO_AVALIACAO', 'CANCELLED']) === null,
  'aguardando + cancelado → sem bolinha'
);
assert(
  pickPatioBoardLabTopeteStageStatus(['EM_SERVICO', 'AGUARDANDO_AVALIACAO']) === 'EM_SERVICO',
  'prioriza etapa avançada sobre aguardando'
);
assert(
  pickPatioBoardLabTopeteStageStatus(['EM_SERVICO', 'PRONTO_PRA_RETIRADA']) === 'PRONTO_PRA_RETIRADA',
  'prioriza pronto pra retirada'
);
assert(patioBoardLabTopeteDotBgClass('PRONTO_PRA_RETIRADA') === 'bg-green-400', 'verde da etapa pronto');
assert(patioBoardLabTopeteDotBgClass('EM_SERVICO') === 'bg-blue-600', 'azul da etapa em reparo');
assert(patioBoardLabTopeteDotBgClass('FINALIZADO') === 'bg-green-900', 'verde escuro finalizado');

console.log('patioLabTopete.selftest: ok');
