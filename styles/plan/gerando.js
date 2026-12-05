import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0D14',
    paddingHorizontal: 24,
  },
  conteudo: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mascote: {
    width: 120,
    height: 120,
    marginBottom: 24,
  },
  titulo: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  texto: {
    color: '#8A91A6',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 12,
  },
  carregando: {
    marginTop: 32,
  },
  rodape: {
    gap: 12,
  },
  secundario: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  secundarioTexto: {
    color: '#8A91A6',
    fontSize: 14,
    fontWeight: 'bold',
  },
});
