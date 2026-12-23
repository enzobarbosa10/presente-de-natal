import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";

interface ItemControlsProps {
  index: number;
  total: number;
  itemLabel: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}

const iconButton =
  "grid size-10 place-items-center rounded-full text-sage transition-colors hover:bg-cream/8 hover:text-cream disabled:pointer-events-none disabled:opacity-30";

/** Reordenar e remover itens com botões (acessível por teclado e toque, sem arrastar). */
export function ItemControls({ index, total, itemLabel, onMove, onRemove }: ItemControlsProps) {
  return (
    <div className="flex items-center gap-0.5">
      <button
        type="button"
        className={iconButton}
        onClick={() => onMove(index - 1)}
        disabled={index === 0}
        aria-label={`Mover ${itemLabel} para cima`}
      >
        <ArrowUp className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={iconButton}
        onClick={() => onMove(index + 1)}
        disabled={index === total - 1}
        aria-label={`Mover ${itemLabel} para baixo`}
      >
        <ArrowDown className="size-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        className={`${iconButton} hover:bg-berry-500/15 hover:text-berry-400`}
        onClick={onRemove}
        aria-label={`Remover ${itemLabel}`}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
