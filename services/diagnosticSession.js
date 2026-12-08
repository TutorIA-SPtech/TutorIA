import { diagnosticApi, apiErrorCode, apiErrorStatus } from './diagnosticApi.js';

const RETRY_DELAYS_MS = [400, 1200];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const emptyState = () => ({
  diagnostic: null,
  answeredCount: 0,
  questions: [],
  answers: [],
  result: null,
});

const isTransient = (error) => {
  const status = apiErrorStatus(error);
  return status === null || status === 429 || status >= 500;
};

export function createDiagnosticSession(api = diagnosticApi, { retryDelaysMs = RETRY_DELAYS_MS, sleep = wait } = {}) {
  let state = emptyState();
  let flushing = null;
  const listeners = new Set();

  const setState = (patch) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };

  const withRetry = async (fn) => {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await fn();
      } catch (error) {
        if (!isTransient(error) || attempt >= retryDelaysMs.length) throw error;
        await sleep(retryDelaysMs[attempt]);
      }
    }
  };

  const pendingAnswers = () => state.answers.filter((answer) => answer.status === 'pending');
  const markSent = (questionId, feedback = {}) =>
    setState({
      answers: state.answers.map((answer) =>
        answer.questionId === questionId
          ? { ...answer, status: 'sent', answerId: feedback.answerId ?? answer.answerId, correct: feedback.correct ?? answer.correct }
          : answer,
      ),
    });

  const session = {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getState: () => state,

    reset() {
      flushing = null;
      setState(emptyState());
    },

    isComplete() {
      return state.diagnostic !== null && state.answeredCount >= state.diagnostic.totalQuestions;
    },

    async start() {
      const diagnostic = await withRetry(() => api.start());
      if (state.diagnostic?.id !== diagnostic.id) {
        state = emptyState();
      }
      setState({ diagnostic, answeredCount: diagnostic.answeredCount + pendingAnswers().length });
      return diagnostic;
    },

    async loadNextQuestion() {
      await session.flush();
      if (session.isComplete()) return null;
      let question;
      try {
        question = await withRetry(() => api.nextQuestion(state.diagnostic.id));
      } catch (error) {
        if (apiErrorCode(error) === 'DIAGNOSTIC_NO_MORE_QUESTIONS') return null;
        throw error;
      }
      if (!state.questions.some((known) => known.id === question.id)) {
        setState({ questions: [...state.questions, question] });
      }
      return question;
    },

    recordAnswer(question, selectedOptionId, responseTimeMs) {
      if (!state.answers.some((answer) => answer.questionId === question.id)) {
        setState({
          answers: [
            ...state.answers,
            { questionId: question.id, selectedOptionId: selectedOptionId ?? null, responseTimeMs, status: 'pending' },
          ],
          answeredCount: state.answeredCount + 1,
        });
      }
      return { done: session.isComplete() };
    },

    flush() {
      if (flushing) return flushing;
      flushing = (async () => {
        for (let next = pendingAnswers()[0]; next; next = pendingAnswers()[0]) {
          try {
            const feedback = await withRetry(() =>
              api.answer(state.diagnostic.sessionId, {
                questionId: next.questionId,
                selectedOptionId: next.selectedOptionId,
                responseTimeMs: next.responseTimeMs,
              }),
            );
            markSent(next.questionId, feedback);
          } catch (error) {
            const code = apiErrorCode(error);
            if (code === 'ANSWER_ALREADY_REGISTERED' || code === 'DIAGNOSTIC_ALREADY_COMPLETED') {
              markSent(next.questionId);
            } else {
              throw error;
            }
          }
        }
      })().finally(() => {
        flushing = null;
      });
      return flushing;
    },

    async finish() {
      await session.flush();
      if (state.result) return state.result;
      const result = await withRetry(() => api.complete(state.diagnostic.id));
      setState({ result });
      return result;
    },
  };

  return session;
}

export const diagnosticSession = createDiagnosticSession();
