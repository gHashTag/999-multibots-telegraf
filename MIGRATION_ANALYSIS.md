# Migration Analysis: from('users') → Adapter Functions

## Context

- **Total `from('users')` occurrences**: ~124 across ~69 files
- **Strategy**: Incremental migration by function
- **Goal**: Replace direct supabase.from('users') calls with adapter functions

## Adapter Function Contracts

All adapter functions use `.maybeSingle()` which fails if there are multiple rows for same telegram_id.

### getUserById (Both match)

```typescript
// Existing (getUserById.ts)
async function getUserById(telegram_id: string) {
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('telegram_id', telegram_id)
  return data[0] // Array from .select()
}

// Adapter (users.ts)
export async function getUserById(telegramId: number | string) {
  const { data, error } = await db
    .from('users')
    .select('*')
    .eq(COL_TELEGRAM_ID, telegramId)
    .maybeSingle() // Single row or null, not array
  return data // Single object or null
}
```

**Issue**: Adapter returns single object or null, existing returns array or undefined.

### getUserModel (Partial match)

```typescript
// Existing (getUserModel.ts)
async function getUserModel(telegram_id: string) {
  const { data: rows, error } = await supabase
    .from('users')
    .select('model')
    .eq('telegram_id', telegram_id)
    .order('updated_at', { ascending: false })
    .limit(1)
  const data = rows?.[0] ?? null
  if (error || !data) {
    return 'deepseek-chat' // Default value
  }
  return data?.model || 'deepseek-chat' // Default fallback
}

// Adapter (users.ts)
export async function getUserModel(telegramId: number | string) {
  const { data, error } = await db
    .from('users')
    .select('model')
    .eq(COL_TELEGRAM_ID, telegramId)
    .order(COL_UPDATED_AT, { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data?.model || null
}
```

**Issue**: Adapter throws on error, existing returns default `'deepseek-chat'`.

### setModel (Mismatch)

```typescript
// Existing (setModel.ts)
async function setModel(telegram_id: string, model: string) {
  await supabase
    .from('users')
    .update({ model })
    .eq('telegram_id', telegram_id)
    .select('*')
  // No .single(), doesn't return row
}

// Adapter (users.ts)
export async function setModel(telegramId: number | string, model: string) {
  const { data, error } = await db
    .from('users')
    .update({ model })
    .eq(COL_TELEGRAM_ID, telegramId)
    .select()
    .single() // Required by spec, fails on duplicates
  if (error) throw error
  return data // Returns row
}
```

**Issue**:

- Adapter uses `.single()` which fails if telegram_id has duplicates
- Existing doesn't return row, adapter does
- Different parameter types

### getUid (Mismatch)

```typescript
// Existing (getUid.ts)
async function getUid(telegram_id: string | number) {
  const { data, error } = await supabase
    .from('users')
    .select('user_id, username, telegram_id')
    .eq('telegram_id', telegram_id.toString())
  // Returns array
  return {
    user_id: data?.[0]?.user_id || null,
    username: data?.[0]?.username || null,
  }
}

// Adapter (users.ts)
export async function getUid(telegramId: number | string) {
  const { data, error } = await db
    .from('users')
    .select('user_id, username')
    .eq(COL_TELEGRAM_ID, telegramId)
    .maybeSingle()
  if (error) throw error
  return data
}
```

**Issue**: Adapter returns array if duplicates, existing returns first row. Different return type.

## Migration Strategy

### Option 1: Surgical Replacement (Safe)

Replace `from('users')` calls in new code only. Keep existing functions unchanged.

### Option 2: Function Porting (Conservative)

Rewrite existing functions to match adapter contract:

- Wrap adapter calls in try-catch
- Handle default values
- Handle array vs single return
- Return null on error (not throw)

**Decision**: Use Option 1 for now - don't break existing production code.

### Option 3: Mixed (Recommended)

1. Keep existing functions with deduplication logic
2. Create new adapter functions for simple CRUD operations
3. Migrate new code to use adapters
4. Gradually migrate simple cases where contracts match

## Current State

**Completed**:

- ✅ Generated adapter with typed constants
- ✅ Local Postgres tests
- ✅ Admin ID added to FALLBACK_ADMIN_IDS

**Blocked**:

- ❌ Migration of 124 `from('users')` occurrences due to contract mismatches
- Need to decide migration strategy

## Next Steps

1. Run vitest to confirm no existing regressions
2. Document migration blockers
3. Get owner approval on migration strategy
4. Execute approved strategy
