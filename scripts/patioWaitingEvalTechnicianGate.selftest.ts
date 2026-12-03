import {
  patioRequiresTechnicianToLeaveWaitingEval,
  PATIO_WAITING_EVAL_STAGE,
} from '../utils/patioWaitingEvalTechnicianGate.ts';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

assert(
  patioRequiresTechnicianToLeaveWaitingEval({
    fromStatus: PATIO_WAITING_EVAL_STAGE,
    toStatus: 'AVALIACAO_TECNICA',
    hasTechnician: false,
  }) === true,
  'bloqueia avanço sem técnico'
);

assert(
  patioRequiresTechnicianToLeaveWaitingEval({
    fromStatus: PATIO_WAITING_EVAL_STAGE,
    toStatus: 'AVALIACAO_TECNICA',
    hasTechnician: true,
  }) === false,
  'permite avanço com técnico'
);

assert(
  patioRequiresTechnicianToLeaveWaitingEval({
    fromStatus: PATIO_WAITING_EVAL_STAGE,
    toStatus: 'CANCELLED',
    hasTechnician: false,
  }) === false,
  'arquivar não exige técnico'
);

assert(
  patioRequiresTechnicianToLeaveWaitingEval({
    isModuleMode: true,
    fromStatus: PATIO_WAITING_EVAL_STAGE,
    toStatus: 'AVALIACAO_TECNICA',
    hasTechnician: false,
  }) === false,
  'laboratório (módulo) não bloqueia'
);

assert(
  patioRequiresTechnicianToLeaveWaitingEval({
    orderType: 'module',
    fromStatus: PATIO_WAITING_EVAL_STAGE,
    toStatus: 'EM_SERVICO',
    hasTechnician: false,
  }) === false,
  'order_type module não bloqueia'
);

assert(
  patioRequiresTechnicianToLeaveWaitingEval({
    fromStatus: 'AVALIACAO_TECNICA',
    toStatus: 'AGUARDANDO_APROVACAO',
    hasTechnician: false,
  }) === false,
  'outras etapas não usam este gate'
);

console.log('patioWaitingEvalTechnicianGate.selftest: ok');
