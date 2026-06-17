import { useEffect, useState } from "react";

const INITIAL_GENERATIONS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

const AVAILABLE_KEY = "antihoroscope_available";
const NEXT_FREE_KEY = "antihoroscope_next_free_at";

function formatTimeLeft(ms) {
  if (ms <= 0) return "00:00:00";

  const totalSeconds = Math.floor(ms / 1000);
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const minutes = String(
    Math.floor((totalSeconds % 3600) / 60)
  ).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");

  return `${hours}:${minutes}:${seconds}`;
}

export function useFreeGeneration() {
  const [available, setAvailable] = useState(() => {
    const saved = localStorage.getItem(AVAILABLE_KEY);
    return saved === null ? INITIAL_GENERATIONS : Number(saved);
  });

  const [nextFreeAt, setNextFreeAt] = useState(() => {
    const saved = localStorage.getItem(NEXT_FREE_KEY);
    return saved ? Number(saved) : null;
  });

  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    localStorage.setItem(AVAILABLE_KEY, String(available));
  }, [available]);

  useEffect(() => {
    if (nextFreeAt) {
      localStorage.setItem(NEXT_FREE_KEY, String(nextFreeAt));
    } else {
      localStorage.removeItem(NEXT_FREE_KEY);
    }
  }, [nextFreeAt]);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const addGeneration = () => {
    setAvailable((prev) => prev + 1);
  };

  const addGenerations = (amount) => {
    setAvailable((prev) => prev + amount);
  };

  const decreaseGeneration = () => {
    setAvailable((prev) => Math.max(prev - 1, 0));
  };

  const canClaimFree = !nextFreeAt || now >= nextFreeAt;

  const claimDailyFree = () => {
    if (!canClaimFree) return;

    setAvailable((prev) => prev + 1);
    setNextFreeAt(Date.now() + DAY_MS);
  };

  const timeLeft = nextFreeAt
    ? formatTimeLeft(nextFreeAt - now)
    : "00:00:00";

  return {
    available,
    addGeneration,
    addGenerations,
    decreaseGeneration,
    claimDailyFree,
    canClaimFree,
    timeLeft
  };
}
