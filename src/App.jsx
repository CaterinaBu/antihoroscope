import {
  View,
  Panel,
  PanelHeader,
  Button,
  Div,
  AdaptivityProvider,
  AppRoot
} from "@vkontakte/vkui";
import { useState, useEffect } from "react";
import bridge from "@vkontakte/vk-bridge";
import { messages } from "./data/messages";
import { usePredictions } from "./hooks/usePredictions";
import PredictionModal from "./components/PredictionModal";

export default function App() {
  const { getNext } = usePredictions(messages);

  const [available, setAvailable] = useState(5);
  const [lastFree, setLastFree] = useState(null);
  const [prediction, setPrediction] = useState(null);

  useEffect(() => {
    bridge.send("VKWebAppInit");
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem("antihoroscope_data");
    if (saved) {
      const parsed = JSON.parse(saved);
      setAvailable(parsed.available);
      setLastFree(parsed.lastFree);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      "antihoroscope_data",
      JSON.stringify({ available, lastFree })
    );
  }, [available, lastFree]);

  const canGetFree = () => {
    if (!lastFree) return true;
    return Date.now() - lastFree > 24 * 60 * 60 * 1000;
  };

  const getFree = () => {
    setAvailable(prev => prev + 1);
    setLastFree(Date.now());
  };

  const generate = () => {
    if (available <= 0) {
      alert("Нет генераций");
      return;
    }

    const text = getNext();
    setPrediction(text);
    setAvailable(prev => prev - 1);
  };

  return (
    <AdaptivityProvider>
      <AppRoot>
        <View activePanel="main">
          <Panel id="main">
            <PanelHeader>Антигороскоп</PanelHeader>

            <Div style={{ textAlign: "center", marginTop: 100 }}>
              <h2>Антигороскоп</h2>
              <p>
                Никакой астрологии — только случайность и немного иронии.
              </p>

              <Button size="l" onClick={generate}>
                Получить предсказание
              </Button>

              <Div style={{ marginTop: 20 }}>
                Доступно: {available}
              </Div>

              {canGetFree() ? (
                <Button mode="secondary" onClick={getFree}>
                  Бесплатно
                </Button>
              ) : (
                <Div>Бесплатная генерация через 24ч</Div>
              )}
            </Div>

            <PredictionModal
              active={!!prediction}
              text={prediction}
              onClose={() => setPrediction(null)}
              onNew={generate}
            />
          </Panel>
        </View>
      </AppRoot>
    </AdaptivityProvider>
  );
}
