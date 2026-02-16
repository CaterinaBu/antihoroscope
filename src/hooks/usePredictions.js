import { useState } from "react";

export function usePredictions(available, decreaseGeneration) {
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");

  const messages = [
    "Вселенная подмигнула вам, но вы этого не заметили.",
    "Сегодня отличный день ничего не делать.",
    "Вы почти гений. Почти.",
    "Судьба приготовила сюрприз. Надеюсь, приятный."
  ];

  const generate = () => {
    if (available <= 0) {
      setCurrentMessage("Нет доступных предсказаний. Посмотрите рекламу 😉");
      setActiveModal("message");
      return;
    }

    const random =
      messages[Math.floor(Math.random() * messages.length)];

    setCurrentMessage(random);
    decreaseGeneration();
    console.log("OPENING MODAL");

    setActiveModal("message");
  };

  const closeModal = () => {
    setActiveModal(null);
  };

  return {
    activeModal,
    currentMessage,
    closeModal,
    generateHome: generate,
    generateZodiac: generate,
    generateAdult: generate
  };
}
