import { apiRequest } from './apiClient';

// Dados da Home. Por enquanto só o cabeçalho: { user, exam, streak }.
export function getHome() {
  return apiRequest('/api/v1/user/home', {
    method: 'GET',
    networkErrorMessage: 'Não foi possível carregar a tela inicial. Confira a conexão.',
  });
}

// Texto ao lado do nome da prova, conforme o status da contagem calculado no back.
export function descreverContagem(exam) {
  if (!exam) return '';
  if (exam.status === 'EXAM_DAY') return 'é hoje';
  if (exam.status === 'PAST') return 'prova realizada';
  const dias = exam.daysLeft === 1 ? '1 dia' : `${exam.daysLeft} dias`;
  return exam.confirmed ? dias : `${dias} (data prevista)`;
}
