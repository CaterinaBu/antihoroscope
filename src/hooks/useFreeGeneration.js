import { useState } from "react";

export function useFreeGeneration() {
  const [available, setAvailable] = useState(5);

  const addGeneration = () => {
    setAvailable(prev => prev + 1);
  };

  const decreaseGeneration = () => {
    setAvailable(prev => Math.max(prev - 1, 0));
  };

  return {
    available,
    addGeneration,
    decreaseGeneration
  };
}
