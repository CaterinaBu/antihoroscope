import { useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View,
  ModalRoot,
  ModalCard,
  Button
} from "@vkontakte/vkui";

import AppHeader from "./layout/AppHeader";
import HomePanel from "./panels/HomePanel";
import ZodiacPanel from "./panels/ZodiacPanel";
import AdultPanel from "./panels/AdultPanel";
import ThemePanel from "./panels/ThemePanel";
import AboutPanel from "./panels/AboutPanel";
import useFreeGeneration from "./hooks/useFreeGeneration";

export default function App() {

  // Навигация
  const [activePanel, setActivePanel] = useState("home");
  const [contextOpened, setContextOpened] = useState(false);

  // Генерации
  const [available, setAvailable] = useState(5);

  // Знаки
  const [selectedSign, setSelectedSign] = useState(null);

  // Темы
  const [theme, setTheme] = useState("light");
  const [accent, setAccent] = useState("orange");

  // Модалка
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");

  // Бесплатная генерация
  const { timeLeft, handleFree, formatTime } = useFreeGeneration();

  const addGeneration = () => {
    setAvailable(prev => prev + 1);
  };

  const switchPanel = (panel) => {
    setActivePanel(panel);
    setContextOpened(false);
  };

  const generateHome = () => {
    if (available <= 0) return;

    const messages = [
      "Вселенная подмигнула вам.",
      "Сегодня можно ничего не делать.",
      "Вы почти гений. Почти."
    ];

    const random = messages[Math.floor(Math.random() * messages.length)];

    setCurrentMessage(random);
    setActiveModal("message");
    setAvailable(prev => prev - 1);
  };

  const modal = (
    <ModalRoot activeModal={activeModal}>
      <ModalCard
        id="message"
        onClose={() => setActiveModal(null)}
        header="Ваше предсказание"
      >
        <div style={{ marginBottom: 20 }}>
          {currentMessage}
        </div>

        <Button stretched mode="primary" onClick={() => setActiveModal(null)}>
          Закрыть
        </Button>
      </ModalCard>
    </ModalRoot>
  );

  return (
    <AdaptivityProvider>
      <AppRoot appearance={theme}>

        <View activePanel={activePanel} modal={modal}>

                  <AppHeader
          title="Антигороскоп"
          contextOpened={contextOpened}
          setContextOpened={setContextOpened}
          available={available}
          handleFree={() => handleFree(addGeneration)}
          timeLeft={timeLeft}
          formatTime={formatTime}
        />
          
          <HomePanel id="home" generateHome={generateHome} available={available} />
          <ZodiacPanel id="zodiac" />
          <AdultPanel id="adult" />
          <ThemePanel id="theme" theme={theme} setTheme={setTheme} accent={accent} setAccent={setAccent} />
          <AboutPanel id="about" />
        </View>

      </AppRoot>
    </AdaptivityProvider>
  );
}
