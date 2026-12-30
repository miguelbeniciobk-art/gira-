"""BuildDocument -> .litematic (mod Litematica)."""

from __future__ import annotations

import sys
import time
from pathlib import Path

import nbtlib
import numpy as np
from nbtlib import Compound, Int, List, Long, LongArray, String

from blockforge import Block, Build, run_cli


def pack_bits(values: np.ndarray, bits: int) -> np.ndarray:
    """Empacota sem alinhamento: um valor pode atravessar dois longs, como a Litematica espera."""
    v = values.astype(np.uint64)
    start = np.arange(v.size, dtype=np.uint64) * np.uint64(bits)
    index, shift = (start >> np.uint64(6)).astype(np.int64), start & np.uint64(63)
    out = np.zeros((v.size * bits + 63) // 64, dtype=np.uint64)
    np.bitwise_or.at(out, index, v << shift)
    cross = shift + np.uint64(bits) > 64
    np.bitwise_or.at(out, index[cross] + 1, v[cross] >> (np.uint64(64) - shift[cross]))
    return out.view(np.int64)


def state_tag(block: Block) -> Compound:
    tag = Compound({"Name": String(block.id)})
    if block.properties:
        tag["Properties"] = Compound({k: String(v) for k, v in sorted(block.properties.items())})
    return tag


def export(build: Build, output: Path) -> None:
    sx, sy, sz = build.size
    bits = max(2, (len(build.palette) - 1).bit_length())
    now = Long(int(time.time() * 1000))

    def vec(x: int, y: int, z: int) -> Compound:
        return Compound({"x": Int(x), "y": Int(y), "z": Int(z)})

    name = str(build.meta["name"])
    region = Compound({
        "Position": vec(0, 0, 0), "Size": vec(sx, sy, sz),
        "BlockStatePalette": List[Compound]([state_tag(b) for b in build.palette]),
        "BlockStates": LongArray(pack_bits(build.cells.reshape(-1), bits)),
        "Entities": List[Compound]([]), "TileEntities": List[Compound]([]),
        "PendingBlockTicks": List[Compound]([]), "PendingFluidTicks": List[Compound]([]),
    })
    nbtlib.File({
        "MinecraftDataVersion": Int(build.data_version), "Version": Int(6), "SubVersion": Int(1),
        "Metadata": Compound({
            "Name": String(name), "Author": String("BlockForge Studio"), "Description": String(""),
            "TimeCreated": now, "TimeModified": now, "RegionCount": Int(1),
            "TotalBlocks": Int(build.block_count), "TotalVolume": Int(sx * sy * sz), "EnclosingSize": vec(sx, sy, sz),
        }),
        "Regions": Compound({name: region}),
    }, gzipped=True).save(output)


if __name__ == "__main__":
    sys.exit(run_cli(".litematic", __doc__, export))
