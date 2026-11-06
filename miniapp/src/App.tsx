import { useState } from 'react';
import Home from './pages/Home';
import Add from './pages/Add';
import Diary from './pages/Diary';
import Pets from './pages/Pets';
import Stats from './pages/Stats';
import Achievements from './pages/Achievements';
import Profile from './pages/Profile';

type Tab = 'home' | 'add' | 'diary' | 'pets' | 'stats' | 'profile';

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '⌂', label: 'Главная' },
  { id: 'diary', icon: '▤', label: 'Дневник' },
  { id: 'pets', icon: '🐾', label: 'Питомцы' },
  { id: 'stats', icon: '📊', label: 'Статистика' },
  { id: 'profile', icon: '⚙', label: 'Профиль' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [achievementsOpen, setAchievementsOpen] = useState(false);

  if (achievementsOpen) {
    return (
      <div className="app">
        <div className="content">
          <Achievements onBack={() => setAchievementsOpen(false)} />
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="content">
        {tab === 'home' && <Home onAdd={() => setTab('add')} />}
        {tab === 'add' && <Add onClose={() => setTab('home')} />}
        {tab === 'diary' && <Diary />}
        {tab === 'pets' && <Pets />}
        {tab === 'stats' && <Stats onAchievements={() => setAchievementsOpen(true)} />}
        {tab === 'profile' && <Profile />}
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
