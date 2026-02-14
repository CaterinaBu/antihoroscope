import { useState } from "react";
import { shuffleArray } from "../utils/shuffle";

export function usePredictions(initialMessages) {
  const [shuffled, setShuffled] = useState(shuffleArray(initialMessages));
  const [index, setIndex] = useState(0);

  const getNext = () => {
    if (index >= shuffled.length) {
      const newShuffle = shuffleArray(initialMessages);
      setShuffled(newShuffle);
      setIndex(1);
      return newShuffle[0];
    }

    const message = shuffled[index];
    setIndex(prev => prev + 1);
    return message;
  };

  return { getNext };
}
