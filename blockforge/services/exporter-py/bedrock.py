"""Tradução de estados de bloco Java -> Bedrock para os blocos gerados pelo BlockForge."""

from __future__ import annotations

from nbtlib import Byte, Compound, Int, String

from blockforge import Block

RENAMES = {
    "bricks": "brick_block", "terracotta": "hardened_clay", "snow_block": "snow", "nether_bricks": "nether_brick",
    "red_nether_bricks": "red_nether_brick", "end_stone_bricks": "end_bricks", "magma_block": "magma", "slime_block": "slime",
    "dirt_path": "grass_path", "oak_door": "wooden_door", "oak_trapdoor": "trapdoor", "oak_fence_gate": "fence_gate",
    "stone_stairs": "normal_stone_stairs", "cobblestone_stairs": "stone_stairs", "prismarine_brick_stairs": "prismarine_bricks_stairs",
    "end_stone_brick_stairs": "end_brick_stairs", "stone_slab": "normal_stone_slab", "jack_o_lantern": "lit_pumpkin", "melon": "melon_block",
    "cobweb": "web", "lily_pad": "waterlily", "note_block": "noteblock",
}
# weirdo_direction das escadas: lado alto (facing no Java).
STAIRS = {"east": 0, "west": 1, "south": 2, "north": 3}
FACING_6 = {"down": 0, "up": 1, "north": 2, "south": 3, "west": 4, "east": 5}
# Numeração anterior a 1.21.60, coerente com BLOCK_VERSION em export_mcstructure.py.
TRAPDOOR = {"east": 0, "west": 1, "south": 2, "north": 3}
DOOR = {"east": 0, "south": 1, "west": 2, "north": 3}


def to_bedrock(block: Block) -> tuple[str, Compound]:
    """Devolve (nome, estados). Propriedades sem equivalente são omitidas e o jogo usa o valor padrão."""
    namespace, _, name = block.id.partition(":")
    if namespace != "minecraft":
        return block.id, Compound()
    p, states = block.properties, Compound()
    if name.endswith("_stairs"):
        states["upside_down_bit"] = Byte(p.get("half") == "top")
        states["weirdo_direction"] = Int(STAIRS[p.get("facing", "north")])
    elif name.endswith("_slab"):
        if p.get("type") == "double":
            stem = name.removesuffix("_slab")
            name = f"{stem.removesuffix('_cut_copper')}_double_cut_copper_slab" if stem.endswith("_cut_copper") else (
                "double_cut_copper_slab" if stem == "cut_copper" else f"{stem}_double_slab")
        states["minecraft:vertical_half"] = String("top" if p.get("type") == "top" else "bottom")
    elif name.endswith("_trapdoor"):
        states["direction"] = Int(TRAPDOOR[p.get("facing", "north")])
        states["open_bit"] = Byte(p.get("open") == "true")
        states["upside_down_bit"] = Byte(p.get("half") == "top")
    elif name.endswith("_door"):
        states["direction"] = Int(DOOR[p.get("facing", "north")])
        states["door_hinge_bit"] = Byte(p.get("hinge") == "right")
        states["open_bit"] = Byte(p.get("open") == "true")
        states["upper_block_bit"] = Byte(p.get("half") == "upper")
    elif name.endswith("_leaves"):
        states["persistent_bit"] = Byte(p.get("persistent") == "true")
        states["update_bit"] = Byte(0)
    elif name in ("lantern", "soul_lantern"):
        states["hanging"] = Byte(p.get("hanging") == "true")
    elif name == "water":
        states["liquid_depth"] = Int(int(p.get("level", "0")))
    elif name == "ladder":
        states["facing_direction"] = Int(FACING_6[p.get("facing", "north")])
    elif name == "furnace":
        states["minecraft:cardinal_direction"] = String(p.get("facing", "north"))
    elif name in ("carved_pumpkin", "jack_o_lantern"):
        states["minecraft:cardinal_direction"] = String(p.get("facing", "north"))
    elif name == "barrel":
        states["facing_direction"] = Int(FACING_6[p.get("facing", "up")])
        states["open_bit"] = Byte(0)
    elif name == "torch":
        states["torch_facing_direction"] = String("top")
    elif "axis" in p:
        states["pillar_axis"] = String(p["axis"])
    return f"minecraft:{RENAMES.get(name, name)}", states
