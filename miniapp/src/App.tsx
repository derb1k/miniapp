import { useState } from 'react';
import Home from './pages/Home';
import Add from './pages/Add';
import Diary from './pages/Diary';
import Pets from './pages/Pets';
import Stats from './pages/Stats';
import Achievements from './pages/Achievements';
import Profile from './pages/Profile';
import { useTheme } from './lib/theme';
import type { MealType } from './lib/types';

type Tab = 'home' | 'add' | 'diary' | 'pets' | 'stats' | 'profile';

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '⌂', label: 'Главная' },
  { id: 'diary', icon: '▤', label: 'Дневник' },
  { id: 'pets', icon: '🐾', label: 'Питомцы' },
  { id: 'stats', icon: '📊', label: 'Статистика' },
  { id: 'profile', icon: '⚙', label: 'Профиль' },
];

interface AddTarget {
  date?: string;
  mealType?: MealType;
  /** куда вернуться после добавления */
  from: Tab;
}

export default function App() {
  const [theme] = useTheme(); // применяет сохранённую тему (светлая/тёмная/пользовательская)
  const [tab, setTab] = useState<Tab>('home');
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [ addTarget, setAddTarget ] = useState<AddTarget | null>(null);

  if (achievementsOpen) {
    return (
      <div className="app">
        <div className="content">
          <Achievements onBack={() => setAchievementsOpen(false)} />
        </div>
      </div>
    );
  }

  const openAdd = (t: AddTarget) => {
    setAddTarget(t);
    setTab('add');
  };

  const closeAdd = () => {
    const back = addTarget?.from ?? 'home';
    setAddTarget(null);
    setTab(back);
  };

  return (
    <div className="app">
      <div className="content">
        {tab === 'home' && <Home onAdd={() => openAdd({ from: 'home' })} />}
        {tab === 'add' && <Add onClose={closeAdd} date={addTarget?.date} preselectedType={addTarget?.mealType} />}
        {tab === 'diary' && <Diary onAdd={(date) => openAdd({ date, from: 'diary' })} />}
        {tab === 'pets' && <Pets />}
        {tab === 'stats' && <Stats onAchievements={() => setAchievementsOpen(true)} />}
        {tab === 'profile' && <Profile theme={theme} />}
      </div>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'tab active' : 'tab'} onClick={() => setTab(t.id)}>
            <span className="tab-icon">{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
