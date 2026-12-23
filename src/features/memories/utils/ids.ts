const ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Identificador curto e aleatório (criptograficamente seguro) para uso em URLs.
 * Evita caracteres ambíguos (0/O, 1/l/I) para facilitar a leitura do link.
 * Com 12 caracteres em um alfabeto de 57 símbolos, a colisão é desprezível.
 */
export function createId(length = 12): string {
  // Descarta bytes acima do maior múltiplo do alfabeto para não enviesar a distribuição.
  const limit = 256 - (256 % ALPHABET.length);
  let id = "";
  while (id.length < length) {
    const bytes = new Uint8Array(length * 2);
    crypto.getRandomValues(bytes);
    for (const byte of bytes) {
      if (byte < limit && id.length < length) id += ALPHABET[byte % ALPHABET.length];
    }
  }
  return id;
}

/** Ids de presente aceitos na URL: evita consultar o armazenamento com lixo. */
export function isValidPresentId(value: string): boolean {
  return /^[a-zA-Z0-9]{6,32}$/.test(value);
}
