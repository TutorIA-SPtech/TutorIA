import { apiRequest } from './apiClient';

// Rotas do plano de estudos. Contratos: seção 3 de docs/plano-de-estudos/02-ESPECIFICACAO-TECNICA.md (back).
// As funções que respondem 204 no back devolvem null aqui.

const rede = (mensagem) => ({ networkErrorMessage: mensagem });

// 3.1 { status: NONE | GENERATING | ACTIVE | FAILED | COMPLETED, planId, failureCode }
export const getPlanStatus = () =>
  apiRequest('/api/v1/user/plan/status', rede('Não foi possível consultar seu plano. Confira a conexão.'));

export const startPlanGeneration = () =>
  apiRequest('/api/v1/user/plan/generation', { method: 'POST', ...rede('Não foi possível pedir o plano. Confira a conexão.') });

// 3.2 Aba Plano. 404 PLAN_NOT_FOUND sem plano; 409 PLAN_NOT_READY gerando ou com falha.
export const getPlan = () =>
  apiRequest('/api/v1/user/plan', rede('Não foi possível carregar seu plano. Confira a conexão.'));

// 3.11 Trilha de hoje (Home).
export const getTodayTrack = () =>
  apiRequest('/api/v1/user/plan/today', rede('Não foi possível carregar a trilha de hoje.'));

// 3.3 Detalhe do módulo.
export const getModule = (moduleId) =>
  apiRequest(`/api/v1/modules/${moduleId}`, rede('Não foi possível carregar o módulo. Confira a conexão.'));

// 3.4 Inicia (201) ou retoma (200) a sessão do tópico. Tópico concluído abre sessão PRACTICE.
export const startTopicSession = (topicId) =>
  apiRequest(`/api/v1/topics/${topicId}/sessions`, { method: 'POST', ...rede('Não foi possível abrir o tópico.') });

// 3.5 null quando a sessão não tem mais questões.
export const getNextQuestion = (sessionId) =>
  apiRequest(`/api/v1/sessions/${sessionId}/next-question`, rede('Não foi possível carregar a questão.'));

// 3.6 body: { questionId, selectedOptionId (null = "não sei"), responseTimeMs, hintUsed }
export const answerQuestion = (sessionId, body) =>
  apiRequest(`/api/v1/sessions/${sessionId}/answers`, {
    method: 'POST',
    data: body,
    ...rede('Não foi possível enviar a resposta. Confira a conexão e tente de novo.'),
  });

// Encerra a sessão quando o aluno sai no meio (grava o tempo estudado, PE-32).
export const closeSession = (sessionId) =>
  apiRequest(`/api/v1/sessions/${sessionId}/completion`, { method: 'POST' });

// Explicação sob demanda, consome a cota EXPLANATION. { whyCorrectOrIncorrect, correctAnswerOrShortcut, content }
export const explainAnswer = (answerId) =>
  apiRequest(`/api/v1/answers/${answerId}/explanation`, {
    method: 'POST',
    timeout: 60000,
    ...rede('Não foi possível falar com o Tuti agora. Confira a conexão.'),
  });

// 3.7 Inicia (201) ou retoma (200) a avaliação do módulo.
export const startAssessment = (moduleId) =>
  apiRequest(`/api/v1/modules/${moduleId}/assessment`, { method: 'POST', ...rede('Não foi possível abrir a avaliação.') });

// 3.8 Idempotente: concluir de novo devolve o mesmo resultado.
export const completeAssessment = (sessionId) =>
  apiRequest(`/api/v1/assessments/${sessionId}/completion`, { method: 'POST', ...rede('Não foi possível concluir a avaliação.') });

export const getAssessmentResult = (sessionId) =>
  apiRequest(`/api/v1/assessments/${sessionId}/result`, rede('Não foi possível carregar o resultado.'));

// 3.9 null quando não há revisão pendente.
export const getPendingRevision = () =>
  apiRequest('/api/v1/user/plan/pending-revision', rede('Não foi possível carregar o ajuste do plano.'));

// 3.10 Aceitar devolve o plano atualizado (mesmo corpo de getPlan).
export const acceptRevision = (revisionId) =>
  apiRequest(`/api/v1/revisions/${revisionId}/accept`, { method: 'POST', ...rede('Não foi possível aceitar o ajuste.') });

export const rejectRevision = (revisionId) =>
  apiRequest(`/api/v1/revisions/${revisionId}/reject`, { method: 'POST', ...rede('Não foi possível recusar o ajuste.') });
