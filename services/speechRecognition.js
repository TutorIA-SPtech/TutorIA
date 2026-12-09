// Carrega o reconhecimento de voz só quando o módulo nativo existe.
// No Expo Go o módulo "ExpoSpeechRecognition" não vem embutido e o import
// direto quebra a tela inteira; aqui ele vira opcional e o microfone é
// desativado nesse caso. No build nativo (dev client / EAS) tudo funciona igual.
let modulo = null;
let hookDeEvento = null;

try {
  // eslint-disable-next-line global-require
  const speech = require('expo-speech-recognition');
  modulo = speech.ExpoSpeechRecognitionModule ?? null;
  hookDeEvento = speech.useSpeechRecognitionEvent ?? null;
} catch {
  modulo = null;
  hookDeEvento = null;
}

export const VOZ_DISPONIVEL = Boolean(modulo && hookDeEvento);

export const ExpoSpeechRecognitionModule = VOZ_DISPONIVEL ? modulo : null;

// Sem o módulo, o hook não faz nada. A escolha é fixa no carregamento do
// arquivo, então a ordem dos hooks não muda entre renderizações.
export const useSpeechRecognitionEvent = VOZ_DISPONIVEL ? hookDeEvento : () => {};
