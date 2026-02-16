import { useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View,
  ActionSheet,
  ActionSheetItem,
  ConfigProvider,
  ModalRoot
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
  const [activePanel, setActivePanel] = useState("home");
  const [menuOpened, setMenuOpened] = useState(false);

  const switchPanel = (panel) => {
    setActivePanel(panel);
    setMenuOpened(false);
  };

  const { theme, accent } = useTheme();

  const {
    available,
    decreaseGeneration
  } = useFreeGeneration();

  const {
    activeModal,
    currentMessage,
    closeModal,
    generateHome,
    generateZodiac,
    generateAdult
  } = usePredictions(available, decreaseGeneration);

  const handleAgain = () => {
    if (activePanel === "home") generateHome();
    if (activePanel === "zodiac") generateZodiac();
    if (activePanel === "adult") generateAdult();
  };

  // 🔥 создаём modal root
  const modal = (
    <ModalRoot activeModal={activeModal}>
      <PredictionModal
        id="message"
        message={currentMessage}
        onClose={closeModal}
        onAgain={handleAgain}
      />
    </ModalRoot>
  );

  console.log(activeModal);

  return (
    <ConfigProvider appearance={theme} accent={accent}>
      <AdaptivityProvider>
        <AppRoot
          modal={
    <PredictionModal
      activeModal={activeModal}
      message={currentMessage}
      onClose={closeModal}
      onAgain={handleAgain}
    />
  }
          >

          <AppHeader
            onMenuClick={() => setMenuOpened(true)}
            available={available}
          />

          {menuOpened && (
            <ActionSheet onClose={() => setMenuOpened(false)}>
              <ActionSheetItem onClick={() => switchPanel("home")}>
                Главная
              </ActionSheetItem>
              <ActionSheetItem onClick={() => switchPanel("zodiac")}>
                По знакам зодиака
              </ActionSheetItem>
              <ActionSheetItem onClick={() => switchPanel("adult")}>
                18+
              </ActionSheetItem>
              <ActionSheetItem onClick={() => switchPanel("theme")}>
                Тема
              </ActionSheetItem>
              <ActionSheetItem onClick={() => switchPanel("about")}>
                О нас
              </ActionSheetItem>
            </ActionSheet>
          )}

          <View activePanel={activePanel} modal={modal}>
            <HomePanel id="home" generate={generateHome} available={available} />
            <ZodiacPanel id="zodiac" generate={generateZodiac} available={available} />
            <AdultPanel id="adult" generate={generateAdult} available={available} />
            <ThemePanel id="theme" />
            <AboutPanel id="about" />
          </View>

        </AppRoot>
      </AdaptivityProvider>
    </ConfigProvider>
  );
}
