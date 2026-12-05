// Mock com estado do plano de estudos (EXPO_PUBLIC_API_MOCKS=true).
// Formato dos JSON: seção 3 de docs/plano-de-estudos/02-ESPECIFICACAO-TECNICA.md (back).
// Os estados derivados seguem plan/service/query/PlanViewAssembler.java do back.
//
// Para testar aprovação e reprovação: nas questões geradas, a alternativa correta é sempre a B.
// A demonstração usa 3 questões por tópico e 5 na avaliação (o back usa 6 e 10).

const QUESTOES_POR_TOPICO = 3;
const QUESTOES_AVALIACAO = 5;
const PROPORCAO_APROVACAO = 0.6;
const MINUTOS_POR_TOPICO = 14;
const MINUTOS_AVALIACAO = 15;
const ESPERA_GERACAO_MS = 3000;

const AREAS = {
  matematica: { id: 1, name: 'Matemática', color: '#9FA8FF' },
  natureza: { id: 3, name: 'Ciências da Natureza', color: '#57DDA9' },
};

const MODULOS = [
  { titulo: 'Razão e proporção', area: AREAS.matematica, topicos: ['Razão', 'Proporção direta', 'Regra de três'] },
  {
    titulo: 'Estequiometria',
    area: AREAS.natureza,
    topicos: ['Mol e massa molar', 'Balanceamento', 'Cálculo com reagente limitante', 'Rendimento e pureza'],
  },
  { titulo: 'Termoquímica', area: AREAS.natureza, topicos: ['Entalpia', 'Lei de Hess', 'Energia de ligação'] },
  { titulo: 'Cinética', area: AREAS.natureza, topicos: ['Velocidade de reação', 'Fatores da velocidade'] },
];

// Questões escritas à mão para alguns assuntos; o resto é gerado.
const QUESTOES_ESCRITAS = {
  'Cálculo com reagente limitante': [
    {
      statement: 'Foram misturados 4 g de H₂ com 32 g de O₂ para formar água. Considerando a reação completa, qual é a massa de água obtida?',
      options: ['18 g', '36 g', '32 g', '40 g'],
      why: 'O O₂ é o limitante: 32 g de O₂ (1 mol) reagem com 2 mol de H₂ e formam 2 mol de água, 36 g.',
      shortcut: 'Converta massa em mol antes de comparar os reagentes.',
      content: 'Limitante é o reagente que acaba primeiro. Ele define quanto produto se forma.',
    },
  ],
  Balanceamento: [
    {
      statement: 'Qual é a soma dos coeficientes mínimos da reação 2H₂ + O₂ → 2H₂O?',
      options: ['4', '5', '3', '6'],
      why: 'A equação já está balanceada com coeficientes 2, 1 e 2, cuja soma é 5.',
      shortcut: 'Conte os átomos de cada elemento dos dois lados antes de somar.',
      content: 'Uma equação balanceada conserva a quantidade de átomos de cada elemento.',
    },
  ],
};

const LETRAS = ['A', 'B', 'C', 'D'];
const DIAS_API = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

const resposta = (status, code, message) => [status, { code, message }];
const umaCasa = (valor) => Math.round(valor * 10) / 10;
const somar = (lista, campo) => lista.reduce((total, item) => total + campo(item), 0);

function isoDe(data) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
}

function dataLocal(iso) {
  const [ano, mes, dia] = iso.split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

function idDaUrl(config, padrao) {
  return Number(config.url.match(padrao)[1]);
}

function corpo(config) {
  if (!config.data) return {};
  if (typeof config.data === 'string') {
    try {
      return JSON.parse(config.data);
    } catch {
      return {};
    }
  }
  return config.data;
}

function criarPlano(planId, { comPrimeiroConcluido }) {
  const modules = MODULOS.map((seed, i) => {
    const moduleId = planId * 10 + i + 1;
    const concluido = comPrimeiroConcluido && i === 0;
    return {
      id: moduleId,
      number: i + 1,
      title: seed.titulo,
      area: seed.area,
      completed: concluido,
      openSessionId: null,
      attempts: concluido ? 1 : 0,
      lastResult: concluido ? { sessionId: null, correctCount: 5, totalCount: 5, percent: 100, passed: true } : null,
      topics: seed.topicos.map((titulo, j) => ({
        id: moduleId * 10 + j + 1,
        number: j + 1,
        title: titulo,
        subjectId: moduleId * 10 + j + 1,
        kind: 'STUDY',
        estimatedMinutes: MINUTOS_POR_TOPICO,
        questionCount: QUESTOES_POR_TOPICO,
        answeredIds: concluido ? ['x', 'y', 'z'] : [],
        completed: concluido,
        mastery: concluido ? 85 : 30,
      })),
    };
  });
  return { id: planId, startedAt: null, ready: false, completed: false, modules, revisions: [] };
}

export function installPlanMocks(mock, state, { answerOtherSession } = {}) {
  const plano = {
    atual: criarPlano(41, { comPrimeiroConcluido: true }),
    sessoes: new Map(),
    respostas: new Map(),
    resultados: new Map(),
    proximaSessao: 800,
    proximaResposta: 9000,
    proximaRevisao: 7,
    proximoTopico: 5000,
  };

  // ---------- estado derivado (espelha o PlanViewAssembler) ----------

  const p = () => plano.atual;

  function garantirGeracao() {
    const atual = p();
    if (atual.startedAt === null) atual.startedAt = Date.now();
    if (!atual.ready && Date.now() - atual.startedAt >= ESPERA_GERACAO_MS) atual.ready = true;
    return atual.ready;
  }

  const moduloAtual = () => p().modules.find((m) => !m.completed) ?? null;
  const revisaoPendente = () => p().revisions.find((r) => r.status === 'PENDING') ?? null;
  const acharModulo = (id) => p().modules.find((m) => m.id === id) ?? null;

  function acharTopico(id) {
    for (const m of p().modules) {
      const t = m.topics.find((topico) => topico.id === id);
      if (t) return { modulo: m, topico: t };
    }
    return null;
  }

  function statusModulo(m) {
    if (m.completed) return 'COMPLETED';
    const atual = moduloAtual();
    if (m === atual) return 'IN_PROGRESS';
    const lista = p().modules;
    return atual && lista.indexOf(m) === lista.indexOf(atual) + 1 ? 'NEXT' : 'LOCKED';
  }

  const topicoAtual = (m) => m.topics.find((t) => !t.completed) ?? null;

  function statusTopico(m, t) {
    const sm = statusModulo(m);
    if (sm === 'COMPLETED') return 'COMPLETED';
    if (sm !== 'IN_PROGRESS') return 'LOCKED';
    if (t.completed) return 'COMPLETED';
    return topicoAtual(m) === t ? 'CURRENT' : 'PENDING';
  }

  function statusAvaliacao(m) {
    const sm = statusModulo(m);
    if (sm === 'COMPLETED') return 'PASSED';
    if (sm !== 'IN_PROGRESS') return 'LOCKED';
    if (m.openSessionId) return 'IN_PROGRESS';
    const pendentes = m.topics.some((t) => !t.completed);
    const reprovou = m.lastResult && !m.lastResult.passed;
    if (reprovou && (pendentes || revisaoPendente())) return 'FAILED';
    return pendentes ? 'LOCKED' : 'AVAILABLE';
  }

  const sessaoAbertaDoTopico = (topicId) =>
    [...plano.sessoes.values()].find((s) => s.topicId === topicId && s.type !== 'ASSESSMENT' && !s.closed) ?? null;

  function resume(m) {
    if (statusModulo(m) !== 'IN_PROGRESS') return { action: 'NONE', moduleId: null, topicId: null, sessionId: null, revisionId: null };
    if (m.openSessionId) {
      return { action: 'RESUME_ASSESSMENT', moduleId: m.id, topicId: null, sessionId: m.openSessionId, revisionId: null };
    }
    const t = topicoAtual(m);
    if (t) {
      const aberta = sessaoAbertaDoTopico(t.id);
      return {
        action: aberta ? 'CONTINUE_TOPIC' : 'START_TOPIC',
        moduleId: m.id,
        topicId: t.id,
        sessionId: aberta?.id ?? null,
        revisionId: null,
      };
    }
    const revisao = revisaoPendente();
    if (revisao) return { action: 'REVIEW_REVISION', moduleId: m.id, topicId: null, sessionId: null, revisionId: revisao.id };
    return { action: 'START_ASSESSMENT', moduleId: m.id, topicId: null, sessionId: null, revisionId: null };
  }

  // ---------- previsão ----------

  function perfil() {
    const edicao = state.studyProfile?.examEdition;
    return {
      dailyMinutes: state.studyProfile?.dailyMinutes ?? 60,
      studyDays: state.studyProfile?.studyDays?.length ? state.studyProfile.studyDays : DIAS_API.slice(1, 6),
      edicao: edicao ?? { id: 2, label: 'ENEM 2027', firstDayDate: '2027-11-07', confirmed: false },
    };
  }

  function previsao(minutosExtras = 0) {
    const todos = p().modules.flatMap((m) => m.topics);
    const total = somar(todos, (t) => t.estimatedMinutes) + minutosExtras;
    const feitos = somar(todos.filter((t) => t.completed), (t) => t.estimatedMinutes);
    const restantes = total - feitos;
    const { dailyMinutes, studyDays, edicao } = perfil();
    const diasDeEstudo = Math.ceil(restantes / dailyMinutes);
    const diasCorridos = Math.ceil((diasDeEstudo * 7) / studyDays.length);
    const conclusao = new Date();
    conclusao.setHours(0, 0, 0, 0);
    conclusao.setDate(conclusao.getDate() + diasCorridos);
    const diasAntes = Math.round((dataLocal(edicao.firstDayDate) - conclusao) / 86400000);
    return {
      progress: {
        percent: umaCasa(total ? (feitos / total) * 100 : 0),
        completedMinutes: feitos,
        totalMinutes: total,
        completedTopics: todos.filter((t) => t.completed).length,
        totalTopics: todos.length,
      },
      forecast: {
        expectedCompletionDate: isoDe(conclusao),
        daysBeforeExam: diasAntes,
        withinExamDate: diasAntes >= 0,
        remainingMinutes: restantes,
        dailyMinutes,
        studyDaysPerWeek: studyDays.length,
      },
    };
  }

  // ---------- views (contratos 3.2, 3.3 e 3.11) ----------

  function planView() {
    const atual = moduloAtual();
    const revisao = revisaoPendente();
    const { edicao } = perfil();
    const curso = state.studyProfile?.targetCourse;
    const { progress, forecast } = previsao();
    return {
      id: p().id,
      status: p().completed ? 'COMPLETED' : 'ACTIVE',
      title: `Plano · ${edicao.label}`,
      examEdition: { id: edicao.id, label: edicao.label, firstDayDate: edicao.firstDayDate, dateConfirmed: !!edicao.confirmed },
      targetCourse: curso ? { id: curso.id, name: curso.name, institution: curso.institutionName, cutoffScore: 712.4 } : null,
      progress,
      forecast,
      currentModuleId: atual?.id ?? null,
      pendingRevision: revisao ? { id: revisao.id, trigger: revisao.trigger, createdAt: revisao.createdAt } : null,
      modules: p().modules.map((m) => {
        const status = statusModulo(m);
        return {
          id: m.id,
          number: m.number,
          title: m.title,
          area: m.area,
          status,
          completedTopics: m.topics.filter((t) => t.completed).length,
          totalTopics: m.topics.length,
          estimatedMinutes: somar(m.topics, (t) => t.estimatedMinutes),
          lastAssessment: m.lastResult ? { percent: m.lastResult.percent, passed: m.lastResult.passed } : null,
          unlocksAfterModuleNumber: status === 'NEXT' ? atual.number : null,
        };
      }),
    };
  }

  function moduleView(m) {
    const totalAvaliacao = QUESTOES_AVALIACAO;
    return {
      id: m.id,
      number: m.number,
      title: m.title,
      description: 'Sequência definida pelos pré-requisitos que faltam no seu mapa.',
      area: m.area,
      status: statusModulo(m),
      completedTopics: m.topics.filter((t) => t.completed).length,
      totalTopics: m.topics.length,
      remainingMinutes: somar(m.topics.filter((t) => !t.completed), (t) => t.estimatedMinutes),
      topics: m.topics.map((t) => ({
        id: t.id,
        number: t.number,
        title: t.title,
        subjectId: t.subjectId,
        kind: t.kind,
        status: statusTopico(m, t),
        estimatedMinutes: t.estimatedMinutes,
        questionCount: t.questionCount,
        answeredCount: Math.min(t.answeredIds.length, t.questionCount),
        masteryPercent: umaCasa(t.mastery),
        hasTheory: false,
      })),
      assessment: {
        status: statusAvaliacao(m),
        questionCount: totalAvaliacao,
        estimatedMinutes: MINUTOS_AVALIACAO,
        passRatio: PROPORCAO_APROVACAO,
        requiredCorrect: Math.ceil(PROPORCAO_APROVACAO * totalAvaliacao),
        attempts: m.attempts,
        openSessionId: m.openSessionId,
        lastResult: m.lastResult,
      },
      resume: resume(m),
    };
  }

  function todayView() {
    const { dailyMinutes, studyDays } = perfil();
    const hoje = new Date();
    const m = moduloAtual();
    const base = {
      date: isoDe(hoje),
      isStudyDay: studyDays.includes(DIAS_API[hoje.getDay()]),
      dailyMinutes,
    };
    if (!m) {
      return { ...base, plannedMinutes: 0, module: null, items: [], resume: { action: 'NONE', moduleId: null, topicId: null, sessionId: null, revisionId: null } };
    }
    const items = [];
    let minutos = 0;
    for (const t of m.topics.filter((topico) => !topico.completed)) {
      if (items.length > 0 && minutos >= dailyMinutes) break;
      items.push({
        type: 'TOPIC',
        topicId: t.id,
        moduleId: m.id,
        title: t.title,
        estimatedMinutes: t.estimatedMinutes,
        questionCount: t.questionCount,
        status: statusTopico(m, t),
      });
      minutos += t.estimatedMinutes;
    }
    if (items.length === 0) {
      items.push({
        type: 'ASSESSMENT',
        topicId: null,
        moduleId: m.id,
        title: `Avaliação do módulo ${m.number}`,
        estimatedMinutes: MINUTOS_AVALIACAO,
        questionCount: QUESTOES_AVALIACAO,
        status: statusAvaliacao(m),
      });
      minutos = MINUTOS_AVALIACAO;
    }
    return {
      ...base,
      plannedMinutes: minutos,
      module: {
        id: m.id,
        number: m.number,
        title: m.title,
        completedTopics: m.topics.filter((t) => t.completed).length,
        totalTopics: m.topics.length,
      },
      items,
      resume: resume(m),
    };
  }

  // ---------- questões ----------

  function questao(id) {
    const topicId = Math.floor(id / 100);
    const indice = id % 100;
    const achado = acharTopico(topicId);
    if (!achado) return null;
    const { modulo, topico } = achado;
    const escrita = indice < 50 ? QUESTOES_ESCRITAS[topico.title]?.[indice] : null;
    const opcoes = LETRAS.map((letra, k) => ({
      id: id * 10 + k + 1,
      letter: letra,
      text: escrita ? escrita.options[k] : `Alternativa ${letra} sobre ${topico.title.toLowerCase()}`,
    }));
    return {
      id,
      statement: escrita?.statement
        ?? `${topico.title} · questão ${(indice % 50) + 1} de demonstração. Qual alternativa está correta?`,
      subjectId: topico.subjectId,
      subjectName: topico.title,
      areaId: modulo.area.id,
      areaName: modulo.area.name,
      options: opcoes,
      correta: opcoes[1],
      escrita,
      topico,
    };
  }

  // Tópico usa as questões 0..n-1; avaliação usa 50..n, para não repetir as que o aluno viu (PE-37).
  const questoesDoTopico = (t) => Array.from({ length: t.questionCount }, (_, k) => t.id * 100 + k);

  function novaSessao(dados) {
    const sessao = { id: plano.proximaSessao++, closed: false, respondidas: new Map(), ...dados };
    plano.sessoes.set(sessao.id, sessao);
    return sessao;
  }

  const inicioDeSessao = (s, topico = null) => ({
    sessionId: s.id,
    type: s.type,
    topicId: topico?.id ?? null,
    topicTitle: topico?.title ?? null,
    moduleId: s.moduleId,
    questionCount: s.questionIds.length,
    answeredCount: s.respondidas.size,
    theory: null,
  });

  // ---------- revisão ----------

  function criarRevisao(m, resultado) {
    const fraco = [...resultado.subjects].sort((a, b) => a.percent - b.percent)[0];
    const proximo = p().modules[p().modules.indexOf(m) + 1] ?? null;
    const antes = previsao();
    const depois = previsao(MINUTOS_POR_TOPICO);
    const items = [
      {
        id: plano.proximaRevisao * 10 + 1,
        action: 'ADDED',
        target: { type: 'TOPIC', id: null, subjectId: fraco.subjectId, moduleId: m.id },
        title: `1 sessão de reforço em ${fraco.name.toLowerCase()}`,
        justification: `Você acertou ${fraco.correct} de ${fraco.total} nesse assunto`,
        minutesDelta: MINUTOS_POR_TOPICO,
        previousStartDate: null,
        newStartDate: null,
      },
    ];
    if (proximo) {
      items.push({
        id: plano.proximaRevisao * 10 + 2,
        action: 'POSTPONED',
        target: { type: 'MODULE', id: proximo.id, subjectId: null, moduleId: proximo.id },
        title: `${proximo.title} → depois do reforço`,
        justification: null,
        minutesDelta: 0,
        previousStartDate: null,
        newStartDate: null,
      });
    }
    const revisao = {
      id: plano.proximaRevisao++,
      status: 'PENDING',
      trigger: 'ASSESSMENT_FAILED',
      title: 'Ajustei sua trilha',
      subtitle: 'Nada muda sem você ver o quê e o porquê.',
      reason: `Avaliação do módulo ${m.number} · ${m.title}`,
      tutorMessage: `${fraco.name} ainda está pegando. Vou te dar mais uma sessão antes da próxima tentativa.`,
      createdAt: new Date().toISOString(),
      items,
      impact: {
        before: {
          progressPercent: antes.progress.percent,
          expectedCompletionDate: antes.forecast.expectedCompletionDate,
          withinExamDate: antes.forecast.withinExamDate,
          daysBeforeExam: antes.forecast.daysBeforeExam,
        },
        after: {
          progressPercent: depois.progress.percent,
          expectedCompletionDate: depois.forecast.expectedCompletionDate,
          withinExamDate: depois.forecast.withinExamDate,
          daysBeforeExam: depois.forecast.daysBeforeExam,
        },
        impactDays: antes.forecast.daysBeforeExam - depois.forecast.daysBeforeExam,
      },
      aplicar: { moduleId: m.id, subjectId: fraco.subjectId, nome: fraco.name },
    };
    p().revisions.push(revisao);
    return revisao;
  }

  const semAplicar = ({ aplicar, ...revisao }) => revisao;

  // ---------- rotas ----------

  const exigirPlanoPronto = () => {
    if (!garantirGeracao()) return resposta(409, 'PLAN_NOT_READY', 'Plan is being generated');
    return null;
  };

  mock.onGet('/api/v1/user/plan/status').reply(() => {
    const pronto = garantirGeracao();
    if (!pronto) return [200, { status: 'GENERATING', planId: null, failureCode: null }];
    return [200, { status: p().completed ? 'COMPLETED' : 'ACTIVE', planId: p().id, failureCode: null }];
  });

  mock.onPost('/api/v1/user/plan/generation').reply(() => {
    garantirGeracao();
    return [202, { status: p().ready ? 'ACTIVE' : 'GENERATING', planId: p().ready ? p().id : null, failureCode: null }];
  });

  mock.onGet('/api/v1/user/plan').reply(() => exigirPlanoPronto() ?? [200, planView()]);
  mock.onGet('/api/v1/user/plan/today').reply(() => exigirPlanoPronto() ?? [200, todayView()]);

  mock.onGet(/\/api\/v1\/modules\/\d+$/).reply((config) => {
    const m = acharModulo(idDaUrl(config, /modules\/(\d+)/));
    return m ? [200, moduleView(m)] : resposta(404, 'MODULE_NOT_FOUND', 'Module not found');
  });

  mock.onPost(/\/api\/v1\/topics\/\d+\/sessions$/).reply((config) => {
    const achado = acharTopico(idDaUrl(config, /topics\/(\d+)/));
    if (!achado) return resposta(404, 'TOPIC_NOT_FOUND', 'Topic not found');
    const { modulo, topico } = achado;
    const status = statusTopico(modulo, topico);
    if (status === 'LOCKED' && statusModulo(modulo) !== 'COMPLETED') {
      return resposta(422, 'MODULE_NOT_IN_PROGRESS', 'Module is not in progress');
    }
    if (status === 'PENDING') return resposta(422, 'TOPIC_LOCKED', 'Topic is locked');
    const aberta = sessaoAbertaDoTopico(topico.id);
    if (aberta) return [200, inicioDeSessao(aberta, topico)];
    const pratica = status === 'COMPLETED';
    const ids = questoesDoTopico(topico).filter((id) => pratica || !topico.answeredIds.includes(id));
    const sessao = novaSessao({ type: pratica ? 'PRACTICE' : 'STUDY', topicId: topico.id, moduleId: modulo.id, questionIds: ids });
    return [201, inicioDeSessao(sessao, topico)];
  });

  mock.onGet(/\/api\/v1\/sessions\/\d+\/next-question$/).reply((config) => {
    const sessao = plano.sessoes.get(idDaUrl(config, /sessions\/(\d+)/));
    if (!sessao) return resposta(404, 'SESSION_NOT_FOUND', 'Session not found');
    const proxima = sessao.questionIds.find((id) => !sessao.respondidas.has(id));
    if (sessao.closed || proxima === undefined) return [204];
    const { correta, escrita, topico, ...publica } = questao(proxima);
    return [200, { position: sessao.respondidas.size + 1, total: sessao.questionIds.length, question: publica }];
  });

  mock.onPost(/\/api\/v1\/sessions\/\d+\/answers$/).reply((config) => {
    const sessao = plano.sessoes.get(idDaUrl(config, /sessions\/(\d+)/));
    // Sessão que não é do plano (ex.: a do diagnóstico): quem trata é o outro mock.
    if (!sessao && answerOtherSession) return answerOtherSession(config);
    if (!sessao) return resposta(404, 'SESSION_NOT_FOUND', 'Session not found');
    if (sessao.closed) return resposta(409, 'SESSION_CLOSED', 'Session is closed');
    const { questionId, selectedOptionId = null } = corpo(config);
    if (!sessao.questionIds.includes(questionId)) return resposta(422, 'QUESTION_NOT_IN_SESSION', 'Question not in session');
    if (sessao.respondidas.has(questionId)) return resposta(409, 'QUESTION_ALREADY_ANSWERED', 'Already answered');

    const q = questao(questionId);
    const correct = selectedOptionId === q.correta.id;
    const answerId = plano.proximaResposta++;
    sessao.respondidas.set(questionId, { correct, answerId, subjectId: q.subjectId, subjectName: q.subjectName });
    plano.respostas.set(answerId, { questao: q, correct, selectedOptionId });

    const antes = q.topico.mastery / 100;
    const depois = Math.min(0.99, Math.max(0.01, antes + (correct ? 0.07 : -0.06)));
    q.topico.mastery = depois * 100;

    const finished = sessao.respondidas.size === sessao.questionIds.length;
    let topicCompleted = false;
    if (sessao.type === 'STUDY') {
      q.topico.answeredIds.push(questionId);
      if (q.topico.answeredIds.length >= q.topico.questionCount && !q.topico.completed) {
        q.topico.completed = true;
        topicCompleted = true;
      }
    }
    if (finished && sessao.type !== 'ASSESSMENT') sessao.closed = true;

    return [200, {
      answerId,
      correct,
      correctOptionId: q.correta.id,
      correctLetter: q.correta.letter,
      masteryBefore: antes,
      masteryAfter: depois,
      sessionProgress: {
        answeredCount: sessao.respondidas.size,
        questionCount: sessao.questionIds.length,
        finished,
        topicCompleted,
      },
    }];
  });

  mock.onPost(/\/api\/v1\/sessions\/\d+\/completion$/).reply((config) => {
    const sessao = plano.sessoes.get(idDaUrl(config, /sessions\/(\d+)/));
    if (!sessao) return resposta(404, 'SESSION_NOT_FOUND', 'Session not found');
    sessao.closed = true;
    return [200, { id: sessao.id, type: sessao.type, closed: true }];
  });

  mock.onPost(/\/api\/v1\/answers\/\d+\/explanation$/).reply((config) => {
    const registro = plano.respostas.get(idDaUrl(config, /answers\/(\d+)/));
    if (!registro) return [404, { message: 'Answer not found' }];
    const cota = state.aiUsage.find((categoria) => categoria.category === 'EXPLANATION');
    if (cota && cota.used >= cota.limit) {
      const amanha = new Date();
      amanha.setHours(24, 0, 0, 0);
      return [429, { code: 'AI_LIMIT_EXCEEDED', message: 'Limite diário atingido.', renewsAt: amanha.toISOString() }];
    }
    if (cota) cota.used += 1;
    const { questao: q, correct } = registro;
    const escrita = q.escrita;
    return [200, {
      whyCorrectOrIncorrect: escrita?.why ?? (correct
        ? `Modo demonstração: você identificou a propriedade certa de ${q.subjectName.toLowerCase()}.`
        : `Modo demonstração: a alternativa marcada confunde um passo de ${q.subjectName.toLowerCase()}.`),
      correctAnswerOrShortcut: escrita?.shortcut
        ?? `A correta é a ${q.correta.letter}. Comece separando os dados que o enunciado dá.`,
      content: escrita?.content
        ?? `${q.subjectName}: revise a definição e refaça uma questão parecida para fixar.`,
    }];
  });

  mock.onPost(/\/api\/v1\/modules\/\d+\/assessment$/).reply((config) => {
    const m = acharModulo(idDaUrl(config, /modules\/(\d+)/));
    if (!m) return resposta(404, 'MODULE_NOT_FOUND', 'Module not found');
    if (statusModulo(m) !== 'IN_PROGRESS') return resposta(422, 'MODULE_NOT_IN_PROGRESS', 'Module is not in progress');
    if (m.openSessionId) return [200, inicioDeSessao(plano.sessoes.get(m.openSessionId))];
    if (revisaoPendente()) return resposta(409, 'REVISION_PENDING', 'Revision pending');
    if (m.topics.some((t) => !t.completed)) return resposta(422, 'ASSESSMENT_LOCKED', 'Assessment locked');

    // Pelo menos 1 por tópico, o resto em rodízio (PE-37).
    const ids = [];
    for (let rodada = 0; ids.length < QUESTOES_AVALIACAO; rodada += 1) {
      for (const t of m.topics) {
        if (ids.length < QUESTOES_AVALIACAO) ids.push(t.id * 100 + 50 + ((rodada + m.attempts * 5) % 50));
      }
    }
    const sessao = novaSessao({ type: 'ASSESSMENT', topicId: null, moduleId: m.id, questionIds: ids });
    m.openSessionId = sessao.id;
    m.attempts += 1;
    return [201, inicioDeSessao(sessao)];
  });

  mock.onPost(/\/api\/v1\/assessments\/\d+\/completion$/).reply((config) => {
    const sessionId = idDaUrl(config, /assessments\/(\d+)/);
    if (plano.resultados.has(sessionId)) return [200, plano.resultados.get(sessionId)];
    const sessao = plano.sessoes.get(sessionId);
    if (!sessao || sessao.type !== 'ASSESSMENT') return resposta(404, 'SESSION_NOT_FOUND', 'Assessment not found');
    const m = acharModulo(sessao.moduleId);

    const porAssunto = new Map();
    for (const id of sessao.questionIds) {
      const q = questao(id);
      const item = porAssunto.get(q.subjectId) ?? { subjectId: q.subjectId, name: q.subjectName, correct: 0, total: 0 };
      item.total += 1;
      if (sessao.respondidas.get(id)?.correct) item.correct += 1; // não respondida = erro (PE-38)
      porAssunto.set(q.subjectId, item);
    }
    const subjects = [...porAssunto.values()].map((s) => {
      const percent = umaCasa((s.correct / s.total) * 100);
      return { ...s, percent, mastered: percent >= PROPORCAO_APROVACAO * 100 };
    });
    const totalCount = sessao.questionIds.length;
    const correctCount = somar(subjects, (s) => s.correct);
    const requiredCorrect = Math.ceil(PROPORCAO_APROVACAO * totalCount);
    const passed = correctCount >= requiredCorrect;
    const percent = umaCasa((correctCount / totalCount) * 100);

    sessao.closed = true;
    m.openSessionId = null;
    m.lastResult = { sessionId, correctCount, totalCount, percent, passed };

    let revisao = null;
    let nextModule = null;
    let planOutcome = null;
    let tutorMessage;
    if (passed) {
      m.completed = true;
      const proximo = moduloAtual();
      if (proximo) {
        nextModule = { id: proximo.id, number: proximo.number, title: proximo.title, status: 'IN_PROGRESS' };
        tutorMessage = `Mandou bem! Agora seguimos para ${proximo.title.toLowerCase()}.`;
      } else {
        // D-15: plano concluído com assuntos a aprender → um novo plano começa a ser gerado.
        p().completed = true;
        planOutcome = 'NEW_PLAN';
        tutorMessage = 'Você concluiu o plano! Estou montando o próximo com o que ainda falta.';
        plano.atual = criarPlano(p().id + 1, { comPrimeiroConcluido: false });
      }
    } else {
      revisao = criarRevisao(m, { subjects });
      tutorMessage = revisao.tutorMessage;
    }

    const resultado = {
      sessionId,
      moduleId: m.id,
      moduleNumber: m.number,
      moduleTitle: m.title,
      attempt: m.attempts,
      correctCount,
      totalCount,
      percent,
      passRatio: PROPORCAO_APROVACAO,
      requiredCorrect,
      passed,
      wrongCount: totalCount - correctCount,
      subjects,
      tutorMessage,
      tutorMood: passed ? 'HAPPY' : 'CONCERNED',
      revision: revisao ? { id: revisao.id, itemCount: revisao.items.length } : null,
      nextModule,
      planOutcome,
      next: revisao ? { action: 'REVIEW_REVISION', revisionId: revisao.id } : { action: 'GO_TO_PLAN', revisionId: null },
    };
    plano.resultados.set(sessionId, resultado);
    return [200, resultado];
  });

  mock.onGet(/\/api\/v1\/assessments\/\d+\/result$/).reply((config) => {
    const resultado = plano.resultados.get(idDaUrl(config, /assessments\/(\d+)/));
    return resultado ? [200, resultado] : resposta(404, 'SESSION_NOT_FOUND', 'Result not found');
  });

  mock.onGet('/api/v1/user/plan/pending-revision').reply(() => {
    const revisao = revisaoPendente();
    return revisao ? [200, semAplicar(revisao)] : [204];
  });

  mock.onPost(/\/api\/v1\/revisions\/\d+\/accept$/).reply((config) => {
    const revisao = p().revisions.find((r) => r.id === idDaUrl(config, /revisions\/(\d+)/));
    if (!revisao) return resposta(404, 'REVISION_NOT_FOUND', 'Revision not found');
    if (revisao.status !== 'PENDING') return resposta(409, 'REVISION_ALREADY_DECIDED', 'Already decided');
    const m = acharModulo(revisao.aplicar.moduleId);
    if (!m || m.completed) {
      revisao.status = 'STALE';
      return resposta(409, 'REVISION_STALE', 'Revision no longer applies');
    }
    const id = plano.proximoTopico++;
    m.topics.push({
      id,
      number: m.topics.length + 1,
      title: `Reforço · ${revisao.aplicar.nome}`,
      subjectId: revisao.aplicar.subjectId,
      kind: 'REINFORCEMENT',
      estimatedMinutes: MINUTOS_POR_TOPICO,
      questionCount: QUESTOES_POR_TOPICO,
      answeredIds: [],
      completed: false,
      mastery: 35,
    });
    revisao.status = 'ACCEPTED';
    return [200, planView()];
  });

  mock.onPost(/\/api\/v1\/revisions\/\d+\/reject$/).reply((config) => {
    const revisao = p().revisions.find((r) => r.id === idDaUrl(config, /revisions\/(\d+)/));
    if (!revisao) return resposta(404, 'REVISION_NOT_FOUND', 'Revision not found');
    if (revisao.status !== 'PENDING') return resposta(409, 'REVISION_ALREADY_DECIDED', 'Already decided');
    revisao.status = 'REJECTED';
    return [204];
  });
}
