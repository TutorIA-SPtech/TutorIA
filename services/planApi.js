import { apiRequest } from './apiClient';

const rede = (mensagem) => ({ networkErrorMessage: mensagem });

export const getPlanStatus = () =>
  apiRequest('/api/v1/user/plan/status', rede('Não foi possível consultar seu plano. Confira a conexão.'));

export const startPlanGeneration = () =>
  apiRequest('/api/v1/user/plan/generation', { method: 'POST', ...rede('Não foi possível pedir o plano. Confira a conexão.') });

export const getPlan = () =>
  apiRequest('/api/v1/user/plan', rede('Não foi possível carregar seu plano. Confira a conexão.'));

export const getTodayTrack = () =>
  apiRequest('/api/v1/user/plan/today', rede('Não foi possível carregar a trilha de hoje.'));

export const getModule = (moduleId) =>
  apiRequest(`/api/v1/modules/${moduleId}`, rede('Não foi possível carregar o módulo. Confira a conexão.'));

export const startTopicSession = (topicId) =>
  apiRequest(`/api/v1/topics/${topicId}/sessions`, { method: 'POST', ...rede('Não foi possível abrir o tópico.') });

export const getNextQuestion = (sessionId) =>
  apiRequest(`/api/v1/sessions/${sessionId}/next-question`, rede('Não foi possível carregar a questão.'));

export const answerQuestion = (sessionId, body) =>
  apiRequest(`/api/v1/sessions/${sessionId}/answers`, {
    method: 'POST',
    data: body,
    ...rede('Não foi possível enviar a resposta. Confira a conexão e tente de novo.'),
  });

export const closeSession = (sessionId) =>
  apiRequest(`/api/v1/sessions/${sessionId}/completion`, { method: 'POST' });

export const explainAnswer = (answerId) =>
  apiRequest(`/api/v1/answers/${answerId}/explanation`, {
    method: 'POST',
    timeout: 60000,
    ...rede('Não foi possível falar com o Tuti agora. Confira a conexão.'),
  });

export const startAssessment = (moduleId) =>
  apiRequest(`/api/v1/modules/${moduleId}/assessment`, { method: 'POST', ...rede('Não foi possível abrir a avaliação.') });

export const completeAssessment = (sessionId) =>
  apiRequest(`/api/v1/assessments/${sessionId}/completion`, { method: 'POST', ...rede('Não foi possível concluir a avaliação.') });

export const getAssessmentResult = (sessionId) =>
  apiRequest(`/api/v1/assessments/${sessionId}/result`, rede('Não foi possível carregar o resultado.'));

export const getPendingRevision = () =>
  apiRequest('/api/v1/user/plan/pending-revision', rede('Não foi possível carregar o ajuste do plano.'));

export const acceptRevision = (revisionId) =>
  apiRequest(`/api/v1/revisions/${revisionId}/accept`, { method: 'POST', ...rede('Não foi possível aceitar o ajuste.') });

export const rejectRevision = (revisionId) =>
  apiRequest(`/api/v1/revisions/${revisionId}/reject`, { method: 'POST', ...rede('Não foi possível recusar o ajuste.') });
