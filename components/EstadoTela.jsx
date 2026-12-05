import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// Carregando ou erro de uma tela que depende do back. Com `erro`, mostra a mensagem e, se houver, as ações.
export default function EstadoTela({ erro = null, onTentar, textoTentar = 'Tentar novamente', acaoExtra = null }) {
  if (!erro) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color="#9FA8FF" size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.mensagem}>{erro}</Text>
      {onTentar ? (
        <TouchableOpacity onPress={onTentar} accessibilityRole="button" style={styles.botao}>
          <Text style={styles.acao}>{textoTentar}</Text>
        </TouchableOpacity>
      ) : null}
      {acaoExtra ? (
        <TouchableOpacity onPress={acaoExtra.onPress} accessibilityRole="button" style={styles.botao}>
          <Text style={styles.acaoSecundaria}>{acaoExtra.texto}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 240,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    gap: 12,
  },
  mensagem: {
    color: '#C9CEDC',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  botao: { paddingVertical: 6 },
  acao: {
    color: '#9FA8FF',
    fontSize: 15,
    fontWeight: 'bold',
  },
  acaoSecundaria: {
    color: '#8A91A6',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
