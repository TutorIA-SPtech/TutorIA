import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import { styles } from '../../../styles/plan/gerando';
import { ApiError } from '../../../services/apiClient';
import { getPlanStatus, startPlanGeneration } from '../../../services/planApi';
import { FALHA_GERACAO } from '../../../services/planLabels';
import { parametro, ROTAS_PLANO } from '../../../services/planNavigation';

// Espera pós-diagnóstico (PE-12): consulta GET /user/plan/status a cada 2 s por até 60 s.
// Com `novoPlano=1` (vindo do último módulo, D-15), espera um plano ACTIVE em vez do antigo COMPLETED.
const INTERVALO_MS = 2000;
const LIMITE_MS = 60000;
// Logo após concluir o diagnóstico o back ainda responde NONE por um instante (a geração é assíncrona).
const TOLERANCIA_NONE_MS = 10000;

export default function GerandoPlanoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const novoPlano = parametro(useLocalSearchParams().novoPlano) === '1';

  // aguardando | falhou | sem-diagnostico | demorou | erro
  const [fase, setFase] = useState('aguardando');
  const [mensagem, setMensagem] = useState('');
  const [tentando, setTentando] = useState(false);
  const timer = useRef(null);
  const inicio = useRef(Date.now());
  const montado = useRef(true);

  const parar = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const consultar = useCallback(async () => {
    try {
      const status = await getPlanStatus();
      if (!montado.current) return;
      if (status.status === 'ACTIVE' || (status.status === 'COMPLETED' && !novoPlano)) {
        router.replace(ROTAS_PLANO.plano);
        return;
      }
      if (status.status === 'FAILED') {
        setFase('falhou');
        setMensagem(FALHA_GERACAO[status.failureCode] ?? FALHA_GERACAO.INTERNAL_ERROR);
        return;
      }
      if (status.status === 'NONE' && Date.now() - inicio.current >= TOLERANCIA_NONE_MS) {
        setFase('sem-diagnostico');
        setMensagem('Ainda não recebemos seu diagnóstico. Conclua o diagnóstico para o Tuti montar seu plano.');
        return;
      }
      // GENERATING (ou o plano antigo COMPLETED enquanto o novo nasce).
      if (Date.now() - inicio.current >= LIMITE_MS) {
        setFase('demorou');
        setMensagem('Está demorando mais que o normal. Você pode esperar mais um pouco ou voltar depois.');
        return;
      }
      timer.current = setTimeout(consultar, INTERVALO_MS);
    } catch (error) {
      if (!montado.current) return;
      setFase('erro');
      setMensagem(error instanceof ApiError ? error.message : 'Não foi possível consultar seu plano.');
    }
  }, [novoPlano, router]);

  useEffect(() => {
    montado.current = true;
    consultar();
    return () => {
      montado.current = false;
      parar();
    };
  }, [consultar]);

  const esperarDeNovo = () => {
    parar();
    inicio.current = Date.now();
    setFase('aguardando');
    consultar();
  };

  const tentarDeNovo = async () => {
    setTentando(true);
    try {
      await startPlanGeneration();
      esperarDeNovo();
    } catch (error) {
      setFase('erro');
      setMensagem(error instanceof ApiError ? error.message : 'Não foi possível pedir o plano de novo.');
    } finally {
      setTentando(false);
    }
  };

  const aguardando = fase === 'aguardando';

  return (
    <View style={[styles.container, { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 24) }]}>
      <DotGridBackground />
      <LinearGradient
        colors={['rgba(28, 16, 80, 0.4)', 'transparent']}
        start={{ x: 1, y: 0 }}
        end={{ x: 0.2, y: 0.6 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      <View style={styles.conteudo}>
        <Image source={require('../../../assets/tuti.png')} style={styles.mascote} resizeMode="contain" />
        <Text style={styles.titulo}>
          {aguardando ? (novoPlano ? 'Montando seu próximo plano' : 'Montando seu plano') : 'Seu plano ainda não está pronto'}
        </Text>
        <Text style={styles.texto}>
          {aguardando
            ? 'O Tuti está organizando módulos e tópicos a partir do seu diagnóstico. Leva só alguns segundos.'
            : mensagem}
        </Text>
        {aguardando ? <ActivityIndicator color="#9FA8FF" size="large" style={styles.carregando} /> : null}
      </View>

      {!aguardando ? (
        <View style={styles.rodape}>
          {fase === 'falhou' ? (
            <PrimaryButton title="Tentar de novo" loading={tentando} onPress={tentarDeNovo} />
          ) : null}
          {fase === 'sem-diagnostico' ? (
            <PrimaryButton title="Fazer o diagnóstico" onPress={() => router.replace(ROTAS_PLANO.diagnostico)} />
          ) : null}
          {fase === 'demorou' || fase === 'erro' ? (
            <PrimaryButton title="Verificar de novo" onPress={esperarDeNovo} />
          ) : null}
          <TouchableOpacity
            style={styles.secundario}
            onPress={() => router.replace('/(private)/(tabs)/inicio')}
            accessibilityRole="button"
          >
            <Text style={styles.secundarioTexto}>Voltar para o início</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
