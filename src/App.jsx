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
  const [activePanel, setActivePanel] = useState("home");
  const [popout, setPopout] = useState(null);

  const switchPanel = (panel) => {
    setActivePanel(panel);
    setPopout(null);
  };

  const { theme } = useTheme();
  const { available } = useFreeGeneration();

  const {
    activeModal,
    currentMessage,
    closeModal,
    generateHome,
    generateZodiac,
    generateAdult
  } = usePredictions();

  return (
    <AdaptivityProvider>
      <AppRoot appearance={theme}>
        <SplitLayout popout={popout}>
          <SplitCol>
            <View activePanel={activePanel}>

              {/* ===== HOME ===== */}
              <HomePanel
                id="home"
                generate={generateHome}
                available={available}
                header={
                  <PanelHeader
                    before={
                      <PanelHeaderButton
                        onClick={() =>
                          setPopout(
                            <Group style={{ padding: 16 }}>
                              <Cell onClick={() => switchPanel("home")}>
                                Главная
                              </Cell>
                              <Cell onClick={() => switchPanel("zodiac")}>
                                По знаку зодиака
                              </Cell>
                              <Cell onClick={() => switchPanel("adult")}>
                                18+
                              </Cell>
                              <Cell onClick={() => switchPanel("theme")}>
                                Темы
                              </Cell>
                              <Cell onClick={() => switchPanel("about")}>
                                О нас
                              </Cell>
                            </Group>
                          )
                        }
                      >
                        <Icon28Menu />
                      </PanelHeaderButton>
                    }
                  >
                    Антигороскоп
                  </PanelHeader>
                }
              />

              {/* ===== ZODIAC ===== */}
              <ZodiacPanel
                id="zodiac"
                generate={generateZodiac}
                available={available}
              />

              {/* ===== ADULT ===== */}
              <AdultPanel
                id="adult"
                generate={generateAdult}
                available={available}
              />

              <ThemePanel id="theme" />
              <AboutPanel id="about" />

            </View>
          </SplitCol>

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
