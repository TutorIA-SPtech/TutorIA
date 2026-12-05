import { apiRequest } from './apiClient';

// Edições da prova que ainda podem ser escolhidas (1º dia hoje ou depois), em ordem de data.
export function getExamEditions() {
  return apiRequest('/api/v1/exam-editions', {
    method: 'GET',
    networkErrorMessage: 'Não foi possível carregar as edições da prova. Confira a conexão.',
  });
}

// 'aaaa-mm-dd' (LocalDate do back) -> 'dd/mm/aaaa'
export function formatarDataDaEdicao(data) {
  if (!data) return '';
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}
