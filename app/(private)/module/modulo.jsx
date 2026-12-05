import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import EstadoTela from '../../../components/EstadoTela';
import { useMensagem } from '../../../components/CaixaMensagem';
import { styles } from '../../../styles/module/modulo';
import { ApiError } from '../../../services/apiClient';
import { getModule, getPlan } from '../../../services/planApi';
import { detalheDaAvaliacao, detalheDoTopico, plural } from '../../../services/planLabels';
import {
  abrirAvaliacao,
  abrirResultado,
  abrirTopico,
  parametro,
  ROTAS_PLANO,
  seguirResume,
  tratarErroDeEntrada,
} from '../../../services/planNavigation';

// Contrato: GET /modules/{id} (seção 3.3 da especificação no back).

const ROTULO_RESUME = {
  CONTINUE_TOPIC: 'Continuar de onde parei',
  START_TOPIC: 'Começar o próximo tópico',
  START_ASSESSMENT: 'Fazer a avaliação do módulo',
  RESUME_ASSESSMENT: 'Continuar a avaliação',
  REVIEW_REVISION: 'Ver o ajuste do plano',
};

const IconeTopico = ({ topico }) => {
  if (topico.status === 'COMPLETED') {
    return (
      <View style={[styles.icone, styles.iconeConcluido]}>
        <Ionicons name="checkmark" size={18} color="#0A0D14" />
      </View>
    );
  }

  if (topico.status === 'CURRENT') {
    return (
      <View style={[styles.icone, styles.iconeAtual]}>
        <Ionicons name="play" size={16} color="#0A0D14" style={{ marginLeft: 2 }} />
      </View>
    );
  }

  if (topico.status === 'LOCKED') {
    return (
      <View style={[styles.icone, styles.iconePendente]}>
        <Ionicons name="lock-closed-outline" size={14} color="#5C668A" />
      </View>
    );
  }

  return (
    <View style={[styles.icone, styles.iconePendente]}>
      <Text style={styles.iconeNumero}>{topico.number}</Text>
    </View>
  );
};

const TopicoItem = ({ topico, onPress }) => {
  const atual = topico.status === 'CURRENT';
  const mostrarDetalhe = atual || topico.kind === 'REINFORCEMENT';

  return (
    <TouchableOpacity
      style={[
        styles.topicoCard,
        topico.status === 'COMPLETED' && styles.topicoConcluido,
        atual && styles.topicoAtual,
      ]}
      activeOpacity={0.8}
      onPress={() => onPress(topico)}
    >
      <View style={styles.topicoLinha}>
        <IconeTopico topico={topico} />
        <View style={styles.topicoTextWrap}>
          <Text style={[styles.topicoTitulo, atual && styles.topicoTituloAtual]}>{topico.title}</Text>
        </View>
        <Text style={[styles.topicoDuracao, atual && styles.topicoDuracaoAtual]}>{topico.estimatedMinutes} min</Text>
      </View>

      {mostrarDetalhe && <Text style={styles.topicoDetalhe}>{detalheDoTopico(topico)}</Text>}
    </TouchableOpacity>
  );
};

// A avaliação é desenhada pelo front como último item da lista, a partir do bloco `assessment`.
const AvaliacaoItem = ({ avaliacao, onPress }) => (
  <TouchableOpacity
    style={[styles.topicoCard, styles.topicoAvaliacao, avaliacao.status === 'LOCKED' && styles.topicoConcluido]}
    activeOpacity={0.8}
    onPress={onPress}
  >
    <View style={styles.topicoLinha}>
      <View style={styles.icone}>
        <Ionicons name={avaliacao.status === 'PASSED' ? 'star' : 'star-outline'} size={22} color="#FF8A65" />
      </View>
      <View style={styles.topicoTextWrap}>
        <Text style={styles.topicoTitulo}>Avaliação do módulo</Text>
      </View>
      <Text style={[styles.topicoDuracao, styles.topicoDuracaoAvaliacao]}>{avaliacao.questionCount} q</Text>
    </View>
    <Text style={styles.topicoDetalhe}>{detalheDaAvaliacao(avaliacao)}</Text>
  </TouchableOpacity>
);

export default function ModuloScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mostrarMensagem } = useMensagem();
  const moduleIdParam = parametro(useLocalSearchParams().moduleId);

  const [modulo, setModulo] = useState(null);
  const [erro, setErro] = useState(null);
  const [abrindo, setAbrindo] = useState(false);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      // Sem id (atalho antigo), abre o módulo atual do plano.
      let id = moduleIdParam;
      if (!id) {
        const plano = await getPlan();
        id = plano.currentModuleId;
      }
      if (!id) {
        setErro('Nenhum módulo em andamento no momento.');
        return;
      }
      setModulo(await getModule(id));
    } catch (error) {
      if (tratarErroDeEntrada(router, error)) return;
      setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar o módulo.');
    }
  }, [moduleIdParam, router]);

  // Recarrega ao voltar da questão ou do resultado: o progresso muda lá.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const executar = async (acao) => {
    if (abrindo) return;
    setAbrindo(true);
    try {
      await acao();
    } catch (error) {
      await mostrarMensagem({
        tipo: 'aviso',
        titulo: 'Não deu para abrir',
        mensagem: error instanceof ApiError ? error.message : 'Tente novamente em instantes.',
      });
      carregar();
    } finally {
      setAbrindo(false);
    }
  };

  const tocarTopico = (topico) => {
    if (modulo.status === 'NEXT' || modulo.status === 'LOCKED') {
      mostrarMensagem({ tipo: 'info', titulo: 'Módulo bloqueado', mensagem: 'Conclua o módulo anterior primeiro.' });
      return;
    }
    if (topico.status === 'PENDING' || topico.status === 'LOCKED') {
      mostrarMensagem({ tipo: 'info', titulo: 'Ainda não', mensagem: 'Siga a ordem dos tópicos.' });
      return;
    }
    // CURRENT estuda; COMPLETED abre em modo prática (PE-33).
    executar(() => abrirTopico(router, topico.id));
  };

  const tocarAvaliacao = () => {
    const avaliacao = modulo.assessment;
    switch (avaliacao.status) {
      case 'AVAILABLE':
      case 'IN_PROGRESS':
        executar(() => abrirAvaliacao(router, modulo.id));
        return;
      case 'PASSED':
      case 'FAILED':
        if (avaliacao.lastResult?.sessionId) {
          abrirResultado(router, avaliacao.lastResult.sessionId);
        } else if (avaliacao.status === 'FAILED') {
          router.push(ROTAS_PLANO.revisao);
        }
        return;
      default:
        mostrarMensagem({ tipo: 'info', titulo: 'Avaliação bloqueada', mensagem: 'Conclua os tópicos para liberar a avaliação.' });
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

  const voltar = () => (router.canGoBack() ? router.back() : router.replace(ROTAS_PLANO.plano));

  if (!modulo) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        {fundo}
        <View style={[styles.header, { paddingHorizontal: 24 }]}>
          <TouchableOpacity style={styles.backButton} onPress={voltar}>
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <EstadoTela erro={erro} onTentar={carregar} />
      </View>
    );
  }

  const resume = modulo.resume;
  const rotuloResume = ROTULO_RESUME[resume?.action];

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
          <TouchableOpacity style={styles.backButton} onPress={voltar}>
            <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Módulo {modulo.number}</Text>
        </View>

        <Text style={styles.title}>{modulo.title}</Text>
        {modulo.description ? <Text style={styles.subtitle}>{modulo.description}</Text> : null}

        <View style={styles.chipsRow}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{plural(modulo.totalTopics, 'tópico')}</Text>
          </View>
          <View style={styles.chip}>
            <Text style={styles.chipText}>
              {modulo.status === 'COMPLETED' ? 'concluído' : `${modulo.remainingMinutes} min restantes`}
            </Text>
          </View>
        </View>

        {/* Tópicos + avaliação */}
        <View style={styles.topicosList}>
          {modulo.topics.map((topico) => (
            <TopicoItem key={topico.id} topico={topico} onPress={tocarTopico} />
          ))}
          <AvaliacaoItem avaliacao={modulo.assessment} onPress={tocarAvaliacao} />
        </View>
      </ScrollView>

      {/* Botão fixo no rodapé: a próxima ação vem pronta do back (C5). */}
      {rotuloResume ? (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <PrimaryButton
            title={rotuloResume}
            loading={abrindo}
            onPress={() => executar(() => seguirResume(router, resume, modulo.id))}
          />
        </View>
      ) : null}
    </View>
  );
}
