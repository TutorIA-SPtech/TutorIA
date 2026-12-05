import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import DotGridBackground from '../../../components/DotGridBackground';
import AnimatedProgressBar from '../../../components/AnimatedProgressBar';
import EstadoTela from '../../../components/EstadoTela';
import { styles } from '../../../styles/tabs/plano';
import { ApiError } from '../../../services/apiClient';
import { getPlan } from '../../../services/planApi';
import { COR_LINHA_MODULO, detalheDoModulo, percentualDe, textoDaPrevisao } from '../../../services/planLabels';
import { abrirModulo, ROTAS_PLANO, tratarErroDeEntrada } from '../../../services/planNavigation';

// Contrato: GET /user/plan (seção 3.2 da especificação no back).

const NoModulo = ({ modulo }) => {
  if (modulo.status === 'COMPLETED') {
    return (
      <View style={[styles.node, styles.nodeConcluido]}>
        <Ionicons name="checkmark" size={16} color="#0A0D14" />
      </View>
    );
  }

  if (modulo.status === 'IN_PROGRESS') {
    return (
      <View style={[styles.node, styles.nodeAndamento]}>
        <Text style={styles.nodeNumeroDark}>{modulo.number}</Text>
      </View>
    );
  }

  if (modulo.status === 'NEXT') {
    return (
      <View style={[styles.node, styles.nodeProximo]}>
        <Text style={styles.nodeNumeroLight}>{modulo.number}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.node, styles.nodeBloqueado]}>
      <Ionicons name="lock-closed-outline" size={12} color="#5C668A" />
    </View>
  );
};

const ModuloItem = ({ modulo, ultimo }) => {
  const router = useRouter();
  const ativo = modulo.status === 'IN_PROGRESS';
  const titulo = `Módulo ${modulo.number} · ${modulo.title}`;
  const detalhe = detalheDoModulo(modulo);
  // O aluno pode abrir qualquer módulo para ver os tópicos; só estuda no que está em andamento (PE-23).
  const abrir = () => abrirModulo(router, modulo.id);

  return (
    <View style={styles.moduloRow}>
      <View style={[styles.nodeColumn, ativo && styles.nodeColumnActive]}>
        <NoModulo modulo={modulo} />
        {!ultimo && <View style={[styles.linha, { backgroundColor: COR_LINHA_MODULO[modulo.status] }]} />}
      </View>

      <View
        style={[
          styles.moduloContent,
          ultimo && styles.moduloContentUltimo,
          modulo.status === 'COMPLETED' && styles.moduloConcluido,
          modulo.status === 'LOCKED' && styles.moduloBloqueado,
        ]}
      >
        {ativo ? (
          <TouchableOpacity style={styles.moduloAtivoCard} activeOpacity={0.8} onPress={abrir}>
            <Text style={styles.moduloTitulo}>{titulo}</Text>
            <Text style={styles.moduloDetalhe}>{detalhe}</Text>
            <View style={styles.moduloAtivoBarra}>
              <AnimatedProgressBar
                targetPercentage={percentualDe(modulo.completedTopics, modulo.totalTopics)}
                height={6}
              />
            </View>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity activeOpacity={0.7} onPress={abrir} accessibilityRole="button">
            <Text style={styles.moduloTitulo}>{titulo}</Text>
            <Text style={styles.moduloDetalhe}>{detalhe}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

export default function PlanoScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [plano, setPlano] = useState(null);
  const [erro, setErro] = useState(null);
  const [semPlano, setSemPlano] = useState(false);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const resposta = await getPlan();
      setPlano(resposta);
      setSemPlano(false);
    } catch (error) {
      if (tratarErroDeEntrada(router, error)) return;
      if (error instanceof ApiError && error.code === 'PLAN_NOT_FOUND') {
        setSemPlano(true);
        setErro(error.message);
        return;
      }
      setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar seu plano.');
    }
  }, [router]);

  // Recarrega ao focar: tópicos, avaliação e revisões mudam o plano em outras telas.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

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

  if (!plano) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        {fundo}
        <EstadoTela
          erro={erro}
          onTentar={semPlano ? () => router.push(ROTAS_PLANO.diagnostico) : carregar}
          textoTentar={semPlano ? 'Fazer o diagnóstico' : 'Tentar novamente'}
        />
      </View>
    );
  }

  const modulos = plano.modules ?? [];

  return (
    <View style={styles.container}>
      {fundo}

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16, paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Cabeçalho */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>{plano.title}</Text>
          <TouchableOpacity
            style={styles.editButton}
            activeOpacity={0.8}
            onPress={() => console.log('Editar plano')}
          >
            <Text style={styles.editButtonText}>editar</Text>
          </TouchableOpacity>
        </View>

        {/* Ajuste do plano esperando resposta (PE-52). Desenho provisório: G-28. */}
        {plano.pendingRevision ? (
          <TouchableOpacity
            style={styles.revisaoAviso}
            activeOpacity={0.8}
            onPress={() => router.push(ROTAS_PLANO.revisao)}
            accessibilityRole="button"
          >
            <View style={styles.revisaoAvisoIcone}>
              <Ionicons name="git-compare-outline" size={18} color="#F0B95C" />
            </View>
            <View style={styles.revisaoAvisoTexto}>
              <Text style={styles.revisaoAvisoTitulo}>O Tuti sugeriu um ajuste no plano</Text>
              <Text style={styles.revisaoAvisoSub}>Veja o que muda antes de continuar.</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color="#F0B95C" />
          </TouchableOpacity>
        ) : null}

        {/* Progresso geral */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>PROGRESSO GERAL</Text>
            <Text style={styles.progressValue}>{Math.round(plano.progress?.percent ?? 0)}%</Text>
          </View>
          <AnimatedProgressBar targetPercentage={plano.progress?.percent ?? 0} height={6} />
          <Text style={styles.progressText}>{textoDaPrevisao(plano)}</Text>
        </View>

        {/* Módulos */}
        <View>
          {modulos.map((modulo, index) => (
            <ModuloItem key={modulo.id} modulo={modulo} ultimo={index === modulos.length - 1} />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
