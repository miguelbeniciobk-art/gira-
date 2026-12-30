"""Leitura e validação do BuildDocument, compartilhadas pelos três exportadores."""

from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

import numpy as np

if sys.version_info < (3, 11):
    sys.exit("O exportador requer Python 3.11 ou mais recente.")

DATA_VERSIONS = {
    "1.20": 3463, "1.20.1": 3465, "1.20.2": 3578, "1.20.4": 3700, "1.20.6": 3839,
    "1.21": 3953, "1.21.1": 3955, "1.21.3": 4082, "1.21.4": 4189, "1.21.5": 4325, "1.21.6": 4435, "1.21.8": 4440,
}
DEFAULT_DATA_VERSION = DATA_VERSIONS["1.21.4"]
BLOCK_ID = re.compile(r"[a-z0-9_.-]+:[a-z0-9_./-]+")
PROPERTY = re.compile(r"[a-z0-9_]+")
MAX_HORIZONTAL = 512
MAX_SIZE = 192


class DocumentError(ValueError):
    """O arquivo não é um BuildDocument válido."""


@dataclass
class Block:
    id: str
    properties: dict[str, str]

    @property
    def state(self) -> str:
        if not self.properties:
            return self.id
        return f"{self.id}[{','.join(f'{k}={v}' for k, v in sorted(self.properties.items()))}]"


@dataclass
class Build:
    meta: dict[str, Any]
    size: tuple[int, int, int]
    palette: list[Block]
    #: Índices da paleta com eixos (y, z, x).
    cells: np.ndarray

    @property
    def data_version(self) -> int:
        return DATA_VERSIONS.get(self.meta.get("minecraftVersion", ""), DEFAULT_DATA_VERSION)

    @property
    def block_count(self) -> int:
        return int(np.count_nonzero(self.cells))


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def parse_document(doc: Any) -> Build:
    if not isinstance(doc, dict) or doc.get("schemaVersion") != 1:
        raise DocumentError("schemaVersion deve ser 1.")
    meta = doc.get("meta")
    if not isinstance(meta, dict) or not isinstance(meta.get("name"), str):
        raise DocumentError("meta.name ausente.")
    size = (doc.get("bounds") or {}).get("size")
    if not isinstance(size, list) or len(size) != 3 or not all(_is_int(v) and v > 0 for v in size):
        raise DocumentError("bounds.size deve conter três inteiros positivos.")
    limit = MAX_HORIZONTAL if meta.get("category") == "mob" else MAX_SIZE
    if max(size[0], size[2]) > limit or size[1] > MAX_SIZE:
        raise DocumentError(f"Dimensões {size} acima do limite.")
    sx, sy, sz = size

    raw_palette = doc.get("palette")
    if not isinstance(raw_palette, dict) or not raw_palette:
        raise DocumentError("palette ausente.")
    palette: list[Block] = []
    for i in range(len(raw_palette)):
        entry = raw_palette.get(str(i))
        if not isinstance(entry, dict) or not BLOCK_ID.fullmatch(str(entry.get("blockId"))):
            raise DocumentError(f"palette[{i}] inválida.")
        props = entry.get("properties") or {}
        if not isinstance(props, dict) or not all(PROPERTY.fullmatch(k) and PROPERTY.fullmatch(str(v)) for k, v in props.items()):
            raise DocumentError(f"palette[{i}].properties inválida.")
        palette.append(Block(entry["blockId"], {k: str(v) for k, v in props.items()}))
    if palette[0].id != "minecraft:air":
        raise DocumentError('palette["0"] deve ser minecraft:air.')

    cells = np.zeros((sy, sz, sx), dtype=np.uint16)
    for layer in doc.get("layers") or []:
        y, data = layer.get("y"), layer.get("data")
        if not _is_int(y) or not 0 <= y < sy or not isinstance(data, list) or not all(map(_is_int, data)):
            raise DocumentError(f"Camada {y} inválida.")
        if layer.get("encoding") == "rle":
            values, runs = np.array(data[0::2], dtype=np.int64), np.array(data[1::2], dtype=np.int64)
            if len(values) != len(runs) or np.any(runs < 1) or runs.sum() != sx * sz:
                raise DocumentError(f"Camada {y}: RLE inconsistente.")
            flat = np.repeat(values, runs)
        else:
            flat = np.array(data, dtype=np.int64)
        if flat.size != sx * sz or flat.min() < 0 or flat.max() >= len(palette):
            raise DocumentError(f"Camada {y}: células ou índices inválidos.")
        cells[y] = flat.reshape(sz, sx)

    build = Build(meta, (sx, sy, sz), palette, cells)
    expected = sum(m.get("count", 0) for m in doc.get("materialsSummary") or [])
    if expected != build.block_count:
        raise DocumentError(f"materialsSummary soma {expected}, mas há {build.block_count} blocos.")
    return build


def load_document(path: Path) -> Build:
    try:
        return parse_document(json.loads(path.read_text(encoding="utf-8")))
    except json.JSONDecodeError as exc:
        raise DocumentError(f"JSON inválido: {exc}") from exc


def run_cli(extension: str, description: str, export: Callable[[Build, Path], None]) -> int:
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("entrada", type=Path, help="BuildDocument .json")
    parser.add_argument("-o", "--saida", type=Path, help=f"arquivo {extension} (padrão: ao lado da entrada)")
    args = parser.parse_args()
    output = args.saida or args.entrada.with_suffix(extension)
    try:
        build = load_document(args.entrada)
        output.parent.mkdir(parents=True, exist_ok=True)
        export(build, output)
    except (DocumentError, OSError) as exc:
        print(f"Erro: {exc}", file=sys.stderr)
        return 1
    print(f"{output} | {'x'.join(map(str, build.size))} | {build.block_count} blocos")
    return 0
