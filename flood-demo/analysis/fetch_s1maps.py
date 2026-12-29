"""Обгортка задачі s1maps: запускає fetch_s1.py з тим самим аргументом (див. його опис)."""
import runpy
from pathlib import Path

runpy.run_path(str(Path(__file__).with_name("fetch_s1.py")), run_name="__main__")
