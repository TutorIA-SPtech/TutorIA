import { registerDiagnosticMock } from './mockDiagnostic';
import { installPlanMocks } from './mockPlan';

const INITIAL_PROGRESS = {
  currentStreakDays: 12,
  bestStreakDays: 18,
  lastStudyDate: '2026-10-24',
  studiedToday: false,
};

const EXAM_EDITIONS = [
  { id: 1, label: 'ENEM 2026', name: 'ENEM', year: 2026, firstDayDate: '2026-11-08', secondDayDate: '2026-11-15', confirmed: true },
  { id: 2, label: 'ENEM 2027', name: 'ENEM', year: 2027, firstDayDate: '2027-11-07', secondDayDate: '2027-11-14', confirmed: false },
];

function hojeIso() {
  const hoje = new Date();
  return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
}

function contagem(edicao) {
  const [ano, mes, dia] = edicao.firstDayDate.split('-').map(Number);
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const dias = Math.round((new Date(ano, mes - 1, dia) - hoje) / 86400000);
  if (dias > 0) return { daysLeft: dias, status: 'UPCOMING' };
  return { daysLeft: 0, status: dias === 0 ? 'EXAM_DAY' : 'PAST' };
}

const INITIAL_MASTERY = {
  areas: [
    {
      areaId: 1,
      areaName: 'Matemática',
      averageProbability: 0.64,
      subjects: [
        { subjectId: 11, subjectName: 'Funções', probability: 0.72 },
        { subjectId: 12, subjectName: 'Geometria', probability: 0.56 },
      ],
    },
    {
      areaId: 4,
      areaName: 'Linguagens',
      averageProbability: 0.73,
      subjects: [
        { subjectId: 41, subjectName: 'Interpretação de texto', probability: 0.73 },
      ],
    },
    {
      areaId: 2,
      areaName: 'Ciências da natureza',
      averageProbability: 0.41,
      subjects: [
        { subjectId: 21, subjectName: 'Estequiometria', probability: 0.41 },
      ],
    },
    {
      areaId: 3,
      areaName: 'Humanas',
      averageProbability: 0.57,
      subjects: [
        { subjectId: 31, subjectName: 'Brasil Colônia', probability: 0.57 },
      ],
    },
  ],
};

const INITIAL_WEEKLY = {
  weeks: [
    { weekStart: '2026-09-07', averageProbability: 0.41 },
    { weekStart: '2026-09-14', averageProbability: 0.44 },
    { weekStart: '2026-09-21', averageProbability: 0.48 },
    { weekStart: '2026-09-28', averageProbability: 0.47 },
    { weekStart: '2026-10-05', averageProbability: 0.52 },
    { weekStart: '2026-10-12', averageProbability: 0.56 },
    { weekStart: '2026-10-19', averageProbability: 0.59 },
  ],
  masteryDelta30Days: 0.11,
  areas: [
    { areaId: 1, areaName: 'Matemática', delta30Days: 0.08 },
    { areaId: 4, areaName: 'Linguagens', delta30Days: 0.05 },
    { areaId: 2, areaName: 'Ciências da natureza', delta30Days: -0.03 },
    { areaId: 3, areaName: 'Humanas', delta30Days: 0.04 },
  ],
};

const INITIAL_ADMISSION_CHANCE = {
  course: { name: 'Engenharia Civil', institutionName: 'UFPE' },
  examDate: '2026-11-08',
  probability: 0.62,
  projectedScore: 698,
  cutoffScore: 712,
  cutoffYears: '2023–2025',
  levers: [
    { areaId: 2, areaName: 'Ciências da natureza', from: 0.41, to: 0.55, points: 9 },
    { areaId: 3, areaName: 'Humanas', from: 0.57, to: 0.65, points: 5 },
  ],
};

const INITIAL_ACCOUNT = {
  name: 'Marina Souza',
  nickname: 'Mari',
  email: 'marina.souza@email.com',
  authProvider: 'EMAIL',
};

const INITIAL_AI_USAGE = [
  { category: 'EXPLANATION', used: 2, limit: 15 },
  { category: 'MATERIAL_READING', used: 1, limit: 5 },
  { category: 'FREE_REQUEST', used: 3, limit: 8 },
  { category: 'PLAN_REVISION', used: 0, limit: 2 },
];

const COURSE_DEGREES = ['BACHARELADO', 'LICENCIATURA', 'TECNÓLOGO'];
const COURSE_CATALOG = [
  { name: 'Engenharia Civil', degree: 'BACHARELADO' },
  { name: 'Engenharia de Software', degree: 'BACHARELADO' },
  { name: 'Licenciatura em Matemática', degree: 'LICENCIATURA' },
  { name: 'Análise e Desenvolvimento de Sistemas', degree: 'TECNÓLOGO' },
];

function parseRequestBody(config) {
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

function createState() {
  return {
    studyProfile: null,
    conversations: [],
    nextConversationId: 1,
    account: { ...INITIAL_ACCOUNT },
    aiUsage: INITIAL_AI_USAGE.map((category) => ({ ...category })),
  };
}

function demoAnswer(question, hasImage = false) {
  if (hasImage) {
    return `Modo demonstração: recebi sua foto e a pergunta "${question.trim()}". No modo demo a imagem não é analisada; com o back ligado, o Tuti lê a foto de verdade.`;
  }
  const normalized = question.toLowerCase();
  if (normalized.includes('hess')) {
    return 'Modo demonstração: a Lei de Hess diz que a variação de entalpia depende apenas dos estados inicial e final. Você pode somar as equações termoquímicas para chegar à reação desejada.';
  }
  if (normalized.includes('funç')) {
    return 'Modo demonstração: uma boa forma de começar é identificar o que a questão pede, separar os dados e escolher a propriedade da função que se aplica. Quer praticar com um exemplo?';
  }
  return `Modo demonstração: recebi seu pedido sobre "${question.trim()}". A integração com o provedor de IA ainda está pendente; esta resposta é uma fixture local para testar a conversa.`;
}

function readFormField(data, name) {
  if (data && typeof data.get === 'function') {
    const value = data.get(name);
    return value === null || value === undefined ? null : String(value);
  }
  const part = data?._parts?.find(([key]) => key === name);
  return part ? String(part[1]) : null;
}

export function installMockApi(api, MockAdapter) {
  const state = createState();
  const mock = new MockAdapter(api, { delayResponse: 350, onNoMatch: 'throwException' });

  mock.onAny(/\/api\/v1\/auth\//).passThrough();

  mock.onGet('/api/v1/user').reply(() => [200, {
    id: 1,
    name: 'Aluno demo',
    email: 'demo@tutoria.app',
    authProvider: 'EMAIL',
    createdAt: '2026-10-01T12:00:00Z',
    onboardingCompleted: state.studyProfile !== null,
  }]);

  mock.onGet('/api/v1/user/progress/weekly').reply(200, INITIAL_WEEKLY);
  mock.onGet('/api/v1/user/admission-chance').reply(200, INITIAL_ADMISSION_CHANCE);

  mock.onGet('/api/v1/user/account').reply(() => [200, { ...state.account }]);
  mock.onPatch('/api/v1/user/account').reply((config) => {
    const { name, nickname } = parseRequestBody(config);
    if (!name || !String(name).trim()) {
      return [400, { code: 'VALIDATION_ERROR', fields: { name: 'obrigatório' } }];
    }
    state.account = { ...state.account, name: String(name).trim(), nickname: nickname || null };
    return [200, { ...state.account }];
  });
  mock.onPut('/api/v1/user/account/email').reply((config) => {
    const { newEmail, currentPassword } = parseRequestBody(config);
    if (!currentPassword || currentPassword.length < 8) {
      return [422, { code: 'INVALID_CURRENT_PASSWORD', message: 'Senha atual incorreta.' }];
    }
    state.account = { ...state.account, email: newEmail };
    return [200, { accessToken: 'demo', tokenType: 'Bearer', account: { ...state.account } }];
  });

  mock.onGet('/api/v1/user/progress').reply(200, INITIAL_PROGRESS);

  mock.onGet('/api/v1/exam-editions').reply(() => [
    200,
    EXAM_EDITIONS.filter((edicao) => edicao.firstDayDate >= hojeIso()),
  ]);

  mock.onGet('/api/v1/user/home').reply(() => {
    const edicao = state.studyProfile?.examEdition;
    return [200, {
      user: { firstName: 'Aluno', initials: 'AD' },
      exam: edicao
        ? { editionId: edicao.id, label: edicao.label, date: edicao.firstDayDate, confirmed: edicao.confirmed, ...contagem(edicao) }
        : null,
      streak: {
        current: INITIAL_PROGRESS.currentStreakDays,
        best: INITIAL_PROGRESS.bestStreakDays,
        studiedToday: INITIAL_PROGRESS.studiedToday,
      },
    }];
  });
  mock.onGet('/api/v1/user/mastery').reply(200, INITIAL_MASTERY);

  mock.onGet('/api/v1/user/study-profile').reply(() => (
    state.studyProfile
      ? [200, state.studyProfile]
      : [404, { code: 'STUDY_PROFILE_NOT_FOUND', message: 'Perfil de estudo ainda não configurado.' }]
  ));
  mock.onGet('/api/v1/courses/degrees').reply(200, COURSE_DEGREES);
  mock.onGet('/api/v1/courses').reply((config) => {
    const { degree, page = 0, size = 20 } = config.params ?? {};
    const courses = COURSE_CATALOG.filter((course) => course.degree === degree);
    const pageNumber = Number(page);
    const pageSize = Number(size);
    const start = pageNumber * pageSize;
    const content = courses.slice(start, start + pageSize);

    return [200, {
      content,
      number: pageNumber,
      size: pageSize,
      totalElements: courses.length,
      totalPages: courses.length === 0 ? 0 : Math.ceil(courses.length / pageSize),
    }];
  });
  mock.onGet('/api/v1/courses/cutoff-statistics').reply((config) => {
    const { name, degree } = config.params ?? {};
    if (name === 'Engenharia Civil' && degree === 'BACHARELADO') {
      return [200, {
        name,
        degree,
        year: 2025,
        admissionCategory: 'TODAS_AS_MODALIDADES',
        sampleSize: 3,
        minimumScore: 650,
        minimumInstitutions: ['UFPE'],
        medianScore: 710,
        maximumScore: 780,
        maximumInstitutions: ['UFRJ'],
      }];
    }

    return [200, {
      name,
      degree,
      year: 2025,
      admissionCategory: 'TODAS_AS_MODALIDADES',
      sampleSize: 0,
      minimumScore: null,
      minimumInstitutions: [],
      medianScore: null,
      maximumScore: null,
      maximumInstitutions: [],
    }];
  });
  mock.onPut('/api/v1/user/study-profile').reply((config) => {
    const body = parseRequestBody(config);
    const examEdition = EXAM_EDITIONS.find((edicao) => edicao.id === body.examEditionId);
    if (!examEdition) {
      return [404, { detail: 'Exam edition not found' }];
    }
    state.studyProfile = {
      examEdition,
      dailyMinutes: body.dailyMinutes,
      studyDays: body.studyDays ?? [],
      targetCourseName: body.targetCourseName ?? null,
    };
    return [200, state.studyProfile];
  });

  mock.onGet('/api/v1/user/ai-usage').reply(() => [200, {
    usageDate: new Date().toISOString().slice(0, 10),
    categories: state.aiUsage.map((category) => ({ ...category })),
  }]);
  const replyToTutor = (question, conversationId, hasImage) => {
    let conversation = null;
    if (conversationId !== null) {
      conversation = state.conversations.find((item) => item.id === conversationId);
      if (!conversation) {
        return [404, { message: 'Conversation not found' }];
      }
    }
    const usage = state.aiUsage.find((category) => category.category === 'FREE_REQUEST');
    if (usage.used >= usage.limit) {
      return [429, { code: 'AI_LIMIT_EXCEEDED', message: 'Limite diário de demonstração atingido.' }];
    }
    usage.used += 1;
    const now = new Date().toISOString();
    if (!conversation) {
      conversation = {
        id: state.nextConversationId++,
        title: question.trim().slice(0, 80),
        createdAt: now,
        updatedAt: now,
        messages: [],
      };
      state.conversations.push(conversation);
    }
    const answer = demoAnswer(question, hasImage);
    conversation.updatedAt = now;
    conversation.messages.push(
      { id: conversation.messages.length + 1, role: 'USER', content: question.trim(), createdAt: now },
      { id: conversation.messages.length + 2, role: 'ASSISTANT', content: answer, createdAt: now },
    );
    return [200, { conversationId: conversation.id, answer, usage: { ...usage } }];
  };

  mock.onPost('/api/v1/tutor/requests').reply((config) => {
    const { question = '', conversationId = null } = parseRequestBody(config);
    return replyToTutor(question, conversationId, false);
  });

  mock.onPost('/api/v1/tutor/requests/image').reply((config) => {
    const question = readFormField(config.data, 'question') ?? '';
    const rawConversationId = readFormField(config.data, 'conversationId');
    return replyToTutor(question, rawConversationId ? Number(rawConversationId) : null, true);
  });

  mock.onGet('/api/v1/tutor/conversations').reply((config) => {
    const page = Number(config.params?.page ?? 0);
    const size = Number(config.params?.size ?? 20);
    const all = [...state.conversations]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(({ messages, ...summary }) => summary);
    const content = all.slice(page * size, (page + 1) * size);
    const totalPages = Math.ceil(all.length / size);
    return [200, { content, totalElements: all.length, totalPages, number: page, last: page + 1 >= totalPages }];
  });
  mock.onDelete(/\/api\/v1\/tutor\/conversations\/\d+$/).reply((config) => {
    const id = Number(config.url.match(/conversations\/(\d+)/)[1]);
    const index = state.conversations.findIndex((item) => item.id === id);
    if (index === -1) {
      return [404, { message: 'Conversation not found' }];
    }
    state.conversations.splice(index, 1);
    return [204];
  });
  mock.onGet(/\/api\/v1\/tutor\/conversations\/\d+\/messages/).reply((config) => {
    const id = Number(config.url.match(/conversations\/(\d+)/)[1]);
    const conversation = state.conversations.find((item) => item.id === id);
    return conversation
      ? [200, { content: conversation.messages, totalElements: conversation.messages.length }]
      : [404, { message: 'Conversation not found' }];
  });

  let diagnosticMock = null;
  installPlanMocks(mock, state, { answerOtherSession: (config) => diagnosticMock.answerSession(config) });
  diagnosticMock = registerDiagnosticMock(mock);

  mock.onAny().reply((config) => [
    501,
    {
      code: 'MOCK_ENDPOINT_NOT_CONFIGURED',
      message: `Ainda não há fixture para ${String(config.method).toUpperCase()} ${config.url}.`,
    },
  ]);

  return mock;
}