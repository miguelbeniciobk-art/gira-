"""BuildDocument -> .schem (Sponge Schematic v3: WorldEdit, FAWE, Amulet)."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import nbtlib
import numpy as np
from nbtlib import ByteArray, Compound, Int, IntArray, List, Long, Short, String

from blockforge import Build, run_cli


def varints(values: np.ndarray) -> np.ndarray:
    """Codifica índices de até 21 bits como varints LEB128."""
    v = values.astype(np.uint32)
    parts = np.stack([v & 0x7F, (v >> 7) & 0x7F, (v >> 14) & 0x7F], axis=1)
    length = 1 + (v >= 1 << 7).astype(int) + (v >= 1 << 14).astype(int)
    keep = np.arange(3) < length[:, None]
    more = np.arange(3) < (length - 1)[:, None]
    return (parts | (more * 0x80)).astype(np.uint8)[keep]


def export(build: Build, output: Path) -> None:
    sx, sy, sz = build.size
    states: dict[str, int] = {}
    remap = np.array([states.setdefault(b.state, len(states)) for b in build.palette], dtype=np.uint32)
    data = varints(remap[build.cells.reshape(-1)])  # ordem x + z*W + y*W*L
    schematic = Compound({
        "Version": Int(3),
        "DataVersion": Int(build.data_version),
        "Metadata": Compound({"Name": String(build.meta["name"]), "Author": String("BlockForge Studio"), "Date": Long(int(time.time() * 1000))}),
        "Width": Short(sx), "Height": Short(sy), "Length": Short(sz),
        "Offset": IntArray([0, 0, 0]),
        "Blocks": Compound({
            "Palette": Compound({state: Int(i) for state, i in states.items()}),
            "Data": ByteArray(data.view(np.int8)),
            "BlockEntities": List[Compound]([]),
        }),
    })
    nbtlib.File({"Schematic": schematic}, gzipped=True).save(output)


if __name__ == "__main__":
    sys.exit(run_cli(".schem", __doc__, export))
