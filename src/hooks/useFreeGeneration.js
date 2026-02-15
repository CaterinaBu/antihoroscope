import { useState, useEffect } from "react";

export default function useFreeGeneration() {
  const [freeAvailableAt, setFreeAvailableAt] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);

  // Проверка при загрузке
  useEffect(() => {
    const saved = localStorage.getItem("freeAvailableAt");

    if (saved) {
      const diff = Number(saved) - Date.now();

      if (diff > 0) {
        setFreeAvailableAt(Number(saved));
        setTimeLeft(diff);
      } else {
        localStorage.removeItem("freeAvailableAt");
      }
    }
  }, []);

  // Таймер
  useEffect(() => {
    if (!freeAvailableAt) return;

    const interval = setInterval(() => {
      const diff = freeAvailableAt - Date.now();

      if (diff <= 0) {
        clearInterval(interval);
        setFreeAvailableAt(null);
        setTimeLeft(0);
        localStorage.removeItem("freeAvailableAt");
      } else {
        setTimeLeft(diff);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [freeAvailableAt]);

  const handleFree = (addGeneration) => {
    const next = Date.now() + 24 * 60 * 60 * 1000;

    addGeneration();
    setFreeAvailableAt(next);
    localStorage.setItem("freeAvailableAt", next);
  };

  const formatTime = () => {
    const total = Math.floor(timeLeft / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;

    return `${h}ч ${m}м ${s}с`;
  };

  return {
    timeLeft,
    handleFree,
    formatTime
  };
}
