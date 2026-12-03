import {
  normalizeServiceDescription,
  planServiceTechnicianDescriptionUpdates,
} from '../utils/serviceOrderServiceTechnicians.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

{
  const updates = planServiceTechnicianDescriptionUpdates({
    budgetId: 'b-close',
    prevServices: [{ description: 'Troca de pastilha' }],
    nextServices: [{ description: 'Troca de pastilha dianteira' }],
    techRows: [
      { id: 't1', description: 'Troca de pastilha', budget_id: 'b-close' },
      { id: 't2', description: 'Outro serviço', budget_id: 'b-other' },
    ],
  });
  assert(updates.length === 1, 'um rename no orçamento de fechamento');
  assert(updates[0]?.id === 't1', 'atualiza a linha ligada ao budget');
  assert(
    updates[0]?.description === 'Troca de pastilha dianteira',
    'nova descrição propagada'
  );
}

{
  const updates = planServiceTechnicianDescriptionUpdates({
    budgetId: 'b1',
    prevServices: [{ description: 'A' }, { description: 'B' }],
    nextServices: [{ description: 'B' }, { description: 'A' }],
    techRows: [
      { id: 't1', description: 'A', budget_id: 'b1' },
      { id: 't2', description: 'B', budget_id: 'b1' },
    ],
  });
  assert(updates.length === 0, 'reordenação pura não renomeia');
}

{
  const updates = planServiceTechnicianDescriptionUpdates({
    budgetId: 'b1',
    prevServices: [{ description: 'Serviço X' }, { description: 'Serviço Y' }],
    nextServices: [{ description: 'Serviço X' }, { description: 'Serviço Y revisado' }],
    techRows: [
      { id: 't1', description: 'Serviço X', budget_id: 'b1' },
      { id: 't2', description: 'Serviço Y', budget_id: 'b1' },
      { id: 't3', description: 'Serviço Y', budget_id: null },
    ],
  });
  assert(updates.length === 2, 'rename parcial: linha vinculada + legado sem budget_id');
  const byId = Object.fromEntries(updates.map((u) => [u.id, u.description]));
  assert(byId.t2 === 'Serviço Y revisado', 't2 atualizado');
  assert(byId.t3 === 'Serviço Y revisado', 'legado sem budget_id atualizado');
  assert(!byId.t1, 'serviço inalterado permanece');
}

{
  assert(
    normalizeServiceDescription('  Troca  de   PASTILHA ') === 'troca de pastilha',
    'normalização estável'
  );
}

console.log('serviceTechnicianBudgetRename.selftest: ok');
