"""O exportador do navegador (voxel-core/src/nbt.ts) deve gerar a mesma árvore NBT que o Python."""

import json
import shutil
import subprocess

import nbtlib
import pytest

from test_exporters import EXAMPLES, ROOT, convert

SCRIPT = ROOT.parents[1] / "packages/voxel-core/scripts/export-structure.ts"
pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="requer Node")

STATES = [
    ("oak_door", {"facing": "east", "half": "upper", "hinge": "right", "open": "true"}), ("spruce_trapdoor", {"facing": "south", "half": "top", "open": "true"}),
    ("stone_slab", {"type": "double"}), ("waxed_cut_copper_slab", {"type": "double"}), ("cut_copper_slab", {"type": "double"}), ("oak_slab", {"type": "top"}),
    ("oak_leaves", {"persistent": "true"}), ("soul_lantern", {"hanging": "true"}), ("water", {"level": "0"}), ("ladder", {"facing": "west"}),
    ("furnace", {"facing": "south"}), ("jack_o_lantern", {"facing": "east"}), ("barrel", {}), ("torch", {}), ("oak_log", {"axis": "x"}), ("melon", {}),
]


def load(path, extension):
    if extension == "mcstructure":
        return nbtlib.load(path, gzipped=False, byteorder="little")
    root = nbtlib.load(path)
    assert root.gzipped
    meta = root["Schematic"]["Metadata"] if extension == "schem" else root["Metadata"]
    for key in ("Date", "TimeCreated", "TimeModified"):
        meta.pop(key, None)
    return root


@pytest.fixture(scope="module")
def tricky(tmp_path_factory):
    """Paleta com mais de 128 entradas (varint de 2 bytes, 8 bits), estados variados e nome acentuado."""
    entries = [("air", {})] + STATES + [(f"teste_{i}", {}) for i in range(170)]
    n = len(entries)
    doc = {
        "schemaVersion": 1,
        "meta": {"id": "x", "name": "Paridade é ação", "category": "custom", "editionTarget": "java", "minecraftVersion": "1.20.1", "createdAt": "2026-01-01T00:00:00.000Z"},
        "bounds": {"size": [n, 2, 1]},
        "palette": {str(i): {"blockId": f"minecraft:{b}", **({"properties": p} if p else {})} for i, (b, p) in enumerate(entries)},
        "layers": [{"y": 0, "encoding": "raw", "data": list(range(n))}, {"y": 1, "encoding": "rle", "data": [0, n]}],
        "materialsSummary": [{"blockId": f"minecraft:{b}", "count": 1, "stacks": 0, "remainder": 1} for b, _ in entries[1:]],
    }
    path = tmp_path_factory.mktemp("doc") / "paridade.json"
    path.write_text(json.dumps(doc), encoding="utf-8")
    return path


@pytest.mark.parametrize("extension", ["schem", "litematic", "mcstructure"])
@pytest.mark.parametrize("index", [*range(len(EXAMPLES)), None], ids=[*(p.stem for p in EXAMPLES), "paleta_grande"])
def test_same_tree(index, extension, tricky, tmp_path):
    source = tricky if index is None else EXAMPLES[index]
    py, ts = tmp_path / f"py.{extension}", tmp_path / f"ts.{extension}"
    result = convert(f"export_{extension}.py", source, py)
    assert result.returncode == 0, result.stderr
    node = subprocess.run(["node", str(SCRIPT), str(source), extension, str(ts)], capture_output=True, text=True)
    assert node.returncode == 0, node.stderr
    a, b = load(py, extension), load(ts, extension)
    assert a.snbt() == b.snbt()
