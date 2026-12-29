import {
  Bus, Car, Dumbbell, Ellipsis, Fuel, Gift, GraduationCap, HeartPulse, House, PawPrint, PiggyBank,
  Plane, Plus, Repeat, Shirt, ShoppingBasket, Smartphone, Tag, Ticket, Utensils, Wallet,
} from '@lucide/vue'
import type { Component } from 'vue'

interface CategoryIcon {
  label: string
  component: Component
}

/** Keys are stored in the database: do not rename them. */
export const CATEGORY_ICONS: Record<string, CategoryIcon> = {
  utensils: { label: 'Cubiertos', component: Utensils },
  'shopping-basket': { label: 'Cesta', component: ShoppingBasket },
  house: { label: 'Casa', component: House },
  bus: { label: 'Autobús', component: Bus },
  car: { label: 'Coche', component: Car },
  fuel: { label: 'Gasolina', component: Fuel },
  plane: { label: 'Avión', component: Plane },
  ticket: { label: 'Entrada', component: Ticket },
  gift: { label: 'Regalo', component: Gift },
  'heart-pulse': { label: 'Salud', component: HeartPulse },
  dumbbell: { label: 'Deporte', component: Dumbbell },
  shirt: { label: 'Ropa', component: Shirt },
  smartphone: { label: 'Móvil', component: Smartphone },
  repeat: { label: 'Repetición', component: Repeat },
  'graduation-cap': { label: 'Estudios', component: GraduationCap },
  'paw-print': { label: 'Mascota', component: PawPrint },
  wallet: { label: 'Cartera', component: Wallet },
  'piggy-bank': { label: 'Hucha', component: PiggyBank },
  plus: { label: 'Más', component: Plus },
  ellipsis: { label: 'Otros', component: Ellipsis },
  tag: { label: 'Etiqueta', component: Tag },
}

export const DEFAULT_ICON = 'tag'

export const CATEGORY_COLORS: Record<string, string> = {
  '#E27D72': 'Rojo',
  '#E9965A': 'Naranja',
  '#D9C45F': 'Amarillo',
  '#B5D99C': 'Lima',
  '#78BA78': 'Verde',
  '#83D6B2': 'Menta',
  '#68B8B2': 'Turquesa',
  '#6FA8DC': 'Azul',
  '#A98BC9': 'Violeta',
  '#D98CB3': 'Rosa',
  '#A9B4B0': 'Gris',
}

export const DEFAULT_COLOR = '#A9B4B0'
