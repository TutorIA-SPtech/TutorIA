import { StyleSheet } from 'react-native';
import { styles as base } from './resposta';

export const styles = StyleSheet.create({
  ...base,

  secaoDestaqueErro: {
    color: '#FF8A65',
    fontWeight: 'bold',
  },

  corretaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  corretaLetra: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#57DDA9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  corretaLetraTexto: {
    color: '#0A0D14',
    fontSize: 14,
    fontWeight: 'bold',
  },
  corretaTitulo: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    paddingTop: 3,
  },

  mapaValorErro: {
    color: '#FF8A65',
    fontSize: 13,
    fontWeight: 'bold',
  },
  conteudoTexto: {
    color: '#E0E3EB',
    fontSize: 13.5,
    lineHeight: 20,
    marginBottom: 18,
  },
});