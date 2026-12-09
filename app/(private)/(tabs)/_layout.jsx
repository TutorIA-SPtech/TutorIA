import { Tabs } from 'expo-router';
import { TabBar } from '../../../components/TutoriaUI';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      backBehavior="history"
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        lazy: false,
        sceneStyle: { backgroundColor: '#0A0D14' },
      }}
    >
      <Tabs.Screen name="inicio" />
      <Tabs.Screen name="plano" />
      <Tabs.Screen name="ia" />
      <Tabs.Screen name="progresso" />
      <Tabs.Screen name="perfil" />
      {/*
        Telas internas das abas. Não usar `href: null`: no expo-router 58 isso vira `hidden: true`
        e o navegador redireciona para a aba inicial quando a tela ganha foco. Quem decide os
        botões visíveis é a TabBar customizada (lista ABAS em components/TutoriaUI.jsx).
      */}
      <Tabs.Screen name="limite" />
      <Tabs.Screen name="perfil-dados" />
      <Tabs.Screen name="privacidade" />
      <Tabs.Screen name="chances" />
    </Tabs>
  );
}
