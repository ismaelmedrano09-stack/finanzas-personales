import pandas as pd
import tkinter as tk
from tkinter import filedialog, messagebox
import os
from openpyxl import load_workbook
from openpyxl.styles import Font

def comparar_con_lista_fija():
    archivo1 = "lista_nombres.xlsx"  # este archivo debe estar en la misma carpeta del script
    archivo2 = filedialog.askopenfilename(title="Selecciona el segundo archivo Excel", filetypes=[("Archivos Excel", "*.xlsx *.xls")])

    if not archivo2:
        messagebox.showwarning("Advertencia", "Debes seleccionar el segundo archivo.")
        return

    if not os.path.exists(archivo1):
        messagebox.showerror("Error", f"No se encontró el archivo '{archivo1}' en la carpeta.")
        return

    try:
        df1 = pd.read_excel(archivo1)
        df2 = pd.read_excel(archivo2)

        if 'Nombre' not in df1.columns or 'Nombre' not in df2.columns:
            messagebox.showerror("Error", "Ambos archivos deben tener una columna llamada 'Nombre'.")
            return

        nombres1 = set(df1['Nombre'].astype(str).str.strip().str.lower())
        nombres2 = set(df2['Nombre'].astype(str).str.strip().str.lower())

        nombres_repetidos = nombres1.intersection(nombres2)

        salida1 = "resaltado_lista_nombres.xlsx"
        salida2 = "resaltado_" + os.path.basename(archivo2)

        df1.to_excel(salida1, index=False)
        df2.to_excel(salida2, index=False)

        def resaltar_nombres(path):
            wb = load_workbook(path)
            ws = wb.active
            col_nombre = None
            for col in range(1, ws.max_column + 1):
                if ws.cell(row=1, column=col).value == 'Nombre':
                    col_nombre = col
                    break

            if col_nombre:
                for row in range(2, ws.max_row + 1):
                    nombre = ws.cell(row=row, column=col_nombre).value
                    if nombre and str(nombre).strip().lower() in nombres_repetidos:
                        ws.cell(row=row, column=col_nombre).font = Font(color="FF0000")

            wb.save(path)

        resaltar_nombres(salida1)
        resaltar_nombres(salida2)

        messagebox.showinfo("Éxito", f"Comparación completa. Archivos guardados como:\n{salida1}\n{salida2}")
    except Exception as e:
        messagebox.showerror("Error", f"Ocurrió un error:\n{str(e)}")

# Crear interfaz
ventana = tk.Tk()
ventana.title("Comparar lista_nombres.xlsx con otro archivo")
ventana.geometry("420x200")

etiqueta = tk.Label(ventana, text="Comparar 'lista_nombres.xlsx' con otro Excel y resaltar coincidencias", font=("Arial", 11), wraplength=400)
etiqueta.pack(pady=20)

boton = tk.Button(ventana, text="Seleccionar archivo a comparar", command=comparar_con_lista_fija, font=("Arial", 11))
boton.pack(pady=10)

ventana.mainloop()
