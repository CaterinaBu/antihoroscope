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
  // Навигация
  const [activePanel, setActivePanel] = useState("home");

  const switchPanel = (panel) => {
    setActivePanel(panel);
  };

  // Тема
  const { theme } = useTheme();

  // Генерации
  const {
    available,
    addGeneration,
    timeLeft,
    handleFree,
    formatTime
  } = useFreeGeneration();

  // Предсказания
  const {
    activeModal,
    currentMessage,
    closeModal,
    generateHome,
    generateZodiac,
    generateAdult
  } = usePredictions(available, addGeneration);

  return (
    <AdaptivityProvider>
      <AppRoot appearance={theme}>
        
        <AppHeader
          activePanel={activePanel}
          switchPanel={switchPanel}
          available={available}
          handleFree={handleFree}
          timeLeft={timeLeft}
          formatTime={formatTime}
        />

        <PredictionModal
          activeModal={activeModal}
          message={currentMessage}
          onClose={closeModal}
        />

        <View activePanel={activePanel}>
          <HomePanel id="home" generate={generateHome} />
          <ZodiacPanel id="zodiac" generate={generateZodiac} />
          <AdultPanel id="adult" generate={generateAdult} />
          <ThemePanel id="theme" />
          <AboutPanel id="about" />
        </View>

      </AppRoot>
    </AdaptivityProvider>
  );
}
