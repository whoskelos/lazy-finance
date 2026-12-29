import { createPinia } from 'pinia'
import { createApp } from 'vue'
import { createWebHistory } from 'vue-router'
import App from '@/app/App.vue'
import { createAppRouter } from '@/app/router'
import { ingestTokenRepositoryKey } from '@/modules/apple-pay/application/ingest-token-key'
import { createSupabaseIngestTokenRepository } from '@/modules/apple-pay/infrastructure/supabase-ingest-token-repository'
import { cardRepositoryKey } from '@/modules/accounts/application/card-repository-key'
import { createSupabaseCardRepository } from '@/modules/accounts/infrastructure/supabase-card-repository'
import { accountRepositoryKey } from '@/modules/accounts/application/accounts-store'
import { createSupabaseAccountRepository } from '@/modules/accounts/infrastructure/supabase-account-repository'
import { authGatewayKey } from '@/modules/auth/application/session-store'
import { createSupabaseAuthGateway } from '@/modules/auth/infrastructure/supabase-auth-gateway'
import { categoryRepositoryKey } from '@/modules/categories/application/categories-store'
import { createSupabaseCategoryRepository } from '@/modules/categories/infrastructure/supabase-category-repository'
import { transactionRepositoryKey } from '@/modules/transactions/application/transactions-store'
import { createSupabaseTransactionRepository } from '@/modules/transactions/infrastructure/supabase-transaction-repository'
import { supabase } from '@/shared/supabase/client'
import '@fontsource-variable/archivo/wdth.css'
import '@/app/styles/tokens.css'
import '@/app/styles/base.css'
import '@/app/styles/controls.css'

createApp(App)
  .provide(authGatewayKey, createSupabaseAuthGateway(supabase))
  .provide(accountRepositoryKey, createSupabaseAccountRepository(supabase))
  .provide(categoryRepositoryKey, createSupabaseCategoryRepository(supabase))
  .provide(transactionRepositoryKey, createSupabaseTransactionRepository(supabase))
  .provide(ingestTokenRepositoryKey,
    createSupabaseIngestTokenRepository(supabase, import.meta.env.VITE_SUPABASE_URL))
  .provide(cardRepositoryKey, createSupabaseCardRepository(supabase))
  .use(createPinia())
  .use(createAppRouter(createWebHistory(import.meta.env.BASE_URL)))
  .mount('#app')
