// Estado compartido entre módulos: el periodo (mes) que se está consultando.
import { reactive } from 'vue'
import { periodoActual } from './formato'

export const estado = reactive({ periodo: periodoActual() })
