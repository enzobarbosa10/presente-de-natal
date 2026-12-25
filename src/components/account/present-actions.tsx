"use client";

import { QrCode, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PresentQrCode } from "@/components/experience/present-qr-code";
import { ShareButton } from "@/components/experience/share-button";
import { apiFetch } from "@/lib/api/client";
import { StorageError, storageErrorMessage } from "@/lib/storage/errors";

/** O buquê não guarda o nome de quem recebe, por isso só a árvore o informa. */
type PresentActionsProps = { kind: "tree"; id: string; recipientName: string } | { kind: "bouquet"; id: string };

/** Compartilhar, QR Code e remoção de um item da lista "Meus presentes". */
export function PresentActions(props: PresentActionsProps) {
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const isTree = props.kind === "tree";
  const path = isTree ? `/presente/${props.id}` : `/buque/${props.id}`;
  const openQrCode = () => setQrUrl(new URL(path, window.location.origin).toString());

  return (
    <>
      {isTree ? (
        <ShareButton path={path} recipientName={props.recipientName} />
      ) : (
        <ShareButton path={path} title="Buquê de Palavras" text="Fiz um buquê de palavras para você." />
      )}
      <Button variant="ghost" size="sm" onClick={openQrCode}>
        <QrCode className="size-4" aria-hidden="true" /> QR Code
      </Button>
      <RemoveButton {...props} />
      <Modal
        open={qrUrl !== null}
        onClose={() => setQrUrl(null)}
        title={isTree ? `QR Code do presente de ${props.recipientName}` : "QR Code do buquê de palavras"}
        size="sm"
      >
        <div className="px-6 pt-2 pb-6">
          {qrUrl ? (
            <PresentQrCode
              url={qrUrl}
              {...(isTree
                ? { fileName: `presente-${props.recipientName}` }
                : {
                    fileName: "buque-de-palavras",
                    label: "QR Code com o link do buquê",
                    caption: "Aponte a câmera do celular para abrir o buquê.",
                  })}
            />
          ) : null}
        </div>
      </Modal>
    </>
  );
}

function RemoveButton(props: PresentActionsProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, startRefresh] = useTransition();
  const busy = removing || refreshing;
  const isTree = props.kind === "tree";

  // A transição mantém o modal em "Removendo…" até a lista nova chegar.
  const refreshList = () =>
    startRefresh(() => {
      router.refresh();
      setConfirming(false);
    });

  async function remove() {
    setRemoving(true);
    setError(null);
    try {
      await apiFetch(isTree ? `/api/presents/${props.id}` : `/api/experiences/${props.id}`, { method: "DELETE" });
      refreshList();
    } catch (failure) {
      if (failure instanceof StorageError && failure.code === "not-found") {
        // Já foi removido em outra aba ou aparelho: basta atualizar a lista.
        refreshList();
      } else {
        // "unknown" fala em salvar; aqui a ação é outra.
        setError(
          failure instanceof StorageError && failure.code !== "unknown"
            ? storageErrorMessage(failure)
            : "Não foi possível remover agora. Tente de novo em instantes.",
        );
        // O Esc fecha o modal mesmo durante a remoção; a falha precisa aparecer.
        setConfirming(true);
      }
    } finally {
      setRemoving(false);
    }
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setError(null);
          setConfirming(true);
        }}
      >
        <Trash2 className="size-4" aria-hidden="true" /> Remover
      </Button>
      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={isTree ? `Remover o presente de ${props.recipientName}?` : "Remover este buquê?"}
        size="sm"
      >
        <div className="space-y-5 px-6 pt-3 pb-6">
          <p className="text-sm leading-relaxed text-sage">
            O link e o QR Code deixam de abrir para todo mundo, inclusive para quem já os recebeu. Não dá para desfazer.
            {isTree ? " As fotos enviadas não são apagadas do servidor por esta ação." : null}
          </p>
          {error ? (
            <p role="alert" className="text-sm text-berry-300">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button variant="danger" size="sm" disabled={busy} onClick={() => void remove()}>
              {busy ? "Removendo…" : "Remover"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
