import { createRequire } from 'node:module'
import { afterEach, describe, expect, it } from 'vitest'
import {
  createSqliteDb,
  createUser,
  findUserByEmail,
  migrateSqlite,
} from '../src'
import type { D1Database } from '../src'
import { splitSqliteStatements } from '../src/database/migrations/sqlite/split-sql'

const require = createRequire(import.meta.url)
const BetterSqlite = require('better-sqlite3') as new (file: string) => {
  exec: (sql: string) => unknown
  prepare: (sql: string) => {
    all: (...params: unknown[]) => unknown[]
    run: (...params: unknown[]) => { changes: number, lastInsertRowid: number | bigint }
  }
  close: () => void
}

const open: Array<{ close: () => void }> = []

afterEach(() => {
  while (open.length > 0) {
    open.pop()?.close()
  }
})

function mockD1(sqlite: InstanceType<typeof BetterSqlite>): D1Database {
  return {
    prepare(query: string) {
      let params: unknown[] = []
      const statement = {
        bind(...values: unknown[]) {
          params = values
          return statement
        },
        async all<T = Record<string, unknown>>() {
          return { results: sqlite.prepare(query).all(...params) as T[] }
        },
        async run() {
          const info = sqlite.prepare(query).run(...params)
          return {
            meta: {
              changes: info.changes,
              last_row_id: Number(info.lastInsertRowid),
            },
          }
        },
      }
      return statement
    },
  }
}

describe('splitSqliteStatements', () => {
  it('keeps trigger bodies together', () => {
    const statements = splitSqliteStatements(`
      CREATE TABLE users (id INTEGER PRIMARY KEY);
      CREATE TRIGGER users_set_updated_at
        AFTER UPDATE ON users
        FOR EACH ROW
      BEGIN
        UPDATE users SET id = NEW.id WHERE id = NEW.id;
      END;
      CREATE INDEX users_id_idx ON users (id);
    `)
    expect(statements).toHaveLength(3)
    expect(statements[1]).toContain('CREATE TRIGGER users_set_updated_at')
    expect(statements[1]).toContain('END')
  })
})

describe('Cloudflare D1', () => {
  it('migrates, queries, and runs a Kysely transaction group', async () => {
    const sqlite = new BetterSqlite(':memory:')
    open.push(sqlite)
    const d1 = mockD1(sqlite)

    const first = await migrateSqlite({ d1 })
    expect(first.applied).toContain('001_initial_schema')
    const second = await migrateSqlite({ d1 })
    expect(second.alreadyApplied).toContain('001_initial_schema')

    const db = createSqliteDb({ d1 })
    try {
      const created = await db.transaction().execute(async (trx) => {
        return createUser(trx, {
          email: 'ada@example.com',
          password_hash: 'hash',
          role: 'owner',
        })
      })
      expect(created.email).toBe('ada@example.com')
      expect(await findUserByEmail(db, 'ada@example.com')).toMatchObject({
        email: 'ada@example.com',
        role: 'owner',
      })
    }
    finally {
      await db.destroy()
    }
  })
})
