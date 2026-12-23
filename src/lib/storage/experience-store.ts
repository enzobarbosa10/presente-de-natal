/**
 * Envelope comum das experiências de presente publicadas (árvore, buquê e
 * futuras modalidades): id, tipo, versão do esquema e datas, com a
 * configuração própria dentro de `config`. É o formato que a API devolve.
 */
export interface StoredExperience<TType extends string = string, TConfig = unknown> {
  id: string;
  type: TType;
  schemaVersion: 1;
  config: TConfig;
  createdAt: string;
  updatedAt: string;
}
