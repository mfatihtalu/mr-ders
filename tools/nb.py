"""Basit notebook üretici: cells = [("md", text) | ("code", src)] -> .ipynb"""
import nbformat, sys, pathlib
def write_notebook(path, title, cells):
    nb = nbformat.v4.new_notebook()
    nb.metadata["kernelspec"] = {"name": "python3", "display_name": "Python 3", "language": "python"}
    nb.cells.append(nbformat.v4.new_markdown_cell(f"# {title}\n\nBu defter `mrlab` paketiyle çalışır. Proje kökünden `jupyter lab` başlatın."))
    nb.cells.append(nbformat.v4.new_code_cell("import sys, pathlib; sys.path.insert(0, str(pathlib.Path.cwd().parent))\nimport numpy as np, matplotlib.pyplot as plt\nimport mrlab\nfrom mrlab import constants as c\nplt.rcParams['figure.figsize'] = (7, 3.5)"))
    for kind, src in cells:
        nb.cells.append(nbformat.v4.new_markdown_cell(src) if kind == "md" else nbformat.v4.new_code_cell(src))
    pathlib.Path(path).parent.mkdir(parents=True, exist_ok=True)
    nbformat.write(nb, str(path))
