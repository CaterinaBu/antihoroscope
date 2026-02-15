import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState("light");
  const [accent, setAccent] = useState("purple");

  // 👇 ВОТ СЮДА — внутрь функции
  useEffect(() => {
    document.body.classList.remove("orange", "purple");
    document.body.classList.add(accent);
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
