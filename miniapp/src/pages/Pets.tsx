import { useStore } from '../lib/store';
import { SPECIES, levelFromXp, isSpeciesUnlocked } from '../lib/petlogic';
import type { PetSpecies } from '../lib/types';
import PetSprite from '../components/PetSprite';
import { haptic } from '../lib/telegram';

export default function Pets() {
  const { pet, setPet } = useStore();
  const lvl = levelFromXp(pet.xp);

  return (
    <div className="page">
      <div className="card">
        <div className="section-title-left">Твой питомец</div>
        <div className="active-pet">
          <PetSprite species={pet.species} size={120} />
          <div>
            <div className="pet-name">{pet.name}</div>
            <div className="pet-sub">Уровень {lvl.level} · {pet.xp} XP</div>
            <div className="xp-bar"><div className="xp-fill" style={{ width: `${lvl.progress}%` }} /></div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="section-title-left">Коллекция питомцев</div>
        <div className="pets-grid">
          {SPECIES.map((s) => {
            const unlocked = isSpeciesUnlocked(s.id, lvl.level);
            const active = pet.species === s.id;
            return (
              <button
                key={s.id}
                className={`pet-cell${active ? ' active' : ''}${unlocked ? '' : ' locked'}`}
                onClick={() => {
                  if (!unlocked) { haptic('error'); return; }
                  haptic('light');
                  setPet({ ...pet, species: s.id as PetSpecies });
                }}
              >
                <span className="pet-cell-emoji">{unlocked ? s.emoji : '🔒'}</span>
                <span className="pet-cell-label">{s.label}</span>
                <span className="pet-cell-hint">{unlocked ? (active ? 'Активен' : 'Выбрать') : s.unlockHint}</span>
              </button>
            );
          })}
        </div>
        <div className="small-text muted" style={{ marginTop: 10 }}>
          Прогресс (уровень и XP) общий — он зависит от регулярности ведения дневника. Новые питомцы открываются с ростом уровня.
        </div>
      </div>
    </div>
  );
}
