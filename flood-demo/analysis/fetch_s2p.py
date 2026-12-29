"""Обгортка задачі s2p (статистика Sentinel-2 для проміжку дат): запускає fetch_s2.py з тим самим аргументом."""
import runpy
from pathlib import Path

runpy.run_path(str(Path(__file__).with_name("fetch_s2.py")), run_name="__main__")
