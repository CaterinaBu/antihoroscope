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
import { ConfigProvider } from "@vkontakte/vkui";
import { SplitLayout, SplitCol } from "@vkontakte/vkui";
import { ThemeProvider } from "./context/ThemeContext";
import { useEffect } from "react";
import useFreeGeneration from "./hooks/useFreeGeneration";




export default function App() {
  
  // Навигация
  const [activePanel, setActivePanel] = useState("home");
  const [contextOpened, setContextOpened] = useState(false);

  // Генерации
  const [available, setAvailable] = useState(5);

  // Бесплатная генерация
  const { timeLeft, handleFree, formatTime } = useFreeGeneration();
const addGeneration = () => {
  setAvailable(prev => prev + 1);
};

  // Знак зодиака
  const [selectedSign, setSelectedSign] = useState(null);

  // Темы
  const [theme, setTheme] = useState("light");
  const [accent, setAccent] = useState("orange");


  // Модалка
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");

  const switchPanel = (panel) => {
    setActivePanel(panel);
    setContextOpened(false);
  };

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

  const generateAdult = () => {
    if (available <= 0) return;

    setCurrentMessage("18+ предсказание: сегодня будет жарко 😉");
    setActiveModal("message");
    setAvailable((prev) => prev - 1);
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

useEffect(() => {
  document.documentElement.setAttribute("data-accent", accent);
}, [accent]);

  
  return (
  <AdaptivityProvider>
  <ConfigProvider appearance={theme} platform="ios">
    <AppRoot
      appearance={theme}
      scheme={theme === "dark" ? "space_gray" : "bright_light"}
    >


  <div className={`app accent-${accent}`}>
        <SplitLayout modal={modal}>
          <SplitCol>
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
          </SplitCol>
        </SplitLayout>
      </div>
    </AppRoot>
  </ConfigProvider>
</AdaptivityProvider>

);

  
}
