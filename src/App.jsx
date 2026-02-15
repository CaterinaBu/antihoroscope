import { useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View
} from "@vkontakte/vkui";

import AppHeader from "./components/AppHeader";
import PredictionModal from "./components/PredictionModal";

import HomePanel from "./panels/HomePanel";
import ZodiacPanel from "./panels/ZodiacPanel";
import AdultPanel from "./panels/AdultPanel";
import ThemePanel from "./panels/ThemePanel";
import AboutPanel from "./panels/AboutPanel";

import { useTheme } from "./context/ThemeContext";
import { useFreeGeneration } from "./hooks/useFreeGeneration";
import { usePredictions } from "./hooks/usePredictions";

export default function App() {
  // ===== Навигация =====
  const [activePanel, setActivePanel] = useState("home");

  const switchPanel = (panel) => {
    setActivePanel(panel);
  };

  // ===== Тема =====
  const { theme } = useTheme();

  // ===== Бесплатная генерация =====
  const {
  available,
  handleFree,
  timeLeft,
  formatTime,
  addGeneration,
  decreaseGeneration
} = useFreeGeneration();

  // ===== Предсказания =====
  const {
    activeModal,
    currentMessage,
    closeModal,
    generateHome,
    generateZodiac,
    generateAdult
  } = usePredictions();

  // ===== Обёртка генерации (с проверкой available) =====
  const handleGenerate = (generateFn) => {
    if (available <= 0) return;

    generateFn();
  };

  return (
    <AdaptivityProvider>
      <AppRoot appearance={theme}>

        {/* Хедер */}
        <AppHeader
  activePanel={activePanel}
  switchPanel={switchPanel}
  available={available}
  onFreeClick={handleFree}
  timeLeft={timeLeft}
  formatTime={formatTime}
/>


        {/* Модалка */}
        <PredictionModal
          activeModal={activeModal}
          message={currentMessage}
          onClose={closeModal}
        />

        {/* Панели */}
        <View activePanel={activePanel}>
          <HomePanel
            id="home"
            generate={() => handleGenerate(generateHome)}
            available={available}
          />

          <ZodiacPanel
            id="zodiac"
            generate={() => handleGenerate(generateZodiac)}
            available={available}
          />

          <AdultPanel
            id="adult"
            generate={() => handleGenerate(generateAdult)}
            available={available}
          />

          <ThemePanel id="theme" />
          <AboutPanel id="about" />
        </View>

      </AppRoot>
    </AdaptivityProvider>
  );
}
