import {
  View,
  Panel,
  PanelHeader,
  PanelHeaderButton,
  Button,
  Div,
  AdaptivityProvider,
  AppRoot,
  SplitLayout,
  SplitCol,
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
  const [menuOpen, setMenuOpen] = useState(false);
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
      <Cell onClick={() => setActivePanel("home")}>Предсказания</Cell>
      <Cell onClick={() => setActivePanel("zodiac")}>
        По знакам зодиака
      </Cell>
      <Cell onClick={() => setActivePanel("adult")}>18+</Cell>
      <Cell onClick={() => setActivePanel("shop")}>Магазин</Cell>
      <Cell onClick={() => setActivePanel("theme")}>Тема</Cell>
      <Cell onClick={() => setActivePanel("about")}>О нас</Cell>
    </Group>
  );

  return (
    <AdaptivityProvider>
      <AppRoot>
        <SplitLayout>
          <SplitCol width={menuOpen ? 250 : 0} autoSpaced>
            {menuOpen && <Menu />}
          </SplitCol>

          <SplitCol autoSpaced>
            <View activePanel={activePanel}>
              {/* Главная */}
              <Panel id="home">
                <PanelHeader
                  before={
                    <PanelHeaderButton
                      onClick={() => setMenuOpen(!menuOpen)}
                    >
                      <Icon28Menu />
                    </PanelHeaderButton>
                  }
                >
                  Антигороскоп
                </PanelHeader>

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

              {/* Знаки зодиака */}
              <Panel id="zodiac">
                <PanelHeader
                  before={
                    <PanelHeaderButton
                      onClick={() => setMenuOpen(!menuOpen)}
                    >
                      <Icon28Menu />
                    </PanelHeaderButton>
                  }
                >
                  По знакам зодиака
                </PanelHeader>

                {!selectedSign ? (
                  <Group>
                    {Object.keys(zodiacMessages).map(sign => (
                      <Cell
                        key={sign}
                        onClick={() => setSelectedSign(sign)}
                      >
                        {sign.toUpperCase()}
                      </Cell>
                    ))}
                  </Group>
                ) : (
                  <Div style={{ textAlign: "center", marginTop: 40 }}>
                    <h3>{selectedSign.toUpperCase()}</h3>

                    <Button onClick={() => generateZodiac(selectedSign)}>
                      Получить предсказание
                    </Button>

                    <Button
                      mode="secondary"
                      style={{ marginTop: 10 }}
                      onClick={() => setSelectedSign(null)}
                    >
                      Назад
                    </Button>
                  </Div>
                )}
              </Panel>

              {/* Заглушки */}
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
          </SplitCol>
        </SplitLayout>

        {/* Модалки */}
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
