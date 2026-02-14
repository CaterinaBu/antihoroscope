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

import "./App.css";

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

  // ===== ТЕМА =====
const [theme, setTheme] = useState(
  localStorage.getItem("theme") || "light"
);

const [accent, setAccent] = useState(
  localStorage.getItem("accent") || "blue"
);


  useEffect(() => {
    bridge.send("VKWebAppInit");
  }, []);

  // Сохраняем тему при изменении
useEffect(() => {
  localStorage.setItem("theme", theme);
}, [theme]);

// Сохраняем акцент при изменении
useEffect(() => {
  localStorage.setItem("accent", accent);
}, [accent]);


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
      <Cell onClick={() => { setActivePanel("theme"); setContextOpened(false); }}>
        Тема
      </Cell>
      <Cell onClick={() => { setActivePanel("about"); setContextOpened(false); }}>
        О нас
      </Cell>
    </Group>
  );

  const accentColor =
    accent === "orange"
      ? "#ff9500"
      : accent === "purple"
      ? "#8e44ad"
      : "#3f8ae0";

  return (
    <AdaptivityProvider>
      <AppRoot
        appearance={theme}
        style={{ "--vkui--color_accent": accentColor }}
      >
        <View activePanel={activePanel}>
          {/* ===== ГЛАВНАЯ ===== */}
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

          {/* ===== ЗНАКИ ЗОДИАКА ===== */}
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

            <Div>
              <h3 style={{ textAlign: "center" }}>
                Выберите знак зодиака
              </h3>

              <div className="zodiac-grid">
                {[
                  { id: "aries", name: "Овен", icon: "♈" },
                  { id: "taurus", name: "Телец", icon: "♉" },
                  { id: "gemini", name: "Близнецы", icon: "♊" },
                  { id: "cancer", name: "Рак", icon: "♋" },
                  { id: "leo", name: "Лев", icon: "♌" },
                  { id: "virgo", name: "Дева", icon: "♍" },
                  { id: "libra", name: "Весы", icon: "♎" },
                  { id: "scorpio", name: "Скорпион", icon: "♏" },
                  { id: "sagittarius", name: "Стрелец", icon: "♐" },
                  { id: "capricorn", name: "Козерог", icon: "♑" },
                  { id: "aquarius", name: "Водолей", icon: "♒" },
                  { id: "pisces", name: "Рыбы", icon: "♓" }
                ].map(sign => (
                  <div
                    key={sign.id}
                    className={`zodiac-card ${
                      selectedSign === sign.id ? "active" : ""
                    }`}
                    onClick={() => setSelectedSign(sign.id)}
                  >
                    <div className="zodiac-icon">{sign.icon}</div>
                    <div className="zodiac-name">{sign.name}</div>
                  </div>
                ))}
              </div>

              <Div style={{ textAlign: "center", marginTop: 30 }}>
                <Button
                  size="l"
                  disabled={!selectedSign}
                  onClick={() => generateZodiac(selectedSign)}
                >
                  Получить предсказание
                </Button>
              </Div>
            </Div>
          </Panel>

          {/* ===== ТЕМА ===== */}
          <Panel id="theme">
            <PanelHeader>Тема</PanelHeader>

            <Group>
              <Div><b>Основная тема</b></Div>

              <Cell
                selectable
                selected={theme === "light"}
                onClick={() => setTheme("light")}
              >
                Светлая
              </Cell>

              <Cell
                selectable
                selected={theme === "dark"}
                onClick={() => setTheme("dark")}
              >
                Тёмная
              </Cell>
            </Group>

            <Group>
              <Div><b>Акцентный цвет</b></Div>

              <Cell
                selectable
                selected={accent === "orange"}
                onClick={() => setAccent("orange")}
              >
                Оранжевый
              </Cell>

              <Cell
                selectable
                selected={accent === "purple"}
                onClick={() => setAccent("purple")}
              >
                Фиолетовый
              </Cell>
            </Group>
          </Panel>

          {/* ===== О НАС ===== */}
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
