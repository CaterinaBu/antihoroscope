import { useState } from "react";

import { messages } from "../data/messages";
import { zodiacMessages } from "../data/zodiacMessages";
import { adultMessages } from "../data/adultMessages";

function getUsedIndexes(storageKey) {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

function saveUsedIndexes(storageKey, indexes) {
  localStorage.setItem(storageKey, JSON.stringify(indexes));
}

function getRandomUnusedMessage(list, storageKey) {
  if (!list || list.length === 0) {
    return null;
  }

  let usedIndexes = getUsedIndexes(storageKey);

  // Если в файл добавили/удалили предсказания, чистим некорректные индексы
  usedIndexes = usedIndexes.filter((index) => index >= 0 && index < list.length);

  // Если все предсказания уже были показаны — начинаем новый круг
  if (usedIndexes.length >= list.length) {
    usedIndexes = [];
  }

  const availableIndexes = list
    .map((_, index) => index)
    .filter((index) => !usedIndexes.includes(index));

  const randomIndex =
    availableIndexes[Math.floor(Math.random() * availableIndexes.length)];

  saveUsedIndexes(storageKey, [...usedIndexes, randomIndex]);

  return list[randomIndex];
}

export function usePredictions(available, decreaseGeneration) {
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");
  const [isAdMode, setIsAdMode] = useState(false);
  const [lastZodiacSign, setLastZodiacSign] = useState(null);

  const openNoGenerationsModal = () => {
    setCurrentMessage(
      "Нет доступных предсказаний. Посмотрите рекламу, чтобы получить ещё одно."
    );
    setIsAdMode(true);
    setActiveModal("message");
  };

  const generateFromList = (list, storageKey) => {
    if (available <= 0) {
      openNoGenerationsModal();
      return;
    }

    const message = getRandomUnusedMessage(list, storageKey);

    if (!message) {
      setCurrentMessage(
        "Предсказания временно закончились. Космос ушёл на перерыв."
      );
      setIsAdMode(false);
      setActiveModal("message");
      return;
    }

    setCurrentMessage(message);
    decreaseGeneration();
    setIsAdMode(false);
    setActiveModal("message");
  };

  const generateHome = () => {
    generateFromList(messages, "antihoroscope_used_home");
  };

  const generateAdult = () => {
    generateFromList(adultMessages, "antihoroscope_used_adult");
  };

  const generateZodiac = (sign) => {
    const currentSign = sign || lastZodiacSign;

    if (!currentSign) {
      setCurrentMessage("Сначала выберите знак зодиака.");
      setIsAdMode(false);
      setActiveModal("message");
      return;
    }

    setLastZodiacSign(currentSign);

    generateFromList(
      zodiacMessages[currentSign],
      `antihoroscope_used_zodiac_${currentSign}`
    );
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
