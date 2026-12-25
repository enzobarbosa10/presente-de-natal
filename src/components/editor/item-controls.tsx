import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Depois de mover, remover ou adicionar um item, o botão usado some ou fica
 * desabilitado e o foco se perderia. `follow` leva o foco ao primeiro id que
 * existir e estiver habilitado na lista já atualizada, e devolve em `message`
 * o texto a anunciar numa região role="status".
 */
export function useItemFollow() {
  const [message, setMessage] = useState("");
  const pending = useRef<readonly string[]>([]);

  useEffect(() => {
    const ids = pending.current;
    pending.current = [];
    for (const id of ids) {
      const element = document.getElementById(id);
      if (element && !element.matches(":disabled")) {
        element.focus();
        return;
      }
    }
  });

  const follow = useCallback((ids: readonly string[], text: string) => {
    pending.current = ids;
    setMessage(text);
  }, []);

  return { message, follow };
}

/** Ids que recebem o foco depois de mover um item: o mesmo botão ou, no fim da lista, o oposto. */
export function moveFocusIds(itemId: string, from: number, to: number): string[] {
  return to < from ? [`${itemId}-up`, `${itemId}-down`] : [`${itemId}-down`, `${itemId}-up`];
}

interface ItemControlsProps {
  itemId: string;
  index: number;
  total: number;
  itemLabel: string;
  onMove: (to: number) => void;
  onRemove: () => void;
}

const iconButton =
  "grid size-11 scroll-my-28 place-items-center rounded-full text-sage transition-colors hover:bg-cream/8 hover:text-cream disabled:pointer-events-none disabled:opacity-30";

/** Reordenar e remover itens com botões (acessível por teclado e toque, sem arrastar). */
export function ItemControls({ itemId, index, total, itemLabel, onMove, onRemove }: ItemControlsProps) {
  return (
    <div className="flex items-center">
      <button
        id={`${itemId}-up`}
        type="button"
        className={iconButton}
        onClick={() => onMove(index - 1)}
        disabled={index === 0}
        aria-label={`Mover ${itemLabel} para cima`}
      >
        <ArrowUp className="size-4" aria-hidden="true" />
      </button>
      <button
        id={`${itemId}-down`}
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
        className={`${iconButton} hover:bg-berry-500/15 hover:text-berry-300`}
        onClick={onRemove}
        aria-label={`Remover ${itemLabel}`}
      >
        <Trash2 className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
