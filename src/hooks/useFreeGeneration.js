import { useState, useEffect } from "react";

const DAY = 24 * 60 * 60 * 1000;

export function useFreeGeneration() {
  const [available, setAvailable] = useState(5);
  const [timeLeft, setTimeLeft] = useState(0);

  // Загружаем сохранённое время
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

  // Таймер
  useEffect(() => {
    if (timeLeft <= 0) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1000) {
          clearInterval(interval);
          localStorage.removeItem("freeGenerationTime");
          return 0;
        }
        return prev - 1000;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft]);

  // Получить бесплатную генерацию
  const handleFree = () => {
    if (timeLeft > 0) return;

    const nextTime = Date.now() + DAY;
    localStorage.setItem("freeGenerationTime", nextTime);

    setAvailable((prev) => prev + 1);
    setTimeLeft(DAY);
  };

  const addGeneration = () => {
    setAvailable((prev) => prev + 1);
  };

  const formatTime = (ms) => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return `${hours}ч ${minutes}м ${seconds}с`;
  };

  return {
    available,
    addGeneration,
    handleFree,
    timeLeft,
    formatTime
  };
}
