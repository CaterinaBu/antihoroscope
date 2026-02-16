import { useState } from "react";

export function usePredictions(available, decreaseGeneration) {
  const [activeModal, setActiveModal] = useState(null);
  const [currentMessage, setCurrentMessage] = useState("");
  const [noGenerations, setNoGenerations] = useState(false);

  const messages = [
    "Вселенная подмигнула вам, но вы этого не заметили.",
    "Сегодня отличный день ничего не делать.",
    "Вы почти гений. Почти.",
    "Судьба приготовила сюрприз. Надеюсь, приятный."
  ];

  const generate = () => {
    if (available <= 0) {
      setNoGenerations(true);
      setCurrentMessage(
        "Нет доступных предсказаний. Посмотрите рекламу, чтобы получить ещё одно."
      );
      setActiveModal("message");
      return;
    }

    const random =
      messages[Math.floor(Math.random() * messages.length)];

    setNoGenerations(false);
    setCurrentMessage(random);
    decreaseGeneration();
    setActiveModal("message");
  };

  const closeModal = () => {
    setActiveModal(null);
  };

  return {
    activeModal,
    currentMessage,
    closeModal,
    noGenerations,
    generateHome: generate,
    generateZodiac: generate,
    generateAdult: generate
  };
}
