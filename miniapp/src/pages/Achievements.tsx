import { useStore } from '../lib/store';
import { ACHIEVEMENTS, levelFromXp } from '../lib/petlogic';

export default function Achievements({ onBack }: { onBack?: () => void }) {
  const { pet, meals } = useStore();
  const owned = new Set(pet.achievements ?? []);
  const lvl = levelFromXp(pet.xp);
  return (
    <div className="page">
      {onBack && <button className="back" onClick={onBack}>← Назад</button>}
      <div className="card center">
        <div className="section-title-left">Опыт и уровни</div>
        <div className="pet-sub">Уровень {lvl.level} · {pet.xp} XP ({lvl.intoLevel}/{lvl.needed} до следующего)</div>
        <div className="xp-bar" style={{ marginTop: 8 }}><div className="xp-fill" style={{ width: `${lvl.progress}%` }} /></div>
        <div className="small-text muted" style={{ marginTop: 10 }}>
          Опыт начисляется за ведение дневника: первая запись дня +10, новый приём пищи +5, полный дневник за день +15, поглаживание питомца +1. Не за калории — переедание питомцу не на пользу 🐾
        </div>
      </div>
      <div className="card">
        <div className="section-title-left">Достижения ({owned.size}/{ACHIEVEMENTS.length})</div>
        {ACHIEVEMENTS.map((a) => (
          <div key={a.id} className={`ach-row${owned.has(a.id) ? ' owned' : ''}`}>
            <span className="ach-emoji">{owned.has(a.id) ? a.emoji : '🔒'}</span>
            <div>
              <div className="meal-name">{a.title}</div>
              <div className="meal-sub">{a.desc}</div>
            </div>
          </div>
        ))}
        <div className="small-text muted" style={{ marginTop: 8 }}>Всего записей: {meals.length}</div>
      </div>
    </div>
  );
}
