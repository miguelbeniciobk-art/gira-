"""BuildDocument -> .mcstructure (bloco de estrutura e /structure load no Bedrock)."""

from __future__ import annotations

import struct
import sys
from pathlib import Path

import nbtlib
import numpy as np
from nbtlib import Compound, Int, List

from bedrock import to_bedrock
from blockforge import Build, run_cli

# Versão de estado de bloco 1.21.40.0; o jogo atualiza estados antigos ao carregar.
BLOCK_VERSION = (1 << 24) | (21 << 16) | (40 << 8)


class IntBuffer(List[Int]):
    """Lista de Int gravada direto de um vetor numpy, sem criar um objeto por célula."""

    __slots__ = ("array",)

    def __new__(cls, array: np.ndarray):
        return list.__new__(cls)

    def __init__(self, array: np.ndarray):
        self.array = array

    def write(self, fileobj, byteorder="big"):
        fileobj.write(struct.pack("<bi" if byteorder == "little" else ">bi", Int.tag_id, self.array.size))
        fileobj.write(self.array.astype("<i4" if byteorder == "little" else ">i4").tobytes())


def export(build: Build, output: Path) -> None:
    # O Bedrock percorre X, depois Y, depois Z (Z varia mais rápido).
    indices = build.cells.transpose(2, 0, 1).reshape(-1).astype(np.int32)
    palette = []
    for block in build.palette:
        name, states = to_bedrock(block)
        palette.append(Compound({"name": nbtlib.String(name), "states": states, "version": Int(BLOCK_VERSION)}))
    root = nbtlib.File({
        "format_version": Int(1),
        "size": List[Int](list(build.size)),
        "structure": Compound({
            "block_indices": List[List[Int]]([IntBuffer(indices), IntBuffer(np.full(indices.size, -1, np.int32))]),
            "entities": List[Compound]([]),
            "palette": Compound({"default": Compound({"block_palette": List[Compound](palette), "block_position_data": Compound()})}),
        }),
        "structure_world_origin": List[Int]([0, 0, 0]),
    }, byteorder="little")
    root.save(output, gzipped=False)


if __name__ == "__main__":
    sys.exit(run_cli(".mcstructure", __doc__, export))
