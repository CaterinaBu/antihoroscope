import { useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View
} from "@vkontakte/vkui";

import HomePanel from "./panels/HomePanel";
import ZodiacPanel from "./panels/ZodiacPanel";
import AdultPanel from "./panels/AdultPanel";
import ThemePanel from "./panels/ThemePanel";
import AboutPanel from "./panels/AboutPanel";

export default function App() {
  // Навигация
  const [activePanel, setActivePanel] = useState("home");

  // Меню
  const [contextOpened, setContextOpened] = useState(false);

  // Генерации
  const [available, setAvailable] = useState(5);

  // Знак зодиака
  const [selectedSign, setSelectedSign] = useState(null);

  // Темы
  const [theme, setTheme] = useState("light");
  const [accent, setAccent] = useState("orange");

  // ====== Переключение панели ======
  const switchPanel = (panel) => {
    setActivePanel(panel);
    setContextOpened(false);
  };

  // ====== Генерация обычного ======
  const generateHome = () => {
    if (available <= 0) return;
    setAvailable((prev) => prev - 1);
    alert("Предсказание сгенерировано 😉");
  };

  // ====== Генерация по знаку ======
  const generateZodiac = () => {
    if (!selectedSign) {
      alert("Выберите знак зодиака");
      return;
    }
    if (available <= 0) return;
    setAvailable((prev) => prev - 1);
    alert(`Предсказание для ${selectedSign}`);
  };

  // ====== Генерация 18+ ======
  const generateAdult = () => {
    if (available <= 0) return;
    setAvailable((prev) => prev - 1);
    alert("18+ предсказание 😉");
  };

  return (
    <AdaptivityProvider>
      <AppRoot
        appearance={theme === "dark" ? "dark" : "light"}
      >
        <div className={`app ${theme} ${accent}`}>
          <View activePanel={activePanel}>
            {activePanel === "home" && (
              <HomePanel
                contextOpened={contextOpened}
                setContextOpened={setContextOpened}
                switchPanel={switchPanel}
                generateHome={generateHome}
                available={available}
              />
            )}

            {activePanel === "zodiac" && (
              <ZodiacPanel
                contextOpened={contextOpened}
                setContextOpened={setContextOpened}
                switchPanel={switchPanel}
                selectedSign={selectedSign}
                setSelectedSign={setSelectedSign}
                generateZodiac={generateZodiac}
                available={available}
              />
            )}

            {activePanel === "adult" && (
              <AdultPanel
                contextOpened={contextOpened}
                setContextOpened={setContextOpened}
                switchPanel={switchPanel}
                generateAdult={generateAdult}
                available={available}
              />
            )}

            {activePanel === "theme" && (
              <ThemePanel
                contextOpened={contextOpened}
                setContextOpened={setContextOpened}
                switchPanel={switchPanel}
                theme={theme}
                setTheme={setTheme}
                accent={accent}
                setAccent={setAccent}
              />
            )}

            {activePanel === "about" && (
              <AboutPanel
                contextOpened={contextOpened}
                setContextOpened={setContextOpened}
                switchPanel={switchPanel}
              />
            )}
          </View>
        </div>
      </AppRoot>
    </AdaptivityProvider>
  );
}
