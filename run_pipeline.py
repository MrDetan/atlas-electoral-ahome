"""
run_pipeline.py
Orquestador de un solo comando para el Mapa Electoral del Distrito Federal 02 de Sinaloa (2024).
"""

from __future__ import annotations

import argparse
import importlib.util
from pathlib import Path
import time

ROOT_DIR = Path(__file__).resolve().parent


def _load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, str(path))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"No se pudo cargar {path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main() -> int:
    parser = argparse.ArgumentParser(description="Ejecuta el pipeline completo del Distrito Federal 02 Sinaloa (2024).")
    parser.add_argument("--force", action="store_true", help="Fuerza la redescarga de los archivos oficiales.")
    args = parser.parse_args()

    t0 = time.perf_counter()
    print("=" * 72)
    print(" PIPELINE AUTOMATIZADO - DISTRITO FEDERAL 02 SINALOA (ANA AYALA 2024)")
    print("=" * 72)

    fetch_mod = _load_module("fetch_data", ROOT_DIR / "scripts" / "01_fetch_data.py")
    build_mod = _load_module("build_dataset", ROOT_DIR / "scripts" / "02_build_dataset.py")

    fetch_mod.fetch_all(force=args.force)
    build_mod.build_all()

    print("=" * 72)
    print(f" PIPELINE COMPLETADO EN {time.perf_counter() - t0:.1f}s")
    print("=" * 72)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
