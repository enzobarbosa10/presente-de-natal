// Dublê do driver do Neon. Guarda as consultas executadas e responde com as
// linhas combinadas pelo teste, escolhidas por operação e tabela (nunca pelo
// texto exato do SQL, que pode mudar sem mudar o comportamento).

/** Consultas executadas: { text, params, write, transaction }. */
export const queries = [];
let answers = [];

export function resetDb() {
  queries.length = 0;
  answers = [];
}

const TARGETS = {
  select: (table) => new RegExp(`\\b(from|join)\\s+${table}\\b`),
  insert: (table) => new RegExp(`\\binsert\\s+into\\s+${table}\\b`),
  update: (table) => new RegExp(`\\bupdate\\s+${table}\\b`),
  delete: (table) => new RegExp(`\\bdelete\\s+from\\s+${table}\\b`),
};
const WRITE = /\b(insert\s+into|delete\s+from|update\s+\w+(\s+(as\s+)?\w+)?\s+set)\b/;

function matches(query, operation, table) {
  if (operation === "select" && query.write) return false;
  return TARGETS[operation](table).test(query.text);
}

/**
 * Combina a resposta de uma operação numa tabela. `rows` pode ser uma lista,
 * um erro ou uma função da consulta; devolver undefined passa para a próxima
 * resposta. A combinada por último vence; sem nenhuma, o banco devolve [].
 */
export function answer(operation, table, rows) {
  answers.unshift({ operation, table, rows });
}

/** Consultas executadas de uma operação numa tabela. */
export function executed(operation, table) {
  return queries.filter((query) => matches(query, operation, table));
}

export function writes() {
  return queries.filter((query) => query.write);
}

function respond(query) {
  for (const { operation, table, rows } of answers) {
    if (!matches(query, operation, table)) continue;
    const result = typeof rows === "function" ? rows(query) : rows;
    if (result instanceof Error) throw result;
    if (result !== undefined) return result;
  }
  return [];
}

/** Como no driver real, a consulta só roda quando aguardada ou posta numa transação. */
class Query {
  constructor(parts, values) {
    this.parts = parts;
    this.values = values;
  }

  compile(params = []) {
    let text = this.parts[0];
    this.values.forEach((value, index) => {
      // Um sql`` dentro de outro é um trecho, não um parâmetro.
      text += value instanceof Query ? value.compile(params).text : `$${params.push(value)}`;
      text += this.parts[index + 1];
    });
    return { text, params };
  }

  run(transaction = false) {
    const { text, params } = this.compile();
    const plain = text.replace(/--.*$/gm, " ").replace(/\s+/g, " ").trim().toLowerCase();
    const query = { text: plain, params, write: WRITE.test(plain), transaction };
    queries.push(query);
    return respond(query);
  }

  then(resolve, reject) {
    return new Promise((done) => done(this.run())).then(resolve, reject);
  }

  catch(reject) {
    return this.then(undefined, reject);
  }
}

export function neon() {
  const sql = (parts, ...values) => new Query(parts, values);
  sql.transaction = async (input) => {
    const list = typeof input === "function" ? input(sql) : input;
    return list.map((query) => query.run(true));
  };
  return sql;
}
