# Portrait prompts (Gemini "Nano Banana")

The 11 dialogue portraits in `public/portraits/` were generated with Gemini's image model (Nano Banana) from the prompts below, on 2026-12-20, then resized to 384x384 JPEG and, on 2026-12-21, cut out to transparent WebP with `scripts/cutout-portraits.py` (the prompts still ask for a dark backdrop, which the script removes). Colours (hair, eyes, cloth) match each character's `CAST` look in `src/render/art.ts` so the pixel sprite and the portrait agree.

Tips that worked: generate Wylfred first and keep the rest in the same chat ("same art style, line weight and shading as the previous image"); upload the best result as a reference if a face drifts.

## Shared style block (prepend to every prompt)

```
STYLE (apply to every image):
High-fantasy JRPG character portrait, 2000s-era anime illustration, medieval Norse-gothic setting. Elegant slender proportions, large almond-shaped eyes with a heavy upper lash line and a small catch-light, small nose, soft cel shading with 2-3 tones, thin clean dark linework, hard-edged metal highlights, soft painterly gradients on cloth. Muted, slightly desaturated palette with a melancholic mood. Chest-up bust, three-quarter view, soft cool key light from the upper left with a faint rim light. Plain dark warm-brown background (#1a130d), no scenery. No text, no watermark, no frame, no border. Square 1:1, 1024x1024.
```

## Characters

1. **Wylfred** (hero): `[STYLE] Wylfred, young male mercenary swordsman, about 22, sharp stern face, messy short silver-grey hair swept back, cool blue eyes, a thin vertical scar across the left cheek, fair skin. Steel-blue cloth under a battered steel pauldron on one shoulder, a long deep-violet scarf wrapped around his neck, a single black raven feather tucked at his collar. Grim, grief-hardened, determined expression looking slightly off-frame to the right.`
2. **Ylva** (archer): `[STYLE] Ylva, young female Norse huntress and archer, calm watchful face, golden-blonde hair in a long side braid, green eyes, light skin. Moss-green hooded hunting tunic with leather straps, a thin silver circlet with a small teal feather, a quiver strap across her chest. Steady, gentle but wary expression.`
3. **Orm** (old mage): `[STYLE] Orm, elderly male battle-mage, deeply lined weathered face, long white-grey hair and a full braided white beard, pale violet eyes, tired wise expression. Teal-blue hooded robe with silver rune embroidery on the trim, a glowing blue crystal on a staff visible at the edge of the frame, a worn leather strap across the chest.`
4. **Hild** (priestess): `[STYLE] Hild, young female priestess of the old gods, serene sorrowful face, very long pale silver-blue hair, light blue eyes, fair skin. White and gold ceremonial robes with a high collar, a silver winged tiara with a small blue gem on her forehead, gold filigree trim. Gentle, grieving, compassionate expression.`
5. **Bersi** (knight, recruit A): `[STYLE] Bersi, stubborn veteran knight, about 35, broad strong face, short dark-brown hair and a trimmed dark-brown beard, brown eyes, tanned skin, a healed scar across the left eyebrow. Polished steel helm with small cheek-guards and a short crest (face open), blue-steel plate pauldrons over a dark-blue tabard with a thin gold trim. Resolute, immovable expression.`
6. **Svala** (seidr-woman, recruit B): `[STYLE] Svala, female seidr sorceress, sharp fierce beautiful face, glossy dark indigo-black hair pulled up into a high ponytail with loose strands, vivid teal-cyan eyes, pale skin. Deep indigo robes with silver runic embroidery, a slim silver circlet, bone-and-silver charm necklaces, faint teal sparks of magic near her cheek. Confident, slightly wicked smirk.`
7. **Hel** (goddess of the dead): `[STYLE] Hel, queen of the cold hall of the dead, ageless tall woman, the LEFT half of her face is living pale porcelain skin and the RIGHT half is grey, decayed and corpse-like with faint cyan veins. Very long straight black hair, glowing icy-cyan eyes, a tall black spiked iron crown with tiny cyan gems, a black-slate high-collared gown with violet-grey trim. Cold, amused, regal expression. Subtle drifting cold mist. Dark, ominous palette.`
8. **Gondul** (the Valkyrie, story antagonist): `[STYLE] Gondul, a Valkyrie, solemn beautiful female warrior-goddess, long flowing pale lavender-silver hair, calm pale blue eyes, fair skin. A silver winged helm with gold filigree and two large feather-wings at the temples, a blue-and-gold breastplate with a flowing azure cape, a gold neck-ring. Noble, sorrowful, resolute expression. Original design, a divine battle maiden of Norse myth.`

## Generic enemies

9. **Draugr**: `[STYLE] A draugr, undead Norse warrior of the barrows, gaunt grey-green rotting skin, hollow cheeks, pale glowing blue eyes, tattered dark cloth, a rusted horned iron helm with chipped edges, a rough bone-and-iron collar, frost on the metal. Menacing, silent, hollow expression.`
10. **Reaver Archer**: `[STYLE] A reaver archer, ruthless raider, lean hard face half-covered by a torn crimson cloth mask, deep crimson hood, narrow dark eyes, tanned skin with a fresh scar, dark leather armor with iron studs and a tooth-and-bone necklace, a bowstring across the chest. Cold, cruel expression.`
11. **Seidr Witch**: `[STYLE] A seidr witch, sinister sorceress of the fens, pale skin, glowing toxic-green eyes, long dark plum hair tangled with bone beads, a curved horned headdress of black iron and bone, deep plum robes with dark green trim, faint green poison vapour curling near her lips. Wicked, hungry smile.`
