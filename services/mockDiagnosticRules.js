// Regras de seleção e de nota do diagnóstico para o modo demonstração. É a mesma lógica do back
// (DiagnosticQuestionPlanner e DiagnosticScoring); se uma mudar, a outra muda junto.
//
// Seleção: cota igual por área, áreas se alternando, matéria menos coberta primeiro e faixa de dificuldade que
// acompanha o aluno, por área. Nota: acertos ponderados pela faixa (1, 2, 3; sem faixa = 2), mais uma confiança por área.

const TIER_MIN = 1;
const TIER_DEFAULT = 2;
const TIER_MAX = 3;
const MIN_ANSWERS_MEDIUM = 4;
const MIN_ANSWERS_HIGH = 5;
const HIGH_SCORE = 80;

export const weightOf = (tier) => (tier == null ? TIER_DEFAULT : Math.max(TIER_MIN, Math.min(TIER_MAX, tier)));

// Faixas a procurar, da melhor para a pior, conforme o que as respostas da área dizem sobre o aluno.
export function tierOrder(history, areaId) {
  let target = TIER_DEFAULT;
  let lastCorrect = null;
  history.forEach((answered) => {
    if (answered.areaId !== areaId) return;
    target = answered.correct ? Math.min(TIER_MAX, target + 1) : Math.max(TIER_MIN, target - 1);
    lastCorrect = answered.correct;
  });
  if (target === TIER_MIN) return [1, 2, 3];
  if (target === TIER_MAX) return [3, 2, 1];
  // Média: os dois vizinhos estão à mesma distância, então inclina para o lado em que o aluno vinha indo.
  return lastCorrect === false ? [2, 1, 3] : [2, 3, 1];
}

// eligible: [{ subjectId, areaId }] ordenado por área e matéria. history: [{ subjectId, areaId, correct }] em ordem.
// Devolve onde procurar a próxima questão, em ordem: [{ areaId, subjectOrder, tierOrder }].
export function planDiagnostic(eligible, history, total) {
  const subjectsByArea = new Map();
  eligible.forEach((ref) => {
    if (!subjectsByArea.has(ref.areaId)) subjectsByArea.set(ref.areaId, []);
    subjectsByArea.get(ref.areaId).push(ref.subjectId);
  });
  const areas = [...subjectsByArea.keys()];
  if (areas.length === 0) return [];

  const quota = new Map(areas.map((area, index) => [area, Math.floor(total / areas.length) + (index < total % areas.length ? 1 : 0)]));
  const answeredByArea = new Map();
  const answeredBySubject = new Map();
  history.forEach((answered) => {
    answeredByArea.set(answered.areaId, (answeredByArea.get(answered.areaId) ?? 0) + 1);
    answeredBySubject.set(answered.subjectId, (answeredBySubject.get(answered.subjectId) ?? 0) + 1);
  });

  const start = history.length % areas.length;
  const rotation = areas.map((_, index) => areas[(start + index) % areas.length]);
  // Áreas abaixo da cota primeiro; as demais só como último recurso (alguma área ficou sem questões).
  const underQuota = rotation.filter((area) => (answeredByArea.get(area) ?? 0) < quota.get(area));
  const order = [...underQuota, ...rotation.filter((area) => !underQuota.includes(area))];

  return order.map((areaId) => ({
    areaId,
    subjectOrder: [...subjectsByArea.get(areaId)].sort(
      (a, b) => (answeredBySubject.get(a) ?? 0) - (answeredBySubject.get(b) ?? 0) || a - b,
    ),
    tierOrder: tierOrder(history, areaId),
  }));
}

const clampPercent = (value) => Math.max(0, Math.min(100, Math.round(value)));
const ratio = (items) => {
  const total = items.reduce((sum, item) => sum + weightOf(item.tier), 0);
  const won = items.filter((item) => item.correct).reduce((sum, item) => sum + weightOf(item.tier), 0);
  return total === 0 ? 0 : won / total;
};

export function confidenceOf(items, score) {
  if (items.length < MIN_ANSWERS_MEDIUM) return 'BAIXA';
  if (items.every((item) => item.tier != null && item.tier === TIER_MIN)) return 'BAIXA'; // só fáceis: sem teto
  const sawMediumOrHard = items.some((item) => item.tier != null && item.tier >= TIER_DEFAULT);
  const sawHard = items.some((item) => item.tier != null && item.tier === TIER_MAX);
  // Questão sem faixa nunca permite "alta": não sabemos o que ela mediu.
  if (items.length >= MIN_ANSWERS_HIGH && sawMediumOrHard && (score < HIGH_SCORE || sawHard)) return 'ALTA';
  return 'MEDIA';
}

// items: [{ subjectId, subjectName, areaId, areaName, areaColor, correct, skipped, tier }]
export function scoreDiagnostic(items) {
  const sorted = [...items].sort((a, b) => a.areaId - b.areaId || a.subjectId - b.subjectId);
  const byArea = new Map();
  const bySubject = new Map();
  sorted.forEach((item) => {
    if (!byArea.has(item.areaId)) byArea.set(item.areaId, []);
    if (!bySubject.has(item.subjectId)) bySubject.set(item.subjectId, []);
    byArea.get(item.areaId).push(item);
    bySubject.get(item.subjectId).push(item);
  });

  const areas = [...byArea.values()].map((group) => {
    const score = clampPercent(ratio(group) * 100);
    return {
      areaId: group[0].areaId,
      name: group[0].areaName,
      color: group[0].areaColor,
      answered: group.length,
      score,
      confidence: confidenceOf(group, score),
    };
  });

  const lostWeight = new Map();
  const subjects = [...bySubject.entries()].map(([subjectId, group]) => {
    const correct = group.filter((item) => item.correct).length;
    const skipped = group.filter((item) => item.skipped).length;
    lostWeight.set(subjectId, group.filter((item) => !item.correct).reduce((sum, item) => sum + weightOf(item.tier), 0));
    return {
      subjectId,
      subjectName: group[0].subjectName,
      areaName: group[0].areaName,
      answered: group.length,
      correct,
      wrong: group.length - correct - skipped,
      skipped,
      score: clampPercent(ratio(group) * 100),
    };
  });
  subjects.sort((a, b) => lostWeight.get(b.subjectId) - lostWeight.get(a.subjectId) || a.subjectId - b.subjectId);

  // Prioridade: área mais fraca e, dentro dela, a matéria que mais "perdeu peso".
  const weakestArea = [...areas].sort((a, b) => a.score - b.score || a.areaId - b.areaId)[0];
  const weakest = weakestArea
    ? subjects
        .filter((subject) => subject.areaName === weakestArea.name)
        .sort((a, b) => lostWeight.get(b.subjectId) - lostWeight.get(a.subjectId) || a.score - b.score || a.subjectId - b.subjectId)[0]
    : null;

  return {
    overall: items.length === 0 ? 0 : ratio(items),
    answered: items.length,
    correct: items.filter((item) => item.correct).length,
    areas,
    subjects,
    priority: weakest
      ? { subjectId: weakest.subjectId, subjectName: weakest.subjectName, areaName: weakest.areaName, score: weakest.score }
      : null,
  };
}
