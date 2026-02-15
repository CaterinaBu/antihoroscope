import { createContext, useContext, useState, useEffect } from "react";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(
    localStorage.getItem("theme") || "light"
  );

  const [accent, setAccent] = useState(
    localStorage.getItem("accent") || "orange"
  );

  useEffect(() => {
    localStorage.setItem("theme", theme);
    localStorage.setItem("accent", accent);

    document.body.classList.remove("orange", "purple");
    document.body.classList.add(accent);
  }, [theme, accent]);

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, accent, setAccent }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
