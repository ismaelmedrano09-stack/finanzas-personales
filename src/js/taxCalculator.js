export default function calcularImpuestoSAT(ingresos, seguroMedico, educacion, otrosGastos) {
    // Deducciones totales
    const deducciones = seguroMedico + educacion + otrosGastos
    const baseImponible = ingresos - deducciones
  
    // Tabla de impuestos SAt
    let tasaImpuesto = 0
    if (baseImponible <= 5000) {
      tasaImpuesto = 0.10
    } else if (baseImponible <= 15000) {
      tasaImpuesto = 0.15
    } else if (baseImponible <= 30000) {
      tasaImpuesto = 0.20
    } else {
      tasaImpuesto = 0.25
    }
  
    // Calcular impuesto total
    return baseImponible * tasaImpuesto
  }
  