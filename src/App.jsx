import {
  View,
  AdaptivityProvider,
  AppRoot,
  ConfigProvider
} from "@vkontakte/vkui";
import { useState, useEffect } from "react";
import bridge from "@vkontakte/vk-bridge";

import { messages } from "./data/messages";
import { zodiacMessages } from "./data/zodiacMessages";
import { adultMessages } from "./data/adultMessages";
import { usePredictions } from "./hooks/usePredictions";
import PredictionModal from "./components/PredictionModal";

import HomePanel from "./panels/HomePanel";
import ZodiacPanel from "./panels/ZodiacPanel";
import AdultPanel from "./panels/AdultPanel";
import ThemePanel from "./panels/ThemePanel";
import AboutPanel from "./panels/AboutPanel";

import "./App.css";

export default function App() {
  // ===== PREDICTIONS =====
  const homePredictions = usePredictions(messages);
  const adultPredictions = usePredictions(adultMessages);

  const zodiacHooks = Object.keys(zodiacMessages).reduce((acc, sign) => {
    acc[sign] = usePredictions(zodiacMessages[sign]);
    return acc;
  }, {});

  // ===== STATE =====
  const [activePanel, setActivePanel] = useState("home");
  const [contextOpened, setContextOpened] = useState(false);
  const [available, setAvailable] = useState(5);

  const [prediction, setPrediction] = useState(null);
  const [zodiacPrediction, setZodiacPrediction] = useState(null);
  const [adultPrediction, setAdultPrediction] = useState(null);

  const [selectedSign, setSelectedSign] = useState(null);

  const [theme, setTheme] = useState(
    localStorage.getItem("theme") || "light"
  );

  const [accent, setAccent] = useState(
    localStorage.getItem("accent") || "blue"
  );

  const [adultConfirmed, setAdultConfirmed] = useState(
    localStorage.getItem("adultConfirmed") === "true"
  );

  // ===== EFFECTS =====
  useEffect(() => {
    bridge.send("VKWebAppInit");
  }, []);

  useEffect(() => {
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("accent", accent);
  }, [accent]);

  useEffect(() => {
    localStorage.setItem("adultConfirmed", adultConfirmed);
  }, [adultConfirmed]);

  useEffect(() => {
    const root = document.documentElement;

    if (accent === "orange") {
      root.style.setProperty("--vkui--color_accent", "#ff9500");
    }

    if (accent === "purple") {
      root.style.setProperty("--vkui--color_accent", "#8e44ad");
    }
  }, [accent]);

  // ===== GENERATORS =====
  const generateHome = () => {
    if (available <= 0) return alert("Нет генераций");
    setPrediction(homePredictions.getNext());
    setAvailable(prev => prev - 1);
  };

  const generateZodiac = (sign) => {
    if (available <= 0) return alert("Нет генераций");
    setZodiacPrediction(zodiacHooks[sign].getNext());
    setAvailable(prev => prev - 1);
  };

  const generateAdult = () => {
    if (available <= 0) return alert("Нет генераций");
    setAdultPrediction(adultPredictions.getNext());
    setAvailable(prev => prev - 1);
  };

  const switchPanel = (panel) => {
    setActivePanel(panel);
    setContextOpened(false);
  };

  return (
    <ConfigProvider appearance={theme}>
      <AdaptivityProvider>
        <AppRoot>
          <View activePanel={activePanel}>
            <HomePanel
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              generateHome={generateHome}
              available={available}
            />

            <ZodiacPanel
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              selectedSign={selectedSign}
              setSelectedSign={setSelectedSign}
              generateZodiac={generateZodiac}
              available={available}
            />

            <AdultPanel
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              adultConfirmed={adultConfirmed}
              setAdultConfirmed={setAdultConfirmed}
              generateAdult={generateAdult}
              available={available}
            />

            <ThemePanel
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
              theme={theme}
              setTheme={setTheme}
              accent={accent}
              setAccent={setAccent}
            />

            <AboutPanel
              contextOpened={contextOpened}
              setContextOpened={setContextOpened}
              switchPanel={switchPanel}
            />
          </View>

          <PredictionModal
            active={!!prediction}
            text={prediction}
            onClose={() => setPrediction(null)}
            onNew={generateHome}
          />

          <PredictionModal
            active={!!zodiacPrediction}
            text={zodiacPrediction}
            onClose={() => setZodiacPrediction(null)}
            onNew={() => generateZodiac(selectedSign)}
          />

          <PredictionModal
            active={!!adultPrediction}
            text={adultPrediction}
            onClose={() => setAdultPrediction(null)}
            onNew={generateAdult}
          />
        </AppRoot>
      </AdaptivityProvider>
    </ConfigProvider>
  );
}
