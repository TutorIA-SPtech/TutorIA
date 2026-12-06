import { apiRequest } from './apiClient';

export function getExamEditions() {
  return apiRequest('/api/v1/exam-editions', {
    method: 'GET',
    networkErrorMessage: 'Não foi possível carregar as edições da prova. Confira a conexão.',
  });
}

export function formatarDataDaEdicao(data) {
  if (!data) return '';
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}
