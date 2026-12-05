import React, { useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, BackHandler } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import AnimatedProgressBar from '../../../components/AnimatedProgressBar';
import { styles } from '../../../styles/module/resposta';
import { useExplicacao } from '../../../hooks/useExplicacao';
import { probabilidadeParaPercentual } from '../../../services/planLabels';
import {
  acabouASessao,
  encerrarSessaoDeTopico,
  parametro,
  seguirDepoisDaResposta,
  voltarAoModulo,
} from '../../../services/planNavigation';

// Feedback de acerto. Dados: resposta de POST /sessions/{id}/answers (3.6), montada pela questão.
// A explicação vem de POST /answers/{id}/explanation só quando o aluno pede (cota EXPLANATION).

const TEMAS = {
  verde: {
    cor: '#57DDA9',
    fundo: 'rgba(87, 221, 169, 0.08)',
    borda: 'rgba(87, 221, 169, 0.3)',
    badge: 'rgba(87, 221, 169, 0.16)',
  },
  lavanda: {
    cor: '#9FA8FF',
    fundo: 'rgba(159, 168, 255, 0.06)',
    borda: 'rgba(159, 168, 255, 0.3)',
    badge: 'rgba(159, 168, 255, 0.16)',
  },
  ambar: {
    cor: '#F0B95C',
    fundo: 'transparent',
    borda: '#202538',
    badge: 'rgba(240, 185, 92, 0.16)',
  },
};

const CardSecao = ({ numero, titulo, tema, children }) => {
  const cores = TEMAS[tema];

  return (
    <View style={[styles.secaoCard, { backgroundColor: cores.fundo, borderColor: cores.borda }]}>
      <View style={styles.secaoHeader}>
        <View style={[styles.secaoBadge, { backgroundColor: cores.badge }]}>
          <Text style={[styles.secaoBadgeNumero, { color: cores.cor }]}>{numero}</Text>
        </View>
        <Text style={[styles.secaoTitulo, { color: cores.cor }]}>{titulo}</Text>
      </View>
      {children}
    </View>
  );
};

export default function RespostaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const sessionId = parametro(params.sessionId);
  const moduleId = parametro(params.moduleId) || null;
  const type = parametro(params.type) || 'STUDY';
  const info = JSON.parse(parametro(params.payload) || '{}');
  const progresso = info.progresso ?? {};
  const acabou = acabouASessao(progresso);
  const { explicacao, carregando, erro, pedir } = useExplicacao(info.answerId);

  const antes = probabilidadeParaPercentual(info.masteryBefore);
  const depois = probabilidadeParaPercentual(info.masteryAfter);

  const sair = useCallback(async () => {
    if (!acabou) await encerrarSessaoDeTopico(sessionId, type);
    voltarAoModulo(router, moduleId);
  }, [acabou, moduleId, router, sessionId, type]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      sair();
      return true;
    });
    return () => subscription.remove();
  }, [sair]);

  return (
    <View style={styles.container}>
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
            Questão {info.posicao} / {info.total}
          </Text>
        </View>

        {/* Resultado */}
        <View
          style={[
            styles.resultadoCard,
            { backgroundColor: 'rgba(87, 221, 169, 0.08)', borderColor: 'rgba(87, 221, 169, 0.3)' },
          ]}
        >
          <View style={[styles.resultadoIcone, { backgroundColor: '#57DDA9' }]}>
            <Ionicons name="checkmark" size={26} color="#0A0D14" />
          </View>
          <View style={styles.resultadoTextWrap}>
            <Text style={styles.resultadoTitulo}>
              Você marcou {info.opcaoMarcada?.letra} · {info.opcaoMarcada?.texto}
            </Text>
            <Text style={styles.resultadoSub}>Correta</Text>
          </View>
          <View style={[styles.confete, { top: 14, right: 18, width: 7, height: 7, backgroundColor: '#4FD1E8' }]} />
          <View style={[styles.confete, { top: 36, right: 34, width: 5, height: 5, backgroundColor: '#FF8A65' }]} />
        </View>

        {/* Explicações */}
        <View style={styles.secoesList}>
          <CardSecao numero={1} titulo="POR QUE ESTÁ CERTA" tema="verde">
            {explicacao ? (
              <Text style={styles.secaoTexto}>{explicacao.whyCorrectOrIncorrect}</Text>
            ) : (
              <>
                <Text style={styles.secaoTexto}>
                  {erro ?? 'Quer entender o raciocínio? O Tuti explica esta questão (usa 1 explicação do seu limite diário).'}
                </Text>
                <View style={styles.pillsRow}>
                  <TouchableOpacity style={styles.pill} activeOpacity={0.8} onPress={pedir} disabled={carregando}>
                    {carregando ? (
                      <ActivityIndicator color="#9FA8FF" size="small" />
                    ) : (
                      <Text style={styles.pillText}>{erro ? 'Tentar de novo' : 'Entender com o Tuti'}</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </CardSecao>

          {explicacao ? (
            <CardSecao numero={2} titulo="O ATALHO" tema="lavanda">
              <Text style={styles.secaoTexto}>{explicacao.correctAnswerOrShortcut}</Text>
            </CardSecao>
          ) : null}

          <CardSecao numero={explicacao ? 3 : 2} titulo="O QUE MUDA NO PLANO" tema="ambar">
            <View style={styles.mapaHeader}>
              <Text style={styles.mapaLabel}>SEU MAPA · {info.assunto?.toUpperCase()}</Text>
              <Text style={styles.mapaValor}>
                {antes}% → {depois}%
              </Text>
            </View>
            <AnimatedProgressBar targetPercentage={depois} color="#57DDA9" height={6} />

            <View style={styles.pillsRow}>
              <View style={[styles.pill, styles.pillAmbar]}>
                <Text style={[styles.pillText, styles.pillTextAmbar]}>
                  {progresso.answeredCount}/{progresso.questionCount} respondidas
                </Text>
              </View>
              {progresso.topicCompleted ? (
                <View style={[styles.pill, styles.pillAmbar]}>
                  <Text style={[styles.pillText, styles.pillTextAmbar]}>tópico concluído</Text>
                </View>
              ) : null}
            </View>
          </CardSecao>
        </View>
      </ScrollView>

      {/* Botão fixo no rodapé */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <PrimaryButton
          title={acabou ? 'Voltar ao módulo' : 'Próxima questão'}
          onPress={() => seguirDepoisDaResposta(router, { sessionId, moduleId, type, progresso })}
        />
      </View>
    </View>
  );
}
