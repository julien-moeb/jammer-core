import { getExercise } from '../data/exercises';

/** Choix des exercices concernés par une douleur. */
export function PainPicker({ ids, selected, onChange }: { ids: string[]; selected: string[]; onChange: (s: string[]) => void }) {
  const unique = [...new Set(ids)].filter((id) => getExercise(id).category === 'strength');
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {unique.map((id) => {
        const on = selected.includes(id);
        return (
          <button
            key={id}
            className={`chip text-[14px] ${on ? 'chip-on' : ''}`}
            onClick={() => onChange(on ? selected.filter((x) => x !== id) : [...selected, id])}
          >
            {getExercise(id).name}
          </button>
        );
      })}
    </div>
  );
}
