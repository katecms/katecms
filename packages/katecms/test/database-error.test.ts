import { describe, expect, it } from 'vitest'
import { describeDatabaseError } from '../src/runtime/server/utils/database-error-message'

describe('describeDatabaseError', () => {
  it('names a missing database from the Postgres code, even when the text is not UTF-8', () => {
    const error = Object.assign(new Error('���� ������ "katecms" �� ����������'), { code: '3D000' })
    expect(describeDatabaseError(error)).toBe('Database "katecms" does not exist.')
  })

  it('reads the code from a wrapped cause', () => {
    const cause = Object.assign(new Error('connection failure'), { code: 'ECONNREFUSED' })
    expect(describeDatabaseError(new Error('query failed', { cause }))).toBe('Could not connect to the database.')
  })

  it('leaves ordinary errors alone', () => {
    expect(describeDatabaseError(new Error('An entry with this slug already exists.'))).toBeUndefined()
    expect(describeDatabaseError(Object.assign(new Error('duplicate'), { code: '23505' }))).toBeUndefined()
  })
})
