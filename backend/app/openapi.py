"""Imprime el contrato OpenAPI. No necesita BD."""

import json
import sys

from app.main import app

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", newline="\n")  # type: ignore[union-attr]
    print(json.dumps(app.openapi(), indent=2, ensure_ascii=False))
