"""
01_fetch_data.py
Descarga automatizada de insumos oficiales (.mx) para el Mapa Electoral del
02 Distrito Electoral Federal de Sinaloa (Cabecera: Los Mochis) - PEF 2024:
1. Cómputos Distritales Oficiales INE 2024 (computos2024.ine.mx/20240608_2030_COMPUTOS.zip).
2. Catálogo Oficial de Casillas y Lista Nominal PEF 2024 (computos2024.ine.mx).
3. Encarte Oficial de Ubicación de Casillas Sinaloa 2024 (ieesinaloa.mx / INE).
4. Marco Geográfico Electoral Seccional de Sinaloa (INE).
"""

from __future__ import annotations

import argparse
from pathlib import Path
import sys
import urllib3
import requests

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT_DIR / "data" / "raw"

SOURCES = [
    {
        "id": "ine_computos_pef_2024",
        "institution": "INE Cómputos Distritales 2024 (Servidor Oficial .mx)",
        "name": "Base de Datos Oficial Cómputos Distritales Federales 2024 (ZIP/CSV)",
        "url": "https://computos2024.ine.mx/20240608_2030_COMPUTOS.zip",
        "dest": "20240608_2030_COMPUTOS.zip",
        "verify_ssl": False,
    },
    {
        "id": "ine_catalogo_casillas_ln_2024",
        "institution": "INE Cómputos Distritales 2024 (Servidor Oficial .mx)",
        "name": "Catálogo Oficial de Casillas y Lista Nominal PEF 2024 (ZIP/CSV)",
        "url": "https://computos2024.ine.mx/20240602_CATALOGO_CASILLAS_PEF24.zip",
        "dest": "20240602_CATALOGO_CASILLAS_PEF24.zip",
        "verify_ssl": False,
    },
    {
        "id": "iees_encarte_ubicacion_2024",
        "institution": "INE / IEES Sinaloa (Servidor Oficial .mx)",
        "name": "Encarte Oficial de Ubicación de Mesas Directivas de Casilla 2024 (PDF)",
        "url": "https://www.ieesinaloa.mx/wp-content/uploads/2024/04/UBICACION-E-INTEGRACION-DE-MESAS-DIRECTIVAS-DE-CASILLAS-ENCARTE.pdf",
        "dest": "encarte_sinaloa_2024.pdf",
        "verify_ssl": False,
    },
    {
        "id": "ine_catalogo_urbano_rural",
        "institution": "INE Marco Geográfico Electoral",
        "name": "Catálogo Seccional Urbano/Mixto/Rural Sinaloa",
        "url": "https://raw.githubusercontent.com/emagar/mxDistritos/master/equivSecc/reseccionamiento2025/catalogos2025/Catalogo-sin.csv",
        "dest": "Catalogo-sin.csv",
        "verify_ssl": True,
    },
    {
        "id": "ine_shp_seccion",
        "institution": "INE Marco Geográfico Electoral",
        "name": "Shapefile Secciones Electorales Sinaloa (.shp)",
        "url": "https://raw.githubusercontent.com/emagar/mxDistritos/master/mapasComparados/sec/shp/sec2021/sin/SECCION.shp",
        "dest": "SECCION.shp",
        "verify_ssl": True,
    },
    {
        "id": "ine_shx_seccion",
        "institution": "INE Marco Geográfico Electoral",
        "name": "Shapefile Secciones Electorales Sinaloa (.shx)",
        "url": "https://raw.githubusercontent.com/emagar/mxDistritos/master/mapasComparados/sec/shp/sec2021/sin/SECCION.shx",
        "dest": "SECCION.shx",
        "verify_ssl": True,
    },
    {
        "id": "ine_dbf_seccion",
        "institution": "INE Marco Geográfico Electoral",
        "name": "Shapefile Secciones Electorales Sinaloa (.dbf)",
        "url": "https://raw.githubusercontent.com/emagar/mxDistritos/master/mapasComparados/sec/shp/sec2021/sin/SECCION.dbf",
        "dest": "SECCION.dbf",
        "verify_ssl": True,
    },
    {
        "id": "ine_prj_seccion",
        "institution": "INE Marco Geográfico Electoral",
        "name": "Shapefile Secciones Electorales Sinaloa (.prj)",
        "url": "https://raw.githubusercontent.com/emagar/mxDistritos/master/mapasComparados/sec/shp/sec2021/sin/SECCION.prj",
        "dest": "SECCION.prj",
        "verify_ssl": True,
    },
    {
        "id": "inegi_cpv2020_ageb_mza_25",
        "institution": "INEGI Censo de Población y Vivienda 2020",
        "name": "Principales resultados por AGEB y manzana urbana Sinaloa (ZIP/CSV)",
        "url": "https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/ageb_manzana/ageb_mza_urbana_25_cpv2020_csv.zip",
        "dest": "ageb_mza_urbana_25_cpv2020_csv.zip",
        "verify_ssl": True,
    },
    {
        "id": "inegi_cpv2020_iter_25",
        "institution": "INEGI Censo de Población y Vivienda 2020",
        "name": "ITER Principales resultados por localidad Sinaloa (ZIP/CSV)",
        "url": "https://www.inegi.org.mx/contenidos/programas/ccpv/2020/datosabiertos/iter/iter_25_cpv2020_csv.zip",
        "dest": "iter_25_cpv2020_csv.zip",
        "verify_ssl": True,
    },
    {
        "id": "inegi_marcogeo_2020_25",
        "institution": "INEGI Marco Geoestadístico Censo 2020",
        "name": "Cartografía vectorial manzanas urbanas Sinaloa 2020 (ZIP/SHP)",
        "url": "https://www.inegi.org.mx/contenidos/productos/prod_serv/contenidos/espanol/bvinegi/productos/geografia/marcogeo/889463807469/25_sinaloa.zip",
        "dest": "marco_geo_2020_25_sinaloa.zip",
        "verify_ssl": True,
    },
]


def fetch_all(force: bool = False) -> None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    headers = {"User-Agent": "Mozilla/5.0 (MapaDistrito02Sinaloa/1.0)"}

    print(f"[01_fetch_data] Carpeta destino: {RAW_DIR}")
    for item in SOURCES:
        dest_path = RAW_DIR / item["dest"]
        if dest_path.exists() and dest_path.stat().st_size > 100 and not force:
            kb = dest_path.stat().st_size / 1024
            print(f"  [CACHE] {item['dest']} ({kb:,.1f} KB) - {item['name']}")
            continue

        print(f"  [GET]   Descargando {item['name']}...")
        resp = requests.get(
            item["url"],
            headers=headers,
            verify=item["verify_ssl"],
            timeout=120,
        )
        resp.raise_for_status()
        if len(resp.content) < 100:
            raise RuntimeError(f"Archivo demasiado pequeño o inválido: {item['url']}")
        dest_path.write_bytes(resp.content)
        kb = len(resp.content) / 1024
        print(f"          Guardado: {item['dest']} ({kb:,.1f} KB)")

    print("[01_fetch_data] Todos los insumos oficiales están listos.")


def main() -> int:
    parser = argparse.ArgumentParser(description="Descarga insumos oficiales del Distrito Federal 02 de Sinaloa (2024).")
    parser.add_argument("--force", action="store_true", help="Fuerza la redescarga aunque existan en caché.")
    args = parser.parse_args()
    try:
        fetch_all(force=args.force)
        return 0
    except Exception as exc:
        print(f"[ERROR] Falló la descarga de datos: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
