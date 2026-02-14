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
  const [prediction, setPrediction] = useState(null);

  useEffect(() => {
    bridge.send("VKWebAppInit");
  }, []);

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
