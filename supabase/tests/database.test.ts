// @vitest-environment node
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeEach, describe, expect, it } from 'vitest'

const ANA = '00000000-0000-0000-0000-00000000000a'
const LUIS = '00000000-0000-0000-0000-00000000000b'
const MIGRATIONS = new URL('../migrations/', import.meta.url)

// Minimal stand-in for what the Supabase platform provides, including its permissive grants.
const PLATFORM = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`

let db: PGlite

async function runAs<T>(role: string, sql: string, params: unknown[] = [], userId = '') {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId])
    await tx.exec(`set local role ${role}`)
    return (await tx.query<T>(sql, params)).rows
  })
}
const asUser = <T>(userId: string, sql: string, params?: unknown[]) =>
  runAs<T>('authenticated', sql, params, userId)

async function createAccount(userId: string, initialBalance = 0) {
  const [row] = await asUser<{ id: string }>(userId,
    `insert into accounts (name, type, initial_balance) values ('Ocio', 'leisure', $1) returning id`,
    [initialBalance])
  return row.id
}
async function categoryId(userId: string, name: string) {
  const [row] = await asUser<{ id: string }>(userId, 'select id from categories where name = $1', [name])
  return row.id
}
async function createToken(userId: string) {
  const [row] = await asUser<{ token: string }>(userId, 'select create_ingest_token() as token')
  return row.token
}
async function ingest(token: string, amount = 12.5, merchant = 'Mercadona', card = 'Visa') {
  const hash = createHash('sha256').update(token).digest('hex')
  const [row] = await runAs<{ id: string | null }>('service_role',
    `select ingest_payment($1, $2, $3, $4, '{}') as id`, [hash, amount, merchant, card])
  return row.id
}
const confirm = (userId: string, id: string | null, account: string, category: string, amount = 12.5) =>
  asUser(userId, 'select confirm_transaction($1, $2, $3, $4)', [id, amount, account, category])

beforeEach(async () => {
  db = new PGlite()
  await db.exec(PLATFORM)
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'))
  }
  await db.query('insert into auth.users values ($1), ($2)', [ANA, LUIS])
})

describe('access control', () => {
  it('creates default categories that only their owner can see', async () => {
    const rows = await asUser<{ user_id: string }>(ANA, 'select user_id from categories')
    expect(rows).toHaveLength(11)
    expect(rows.every((row) => row.user_id === ANA)).toBe(true)
  })

  it('stops a user from writing into or referencing another user\'s data', async () => {
    const account = await createAccount(ANA)
    const category = await categoryId(LUIS, 'Comida')
    await expect(asUser(LUIS, `insert into accounts (user_id, name, type) values ($1, 'X', 'cash')`, [ANA]))
      .rejects.toThrow(/row-level security/)
    await expect(asUser(LUIS,
      `insert into transactions (type, amount, account_id, category_id) values ('expense', 1, $1, $2)`,
      [account, category])).rejects.toThrow(/foreign key/)
  })

  it('denies anonymous access and hides token hashes', async () => {
    await createToken(ANA)
    await expect(runAs('anon', 'select * from transactions')).rejects.toThrow(/permission denied/)
    await expect(asUser(ANA, 'select token_hash from ingest_tokens')).rejects.toThrow(/permission denied/)
    await expect(asUser(ANA, `select ingest_payment('x', 1, 'x', 'x', '{}')`)).rejects.toThrow(/permission denied/)
    expect(await asUser(ANA, 'select id from ingest_tokens')).toHaveLength(1)
    expect(await asUser(LUIS, 'select id from ingest_tokens')).toHaveLength(0)
  })
})

describe('payment ingestion', () => {
  it('never lets a user bring a revoked token back', async () => {
    const revoked = await createToken(ANA)
    await createToken(ANA)

    await expect(asUser(ANA, 'update ingest_tokens set revoked_at = null'))
      .rejects.toThrow(/row-level security/)
    expect(await ingest(revoked)).toBeNull()
  })

  it('allows a single active token per user', async () => {
    await createToken(ANA)

    await expect(db.query(
      `insert into ingest_tokens (user_id, token_hash) values ($1, 'another')`, [ANA],
    )).rejects.toThrow(/unique/)
    await createToken(LUIS)
  })

  it('rejects unknown, replaced and revoked tokens without saving anything', async () => {
    const replaced = await createToken(ANA)
    const revoked = await createToken(ANA)
    await asUser(ANA, 'update ingest_tokens set revoked_at = now() where revoked_at is null')
    expect(await ingest('unknown')).toBeNull()
    expect(await ingest(replaced)).toBeNull()
    expect(await ingest(revoked)).toBeNull()
    expect(await asUser(ANA, 'select id from transactions')).toHaveLength(0)
  })

  it('saves a pending payment and assigns the linked account', async () => {
    const account = await createAccount(ANA)
    await asUser(ANA, `insert into cards (name, account_id) values ('Visa', $1)`, [account])
    await ingest(await createToken(ANA))
    const [row] = await asUser(ANA,
      'select status, amount, account_id, category_id, suggested_category_id from transactions')
    expect(row).toEqual({
      status: 'pending', amount: '12.50', account_id: account, category_id: null, suggested_category_id: null,
    })
  })
})

describe('confirmation', () => {
  it('remembers the category for the merchant\'s next payment', async () => {
    const token = await createToken(ANA)
    const account = await createAccount(ANA)
    const food = await categoryId(ANA, 'Comida')
    await confirm(ANA, await ingest(token), account, food)
    const next = await ingest(token, 5, '  MERCADONA ')
    const [row] = await asUser(ANA,
      'select suggested_category_id, suggestion_source from transactions where id = $1', [next])
    expect(row).toEqual({ suggested_category_id: food, suggestion_source: 'memory' })
  })

  it('rejects income categories, zero amounts, repeats and other users', async () => {
    const id = await ingest(await createToken(ANA))
    const account = await createAccount(ANA)
    const food = await categoryId(ANA, 'Comida')
    await expect(confirm(ANA, id, account, await categoryId(ANA, 'Nómina'))).rejects.toThrow(/foreign key/)
    await expect(confirm(ANA, id, account, food, 0)).rejects.toThrow(/are_complete/)
    await expect(confirm(LUIS, id, account, food)).rejects.toThrow(/not found/)
    await confirm(ANA, id, account, food)
    await expect(confirm(ANA, id, account, food)).rejects.toThrow(/not found/)
  })
})

describe('monthly reset', () => {
  it('is off for new accounts and can be turned on by their owner only', async () => {
    const id = await createAccount(ANA)
    const read = () => asUser(ANA, 'select resets_monthly from accounts')
    expect(await read()).toEqual([{ resets_monthly: false }])

    await asUser(LUIS, 'update accounts set resets_monthly = true where id = $1', [id])
    expect(await read()).toEqual([{ resets_monthly: false }])

    await asUser(ANA, 'update accounts set resets_monthly = true where id = $1', [id])
    expect(await read()).toEqual([{ resets_monthly: true }])
  })
})

describe('totals', () => {
  it('includes pending payments in balances and the month summary', async () => {
    const account = await createAccount(ANA, 100)
    const token = await createToken(ANA)
    await confirm(ANA, await ingest(token, 30), account, await categoryId(ANA, 'Comida'), 30)
    await ingest(token, 12.5)

    const balances = await asUser(ANA, 'select account_id, balance from account_balances() order by balance desc')
    expect(balances).toEqual([
      { account_id: account, balance: '70.00' },
      { account_id: null, balance: '-12.50' },
    ])
    const summary = await asUser(ANA,
      `select status, total from month_summary(now() - interval '1 day', now() + interval '1 day') order by status`)
    expect(summary).toEqual([
      { status: 'confirmed', total: '30.00' },
      { status: 'pending', total: '12.50' },
    ])
    expect(await asUser(ANA,
      `select * from month_summary(now() + interval '1 day', now() + interval '2 days')`)).toHaveLength(0)
  })
})

it('deletes all of a user\'s data with the user', async () => {
  const account = await createAccount(ANA)
  await confirm(ANA, await ingest(await createToken(ANA)), account, await categoryId(ANA, 'Comida'))
  await db.query('delete from auth.users where id = $1', [ANA])
  const { rows } = await db.query('select id from transactions union all select id from accounts')
  expect(rows).toHaveLength(0)
})

describe('card linking', () => {
  it('leaves confirmed payments on their account when a card is linked or relinked', async () => {
    const paidFrom = await createAccount(ANA)
    const linked = await createAccount(ANA)
    const relinked = await createAccount(ANA)
    const [{ id: category }] = await asUser<{ id: string }>(ANA,
      `insert into categories (name, type) values ('Peajes', 'expense') returning id`)
    const id = await ingest(await createToken(ANA))
    await asUser(ANA, 'select confirm_transaction($1, 12.5, $2, $3)', [id, paidFrom, category])
    const accounts = () => asUser(ANA, 'select account_id from transactions')

    await asUser(ANA, `insert into cards (name, account_id) values ('Visa', $1)`, [linked])
    expect(await accounts()).toEqual([{ account_id: paidFrom }])

    await asUser(ANA, 'update cards set account_id = $1', [relinked])
    expect(await accounts()).toEqual([{ account_id: paidFrom }])
  })

  it('moves the unconfirmed payments of a card together with its link', async () => {
    const first = await createAccount(ANA)
    const second = await createAccount(ANA)
    const token = await createToken(ANA)
    await ingest(token)
    await ingest(token, 5, 'Bar', 'Otra')
    const accountOf = () => asUser(ANA, 'select account_id from transactions order by amount')

    await asUser(ANA, `insert into cards (name, account_id) values ('Visa', $1)`, [first])
    expect(await accountOf()).toEqual([{ account_id: null }, { account_id: first }])

    await asUser(ANA, 'update cards set account_id = $1', [second])
    expect(await accountOf()).toEqual([{ account_id: null }, { account_id: second }])
  })

  it('lets a user relink a card without duplicating it', async () => {
    const first = await createAccount(ANA)
    const second = await createAccount(ANA)
    const link = (account: string) => asUser(ANA,
      `insert into cards (name, account_id) values ('Visa', $1)
       on conflict (user_id, name) do update set account_id = excluded.account_id`, [account])

    await link(first)
    await link(second)

    expect(await asUser(ANA, 'select account_id from cards')).toEqual([{ account_id: second }])
    await expect(asUser(LUIS, `insert into cards (name, account_id) values ('Visa', $1)`, [second]))
      .rejects.toThrow(/foreign key/)
  })
})

describe('refunds', () => {
  const addCategory = async (type: string) => {
    const [{ id }] = await asUser<{ id: string }>(ANA,
      `insert into categories (name, type) values ('Devuelto', $1) returning id`, [type])
    return id
  }
  const add = (type: string, refund: boolean, amount: number, account: string, category: string) =>
    asUser(ANA, `insert into transactions (status, type, is_refund, amount, account_id, category_id)
      values ('confirmed', $1, $2, $3, $4, $5)`, [type, refund, amount, account, category])

  it('gives a refund back to the account and takes it off the category', async () => {
    const account = await createAccount(ANA, 100)
    const category = await addCategory('expense')
    await add('expense', false, 20, account, category)
    await add('expense', true, 5, account, category)

    const balances = await asUser<{ account_id: string, balance: string }>(ANA, 'select * from account_balances()')
    expect(Number(balances.find((row) => row.account_id === account)!.balance)).toBe(85)
    const [summary] = await asUser<{ total: string }>(ANA,
      `select total from month_summary(now() - interval '1 day', now() + interval '1 day')`)
    expect(Number(summary.total)).toBe(15)
  })

  it('only allows refunds on expenses', async () => {
    const account = await createAccount(ANA)
    const category = await addCategory('income')

    await expect(add('income', true, 5, account, category)).rejects.toThrow(/check constraint/)
  })
})

describe('AI suggestions', () => {
  const pay = async (merchant = 'Panadería') => (await ingest(await createToken(ANA), 3, merchant))!
  const context = async (id: string) => (await runAs<{ context: {
    merchant: string
    categories: { id: string, name: string }[]
    examples: { merchant: string, category: string }[]
  } | null }>('service_role', 'select suggestion_context($1) as context', [id]))[0].context
  const save = (id: string, category: string) =>
    runAs('service_role', 'select save_ai_suggestion($1, $2, 0.9)', [id, category])
  const suggestionOf = async (id: string) => (await asUser<Record<string, unknown>>(ANA,
    'select suggested_category_id, suggestion_source, suggestion_confidence from transactions where id = $1', [id]))[0]

  it('gives the function only the merchant, the expense categories and remembered merchants', async () => {
    const account = await createAccount(ANA)
    const food = await categoryId(ANA, 'Comida')
    await confirm(ANA, await pay('Mercadona'), account, food)

    const result = (await context(await pay()))!

    expect(Object.keys(result).sort()).toEqual(['categories', 'examples', 'merchant'])
    expect(result.merchant).toBe('Panadería')
    expect(result.categories).toHaveLength(9)
    expect(result.categories).toContainEqual({ id: food, name: 'Comida' })
    expect(result.examples).toEqual([{ merchant: 'mercadona', category: 'Comida' }])
  })

  it('asks nothing about a payment that already has a suggestion', async () => {
    const account = await createAccount(ANA)
    await confirm(ANA, await pay('Mercadona'), account, await categoryId(ANA, 'Comida'))

    expect(await context(await pay('Mercadona'))).toBeNull()
  })

  it('saves the suggestion of a payment awaiting review', async () => {
    const id = await pay()
    const food = await categoryId(ANA, 'Comida')

    await save(id, food)

    expect(await suggestionOf(id)).toEqual(
      { suggested_category_id: food, suggestion_source: 'ai', suggestion_confidence: '0.90' })
  })

  it('ignores a category of another user', async () => {
    const id = await pay()

    await save(id, await categoryId(LUIS, 'Comida'))

    expect((await suggestionOf(id)).suggested_category_id).toBeNull()
  })

  it('is closed to users', async () => {
    const id = await pay()

    await expect(asUser(LUIS, 'select suggestion_context($1)', [id])).rejects.toThrow(/permission denied/)
    await expect(asUser(LUIS, 'select save_ai_suggestion($1, $2, 0.9)', [id, id]))
      .rejects.toThrow(/permission denied/)
  })
})
