"""Обгортка задачі s1p (Sentinel-1 для проміжку дат, 20 м, модель змін): запускає fetch_s1.py з тим самим аргументом."""
import runpy
from pathlib import Path

runpy.run_path(str(Path(__file__).with_name("fetch_s1.py")), run_name="__main__")
