import type { InjectionKey } from 'vue'
import type { CardRepository } from '../domain/card'

export const cardRepositoryKey: InjectionKey<CardRepository> = Symbol('CardRepository')
