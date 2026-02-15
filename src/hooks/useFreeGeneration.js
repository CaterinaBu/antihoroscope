import { useEffect, useState } from "react";

const DAY = 24 * 60 * 60 * 1000;

export function useFreeGeneration() {
  const [available, setAvailable] = useState(5);
  const [timeLeft, setTimeLeft] = useState(0);

  // ===== При старте проверяем localStorage =====
  useEffect(() => {
    const storedAvailable = localStorage.getItem("available");
    const lastFreeTime = localStorage.getItem("lastFreeTime");

    if (storedAvailable) {
      setAvailable(Number(storedAvailable));
    }

    if (lastFreeTime) {
      const diff = Date.now() - Number(lastFreeTime);
      if (diff < DAY) {
        setTimeLeft(DAY - diff);
      }
    }
  }, []);

  // ===== Таймер =====
  useEffect(() => {
    if (timeLeft <= 0) return;

    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1000) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1000;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timeLeft]);

  // ===== Получить бесплатную =====
  const handleFree = () => {
    if (timeLeft > 0) return;

    setAvailable(prev => {
      const updated = prev + 1;
      localStorage.setItem("available", updated);
      return updated;
    });

    localStorage.setItem("lastFreeTime", Date.now());
    setTimeLeft(DAY);
  };

  // ===== Добавить вручную (для генераций) =====
  const addGeneration = () => {
    setAvailable(prev => {
      const updated = prev + 1;
      localStorage.setItem("available", updated);
      return updated;
    });
  };

  const decreaseGeneration = () => {
    setAvailable(prev => {
      const updated = prev - 1;
      localStorage.setItem("available", updated);
      return updated;
    });
  };

  // ===== Формат времени =====
  const formatTime = (ms) => {
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    return `${h.toString().padStart(2,"0")}:${m
      .toString()
      .padStart(2,"0")}:${s.toString().padStart(2,"0")}`;
  };

  return {
    available,
    handleFree,
    timeLeft,
    formatTime,
    addGeneration,
    decreaseGeneration
  };
}
