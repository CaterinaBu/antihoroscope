import { useState } from "react";
import { messages } from "../data/messages";
import { zodiacMessages } from "../data/zodiacMessages";
import { adultMessages } from "../data/adultMessages";
import { shuffle } from "../utils/shuffle";

export function usePredictions(useOneGeneration) {
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");

  // Перемешанные массивы
  const [homePool, setHomePool] = useState(() => shuffle(messages));
  const [adultPool, setAdultPool] = useState(() => shuffle(adultMessages));

  const closeModal = () => {
    setActiveModal(null);
  };

  const openModal = (message) => {
    setCurrentMessage(message);
    setActiveModal("prediction");
  };

  const generateHome = () => {
    if (!useOneGeneration()) return;

    if (homePool.length === 0) {
      const reshuffled = shuffle(messages);
      setHomePool(reshuffled);
      openModal(reshuffled[0]);
      setHomePool(reshuffled.slice(1));
      return;
    }

    const [next, ...rest] = homePool;
    setHomePool(rest);
    openModal(next);
  };

  const generateZodiac = (sign) => {
    if (!useOneGeneration()) return;

    const pool = shuffle(zodiacMessages[sign] || []);
    if (pool.length === 0) return;

    openModal(pool[0]);
  };

  const generateAdult = () => {
    if (!useOneGeneration()) return;

    if (adultPool.length === 0) {
      const reshuffled = shuffle(adultMessages);
      setAdultPool(reshuffled);
      openModal(reshuffled[0]);
      setAdultPool(reshuffled.slice(1));
      return;
    }

    const [next, ...rest] = adultPool;
    setAdultPool(rest);
    openModal(next);
  };

  return {
    activeModal,
    currentMessage,
    closeModal,
    generateHome,
    generateZodiac,
    generateAdult
  };
}
