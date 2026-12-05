import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, BackHandler } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import EstadoTela from '../../../components/EstadoTela';
import { useMensagem } from '../../../components/CaixaMensagem';
import { styles } from '../../../styles/module/questao';
import { ApiError } from '../../../services/apiClient';
import { answerQuestion, completeAssessment, getNextQuestion } from '../../../services/planApi';
import {
  abrirResultado,
  encerrarSessaoDeTopico,
  parametro,
  ROTAS_PLANO,
  voltarAoModulo,
} from '../../../services/planNavigation';

// Contratos: GET /sessions/{id}/next-question (3.5) e POST /sessions/{id}/answers (3.6).
// Serve o tópico (STUDY/PRACTICE) e a avaliação (ASSESSMENT). Na avaliação não há tela de resposta:
// o aluno só vê o gabarito no resultado do módulo.

const COR_SEGMENTO = {
  respondida: '#5C668A',
  atual: '#9FA8FF',
  pendente: '#202538',
};

const formatarTempo = (total) => {
  const minutos = String(Math.floor(total / 60)).padStart(2, '0');
  const segundos = String(total % 60).padStart(2, '0');
  return `${minutos}:${segundos}`;
};

const statusDoSegmento = (index, posicao) => {
  if (index < posicao - 1) return 'respondida';
  if (index === posicao - 1) return 'atual';
  return 'pendente';
};

const ROTULO_TIPO = {
  PRACTICE: 'modo prática',
  ASSESSMENT: 'avaliação do módulo',
};

export default function QuestaoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mostrarMensagem, confirmar } = useMensagem();
  const params = useLocalSearchParams();
  const sessionId = parametro(params.sessionId);
  const moduleId = parametro(params.moduleId) || null;
  const type = parametro(params.type) || 'STUDY';
  const avaliacao = type === 'ASSESSMENT';

  const [atual, setAtual] = useState(null); // { position, total, question }
  const [erro, setErro] = useState(null);
  const [opcaoSelecionada, setOpcaoSelecionada] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const inicioDaQuestao = useRef(Date.now());

  useEffect(() => {
    const intervalo = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(intervalo);
  }, []);

  const concluirAvaliacao = useCallback(async () => {
    try {
      const resultado = await completeAssessment(sessionId);
      abrirResultado(router, sessionId, resultado, { substituir: true });
    } catch (error) {
      setErro(error instanceof ApiError ? error.message : 'Não foi possível concluir a avaliação.');
    }
  }, [router, sessionId]);

  const carregarProxima = useCallback(async () => {
    setErro(null);
    setAtual(null);
    setOpcaoSelecionada(null);
    try {
      const proxima = await getNextQuestion(sessionId);
      if (!proxima) {
        // 204: acabaram as questões. Avaliação → resultado; tópico → volta ao módulo.
        if (avaliacao) await concluirAvaliacao();
        else voltarAoModulo(router, moduleId);
        return;
      }
      inicioDaQuestao.current = Date.now();
      setSegundos(0);
      setAtual(proxima);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'SESSION_CLOSED') {
        if (avaliacao) await concluirAvaliacao();
        else voltarAoModulo(router, moduleId);
        return;
      }
      setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar a questão.');
    }
  }, [avaliacao, concluirAvaliacao, moduleId, router, sessionId]);

  useEffect(() => {
    if (sessionId) carregarProxima();
    else setErro('Sessão não encontrada. Volte ao módulo e tente de novo.');
  }, [sessionId, carregarProxima]);

  const sair = useCallback(async () => {
    const saiu = await confirmar({
      titulo: avaliacao ? 'Sair da avaliação?' : 'Sair do tópico?',
      mensagem: avaliacao
        ? 'Suas respostas ficam salvas e você continua depois de onde parou.'
        : 'O que você respondeu fica salvo no seu progresso.',
      textoConfirmar: 'Sair',
      textoCancelar: 'Continuar',
    });
    if (!saiu) return;
    await encerrarSessaoDeTopico(sessionId, type);
    voltarAoModulo(router, moduleId);
  }, [avaliacao, confirmar, moduleId, router, sessionId, type]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      sair();
      return true;
    });
    return () => subscription.remove();
  }, [sair]);

  const responder = async () => {
    if (!atual || !opcaoSelecionada || enviando) return;
    const { question, position, total } = atual;
    setEnviando(true);
    try {
      const feedback = await answerQuestion(sessionId, {
        questionId: question.id,
        selectedOptionId: opcaoSelecionada,
        responseTimeMs: Date.now() - inicioDaQuestao.current,
        hintUsed: false,
      });

      if (avaliacao) {
        if (feedback.sessionProgress?.finished) await concluirAvaliacao();
        else await carregarProxima();
        return;
      }

      const marcada = question.options.find((opcao) => opcao.id === opcaoSelecionada);
      const correta = question.options.find((opcao) => opcao.id === feedback.correctOptionId)
        ?? question.options.find((opcao) => opcao.letter === feedback.correctLetter);
      const payload = {
        answerId: feedback.answerId,
        acertou: feedback.correct,
        posicao: position,
        total,
        assunto: question.subjectName,
        opcaoMarcada: marcada ? { letra: marcada.letter, texto: marcada.text } : null,
        opcaoCorreta: correta ? { letra: correta.letter, texto: correta.text } : null,
        masteryBefore: feedback.masteryBefore,
        masteryAfter: feedback.masteryAfter,
        progresso: feedback.sessionProgress,
      };

      router.replace({
        pathname: feedback.correct ? ROTAS_PLANO.resposta : ROTAS_PLANO.respostaErro,
        params: { sessionId, moduleId: moduleId ?? '', type, payload: JSON.stringify(payload) },
      });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'QUESTION_ALREADY_ANSWERED') {
        await carregarProxima();
        return;
      }
      if (error instanceof ApiError && error.code === 'SESSION_CLOSED') {
        if (avaliacao) await concluirAvaliacao();
        else voltarAoModulo(router, moduleId);
        return;
      }
      mostrarMensagem({
        tipo: 'erro',
        titulo: 'Resposta não enviada',
        mensagem: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setEnviando(false);
    }
  };

  const fundo = (
    <>
      <DotGridBackground />
      <LinearGradient
        colors={['rgba(28, 16, 80, 0.4)', 'transparent']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.2, y: 0.6 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <LinearGradient
        colors={['rgba(73, 23, 23, 0.5)', 'transparent']}
        start={{ x: 0, y: 1 }}
        end={{ x: 0.8, y: 0.4 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
    </>
  );

  if (!atual) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        {fundo}
        <View style={[styles.header, { paddingHorizontal: 24 }]}>
          <TouchableOpacity style={styles.closeButton} onPress={() => voltarAoModulo(router, moduleId)}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <EstadoTela erro={erro} onTentar={carregarProxima} />
      </View>
    );
  }

  const { question, position, total } = atual;

  return (
    <View style={styles.container}>
      {fundo}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabeçalho */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeButton} onPress={sair}>
            <Ionicons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {avaliacao ? 'Avaliação · ' : ''}Questão {position} / {total}
          </Text>
          <View style={styles.timerPill}>
            <Text style={styles.timerText}>{formatarTempo(segundos)}</Text>
          </View>
        </View>

        {/* Progresso da sessão */}
        <View style={styles.segmentosRow}>
          {Array.from({ length: total }).map((_, segmentoIndex) => (
            <View
              key={segmentoIndex}
              style={[styles.segmento, { backgroundColor: COR_SEGMENTO[statusDoSegmento(segmentoIndex, position)] }]}
            />
          ))}
        </View>

        {/* Assunto e área (o contrato não traz a prova de origem da questão) */}
        <View style={styles.metaRow}>
          <View style={styles.temaPill}>
            <Text style={styles.temaText}>{question.subjectName}</Text>
          </View>
          <Text style={styles.provaText}>{ROTULO_TIPO[type] ?? question.areaName}</Text>
        </View>

        {/* Enunciado */}
        <Text style={styles.enunciado}>{question.statement}</Text>

        {/* Alternativas */}
        <View style={styles.opcoesList}>
          {question.options.map((opcao) => {
            const ativa = opcaoSelecionada === opcao.id;

            return (
              <TouchableOpacity
                key={opcao.id}
                style={[styles.opcaoCard, ativa && styles.opcaoCardSelecionada]}
                activeOpacity={0.8}
                onPress={() => setOpcaoSelecionada(opcao.id)}
                disabled={enviando}
              >
                <View style={[styles.opcaoLetraWrapper, ativa && styles.opcaoLetraWrapperSelecionada]}>
                  <Text style={[styles.opcaoLetra, ativa && styles.opcaoLetraSelecionada]}>{opcao.letter}</Text>
                </View>
                <Text style={styles.opcaoTexto}>{opcao.text}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Rodapé fixo */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity style={styles.dicaButton} activeOpacity={0.8} onPress={() => console.log('Dica')}>
          <Ionicons name="bulb-outline" size={18} color="#8A91A6" />
          <Text style={styles.dicaText}>Dica</Text>
        </TouchableOpacity>

        <View
          style={[styles.responderWrapper, !opcaoSelecionada && styles.responderDesabilitado]}
          pointerEvents={opcaoSelecionada ? 'auto' : 'none'}
        >
          <PrimaryButton title="Responder" loading={enviando} onPress={responder} />
        </View>
      </View>
    </View>
  );
}
