import { useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View,
  ModalRoot,
  ModalCard,
  Button
} from "@vkontakte/vkui";

import HomePanel from "./panels/HomePanel";
import ZodiacPanel from "./panels/ZodiacPanel";
import AdultPanel from "./panels/AdultPanel";
import ThemePanel from "./panels/ThemePanel";
import AboutPanel from "./panels/AboutPanel";

export default function App() {
  // ===== Навигация =====
  const [activePanel, setActivePanel] = useState("home");
  const [contextOpened, setContextOpened] = useState(false);

  // ===== Генерации =====
  const [available, setAvailable] = useState(5);

  // ===== Знаки =====
  const [selectedSign, setSelectedSign] = useState(null);

  // ===== Темы =====
  const [theme, setTheme] = useState("light");
  const [accent, setAccent] = useState("orange");

  // ===== Модалка =====
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");

  // ===== Переключение панелей =====
  const switchPanel = (panel) => {
    setActivePanel(panel);
    setContextOpened(false);
  };

  // ===== Обычные предсказания =====
  const generateHome = () => {
    if (available <= 0) return;

    const messages = [
      "Вселенная подмигнула вам, но вы этого не заметили.",
      "Великие дела подождут, а вот чай — не должен остыть.",
      "Сегодня можно ничего не делать. И это будет успех.",
      "Вы почти гений. Почти."
    ];

    const random =
      messages[Math.floor(Math.random() * messages.length)];

    setCurrentMessage(random);
    setActiveModal("message");
    setAvailable((prev) => prev - 1);
  };

  // ===== По знаку =====
  const generateZodiac = () => {
    if (!selectedSign) {
      setCurrentMessage("Сначала выберите знак зодиака.");
      setActiveModal("message");
      return;
    }

    if (available <= 0) return;

    setCurrentMessage(
      `Для ${selectedSign}: сегодня вы удивите сами себя.`
    );
    setActiveModal("message");
    setAvailable((prev) => prev - 1);
  };

  // ===== 18+ =====
  const generateAdult = () => {
    if (available <= 0) return;

    setCurrentMessage("18+ предсказание: сегодня будет жарко 😉");
    setActiveModal("message");
    setAvailable((prev) => prev - 1);
  };

  // ===== Модалка =====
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

        <Button
          stretched
          mode="primary"
          onClick={() => setActiveModal(null)}
        >
          Закрыть
        </Button>
      </ModalCard>
    </ModalRoot>
  );

  return (
    <AdaptivityProvider>
      <AppRoot
        appearance={theme === "dark" ? "dark" : "light"}
        modal={modal}
      >
        <div className={`app ${theme} ${accent}`}>
          <View activePanel={activePanel}>
            <HomePanel
              id="home"
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              generateHome={generateHome}
              available={available}
            />

            <ZodiacPanel
              id="zodiac"
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              selectedSign={selectedSign}
              setSelectedSign={setSelectedSign}
              generateZodiac={generateZodiac}
              available={available}
            />

            <AdultPanel
              id="adult"
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              generateAdult={generateAdult}
              available={available}
            />

            <ThemePanel
              id="theme"
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              theme={theme}
              setTheme={setTheme}
              accent={accent}
              setAccent={setAccent}
            />

            <AboutPanel
              id="about"
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
            />
          </View>
        </div>
      </AppRoot>
    </AdaptivityProvider>
  );
}
