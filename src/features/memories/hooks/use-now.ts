"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, 1000);
  return () => window.clearInterval(timer);
}

// O snapshot é o segundo atual: estável entre leituras dentro do mesmo segundo.
const getSnapshot = () => Math.floor(Date.now() / 1000);
// No servidor (e na hidratação) não há "agora" confiável: o contador mostra um placeholder.
const getServerSnapshot = () => null;

/** Relógio que atualiza a cada segundo. Retorna null durante a renderização no servidor. */
export function useNow(): Date | null {
  const seconds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return seconds === null ? null : new Date(seconds * 1000);
}
