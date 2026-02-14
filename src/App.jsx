import {
  View,
  Panel,
  PanelHeader,
  PanelHeaderButton,
  Button,
  Div,
  AdaptivityProvider,
  AppRoot,
  SplitLayout,
  SplitCol,
  Group,
  Cell,
  ModalRoot
} from "@vkontakte/vkui";
import { Icon28Menu } from "@vkontakte/icons";
import { useState, useEffect } from "react";
import bridge from "@vkontakte/vk-bridge";
import { messages } from "./data/messages";
import { usePredictions } from "./hooks/usePredictions";
import PredictionModal from "./components/PredictionModal";
import { zodiacMessages } from "./data/zodiacMessages";


export default function App() {
  const { getNext } = usePredictions(messages);

  const [activePanel, setActivePanel] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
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

  const Menu = () => (
    <Group>
      <Cell onClick={() => setActivePanel("home")}>Предсказания</Cell>
      <Cell onClick={() => setActivePanel("zodiac")}>По знакам зодиака</Cell>
      <Cell onClick={() => setActivePanel("adult")}>18+</Cell>
