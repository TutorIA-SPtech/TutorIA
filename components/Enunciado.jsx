import { StyleSheet, Text, View } from 'react-native';

export default function Enunciado({ texto, style }) {
  const paragrafos = (texto ?? '')
    .split(/\n\s*\n/)
    .map((paragrafo) => paragrafo.trim())
    .filter(Boolean);
  if (paragrafos.length === 0) return null;

  const comando = paragrafos[paragrafos.length - 1];
  const apoio = paragrafos.slice(0, -1);

  return (
    <View style={[estilos.container, style]}>
      {apoio.map((paragrafo, indice) => (
        <Text key={indice} style={estilos.apoio}>
          {paragrafo}
        </Text>
      ))}
      <Text style={estilos.comando}>{comando}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  container: {
    gap: 12,
  },
  apoio: {
    color: '#C9CEDB',
    fontSize: 14,
    lineHeight: 21,
  },
  comando: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
});
