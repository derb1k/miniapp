import { useStore } from '../lib/store';
import { dailyNorm } from '../lib/types';
import type { PetState, UserProfile } from '../lib/types';
import { PET_SPECIES } from '../lib/pet';
import { userName } from '../lib/telegram';
import { useTheme } from '../lib/theme';

const ACTIVITIES: { v: number; label: string }[] = [
  { v: 1.2, label: 'Минимальная (офис)' },
  { v: 1.375, label: 'Лёгкая (1-3 трен./нед)' },
  { v: 1.55, label: 'Средняя (3-5 трен./нед)' },
  { v: 1.725, label: 'Высокая (6-7 трен./нед)' },
  { v: 1.9, label: 'Очень высокая / физ. труд' },
];

export default function Profile() {
  const { profile, setProfile, pet, setPet, streak } = useStore();
  const [theme, setTheme] = useTheme();
  const norm = dailyNorm(profile);

  const upd = (patch: Partial<UserProfile>) => setProfile({ ...profile, ...patch });
  const updPet = (patch: Partial<PetState>) => setPet({ ...pet, ...patch });

  return (
    <div className="page">
      <div className="card">
        <div className="section-title">👤 {userName()}, параметры</div>
        <div className="field-row">
          <label className="field">Пол
            <select value={profile.gender} onChange={(e) => upd({ gender: e.target.value as 'm' | 'f' })}>
              <option value="m">Мужской</option><option value="f">Женский</option>
            </select>
          </label>
          <label className="field">Возраст
            <input type="number" inputMode="numeric" value={profile.age}
              onChange={(e) => upd({ age: Number(e.target.value) || 0 })} />
          </label>
        </div>
        <div className="field-row">
          <label className="field">Вес, кг
            <input type="number" inputMode="decimal" value={profile.weight}
              onChange={(e) => upd({ weight: Number(e.target.value) || 0 })} />
          </label>
          <label className="field">Рост, см
            <input type="number" inputMode="numeric" value={profile.height}
              onChange={(e) => upd({ height: Number(e.target.value) || 0 })} />
          </label>
        </div>
        <label className="field">Активность
          <select value={profile.activity} onChange={(e) => upd({ activity: Number(e.target.value) })}>
            {ACTIVITIES.map((a) => <option key={a.v} value={a.v}>{a.label}</option>)}
          </select>
        </label>
        <div className="chips">
          {([['lose', '📉 Похудеть'], ['maintain', '⚖️ Поддержать'], ['gain', '📈 Набрать']] as const).map(([v, l]) => (
            <button key={v} className={profile.goal === v ? 'chip active' : 'chip'} onClick={() => upd({ goal: v })}>{l}</button>
          ))}
        </div>
        <div className="norm-box">Твоя суточная норма: <b>{norm} ккал</b> 🔥 стрик {streak()} дн.</div>
      </div>

      <div className="card">
        <div className="section-title">🐾 Питомец</div>
        <div className="chips">
          {(Object.keys(PET_SPECIES) as PetState['species'][]).map((s) => (
            <button key={s} className={pet.species === s ? 'chip active' : 'chip'} onClick={() => updPet({ species: s })}>
              {PET_SPECIES[s].baby} {PET_SPECIES[s].label}
            </button>
          ))}
        </div>
        <label className="field">Имя питомца
          <input value={pet.name} onChange={(e) => updPet({ name: e.target.value })} maxLength={20} />
        </label>
      </div>

      <div className="card">
        <div className="section-title">🎨 Оформление</div>
        <div className="chips">
          {([['light', '☀️ Светлая'], ['dark', '🌙 Тёмная'], ['custom', '🎨 Своя']] as const).map(([v, l]) => (
            <button key={v} className={theme.mode === v ? 'chip active' : 'chip'} onClick={() => setTheme({ mode: v })}>{l}</button>
          ))}
        </div>
        {theme.mode === 'custom' && (
          <div className="field-row">
            <label className="field">Основной цвет
              <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(theme.primary) ? theme.primary : '#6c8f70'}
                onChange={(e) => setTheme({ primary: e.target.value })} />
            </label>
            <label className="field">Фон
              <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(theme.background) ? theme.background : '#f7f5ef'}
                onChange={(e) => setTheme({ background: e.target.value })} />
            </label>
          </div>
        )}
        {theme.mode !== 'custom' && (
          <div className="small-text muted">В режиме «Своя палитра» можно выбрать основные цвета приложения.</div>
        )}
      </div>

      <div className="card muted small-text">
        ⚙️ Сейчас данные хранятся локально в этом устройстве (MVP). В Этапе 7 подключается backend на Node.js + PostgreSQL — история станет доступной с любого устройства и появится общий рейтинг с друзьями.
      </div>
    </div>
  );
}
