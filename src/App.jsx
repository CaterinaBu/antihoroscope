import {
  View,
  Panel,
  PanelHeader,
  PanelHeaderButton,
  PanelHeaderContext,
  Button,
  Div,
  AdaptivityProvider,
  AppRoot,
  Group,
  Cell
} from "@vkontakte/vkui";
import { Icon28Menu } from "@vkontakte/icons";
import { useState, useEffect } from "react";
import bridge from "@vkontakte/vk-bridge";

import { messages } from "./data/messages";
import { zodiacMessages } from "./data/zodiacMessages";
import { usePredictions } from "./hooks/usePredictions";
import PredictionModal from "./components/PredictionModal";

export default function App() {
  const homePredictions = usePredictions(messages);

  const zodiacHooks = Object.keys(zodiacMessages).reduce((acc, sign) => {
    acc[sign] = usePredictions(zodiacMessages[sign]);
    return acc;
  }, {});

  const [activePanel, setActivePanel] = useState("home");
  const [contextOpened, setContextOpened] = useState(false);
  const [available, setAvailable] = useState(5);

  const [prediction, setPrediction] = useState(null);
  const [zodiacPrediction, setZodiacPrediction] = useState(null);
  const [selectedSign, setSelectedSign] = useState(null);

  useEffect(() => {
    bridge.send("VKWebAppInit");
  }, []);

  const generateHome = () => {
    if (available <= 0) {
      alert("Нет генераций");
      return;
    }

    const text = homePredictions.getNext();
    setPrediction(text);
    setAvailable(prev => prev - 1);
  };

  const generateZodiac = (sign) => {
    if (available <= 0) {
      alert("Нет генераций");
      return;
    }

    const text = zodiacHooks[sign].getNext();
    setZodiacPrediction(text);
    setAvailable(prev => prev - 1);
  };

  const Menu = () => (
    <Group>
      <Cell onClick={() => { setActivePanel("home"); setContextOpened(false); }}>
        Предсказания
      </Cell>
      <Cell onClick={() => { setActivePanel("zodiac"); setContextOpened(false); }}>
        По знакам зодиака
      </Cell>
      <Cell onClick={() => { setActivePanel("adult"); setContextOpened(false); }}>
        18+
      </Cell>
      <Cell onClick={() => { setActivePanel("shop"); setContextOpened(false); }}>
        Магазин
      </Cell>
      <Cell onClick={() => { setActivePanel("theme"); setContextOpened(false); }}>
        Тема
      </Cell>
      <Cell onClick={() => { setActivePanel("about"); setContextOpened(false); }}>
        О нас
      </Cell>
    </Group>
  );

  return (
    <AdaptivityProvider>
      <AppRoot>
        <View activePanel={activePanel}>
          {/* Главная */}
          <Panel id="home">
            <PanelHeader
              before={
                <PanelHeaderButton onClick={() => setContextOpened(!contextOpened)}>
                  <Icon28Menu />
                </PanelHeaderButton>
              }
            >
              Антигороскоп
            </PanelHeader>

            <PanelHeaderContext opened={contextOpened}>
              <Menu />
            </PanelHeaderContext>

            <Div style={{ textAlign: "center", marginTop: 80 }}>
              <h2>Антигороскоп</h2>
              <p>
                Никакой астрологии — только случайность и немного иронии.
              </p>

              <Button size="l" onClick={generateHome}>
                Получить предсказание
              </Button>

              <Div style={{ marginTop: 20 }}>
                Доступно: {available}
              </Div>
            </Div>
          </Panel>

          {/* Знаки */}
<Panel id="zodiac">
  <PanelHeader
    before={
      <PanelHeaderButton onClick={() => setContextOpened(!contextOpened)}>
        <Icon28Menu />
      </PanelHeaderButton>
    }
  >
    По знакам зодиака
  </PanelHeader>

  <PanelHeaderContext opened={contextOpened}>
    <Menu />
  </PanelHeaderContext>

  <Group>
    <Div>
      <h3>Выберите знак зодиака</h3>
    </Div>

    {[
      { id: "aries", name: "Овен" },
      { id: "taurus", name: "Телец" },
      { id: "gemini", name: "Близнецы" },
      { id: "cancer", name: "Рак" },
      { id: "leo", name: "Лев" },
      { id: "virgo", name: "Дева" },
      { id: "libra", name: "Весы" },
      { id: "scorpio", name: "Скорпион" },
      { id: "sagittarius", name: "Стрелец" },
      { id: "capricorn", name: "Козерог" },
      { id: "aquarius", name: "Водолей" },
      { id: "pisces", name: "Рыбы" }
    ].map(sign => (
      <Cell
        key={sign.id}
        selectable
        selected={selectedSign === sign.id}
        onClick={() => setSelectedSign(sign.id)}
      >
        {sign.name}
      </Cell>
    ))}
  </Group>

  <Div style={{ textAlign: "center", marginTop: 20 }}>
    <Button
      size="l"
      disabled={!selectedSign}
      onClick={() => generateZodiac(selectedSign)}
    >
      Получить предсказание
    </Button>
  </Div>
</Panel>


          <Panel id="adult">
            <PanelHeader>18+</PanelHeader>
            <Div>Раздел в разработке</Div>
          </Panel>

          <Panel id="shop">
            <PanelHeader>Магазин</PanelHeader>
            <Div>Раздел в разработке</Div>
          </Panel>

          <Panel id="theme">
            <PanelHeader>Тема</PanelHeader>
            <Div>Раздел в разработке</Div>
          </Panel>

          <Panel id="about">
            <PanelHeader>О нас</PanelHeader>
            <Div>
              Раздел в разработке. Спасибо, что с нами!
            </Div>
          </Panel>
        </View>

        <PredictionModal
          active={!!prediction}
          text={prediction}
          onClose={() => setPrediction(null)}
          onNew={generateHome}
        />

        <PredictionModal
          active={!!zodiacPrediction}
          text={zodiacPrediction}
          onClose={() => setZodiacPrediction(null)}
          onNew={() => generateZodiac(selectedSign)}
        />
      </AppRoot>
    </AdaptivityProvider>
  );
}
