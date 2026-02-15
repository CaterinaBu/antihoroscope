import { useEffect, useState } from "react";

const ONE_DAY = 24 * 60 * 60 * 1000;

export function useFreeGeneration() {
  const [available, setAvailable] = useState(5);
  const [timeLeft, setTimeLeft] = useState(0);

  // Проверка таймера при загрузке
  useEffect(() => {
    const savedTime = localStorage.getItem("freeGenerationTime");

    if (savedTime) {
      const diff = Number(savedTime) - Date.now();

      if (diff > 0) {
        setTimeLeft(diff);
      } else {
        localStorage.removeItem("freeGenerationTime");
      }
    }
  }, []);

  // Таймер обратного отсчёта
  useEffect(() => {
    if (timeLeft <= 0) return;

    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1000) {
          localStorage.removeItem("freeGenerationTime");
          clearInterval(interval);
          return 0;
        }
        return prev - 1000;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft]);

  const addGeneration = () => {
    setAvailable(prev => prev + 1);
  };

  const handleFree = () => {
    if (timeLeft > 0) return;

    addGeneration();

    const nextTime = Date.now() + ONE_DAY;
    localStorage.setItem("freeGenerationTime", nextTime);
    setTimeLeft(ONE_DAY);
  };

  const formatTime = (ms) => {
    const total = Math.floor(ms / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;

    return `${hours}ч ${minutes}м ${seconds}с`;
  };

  return {
    available,
    timeLeft,
    handleFree,
    formatTime,
    setAvailable
  };
}
