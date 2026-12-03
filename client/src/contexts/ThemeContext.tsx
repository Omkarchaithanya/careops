import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

type Theme = "light" | "dark";
interface ThemeContextType {
  theme: Theme;
  toggleTheme?: () => void;
  switchable: boolean;
}
const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({
  children,
  defaultTheme = "light",
  switchable = false,
}: {
  children: ReactNode;
  defaultTheme?: Theme;
  switchable?: boolean;
}) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (switchable) {
      try {
        const saved = localStorage.getItem("theme");
        if (saved === "light" || saved === "dark") return saved;
      } catch {
        /* Appearance works without persistent browser storage. */
      }
    }
    return defaultTheme;
  });
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    if (switchable) {
      try {
        localStorage.setItem("theme", theme);
      } catch {
        /* Keep preference in memory. */
      }
    }
  }, [theme, switchable]);
  return (
    <ThemeContext.Provider
      value={{
        theme,
        switchable,
        toggleTheme: switchable
          ? () => setTheme(current => (current === "light" ? "dark" : "light"))
          : undefined,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used within ThemeProvider");
  return value;
}
