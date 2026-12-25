// Dublê de next/server: guarda o que o servidor deixou para depois da resposta.
const pending = [];

export function after(task) {
  pending.push(task);
}

/** Executa as tarefas adiadas, como o Next faz depois de responder. */
export async function runAfterTasks() {
  for (const task of pending.splice(0)) await (typeof task === "function" ? task() : task);
}
