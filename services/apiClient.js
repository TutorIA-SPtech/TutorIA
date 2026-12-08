import axios from 'axios';
import AxiosMockAdapter from 'axios-mock-adapter';
import { getStoredAuth } from './authStorage';
import { installMockApi } from './mockApi';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
const MOCK_API_ENABLED = process.env.EXPO_PUBLIC_API_MOCKS === 'true';

function isAuthEndpoint(url) {
  return String(url ?? '').startsWith('/api/v1/auth/');
}

const fieldMessages = {
  name: 'Confira o nome informado (obrigatório, até 120 caracteres).',
  email: 'Informe um e-mail válido.',
  password: 'A senha é obrigatória e deve ter entre 8 e 72 caracteres.',
  newPassword: 'A senha deve ter entre 8 e 72 caracteres.',
  token: 'Informe o código recebido por e-mail.',
  question: 'Escreva sua pergunta com até 2000 caracteres.',
  nickname: 'O apelido pode ter até 30 caracteres.',
  newEmail: 'Informe um e-mail válido.',
  currentPassword: 'Digite sua senha atual.',
};

const codeMessages = {
  PLAN_NOT_FOUND: 'Você ainda não tem um plano de estudos. Faça o diagnóstico para gerar o seu.',
  PLAN_NOT_READY: 'Seu plano ainda está sendo preparado.',
  MODULE_NOT_FOUND: 'Não encontramos esse módulo.',
  TOPIC_NOT_FOUND: 'Não encontramos esse tópico.',
  REVISION_NOT_FOUND: 'Não encontramos esse ajuste do plano.',
  SESSION_NOT_FOUND: 'Não encontramos essa sessão de estudo.',
  MODULE_NOT_IN_PROGRESS: 'Conclua o módulo anterior primeiro.',
  TOPIC_LOCKED: 'Siga a ordem dos tópicos.',
  TOPIC_NO_QUESTIONS: 'Esse tópico está sem questões no momento. Tente outro mais tarde.',
  ASSESSMENT_LOCKED: 'Conclua os tópicos para liberar a avaliação.',
  REVISION_PENDING: 'Há um ajuste no seu plano esperando sua resposta.',
  QUESTION_NOT_IN_SESSION: 'Essa questão não faz parte da sessão atual.',
  QUESTION_ALREADY_ANSWERED: 'Essa questão já foi respondida.',
  SESSION_CLOSED: 'Essa sessão já foi encerrada.',
  REVISION_ALREADY_DECIDED: 'Esse ajuste já foi respondido.',
  REVISION_STALE: 'Seu plano mudou. Veja a versão atual.',
  DIAGNOSTIC_NOT_COMPLETED: 'Conclua o diagnóstico para gerar o plano.',
  IMAGE_TOO_LARGE: 'A foto ficou grande demais. Tire outra, mais perto do que quer mostrar.',
  IMAGE_TYPE_NOT_SUPPORTED: 'Esse formato de foto não é aceito. Use JPG, PNG ou WebP.',
};

function formatRenewalTime(renewsAt) {
  const date = renewsAt ? new Date(renewsAt) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return '00:00';
  }
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export class ApiError extends Error {
  constructor(message, fieldErrors = {}, code = null) {
    super(message);
    this.name = 'ApiError';
    this.fieldErrors = fieldErrors;
    this.code = code;
  }
}

function getFieldErrors(fields) {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) {
    return {};
  }

  return Object.keys(fields).reduce((errors, field) => {
    if (fieldMessages[field]) {
      errors[field] = fieldMessages[field];
    }
    return errors;
  }, {});
}

function getApiError(status, problem, unauthorizedMessage) {
  if (problem?.code === 'EMAIL_ALREADY_REGISTERED') {
    return new ApiError('Este e-mail já está cadastrado.', {
      email: 'Este e-mail já está cadastrado.',
    }, problem.code);
  }

  if (problem?.code === 'INVALID_RESET_TOKEN') {
    return new ApiError('Código inválido ou expirado.', {}, problem.code);
  }

  if (problem?.code === 'EXAM_EDITION_UNAVAILABLE') {
    return new ApiError('Essa edição da prova não está mais disponível. Escolha outra.', {}, problem.code);
  }

  if (problem?.code === 'INVALID_CURRENT_PASSWORD') {
    return new ApiError('Senha atual incorreta.', { currentPassword: 'Senha atual incorreta.' }, problem.code);
  }

  if (problem?.code === 'EMAIL_CHANGE_NOT_ALLOWED') {
    return new ApiError('Contas criadas com o Google não podem trocar o e-mail.', {}, problem.code);
  }

  if (problem?.code === 'MOCK_ENDPOINT_NOT_CONFIGURED') {
    return new ApiError(problem.message, {}, problem.code);
  }

  if (problem?.code === 'AI_UNAVAILABLE') {
    return new ApiError(
      'O Tuti está indisponível agora. Tente de novo em instantes: esse pedido não contou no seu limite.',
      {},
      problem.code,
    );
  }

  if (problem?.code && codeMessages[problem.code]) {
    return new ApiError(codeMessages[problem.code], {}, problem.code);
  }

  if (status === 429) {
    return new ApiError(
      `Você atingiu o limite de uso da IA de hoje. Renova às ${formatRenewalTime(problem?.renewsAt)}.`,
      {},
      'AI_LIMIT_EXCEEDED',
    );
  }

  if (status === 401) {
    return new ApiError(unauthorizedMessage || 'E-mail ou senha incorretos.');
  }

  if (status === 400) {
    return new ApiError('Confira os dados informados.', getFieldErrors(problem?.fields), problem?.code ?? null);
  }

  if (status >= 500) {
    return new ApiError('O serviço está indisponível no momento. Tente novamente mais tarde.', {}, problem?.code ?? null);
  }

  return new ApiError('Não foi possível concluir a solicitação. Tente novamente.', {}, problem?.code ?? null);
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
});

if (MOCK_API_ENABLED) {
  installMockApi(api, AxiosMockAdapter);
}

api.interceptors.request.use(async (config) => {
  if (!API_BASE_URL && !(MOCK_API_ENABLED && !isAuthEndpoint(config.url))) {
    throw new ApiError('A URL da API não está configurada. Defina EXPO_PUBLIC_API_URL e reinicie o Expo.');
  }

  if (config.authenticated !== false) {
    const auth = await getStoredAuth();
    if (auth) {
      config.headers.Authorization = `${auth.tokenType} ${auth.accessToken}`;
    }
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error instanceof ApiError) {
      return Promise.reject(error);
    }

    if (axios.isAxiosError(error) && error.response) {
      const apiError = getApiError(
        error.response.status,
        error.response.data,
        error.config?.unauthorizedMessage,
      );
      apiError.status = error.response.status;
      return Promise.reject(apiError);
    }

    if (axios.isAxiosError(error)) {
      return Promise.reject(new ApiError(
        error.config?.networkErrorMessage
          || 'Não foi possível concluir a solicitação. Tente novamente.',
      ));
    }

    return Promise.reject(error);
  },
);

export async function apiRequest(
  path,
  { authenticated = true, unauthorizedMessage, networkErrorMessage, ...options } = {},
) {
  try {
    const response = await api.request({
      ...options,
      url: path,
      authenticated,
      unauthorizedMessage,
      networkErrorMessage,
    });
    if (response.status === 204 || response.data === '') {
      return null;
    }
    return response.data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }

    throw new ApiError('Não foi possível concluir a solicitação. Tente novamente.');
  }
}