"""Relê cada formato de forma independente e compara célula a célula com o documento."""

import copy
import json
import subprocess
import sys
from pathlib import Path

import nbtlib
import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import blockforge  # noqa: E402
from bedrock import to_bedrock  # noqa: E402

EXAMPLES = sorted((ROOT.parents[1] / "examples").glob("*.json"))


def convert(script, source, target):
    return subprocess.run([sys.executable, str(ROOT / script), str(source), "-o", str(target)], capture_output=True, text=True)


@pytest.fixture(params=EXAMPLES, ids=lambda p: p.stem)
def example(request):
    return request.param


def expected_states(build):
    return np.array([b.state for b in build.palette], dtype=object)[build.cells]


def test_there_are_examples():
    assert len(EXAMPLES) >= 3


def test_schem(example, tmp_path):
    out = tmp_path / "a.schem"
    result = convert("export_schem.py", example, out)
    assert result.returncode == 0, result.stderr
    build, root = blockforge.load_document(example), nbtlib.load(out)
    s = root["Schematic"]
    assert root.gzipped and root.root_name == "" and s["Version"] == 3
    sx, sy, sz = build.size
    assert (s["Width"], s["Height"], s["Length"]) == (sx, sy, sz)
    values, current, shift = [], 0, 0
    for byte in np.asarray(s["Blocks"]["Data"]).view(np.uint8).tolist():
        current |= (byte & 0x7F) << shift
        shift += 7
        if not byte & 0x80:
            values.append(current)
            current = shift = 0
    names = {int(i): k for k, i in s["Blocks"]["Palette"].items()}
    got = np.array([names[v] for v in values], dtype=object).reshape(sy, sz, sx)
    assert (got == expected_states(build)).all()


def test_varint_multibyte():
    from export_schem import varints
    assert varints(np.array([0, 127, 128, 300, 16384])).tolist() == [0, 127, 0x80, 1, 0xAC, 2, 0x80, 0x80, 1]


def test_litematic(example, tmp_path):
    out = tmp_path / "a.litematic"
    result = convert("export_litematic.py", example, out)
    assert result.returncode == 0, result.stderr
    build, root = blockforge.load_document(example), nbtlib.load(out)
    region = next(iter(root["Regions"].values()))
    names = []
    for tag in region["BlockStatePalette"]:
        props = {str(k): str(v) for k, v in tag.get("Properties", {}).items()}
        names.append(blockforge.Block(str(tag["Name"]), props).state)
    bits, sx, sy, sz = max(2, (len(names) - 1).bit_length()), *build.size
    stream = sum((int(v) & (1 << 64) - 1) << (64 * i) for i, v in enumerate(np.asarray(region["BlockStates"]).tolist()))
    raw = np.unpackbits(np.frombuffer(stream.to_bytes(len(region["BlockStates"]) * 8, "little"), np.uint8), bitorder="little")
    values = raw[: sx * sy * sz * bits].reshape(-1, bits) @ (1 << np.arange(bits))
    got = np.array(names, dtype=object)[values].reshape(sy, sz, sx)
    assert (got == expected_states(build)).all()
    assert root["Metadata"]["TotalBlocks"] == build.block_count


def test_mcstructure(example, tmp_path):
    out = tmp_path / "a.mcstructure"
    result = convert("export_mcstructure.py", example, out)
    assert result.returncode == 0, result.stderr
    build, root = blockforge.load_document(example), nbtlib.load(out, gzipped=False, byteorder="little")
    sx, sy, sz = build.size
    assert [int(v) for v in root["size"]] == [sx, sy, sz]
    first, second = root["structure"]["block_indices"]
    assert set(map(int, second)) == {-1} and len(first) == len(second) == sx * sy * sz
    got = np.array([int(v) for v in first]).reshape(sx, sy, sz).transpose(1, 2, 0)
    assert (got == build.cells).all()
    assert len(root["structure"]["palette"]["default"]["block_palette"]) == len(build.palette)


def test_bedrock_states():
    name, states = to_bedrock(blockforge.Block("minecraft:cobblestone_stairs", {"facing": "west", "half": "top"}))
    assert name == "minecraft:stone_stairs" and states == {"weirdo_direction": 1, "upside_down_bit": 1}
    assert to_bedrock(blockforge.Block("minecraft:oak_log", {"axis": "x"}))[1] == {"pillar_axis": "x"}


@pytest.mark.parametrize("change", [
    lambda d: d["layers"][0]["data"].__setitem__(1, 9999),
    lambda d: d["layers"][0]["data"].__setitem__(0, 9999),
    lambda d: d["palette"]["1"].__setitem__("blockId", "ruim"),
    lambda d: d["materialsSummary"][0].__setitem__("count", 1),
    lambda d: d.__setitem__("schemaVersion", 2),
])
def test_rejects_invalid(change, tmp_path):
    doc = copy.deepcopy(json.loads(EXAMPLES[0].read_text(encoding="utf-8")))
    change(doc)
    bad = tmp_path / "ruim.json"
    bad.write_text(json.dumps(doc), encoding="utf-8")
    result = convert("export_schem.py", bad, tmp_path / "x.schem")
    assert result.returncode == 1 and "Erro:" in result.stderr and "Traceback" not in result.stderr
