import { useCallback, useState } from 'react';
import { ApiError } from '../services/apiClient';
import { explainAnswer } from '../services/planApi';

// Explicação da resposta só quando o aluno pede: cada pedido consome a cota EXPLANATION da IA.
export function useExplicacao(answerId) {
  const [explicacao, setExplicacao] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);

  const pedir = useCallback(async () => {
    if (!answerId || carregando || explicacao) return;
    setCarregando(true);
    setErro(null);
    try {
      setExplicacao(await explainAnswer(answerId));
    } catch (error) {
      // AI_LIMIT_EXCEEDED e AI_UNAVAILABLE já chegam com a mensagem pronta do apiClient.
      setErro(error instanceof ApiError ? error.message : 'O Tuti não conseguiu explicar agora.');
    } finally {
      setCarregando(false);
    }
  }, [answerId, carregando, explicacao]);

  return { explicacao, carregando, erro, pedir };
}
