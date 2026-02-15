import { useEffect, useState } from "react";

const ONE_DAY = 24 * 60 * 60 * 1000;

export function useFreeGeneration() {
  const [available, setAvailable] = useState(() => {
    const saved = localStorage.getItem("available");
    return saved ? Number(saved) : 5;
  });

  const [timeLeft, setTimeLeft] = useState(0);

  // Загружаем таймер при старте
  useEffect(() => {
    const lastClaim = localStorage.getItem("lastFree");

    if (lastClaim) {
      const diff = Date.now() - Number(lastClaim);

      if (diff < ONE_DAY) {
        setTimeLeft(ONE_DAY - diff);
      }
    }
  }, []);

  // Таймер обратного отсчёта
  useEffect(() => {
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1000) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1000;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft]);

  // Сохраняем количество генераций
  useEffect(() => {
    localStorage.setItem("available", available.toString());
  }, [available]);

  const addGeneration = () => {
    setAvailable((prev) => prev + 1);
  };

  const useOneGeneration = () => {
    if (available <= 0) return false;
    setAvailable((prev) => prev - 1);
    return true;
  };

  const claimFree = () => {
    if (timeLeft > 0) return;

    localStorage.setItem("lastFree", Date.now().toString());
    setTimeLeft(ONE_DAY);
    addGeneration();
  };

  const formatTime = () => {
    const hours = Math.floor(timeLeft / (1000 * 60 * 60));
    const minutes = Math.floor((timeLeft / (1000 * 60)) % 60);
    const seconds = Math.floor((timeLeft / 1000) % 60);

    return `${hours}ч ${minutes}м ${seconds}с`;
  };

  return {
    available,
    timeLeft,
    addGeneration,
    useOneGeneration,
    claimFree,
    formatTime
  };
}
