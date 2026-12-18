import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from 'react';

type ThemePreference = 'system' | 'light' | 'dark';
type ResolvedTheme = 'light' | 'dark';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  toggleTheme: () => void;
  setPreference: (pref: ThemePreference) => void;
}

const STORAGE_KEY = 'dvppl-theme';

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const preference: ThemePreference = 'dark';
  const resolvedTheme: ResolvedTheme = 'dark';

  useEffect(() => {
    document.documentElement.classList.add('dark');
    try {
      localStorage.setItem(STORAGE_KEY, 'dark');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setPreference = (_pref: ThemePreference) => {
    document.documentElement.classList.add('dark');
  };

  const toggleTheme = () => {
    document.documentElement.classList.add('dark');
  };

  return (
    <ThemeContext.Provider
      value={{ preference, resolvedTheme, toggleTheme, setPreference }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return ctx;
}
