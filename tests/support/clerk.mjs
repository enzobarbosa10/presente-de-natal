// Dublê do Clerk: a sessão é a que o teste escolher.
let userId = null;

export function signIn(id) {
  userId = id;
}

export function signOut() {
  userId = null;
}

export async function auth() {
  return { userId };
}
