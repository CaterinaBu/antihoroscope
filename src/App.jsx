import { useState } from "react";
import { AdaptivityProvider, AppRoot, View } from "@vkontakte/vkui";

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

  // ===== Темы =====
  const { theme } = useTheme();

  // ===== Генерации =====
  const { available, addGeneration } = useFreeGeneration();

  // ===== Предсказания + модалка =====
  const {
    activeModal,
    currentMessage,
    closeModal,
    generateHome,
    generateZodiac,
    generateAdult
  } = usePredictions(addGeneration);

  return (
    <AdaptivityProvider>
      <AppRoot appearance={theme}>

        {/* Глобальный хедер */}
        <AppHeader
          activePanel={activePanel}
          switchPanel={switchPanel}
          available={available}
          addGeneration={addGeneration}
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
            generate={generateHome}
            available={available}
          />

          <ZodiacPanel
            id="zodiac"
            generate={generateZodiac}
            available={available}
          />

          <AdultPanel
            id="adult"
            generate={generateAdult}
            available={available}
          />

          <ThemePanel id="theme" />

          <AboutPanel id="about" />
        </View>

      </AppRoot>
    </AdaptivityProvider>
  );
}
