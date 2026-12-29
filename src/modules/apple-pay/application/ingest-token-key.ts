import type { InjectionKey } from 'vue'
import type { IngestTokenRepository } from '../domain/ingest-token'

export const ingestTokenRepositoryKey: InjectionKey<IngestTokenRepository> = Symbol('IngestTokenRepository')
