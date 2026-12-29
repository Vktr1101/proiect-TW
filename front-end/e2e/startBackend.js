// Porneste back-end-ul pe baza de test. Este apelat de Playwright, din folderul back-end
import createTestDatabase from '../../back-end/tests/globalSetup.js'
import { db, User } from '../../back-end/models/index.js'
import { USERS } from './config.js'

// Mai jos se sterg toate tabelele, deci refuzam orice alta baza
if (!db.config.database.endsWith('_test')) {
  throw new Error('Testele ruleaza doar pe o baza al carei nume se termina in _test')
}

await createTestDatabase()
db.options.logging = false
await db.sync({ force: true })
await User.bulkCreate(Object.values(USERS))

// Serverul porneste abia dupa ce datele sunt gata
await import('../../back-end/server.js')
