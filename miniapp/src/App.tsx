import { useEffect, useState } from 'react';
import Home from './pages/Home';
import Add from './pages/Add';
import Diary from './pages/Diary';
import Pets from './pages/Pets';
import Stats from './pages/Stats';
import Achievements from './pages/Achievements';
import Profile from './pages/Profile';
import { useTheme } from './lib/theme';
import { getSyncStatus, onSyncStatus, retryPush } from './lib/api';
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
  useTheme(); // применяет сохранённую тему (светлая/тёмная/пользовательская); редактируется в Профиле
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
      <SyncBadge />
      <div className="content">
        {tab === 'home' && <Home onAdd={() => openAdd({ from: 'home' })} />}
        {tab === 'add' && <Add onClose={closeAdd} date={addTarget?.date} preselectedType={addTarget?.mealType} />}
        {tab === 'diary' && <Diary onAdd={(date) => openAdd({ date, from: 'diary' })} />}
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

/** Видимый статус синхронизации (P1-аудит): показываем только проблемы + кнопка повтора */
function SyncBadge() {
  const [st, setSt] = useState(getSyncStatus());
  useEffect(() => onSyncStatus(setSt), []);
  if (st !== 'offline' && st !== 'error') return null;
  return (
    <div
      style={{
        position: 'sticky', top: 0, zIndex: 30, display: 'flex', alignItems: 'center',
        gap: 8, padding: '6px 12px', fontSize: 12,
        background: st === 'offline' ? 'rgba(255,159,10,.15)' : 'rgba(255,69,58,.12)',
        color: st === 'offline' ? '#b26a00' : '#c0392b',
      }}
    >
      <span>{st === 'offline' ? '📴 Нет связи — данные сохраняются на устройстве' : '⚠️ Не удалось синхронизировать'}</span>
      <button
        style={{ marginLeft: 'auto', border: 'none', background: 'transparent', textDecoration: 'underline', cursor: 'pointer', fontSize: 12 }}
        onClick={() => retryPush()}
      >
        Повторить
      </button>
    </div>
  );
}
