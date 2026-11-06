import { useState } from 'react';
import Home from './pages/Home';
import Add from './pages/Add';
import Calendar from './pages/Calendar';
import Profile from './pages/Profile';

type Tab = 'home' | 'add' | 'calendar' | 'profile';

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'home', icon: '🏠', label: 'Дом' },
  { id: 'add', icon: '➕', label: 'Добавить' },
  { id: 'calendar', icon: '📅', label: 'Дневник' },
  { id: 'profile', icon: '⚙️', label: 'Профиль' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');

  return (
    <div className="app">
      <div className="content">
        {tab === 'home' && <Home onAdd={() => setTab('add')} />}
        {tab === 'add' && <Add />}
        {tab === 'calendar' && <Calendar />}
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
