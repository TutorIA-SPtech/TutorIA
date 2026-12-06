import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import AnimatedCircleProgress from '../../../components/AnimatedCircleProgress';
import AnimatedProgressBar from '../../../components/AnimatedProgressBar';
import { styles } from '../../../styles/tabs/home';
import { useLogout } from '../../../hooks/useLogout';
import { descreverContagem, getHome } from '../../../services/homeApi';
import { ApiError } from '../../../services/apiClient';
import { getTodayTrack } from '../../../services/planApi';
import { percentualDe, plural } from '../../../services/planLabels';
import { ROTAS_PLANO, seguirResume } from '../../../services/planNavigation';
import { getMastery } from '../../../services/progressApi';
import { montarAreas } from '../../../utils/dominio';
import { useMensagem } from '../../../components/CaixaMensagem';

const MOCK_API_RESPONSE = {
  revisao: { titulo: 'Revisar antes de esquecer', detalhe: 'Funções · há 9 dias' }
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { confirmarSaida } = useLogout();

  const { mostrarMensagem } = useMensagem();
  const [data] = useState(MOCK_API_RESPONSE);
  const [cabecalho, setCabecalho] = useState(null);
  const [trilha, setTrilha] = useState(null);
  const [areas, setAreas] = useState(null);
  const [trilhaErro, setTrilhaErro] = useState(null);
  const [abrindo, setAbrindo] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let montado = true;
      getHome()
        .then((home) => {
          if (montado) setCabecalho(home);
        })
        .catch(() => {
        });
      getMastery()
        .then((dominio) => {
          if (montado) setAreas(montarAreas(dominio));
        })
        .catch(() => {
        });
      getTodayTrack()
        .then((hoje) => {
          if (!montado) return;
          setTrilha(hoje);
          setTrilhaErro(null);
        })
        .catch((error) => {
          if (!montado) return;
          setTrilhaErro(error instanceof ApiError ? error.code ?? 'ERRO' : 'ERRO');
        });
      return () => {
        montado = false;
      };
    }, []),
  );

  const continuar = async () => {
    if (trilhaErro === 'PLAN_NOT_FOUND') {
      router.push(ROTAS_PLANO.diagnostico);
      return;
    }
    if (trilhaErro === 'PLAN_NOT_READY') {
      router.push(ROTAS_PLANO.gerando);
      return;
    }
    if (!trilha?.resume || abrindo) {
      router.navigate(ROTAS_PLANO.plano);
      return;
    }
    setAbrindo(true);
    try {
      await seguirResume(router, trilha.resume, trilha.module?.id);
    } catch (error) {
      mostrarMensagem({
        tipo: 'aviso',
        titulo: 'Não deu para abrir',
        mensagem: error instanceof ApiError ? error.message : 'Tente novamente em instantes.',
      });
    } finally {
      setAbrindo(false);
    }
  };

  const itensHoje = trilha?.items ?? [];
  const topicosHoje = itensHoje.filter((item) => item.type === 'TOPIC').length;
  const questoesHoje = itensHoje.reduce((total, item) => total + (item.questionCount ?? 0), 0);
  const temAvaliacao = itensHoje.some((item) => item.type === 'ASSESSMENT');
  const moduloHoje = trilha?.module;

  let tituloTrilha = moduloHoje?.title ?? 'Seu plano';
  let subTrilha = moduloHoje
    ? `Módulo ${moduloHoje.number} · ${moduloHoje.completedTopics} de ${moduloHoje.totalTopics} tópicos`
    : 'Nada pendente para hoje.';
  if (trilha && !trilha.isStudyDay) subTrilha = `${subTrilha}\nHoje não está na sua rotina, mas dá para estudar.`;
  if (trilhaErro === 'PLAN_NOT_FOUND') {
    tituloTrilha = 'Monte seu plano';
    subTrilha = 'Faça o diagnóstico para o Tuti montar sua trilha.';
  } else if (trilhaErro === 'PLAN_NOT_READY') {
    tituloTrilha = 'Seu plano está quase pronto';
    subTrilha = 'O Tuti está montando sua trilha.';
  } else if (trilhaErro) {
    subTrilha = 'Não foi possível carregar a trilha agora.';
  }

  const usuario = cabecalho?.user;
  const prova = cabecalho?.exam;
  const sequencia = cabecalho?.streak;

  return (
    <View style={styles.container}>
      <DotGridBackground />
      <LinearGradient colors={['rgba(28, 16, 80, 0.4)', 'transparent']} start={{ x: 1, y: 0 }} end={{ x: 0.2, y: 0.6 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <LinearGradient colors={['rgba(73, 23, 23, 0.5)', 'transparent']} start={{ x: 0, y: 1 }} end={{ x: 0.8, y: 0.4 }} style={StyleSheet.absoluteFill} pointerEvents="none" />

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16, paddingBottom: 24 }]} showsVerticalScrollIndicator={false} bounces={false}>

        <View style={styles.header}>
          <LinearGradient colors={['#C4B4FF', '#929CFE']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatar}>
            <Text style={styles.avatarText}>{usuario?.initials ?? ''}</Text>
          </LinearGradient>
          <View style={styles.headerTextWrap}>
            <Text style={styles.greeting}>{usuario?.firstName ? `Olá, ${usuario.firstName}` : 'Olá!'}</Text>
            {prova ? (
              <Text style={styles.greetingSub}>{prova.label} · {descreverContagem(prova)}</Text>
            ) : null}
          </View>
          <View
            style={styles.streakPill}
            accessibilityLabel={`Sequência de ${sequencia?.current ?? 0} dias`}
          >
            <Ionicons name="flame" size={14} color={sequencia?.studiedToday ? '#F0B95C' : '#8A91A6'} />
            <Text style={styles.streakText}>{sequencia?.current ?? 0}</Text>
          </View>
          <TouchableOpacity
            onPress={confirmarSaida}
            style={styles.sairBotao}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta"
          >
            <Ionicons name="log-out-outline" size={18} color="#8A91A6" />
          </TouchableOpacity>
        </View>

        <View style={styles.trilhaCard}>
          <View style={styles.trilhaHeader}>
            <Text style={styles.trilhaLabel}>TRILHA DE HOJE</Text>
            {trilha ? <Text style={styles.trilhaTempo}>{trilha.plannedMinutes} MIN</Text> : null}
          </View>
          <View style={styles.trilhaBody}>
            <View style={styles.trilhaTextWrap}>
              <Text style={styles.trilhaTitulo}>{tituloTrilha}</Text>
              <Text style={styles.trilhaSub}>{subTrilha}</Text>
            </View>
            {moduloHoje ? (
              <AnimatedCircleProgress
                score={percentualDe(moduloHoje.completedTopics, moduloHoje.totalTopics)}
                size={72}
                strokeWidth={7}
                fontSize={15}
              />
            ) : null}
          </View>
          {trilha && itensHoje.length > 0 ? (
            <View style={styles.chipsRow}>
              {topicosHoje > 0 ? (
                <View style={styles.chip}><Text style={styles.chipText}>{plural(topicosHoje, 'tópico')}</Text></View>
              ) : null}
              {temAvaliacao ? (
                <View style={styles.chip}><Text style={styles.chipText}>avaliação</Text></View>
              ) : null}
              <View style={styles.chip}><Text style={styles.chipText}>{plural(questoesHoje, 'questão', 'questões')}</Text></View>
            </View>
          ) : null}
          <PrimaryButton
            title={trilhaErro === 'PLAN_NOT_FOUND' ? 'Fazer o diagnóstico' : 'Continuar'}
            loading={abrindo}
            onPress={continuar}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionLabel}>SEU DOMÍNIO</Text>
          <TouchableOpacity onPress={() => router.navigate('/(private)/(tabs)/progresso')}><Text style={styles.sectionLink}>ver tudo</Text></TouchableOpacity>
        </View>
        <View style={styles.areasList}>
          {areas?.length === 0 ? (
            <Text style={styles.areaName}>Responda o diagnóstico para ver seu domínio em cada área.</Text>
          ) : null}
          {(areas ?? []).map((item) => (
            <View key={item.nome} style={styles.areaItem}>
              <View style={styles.areaHeader}>
                <Text style={styles.areaName}>{item.nome}</Text>
                <Text style={[styles.areaScore, { color: item.cor }]}>{item.pct}%</Text>
              </View>
              <AnimatedProgressBar targetPercentage={item.pct} color={item.cor} />
            </View>
          ))}
        </View>

        <TouchableOpacity style={styles.revisaoCard} activeOpacity={0.8}>
          <View style={styles.revisaoIconWrapper}><Ionicons name="time-outline" size={20} color="#FF8A65" /></View>
          <View style={styles.revisaoTextWrap}>
            <Text style={styles.revisaoTitulo}>{data.revisao.titulo}</Text>
            <Text style={styles.revisaoDetalhe}>{data.revisao.detalhe}</Text>
          </View>
          <Ionicons name="arrow-forward" size={20} color="#FF8A65" />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}