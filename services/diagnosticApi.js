import { apiRequest } from './apiClient';

const networkErrorMessage = 'Não foi possível falar com o servidor. Confira a conexão.';

export const diagnosticApi = {
  start: () => apiRequest('/api/v1/diagnostics', { method: 'POST', networkErrorMessage }),

  current: () => apiRequest('/api/v1/diagnostics/current', { method: 'GET', networkErrorMessage }),

  nextQuestion: (diagnosticId) =>
    apiRequest(`/api/v1/diagnostics/${diagnosticId}/next-question`, { method: 'GET', networkErrorMessage }),

  answer: (sessionId, { questionId, selectedOptionId, responseTimeMs, hintUsed = false }) =>
    apiRequest(`/api/v1/sessions/${sessionId}/answers`, {
      method: 'POST',
      data: { questionId, selectedOptionId, responseTimeMs, hintUsed },
      networkErrorMessage,
    }),

  complete: (diagnosticId) =>
    apiRequest(`/api/v1/diagnostics/${diagnosticId}/completion`, { method: 'POST', networkErrorMessage }),
};

export const apiErrorCode = (error) => error?.code ?? error?.response?.data?.code ?? null;
export const apiErrorStatus = (error) => error?.status ?? error?.response?.status ?? null;
