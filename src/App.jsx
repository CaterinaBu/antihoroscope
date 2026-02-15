import { useState } from "react";
import {
  AdaptivityProvider,
  AppRoot,
  View,
  SplitLayout,
  SplitCol,
  PanelHeader,
  PanelHeaderButton,
  Group,
  Cell
} from "@vkontakte/vkui";

import { Icon28Menu } from "@vkontakte/icons";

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
  // ================= НАВИГАЦИЯ =================
  const [activePanel, setActivePanel] = useState("home");
  const [menuOpened, setMenuOpened] = useState(false);

  const switchPanel = (panel) => {
    setActivePanel(panel);
    setMenuOpened(false);
  };

  // ================= ТЕМА =================
  const { theme } = useTheme();

  // ================= ГЕНЕРАЦИИ =================
  const { available, addGeneration } = useFreeGeneration();

  // ================= ПРЕДСКАЗАНИЯ =================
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
        <SplitLayout
          style={{ justifyContent: "center" }}
          header={
            <PanelHeader
              before={
                <PanelHeaderButton onClick={() => setMenuOpened(!menuOpened)}>
                  <Icon28Menu />
                </PanelHeaderButton>
              }
            >
              Антигороскоп
            </PanelHeader>
          }
        >
          {/* ================= МЕНЮ ================= */}
          {menuOpened && (
            <div
              style={{
                position: "absolute",
                top: 56,
                left: 0,
                width: 240,
                background: "var(--vkui--color_background_secondary)",
                zIndex: 10,
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
              }}
            >
              <Group>
                <Cell onClick={() => switchPanel("home")}>
                  Главная
                </Cell>
                <Cell onClick={() => switchPanel("zodiac")}>
                  По знаку
                </Cell>
                <Cell onClick={() => switchPanel("adult")}>
                  18+
                </Cell>
                <Cell onClick={() => switchPanel("theme")}>
                  Тема
                </Cell>
                <Cell onClick={() => switchPanel("about")}>
                  О нас
                </Cell>
              </Group>
            </div>
          )}

          {/* ================= ОСНОВНОЙ КОНТЕНТ ================= */}
          <SplitCol width="100%" maxWidth="768px" stretchedOnMobile autoSpaced>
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
          </SplitCol>

          {/* ================= МОДАЛКА ================= */}
          <PredictionModal
            activeModal={activeModal}
            message={currentMessage}
            onClose={closeModal}
          />
        </SplitLayout>
      </AppRoot>
    </AdaptivityProvider>
  );
}
