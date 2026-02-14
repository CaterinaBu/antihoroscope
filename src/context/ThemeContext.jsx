import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(
    localStorage.getItem("theme") || "light"
  );

  const [accent, setAccent] = useState(
    localStorage.getItem("accent") || "blue"
  );

  // Сохраняем тему
  useEffect(() => {
    localStorage.setItem("theme", theme);
  }, [theme]);

  // Сохраняем акцент
  useEffect(() => {
    localStorage.setItem("accent", accent);
  }, [accent]);

  // Применяем акцент к CSS
  useEffect(() => {
    const root = document.documentElement;

    if (accent === "orange") {
      root.style.setProperty("--vkui--color_accent", "#ff9500");
    }

    if (accent === "purple") {
      root.style.setProperty("--vkui--color_accent", "#8e44ad");
    }

    if (accent === "blue") {
      root.style.setProperty("--vkui--color_accent", "#3f8ae0");
    }
  }, [accent]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        accent,
        setAccent
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
