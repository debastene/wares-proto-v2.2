"""Read cached formula values from the Google Sheets workbook export."""

import datetime
import io
import json
import sys

from openpyxl import load_workbook


def json_cell(value):
    if isinstance(value, datetime.datetime):
        return {"date": value.date().isoformat()}
    if isinstance(value, datetime.date):
        return {"date": value.isoformat()}
    return value if value is not None else ""


def workbook_grids(stream):
    workbook = load_workbook(stream, read_only=True, data_only=True)
    try:
        grids = {}
        for sheet in workbook:
            grid = []
            for row in sheet.values:
                cells = [json_cell(value) for value in row]
                while cells and cells[-1] == "":
                    cells.pop()
                grid.append(cells)
            while grid and not grid[-1]:
                grid.pop()
            grids[sheet.title] = grid
        return grids
    finally:
        workbook.close()


json.dump(workbook_grids(io.BytesIO(sys.stdin.buffer.read())), sys.stdout, ensure_ascii=True)
