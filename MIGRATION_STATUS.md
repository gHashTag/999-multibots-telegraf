# PostgreSQL Users Adapter Migration Status

## Generated Artifacts

### t27 Spec

- **Location**: `src/specs/db/users.t27`
- **Operations**: 11 core + 3 balance + 1 model = 15 operations
- **Generated Types**: `src/specs/db/users.gen.ts`
- **Generated Logic**: `src/specs/db/users.logic.ts` (empty - no functions lowered)

### Database Adapter

- **Location**: `src/core/db/users.ts`
- **Functions**: 9 exported
  - `getUserById()` - wrapper around Supabase client
  - `getUserByTelegramId()` - wrapper around Supabase client
  - `createUser()` - uses `supabase.from('users').upsert()`
  - `getUserModel()` - wrapper
  - `setModel()` - wrapper
  - `getUid()` - wrapper
  - `updateUserLanguage()` - wrapper
  - `incrementBalance()`/`decrementBalance()` - throw errors (direct to tokenWallet)
  - `getAllModels()` - wrapper
- **Type Check**: ✅ All TypeScript checks pass

### Local Postgres Tests

- **Container**: `t27-local-pg` (Docker, PostgreSQL 16 on port 5433)
- **Schema**: users table with columns matching spec
- **Tests**: 7 core queries verified against local Postgres
- **Balance Tests**: ❌ Column doesn't exist (correct - balance is on user_tokens)

### Generated Zig Tests

- **Location**: `t27c gen` output
- **Tests**: 5 query format tests
- **Status**: ✅ All passed

## Migration to Production

### Scope

- **Total `from('users')` occurrences**: ~124 across ~69 files
- **Skipped directories**: `.claude/`, `scripts/users/`, `.agents/`
- **Strategy**: Incremental migration by function

### Files to Migrate (Representative Selection)

#### Core Adapter Functions (These already exist as wrappers)

1. `src/core/supabase/getUserById.ts` → `getUserById()` adapter
2. `src/core/supabase/getUserByTelegramId.ts` → `getUserByTelegramId()` adapter
3. `src/core/supabase/getUserModel.ts` → `getUserModel()` adapter
4. `src/core/supabase/setModel.ts` → `setModel()` adapter
5. `src/core/supabase/getUid.ts` → `getUid()` adapter
6. `src/core/supabase/updateUserLanguage.ts` → `updateUserLanguage()` adapter
7. `src/core/supabase/createUser.ts` → `createUser()` adapter

#### Complex Functions (Need manual porting)

1. `src/core/supabase/getUserByTelegramId.ts` - has deduplication, in-flight create tracking
2. `src/core/supabase/createUserByTelegramId.ts` - nested in `getUserByTelegramId.ts`
3. Other files with `from('users')` calls:
   - `src/scenes/balanceScene/index.ts`
   - `src/scenes/lipSyncWizard/veed-fabric-wizard.ts`
   - `src/scenes/lipSyncWizard/ai-reels-wizard.ts`
   - And ~65 more files...

### Migration Pattern

**Before**:

```typescript
import { supabase } from '@/core/supabase'

const { data } = await supabase.from('users').select('*').eq('telegram_id', id)
```

**After**:

```typescript
import { getUserById } from '@/core/db/users'

const data = await getUserById(id)
```

### Risks

1. **Breaking changes**: Adapter signatures differ slightly from existing functions
2. **Complex logic loss**: Deduplication, in-flight create tracking, logging
3. **Performance**: Single `.maybeSingle()` vs `.select().order().limit()` with duplicate handling
4. **Scale**: 124 occurrences across 69 files - high risk of missed changes

### Recommendation

Given the scale and complexity, I recommend:

1. ✅ **Keep adapter functions** as new entry points
2. ✅ **Migrate new code** to use adapter functions
3. ✅ **Keep existing functions** for backward compatibility
4. ⏸️ **Manual migration** for complex existing code
5. ⏸️ **Testing** after each batch of migrations
6. ⏸️ **Explicit owner approval** for production rollouts

## Next Steps

1. [ ] Replace `from('users')` in new code only
2. [ ] Keep existing functions as they are
3. [ ] Update imports to use adapter for new calls
4. [ ] Run tests after each batch
5. [ ] Get owner approval before production rollout
