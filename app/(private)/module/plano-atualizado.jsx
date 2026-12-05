import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { View, Text, Image, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import PrimaryButton from '../../../components/Button';
import DotGridBackground from '../../../components/DotGridBackground';
import AnimatedProgressBar from '../../../components/AnimatedProgressBar';
import EstadoTela from '../../../components/EstadoTela';
import { useMensagem } from '../../../components/CaixaMensagem';
import { styles } from '../../../styles/module/plano-atualizado';
import { ApiError } from '../../../services/apiClient';
import { acceptRevision, getPendingRevision, rejectRevision } from '../../../services/planApi';
import { formatarData, plural, TIPOS_REVISAO } from '../../../services/planLabels';
import { ROTAS_PLANO } from '../../../services/planNavigation';

// Contratos: GET /user/plan/pending-revision (3.9), POST /revisions/{id}/accept e /reject (3.10).
// Nada muda no plano sem o aluno aceitar (PE-53).

function detalheDoItem(item) {
  const partes = [];
  if (item.justification) partes.push(item.justification);
  if (item.action === 'POSTPONED' && item.newStartDate) {
    partes.push(
      item.previousStartDate
        ? `${formatarData(item.previousStartDate)} → ${formatarData(item.newStartDate)}`
        : `começa em ${formatarData(item.newStartDate)}`,
    );
  }
  if (item.minutesDelta) partes.push(`${item.minutesDelta > 0 ? '+' : ''}${item.minutesDelta} min`);
  return partes.join(' · ');
}

function textoDoImpacto(impacto) {
  const depois = impacto?.after;
  if (!depois?.expectedCompletionDate) return 'Defina seus dias de estudo para ver a nova previsão.';
  const prazo = depois.withinExamDate ? 'dentro' : 'fora';
  let texto = `Conclusão prevista ${formatarData(depois.expectedCompletionDate)} · ${prazo} da data da prova.`;
  if (impacto.impactDays > 0) texto += ` ${plural(impacto.impactDays, 'dia')} a mais.`;
  if (impacto.impactDays < 0) texto += ` ${plural(-impacto.impactDays, 'dia')} a menos.`;
  return texto;
}

const CardMudanca = ({ mudanca }) => {
  const tipo = TIPOS_REVISAO[mudanca.action] ?? TIPOS_REVISAO.ADDED;
  const detalhe = detalheDoItem(mudanca);

  return (
    <View style={[styles.mudancaCard, { backgroundColor: tipo.fundo, borderColor: tipo.borda }]}>
      <View style={styles.mudancaHeader}>
        <View style={[styles.mudancaBadge, { backgroundColor: tipo.badge }]}>
          <Ionicons name={tipo.icone} size={16} color={tipo.cor} />
        </View>
        <Text style={[styles.mudancaTag, { color: tipo.cor }]}>{tipo.rotulo}</Text>
      </View>
      <Text style={styles.mudancaTitulo}>{mudanca.title}</Text>
      {detalhe ? <Text style={styles.mudancaSub}>{detalhe}</Text> : null}
    </View>
  );
};

export default function PlanoAtualizadoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mostrarMensagem } = useMensagem();
  const [revisao, setRevisao] = useState(null);
  const [erro, setErro] = useState(null);
  const [decidindo, setDecidindo] = useState(null); // 'aceitar' | 'recusar'

  const irParaPlano = useCallback(() => router.dismissTo(ROTAS_PLANO.plano), [router]);

  const carregar = useCallback(async () => {
    setErro(null);
    try {
      const pendente = await getPendingRevision();
      if (!pendente) {
        // 204: nada a decidir (já respondida em outro lugar).
        irParaPlano();
        return;
      }
      setRevisao(pendente);
    } catch (error) {
      setErro(error instanceof ApiError ? error.message : 'Não foi possível carregar o ajuste do plano.');
    }
  }, [irParaPlano]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const decidir = async (acao) => {
    if (decidindo) return;
    setDecidindo(acao);
    try {
      // Aceitar devolve o plano novo; a aba Plano recarrega ao ganhar foco.
      if (acao === 'aceitar') await acceptRevision(revisao.id);
      else await rejectRevision(revisao.id);
      irParaPlano();
    } catch (error) {
      if (error instanceof ApiError && error.code === 'REVISION_STALE') {
        await mostrarMensagem({ tipo: 'aviso', titulo: 'Seu plano mudou', mensagem: error.message });
        setRevisao(null);
        carregar();
        return;
      }
      if (error instanceof ApiError && error.code === 'REVISION_ALREADY_DECIDED') {
        irParaPlano();
        return;
      }
      mostrarMensagem({
        tipo: 'erro',
        titulo: 'Não deu certo',
        mensagem: error instanceof ApiError ? error.message : 'Tente novamente.',
      });
    } finally {
      setDecidindo(null);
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

  if (!revisao) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 16 }]}>
        {fundo}
        <EstadoTela erro={erro} onTentar={carregar} acaoExtra={{ texto: 'Voltar ao plano', onPress: irParaPlano }} />
      </View>
    );
  }

  const impacto = revisao.impact;
  const percentual = Math.round(impacto?.after?.progressPercent ?? 0);

  return (
    <View style={styles.container}>
      {fundo}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Cabeçalho */}
        <Text style={styles.headerTitle}>Plano atualizado</Text>

        <View style={styles.heroRow}>
          <Image source={require('../../../assets/tuti.png')} style={styles.mascote} resizeMode="contain" />
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroTitulo}>{revisao.title}</Text>
            <Text style={styles.heroSub}>{revisao.subtitle}</Text>
            {revisao.reason ? <Text style={styles.heroSub}>{revisao.reason}</Text> : null}
          </View>
        </View>

        {/* Recado do Tuti (texto padrão; a IA pode reescrever depois, fase 7 do back) */}
        {revisao.tutorMessage ? <Text style={[styles.heroSub, { marginBottom: 16 }]}>{revisao.tutorMessage}</Text> : null}

        {/* Mudanças */}
        <View style={styles.mudancasList}>
          {(revisao.items ?? []).map((mudanca) => (
            <CardMudanca key={mudanca.id} mudanca={mudanca} />
          ))}
        </View>

        {/* Impacto no prazo */}
        <View style={styles.impactoCard}>
          <View style={styles.impactoHeader}>
            <Text style={styles.impactoLabel}>IMPACTO NO PRAZO</Text>
            <Text style={styles.impactoValor}>{percentual}%</Text>
          </View>
          <AnimatedProgressBar targetPercentage={percentual} color="#9FA8FF" height={6} />
          <Text style={styles.impactoNota}>{textoDoImpacto(impacto)}</Text>
        </View>
      </ScrollView>

      {/* Botões fixos no rodapé */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <PrimaryButton
          title="Aceitar mudanças"
          loading={decidindo === 'aceitar'}
          disabled={!!decidindo}
          onPress={() => decidir('aceitar')}
        />
        <TouchableOpacity
          style={styles.secondaryButton}
          activeOpacity={0.8}
          disabled={!!decidindo}
          onPress={() => decidir('recusar')}
        >
          <Text style={styles.secondaryButtonTexto}>Manter meu plano atual</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
