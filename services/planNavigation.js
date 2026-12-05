import { ApiError } from './apiClient';
import { closeSession, startAssessment, startTopicSession } from './planApi';

export const ROTAS_PLANO = {
  plano: '/(private)/(tabs)/plano',
  modulo: '/(private)/module/modulo',
  questao: '/(private)/module/questao',
  resposta: '/(private)/module/resposta',
  respostaErro: '/(private)/module/resposta-erro',
  resultado: '/(private)/module/resultado-modulo',
  revisao: '/(private)/module/plano-atualizado',
  gerando: '/(private)/plan/gerando',
  diagnostico: '/(private)/questionnaire',
};

// Os parâmetros de rota chegam como string (ou lista, se repetidos).
export const parametro = (valor) => (Array.isArray(valor) ? valor[0] : valor);

export function abrirModulo(router, moduleId, { substituir = false } = {}) {
  const destino = { pathname: ROTAS_PLANO.modulo, params: { moduleId: String(moduleId) } };
  if (substituir) router.replace(destino);
  else router.push(destino);
}

// Volta ao módulo tirando questão/resposta da pilha; se o módulo não está na pilha (veio da Home), troca a tela.
export function voltarAoModulo(router, moduleId) {
  if (moduleId) {
    router.dismissTo({ pathname: ROTAS_PLANO.modulo, params: { moduleId: String(moduleId) } });
  } else {
    router.dismissTo(ROTAS_PLANO.plano);
  }
}

// Leva para a questão de uma sessão já aberta (tópico ou avaliação).
export function abrirSessao(router, sessao, { substituir = false } = {}) {
  const destino = {
    pathname: ROTAS_PLANO.questao,
    params: {
      sessionId: String(sessao.sessionId),
      moduleId: sessao.moduleId ? String(sessao.moduleId) : '',
      type: sessao.type,
    },
  };
  if (substituir) router.replace(destino);
  else router.push(destino);
}

// Inicia ou retoma o tópico. Tópico concluído volta como PRACTICE (PE-33).
export async function abrirTopico(router, topicId) {
  const sessao = await startTopicSession(topicId);
  abrirSessao(router, sessao);
  return sessao;
}

// Inicia ou retoma a avaliação. Com revisão pendente, o aluno precisa decidir antes (PE-34, D-17).
export async function abrirAvaliacao(router, moduleId) {
  try {
    const sessao = await startAssessment(moduleId);
    abrirSessao(router, { ...sessao, moduleId: sessao.moduleId ?? moduleId });
    return sessao;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'REVISION_PENDING') {
      router.push(ROTAS_PLANO.revisao);
      return null;
    }
    throw error;
  }
}

export function abrirResultado(router, sessionId, resultado = null, { substituir = false } = {}) {
  const destino = {
    pathname: ROTAS_PLANO.resultado,
    params: resultado
      ? { sessionId: String(sessionId), resultado: JSON.stringify(resultado) }
      : { sessionId: String(sessionId) },
  };
  if (substituir) router.replace(destino);
  else router.push(destino);
}

// Botão "Continuar de onde parei" (princípio C5): o back diz qual é a próxima ação e com qual id.
export async function seguirResume(router, resume, moduloAtualId = null) {
  const moduleId = resume?.moduleId ?? moduloAtualId;
  switch (resume?.action) {
    case 'CONTINUE_TOPIC':
    case 'START_TOPIC':
      return abrirTopico(router, resume.topicId);
    case 'START_ASSESSMENT':
    case 'RESUME_ASSESSMENT':
      return abrirAvaliacao(router, moduleId);
    case 'REVIEW_REVISION':
      router.push(ROTAS_PLANO.revisao);
      return null;
    default:
      if (moduleId) abrirModulo(router, moduleId);
      else router.navigate(ROTAS_PLANO.plano);
      return null;
  }
}

// Erros de entrada do plano que viram navegação. Devolve true quando tratou.
export function tratarErroDeEntrada(router, error) {
  if (!(error instanceof ApiError)) return false;
  if (error.code === 'PLAN_NOT_READY') {
    router.replace(ROTAS_PLANO.gerando);
    return true;
  }
  return false;
}

// Depois do feedback de uma questão do tópico: próxima questão ou volta ao módulo (tópico concluído ou sessão no fim).
export function acabouASessao(progresso) {
  return !!(progresso?.finished || progresso?.topicCompleted);
}

export function seguirDepoisDaResposta(router, { sessionId, moduleId, type, progresso }) {
  if (acabouASessao(progresso)) {
    voltarAoModulo(router, moduleId);
    return;
  }
  router.replace({
    pathname: ROTAS_PLANO.questao,
    params: { sessionId: String(sessionId), moduleId: moduleId ? String(moduleId) : '', type },
  });
}

// Sair no meio do tópico encerra a sessão e grava o tempo (PE-32). A avaliação fica aberta para retomar (PE-36).
export async function encerrarSessaoDeTopico(sessionId, type) {
  if (!sessionId || type === 'ASSESSMENT') return;
  try {
    await closeSession(sessionId);
  } catch {
    // Não impede a saída: sem o encerramento, a sessão só fica aberta para ser retomada.
  }
}
