# Atlas Electoral Ahome · Distrito Federal 02 Sinaloa (PEF 2024 — Ana Ayala)

Aplicación web estática lista para **GitHub Pages** y pipeline automatizado en Python con los resultados oficiales de **Diputaciones Federales 2024 del 02 Distrito Electoral Federal de Sinaloa (Cabecera: Los Mochis)**, integrado por **484 secciones electorales** (477 de Ahome y 7 de Juan José Ríos) y **731 actas** del INE.

- **Fuentes primarias directas:** `computos2024.ine.mx` (Cómputos Distritales INE 2024 y Catálogo de Casillas / Lista Nominal), `ieesinaloa.mx` (Encarte 2024), sentencia `SG-JIN-92/2024` del TEPJF y **Censo de Población y Vivienda 2020 del INEGI** (manzanas urbanas, localidades ITER y Marco Geoestadístico de Sinaloa).
- **100% libre y sin API keys:** Leaflet + OpenStreetMap oscuro táctico + modo Vector puro.

## Datos Sociodemográficos (INEGI Censo 2020)
* **Cómo se integran:** En `scripts/02_build_dataset.py` cada manzana urbana (`25m.shp`) se asigna por su centroide y cada localidad rural (`ITER`) por sus coordenadas oficiales dentro del polígono de su sección electoral, sin prorrateos ni doble conteo (`464/484` secciones con cobertura directa; `459,363` habitantes totales).
* **Cómo se presentan:**
  * **Mapa:** 3 capas temáticas nuevas (`Jóvenes 18-24`, `Adultos 60+` y `Expansión '20-'24` = $\text{LN}_{2024}/\text{Pob18+}_{2020}$).
  * **Ficha de sección:** bloque **Perfil INEGI 2020** con clasificación etaria (`Joven`, `Mixta`, `Adulta mayor`), barra proporcional `18–24 / 25–59 / 60+`, escolaridad promedio (`GRAPROES`), `% internet`, `% automóvil` y razón de expansión urbana.
  * **Tablero:** tabla comparativa de participación y voto por perfil etario de sección.
