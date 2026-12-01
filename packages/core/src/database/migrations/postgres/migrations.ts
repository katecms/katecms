import { assertMigrationList } from '../plan'
import { id, sql } from './001_initial_schema'

export const migrations = [
  { id, sql },
]

assertMigrationList(migrations)
