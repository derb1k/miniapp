import { useState } from 'react';
import { useStore } from '../lib/store';
import { dailyNorm } from '../lib/types';
import type { PetState, UserProfile } from '../lib/types';
import { PET_SPECIES } from '../lib/pet';
import { isSpeciesUnlocked, levelFromXp, SPECIES } from '../lib/petlogic';

const UNLOCK_HINT: Record<PetState['species'], string> = Object.fromEntries(
  SPECIES.map((s) => [s.id, s.unlockHint || '']),
) as Record<PetState['species'], string>;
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

  // Числовое поле, которое можно полностью стереть (пустая строка), а не «залипать» на 0.
  // P1-аудит: невалидные/пустые значения НЕ пишем в профиль и не отправляем на сервер —
  // применяем число только после blur (или сразу, если значение корректно).
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const RANGE: Record<'age' | 'weight' | 'height', [number, number]> = {
    age: [10, 100], weight: [25, 350], height: [100, 250],
  };
  const numField = (key: 'age' | 'weight' | 'height', val: number) => {
    const draft = drafts[key];
    return {
      value: draft !== undefined ? draft : String(val || ''),
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        if (raw !== '' && Number.isNaN(Number(raw))) return; // мусор не пропускаем
        setDrafts((d) => ({ ...d, [key]: raw }));
        const n = Number(raw);
        const [lo, hi] = RANGE[key];
        // пока поле пустое или вне диапазона — в стор не пишем (старое значение сохраняется)
        if (raw !== '' && n >= lo && n <= hi) upd({ [key]: n } as Partial<UserProfile>);
      },
      onBlur: () => {
        setDrafts((d) => {
          const n = { ...d };
          const raw = d[key];
          delete n[key];
          if (raw !== undefined && raw !== '') {
            const v = Number(raw);
            const [lo, hi] = RANGE[key];
            if (!Number.isNaN(v)) upd({ [key]: Math.min(hi, Math.max(lo, v)) } as Partial<UserProfile>);
          }
          return n;
        });
      },
    };
  };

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
            <input type="number" inputMode="numeric" placeholder="—" {...numField('age', profile.age)} />
          </label>
        </div>
        <div className="field-row">
          <label className="field">Вес, кг
            <input type="number" inputMode="decimal" step="0.1" placeholder="—" {...numField('weight', profile.weight)} />
          </label>
          <label className="field">Рост, см
            <input type="number" inputMode="numeric" placeholder="—" {...numField('height', profile.height)} />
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
          {(Object.keys(PET_SPECIES) as PetState['species'][]).map((s) => {
            const unlocked = isSpeciesUnlocked(s, levelFromXp(pet.xp).level);
            return (
              <button
                key={s}
                className={pet.species === s ? 'chip active' : unlocked ? 'chip' : 'chip disabled'}
                disabled={!unlocked}
                title={unlocked ? '' : UNLOCK_HINT[s]}
                onClick={() => { if (unlocked) updPet({ species: s }); }}
              >
                {unlocked ? PET_SPECIES[s].baby : '🔒'} {PET_SPECIES[s].label}
              </button>
            );
          })}
        </div>
        {!isSpeciesUnlocked('dog', levelFromXp(pet.xp).level) && (
          <div className="meal-sub" style={{ marginTop: 6 }}>Собачка откроется на уровне 2, морская свинка — на уровне 3. Больше ведёшь дневник — быстрее откроешь! 📖</div>
        )}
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
