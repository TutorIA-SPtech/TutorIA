import React, { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, BackHandler } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import AnimatedProgressBar from '../../../components/AnimatedProgressBar';
import EstadoTela from '../../../components/EstadoTela';
import { styles } from '../../../styles/module/resultado-modulo';
import { ApiError } from '../../../services/apiClient';
import { getAssessmentResult } from '../../../services/planApi';
import { CORES, HUMOR_TUTI } from '../../../services/planLabels';
import { parametro, ROTAS_PLANO, voltarAoModulo } from '../../../services/planNavigation';

// Contrato: POST /assessments/{sessionId}/completion e GET /assessments/{sessionId}/result (3.8).
// A tela não recalcula a aprovação: usa `passed`, `requiredCorrect` e `subjects[].mastered` (PE-39, PE-40).

function lerResultado(texto) {
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
}

export default function ResultadoModuloScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const sessionId = parametro(params.sessionId);
  const [resultado, setResultado] = useState(() => lerResultado(parametro(params.resultado)));
  const [erro, setErro] = useState(null);

  // Sem o corpo (veio do módulo ou o app foi reaberto), busca o resultado salvo.
  const carregar = useCallback(async () => {
    setErro(null);
    try {
      setResultado(await getAssessmentResult(sessionId));
    } catch (error) {
      setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar o resultado.');
    }
  }, [sessionId]);

  useEffect(() => {
    if (!resultado && sessionId) carregar();
  }, [resultado, sessionId, carregar]);

  const irParaPlano = useCallback(() => router.dismissTo(ROTAS_PLANO.plano), [router]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      irParaPlano();
      return true;
    });
    return () => subscription.remove();
  }, [irParaPlano]);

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

  if (!resultado) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        {fundo}
        <EstadoTela
          erro={sessionId ? erro : 'Resultado não encontrado.'}
          onTentar={sessionId ? carregar : null}
          acaoExtra={{ texto: 'Voltar ao plano', onPress: irParaPlano }}
        />
      </View>
    );
  }

  const aprovado = resultado.passed;
  const corStatus = aprovado ? CORES.verde : CORES.coral;
  const humor = HUMOR_TUTI[resultado.tutorMood] ?? HUMOR_TUTI.CONCERNED;

  // Botão principal: fim do plano (D-15) > revisão a decidir > voltar ao plano.
  let botao = { titulo: 'Voltar ao plano', acao: irParaPlano };
  if (resultado.planOutcome === 'NEW_PLAN') {
    botao = {
      titulo: 'Ver meu próximo plano',
      acao: () => router.replace({ pathname: ROTAS_PLANO.gerando, params: { novoPlano: '1' } }),
    };
  } else if (resultado.next?.action === 'REVIEW_REVISION') {
    botao = { titulo: 'Ver plano atualizado', acao: () => router.replace(ROTAS_PLANO.revisao) };
  }

  let proximoPasso = null;
  if (resultado.planOutcome === 'ALL_MASTERED') {
    proximoPasso = 'Você dominou todos os assuntos do plano. Pode revisar qualquer tópico em modo prática.';
  } else if (resultado.planOutcome === 'NEW_PLAN') {
    proximoPasso = 'Plano concluído! O próximo já está sendo montado.';
  } else if (resultado.nextModule) {
    proximoPasso = `Liberado: módulo ${resultado.nextModule.number} · ${resultado.nextModule.title}`;
  }

  return (
    <View style={styles.container}>
      {fundo}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabeçalho */}
        <Text style={styles.headerTitle}>
          Resultado do módulo {resultado.moduleNumber}
          {resultado.attempt > 1 ? ` · tentativa ${resultado.attempt}` : ''}
        </Text>

        {/* Nota */}
        <View
          style={[
            styles.notaCard,
            {
              backgroundColor: aprovado ? 'rgba(87, 221, 169, 0.08)' : 'rgba(255, 138, 101, 0.08)',
              borderColor: aprovado ? 'rgba(87, 221, 169, 0.3)' : 'rgba(255, 138, 101, 0.3)',
            },
          ]}
        >
          <View style={styles.notaTopRow}>
            <View style={styles.notaValorRow}>
              <Text style={styles.notaValor}>{resultado.correctCount}</Text>
              <Text style={styles.notaTotal}>/ {resultado.totalCount}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: corStatus }]}>
              <Text style={styles.statusBadgeTexto}>{aprovado ? 'aprovado' : 'reprovado'}</Text>
            </View>
          </View>
          <Text style={styles.notaDescricao}>
            {aprovado ? 'Acima' : 'Abaixo'} do necessário para avançar ({resultado.requiredCorrect}/{resultado.totalCount})
          </Text>
          {proximoPasso ? <Text style={styles.notaDescricao}>{proximoPasso}</Text> : null}

          {aprovado && (
            <>
              <View style={[styles.confete, { top: 16, right: 62, width: 7, height: 7, backgroundColor: '#F0B95C' }]} />
              <View style={[styles.confete, { top: 12, right: 36, width: 5, height: 5, backgroundColor: '#9FA8FF' }]} />
              <View style={[styles.confete, { top: 30, right: 22, width: 6, height: 6, backgroundColor: '#4FD1E8' }]} />
            </>
          )}
        </View>

        {/* Acertos por assunto */}
        <Text style={styles.secaoLabel}>ACERTOS POR ASSUNTO</Text>
        <View style={styles.assuntosList}>
          {(resultado.subjects ?? []).map((assunto) => {
            const cor = assunto.mastered ? CORES.verde : CORES.coral;

            return (
              <View key={assunto.subjectId}>
                <View style={styles.assuntoHeader}>
                  <Text style={styles.assuntoNome}>{assunto.name}</Text>
                  <Text style={[styles.assuntoPlacar, { color: cor }]}>
                    {assunto.correct}/{assunto.total}
                  </Text>
                </View>
                <AnimatedProgressBar targetPercentage={assunto.percent} color={cor} height={6} />
              </View>
            );
          })}
        </View>

        {/* Recado do Tuti */}
        {resultado.tutorMessage ? (
          <View style={styles.recadoCard}>
            <View style={styles.recadoIcone}>
              <Ionicons name={humor.icone} size={22} color={humor.cor} />
            </View>
            <Text style={styles.recadoTexto}>{resultado.tutorMessage}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Botões fixos no rodapé */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <PrimaryButton title={botao.titulo} onPress={botao.acao} />
        {!resultado.planOutcome ? (
          <TouchableOpacity
            style={styles.secondaryButton}
            activeOpacity={0.8}
            onPress={() => voltarAoModulo(router, resultado.moduleId)}
          >
            <Text style={styles.secondaryButtonTexto}>Voltar ao módulo</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}
