import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiApp = fs.readFileSync(path.join(root, 'apiApp.ts'), 'utf8');
const policy = fs.readFileSync(path.join(root, 'utils/authorizationPolicy.ts'), 'utf8');
const apiService = fs.readFileSync(path.join(root, 'services/apiService.ts'), 'utf8');
const patio = fs.readFileSync(path.join(root, 'components/views/PatioView.tsx'), 'utf8');

assert(
  apiApp.includes('/api/service-orders/:id/purge-archived-with-password'),
  'endpoint purge-archived registrado'
);
assert(apiApp.includes('verifyAdminPasswordOnly(pwd)'), 'exige senha da Gerência');
assert(
  apiApp.includes('Só é possível excluir permanentemente OS arquivadas.'),
  'bloqueia OS não arquivada'
);
assert(apiApp.includes('.eq("status", CANCELLED_STATUS)'), 'delete só com status CANCELLED');
assert(
  !/purge-archived-with-password[\s\S]{0,800}vehicle_delete_password/.test(apiApp),
  'purge não aceita senha de excluir veículos'
);

assert(
  policy.includes('purge-archived-with-password'),
  'authorizationPolicy cobre o endpoint'
);
assert(policy.includes('os_purge_archived'), 'regra os_purge_archived presente');

assert(
  apiService.includes('purgeArchivedServiceOrderWithPassword'),
  'cliente API exporta helper'
);
assert(
  patio.includes('Excluir permanentemente') && patio.includes('handleConfirmPurgeArchivedOs'),
  'UI de OS arquivada expõe exclusão permanente'
);
assert(patio.includes('canPurgeArchivedOs'), 'permissão bruta para banner arquivado');

console.log('purgeArchivedOs.selftest: ok');
