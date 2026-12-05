// Rótulos, cores e formatação do plano. O back manda enums e números crus (princípios C2 e C3 da especificação);
// texto de tela, cor e ícone ficam aqui, num lugar só.

export const CORES = {
  verde: '#57DDA9',
  lavanda: '#9FA8FF',
  coral: '#FF8A65',
  ambar: '#F0B95C',
  cinza: '#8A91A6',
  linha: '#202538',
};

// Cor da linha que sai de cada módulo em direção ao próximo (aba Plano).
export const COR_LINHA_MODULO = {
  COMPLETED: CORES.verde,
  IN_PROGRESS: CORES.lavanda,
  NEXT: CORES.linha,
  LOCKED: CORES.linha,
};

// Item da revisão (tela "Plano atualizado").
export const TIPOS_REVISAO = {
  ADDED: {
    rotulo: 'ENTROU',
    icone: 'add',
    cor: CORES.verde,
    fundo: 'rgba(87, 221, 169, 0.08)',
    borda: 'rgba(87, 221, 169, 0.3)',
    badge: 'rgba(87, 221, 169, 0.16)',
  },
  POSTPONED: {
    rotulo: 'ADIADO',
    icone: 'time-outline',
    cor: CORES.ambar,
    fundo: 'transparent',
    borda: CORES.linha,
    badge: 'rgba(240, 185, 92, 0.16)',
  },
  REMOVED: {
    rotulo: 'REMOVIDO',
    icone: 'remove',
    cor: CORES.cinza,
    fundo: 'transparent',
    borda: CORES.linha,
    badge: 'rgba(138, 145, 166, 0.16)',
  },
};

export const HUMOR_TUTI = {
  HAPPY: { icone: 'happy-outline', cor: CORES.verde },
  CONCERNED: { icone: 'sad-outline', cor: CORES.coral },
};

export const FALHA_GERACAO = {
  PREREQUISITE_CYCLE: 'Encontramos um problema no catálogo de conteúdos. Já estamos olhando.',
  NO_ELIGIBLE_SUBJECTS: 'Não encontramos assuntos para montar seu plano agora.',
  INTERNAL_ERROR: 'Algo deu errado ao montar seu plano.',
};

// "2026-11-02" → "02/11". Lê a data como local para não voltar um dia no fuso do Brasil.
export function formatarData(iso) {
  if (!iso) return '';
  const [ano, mes, dia] = String(iso).slice(0, 10).split('-');
  if (!ano || !mes || !dia) return '';
  return `${dia}/${mes}`;
}

// 34.0 → "34%". 33.3 → "33%".
export function formatarPercentual(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return '0%';
  return `${Math.round(Number(valor))}%`;
}

// Domínio do feedback vem de 0 a 1 (masteryBefore/After); o resto do plano vem de 0 a 100.
export const probabilidadeParaPercentual = (probabilidade) => Math.round(Number(probabilidade ?? 0) * 100);

export const percentualDe = (parte, total) => (total > 0 ? Math.round((parte / total) * 100) : 0);

export function plural(quantidade, singular, pluralTexto = `${singular}s`) {
  return `${quantidade} ${quantidade === 1 ? singular : pluralTexto}`;
}

export function detalheDoModulo(modulo) {
  switch (modulo.status) {
    case 'COMPLETED':
      return modulo.lastAssessment
        ? `Concluído · ${formatarPercentual(modulo.lastAssessment.percent)} de acerto`
        : 'Concluído';
    case 'IN_PROGRESS':
      return `Em andamento · ${modulo.completedTopics} de ${modulo.totalTopics} tópicos`;
    case 'NEXT':
      return modulo.unlocksAfterModuleNumber
        ? `Libera ao concluir o módulo ${modulo.unlocksAfterModuleNumber}`
        : 'Próximo módulo';
    default:
      return 'Bloqueado';
  }
}

// Frase da previsão na aba Plano (PE-16, PE-17).
export function textoDaPrevisao(plano) {
  if (plano.status === 'COMPLETED') {
    return 'Plano concluído. Bom trabalho!';
  }
  const previsao = plano.forecast;
  if (!previsao?.expectedCompletionDate) {
    return 'Defina seus dias de estudo para ver quando você termina.';
  }
  const dias = previsao.daysBeforeExam;
  if (dias === null || dias === undefined) {
    return `No ritmo atual você conclui em ${formatarData(previsao.expectedCompletionDate)}.`;
  }
  if (dias > 0) {
    return `No ritmo atual você conclui ${plural(dias, 'dia')} antes da prova.`;
  }
  if (dias === 0) {
    return 'No ritmo atual você conclui no dia da prova.';
  }
  return `No ritmo atual você conclui ${plural(-dias, 'dia')} depois da prova. Que tal aumentar o tempo de estudo?`;
}

// Linha de detalhe do tópico na tela do módulo.
export function detalheDoTopico(topico) {
  const questoes = plural(topico.questionCount, 'questão', 'questões');
  const partes = [];
  if (topico.kind === 'REINFORCEMENT') partes.push('Reforço');
  partes.push(topico.hasTheory ? `Teoria curta + ${questoes}` : questoes);
  if (topico.answeredCount > 0 && topico.status !== 'COMPLETED') {
    partes.push(`${topico.answeredCount} de ${topico.questionCount} respondidas`);
  }
  return partes.join(' · ');
}

export function detalheDaAvaliacao(avaliacao) {
  switch (avaliacao.status) {
    case 'AVAILABLE':
      return `Liberada · acerte ${avaliacao.requiredCorrect} de ${avaliacao.questionCount} para avançar`;
    case 'IN_PROGRESS':
      return 'Em andamento · continue de onde parou';
    case 'PASSED':
      return avaliacao.lastResult
        ? `Aprovada · ${avaliacao.lastResult.correctCount}/${avaliacao.lastResult.totalCount}`
        : 'Aprovada';
    case 'FAILED':
      return avaliacao.lastResult
        ? `Última tentativa ${avaliacao.lastResult.correctCount}/${avaliacao.lastResult.totalCount} · conclua o reforço para tentar de novo`
        : 'Conclua o reforço para tentar de novo';
    default:
      return 'Conclua os tópicos para liberar';
  }
}
