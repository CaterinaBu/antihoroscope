import { useState } from "react";

import { messages } from "../data/messages";
import { zodiacMessages } from "../data/zodiacMessages";
import { adultMessages } from "../data/adultMessages";

function getRandomMessage(list) {
  if (!list || list.length === 0) {
    return "Предсказания временно закончились. Космос ушёл на перерыв.";
  }

  return list[Math.floor(Math.random() * list.length)];
}

export function usePredictions(available, decreaseGeneration) {
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");
  const [isAdMode, setIsAdMode] = useState(false);

  const openNoGenerationsModal = () => {
    setCurrentMessage(
      "Нет доступных предсказаний. Посмотрите рекламу, чтобы получить ещё одно."
    );
    setIsAdMode(true);
    setActiveModal("message");
  };

  const generateFromList = (list) => {
    if (available <= 0) {
      openNoGenerationsModal();
      return;
    }

    setCurrentMessage(getRandomMessage(list));
    decreaseGeneration();
    setIsAdMode(false);
    setActiveModal("message");
  };

  const generateHome = () => {
    generateFromList(messages);
  };

  const generateAdult = () => {
    generateFromList(adultMessages);
  };

  const generateZodiac = (sign) => {
    const list = zodiacMessages[sign];

    generateFromList(list);
  };

  const closeModal = () => {
    setActiveModal(null);
  };

  return {
    activeModal,
    currentMessage,
    closeModal,
    isAdMode,
    generateHome,
    generateZodiac,
    generateAdult
  };
}
