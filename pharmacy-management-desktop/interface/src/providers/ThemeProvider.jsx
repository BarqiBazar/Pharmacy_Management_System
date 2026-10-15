import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
// Vite gives us the served URL of the dark theme stylesheet without bundling/
// injecting it, so we can attach it on demand and detach it to fall back to the
// (bundled) light theme.
import darkThemeUrl from "primereact/resources/themes/lara-dark-blue/theme.css?url";

const STORAGE_KEY = "app-theme";
const DARK_LINK_ID = "prime-theme-dark";

const ThemeContext = createContext({
  theme: "light",
  isDark: false,
  toggleTheme: () => {},
  setTheme: () => {},
});

export const useTheme = () => useContext(ThemeContext);

const getInitialTheme = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
};

/**
 * Applies (or removes) the dark theme:
 *  - toggles the `dark` class on <html> so Tailwind `dark:` styles + our global
 *    dark overrides kick in
 *  - attaches/detaches the PrimeReact dark theme stylesheet, which restyles every
 *    PrimeReact component (dialogs, tables, inputs, menubar, buttons, …)
 */
const applyTheme = (theme) => {
  const isDark = theme === "dark";
  document.documentElement.classList.toggle("dark", isDark);

  let link = document.getElementById(DARK_LINK_ID);
  if (isDark && !link) {
    link = document.createElement("link");
    link.id = DARK_LINK_ID;
    link.rel = "stylesheet";
    link.href = darkThemeUrl;
    document.head.appendChild(link);
  } else if (!isDark && link) {
    link.remove();
  }
};

export const ThemeProvider = ({ children }) => {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* ignore persistence errors (private mode, etc.) */
    }
  }, [theme]);

  const toggleTheme = useCallback(
    () => setTheme((prev) => (prev === "dark" ? "light" : "dark")),
    []
  );

  return (
    <ThemeContext.Provider
      value={{ theme, isDark: theme === "dark", toggleTheme, setTheme }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export default ThemeProvider;
