#!/usr/bin/env python
"""Run the Django project from the workspace root."""

import os
import runpy
import sys
from pathlib import Path


project_dir = Path(__file__).resolve().parent / "astronomy_fixed"
sys.path.insert(0, str(project_dir))
os.chdir(project_dir)
runpy.run_path(str(project_dir / "manage.py"), run_name="__main__")
