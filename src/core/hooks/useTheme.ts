import { useEffect, useState } from 'react';
import { db, getOrCreateSettings } from '../db/database';
import type { ThemeMode } from '../types';

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('parvareshyar-theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('parvareshyar-theme', theme);
  }, [theme]);

  useEffect(() => {
    getOrCreateSettings().then((s) => {
      if (s.theme && s.theme !== theme) {
        setThemeState(s.theme);
      }
    });
  }, []);

  const toggleTheme = async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setThemeState(next);
    const settings = await getOrCreateSettings();
    await db.settings.put({ ...settings, theme: next });
  };

  return { theme, toggleTheme };
}
