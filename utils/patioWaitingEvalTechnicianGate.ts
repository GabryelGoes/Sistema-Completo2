/** Etapa inicial do Pátio (veículo) que exige técnico para avançar. */
export const PATIO_WAITING_EVAL_STAGE = 'AGUARDANDO_AVALIACAO';

/**
 * No Pátio (veículo), sair de Aguardando avaliação exige técnico responsável.
 * Laboratório (módulo), permanecer na etapa ou arquivar (CANCELLED) não bloqueiam.
 */
export function patioRequiresTechnicianToLeaveWaitingEval(params: {
  isModuleMode?: boolean;
  orderType?: string | null;
  fromStatus: string | null | undefined;
  toStatus: string | null | undefined;
  hasTechnician: boolean;
}): boolean {
  const isModule =
    params.isModuleMode === true || String(params.orderType ?? '').trim() === 'module';
  if (isModule) return false;

  const from = String(params.fromStatus ?? '').trim();
  const to = String(params.toStatus ?? '').trim();
  if (!from || !to) return false;
  if (from !== PATIO_WAITING_EVAL_STAGE) return false;
  if (to === PATIO_WAITING_EVAL_STAGE) return false;
  if (to === 'CANCELLED') return false;
  return !params.hasTechnician;
}

export const PATIO_WAITING_EVAL_TECH_REQUIRED_MESSAGE =
  'Atribua o técnico responsável antes de sair de Aguardando avaliação.';
