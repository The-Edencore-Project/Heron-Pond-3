# Heron‑Pond‑Game‑3 — DIRECTOR’S NOTES 2
> **Golden Rule:** Build simple first, test, iron out all bugs, and only then slowly add new layers. Never rush new features on top of an unstable foundation.

## 🎨 GRAPHICS: EMOJIS vs SPRITES
We have two choices for visual assets, chosen carefully based on final file size and data budget:
- **Emojis:** Ultra‑lightweight, zero external image files, perfect for rapid early prototyping
- **Sprites:** Hand‑drawn, unique pond creatures, plants and scenery. These will be used for the finished game once the core mechanics are fully stable.
> Creatures, lily pads, reeds, bubbles, and all unique pond life will eventually become custom sprites.

## ✨ PARTICLES
Subtle, low‑cost particle effects, used very sparingly to preserve the calm atmosphere:
- Tiny slow‑rising air bubbles from the muddy bed
- Faint drifting specks of suspended pond silt floating through shafts of sunlight
- Very gentle ripples spreading outwards behind the goldfish
- Soft faint glow particles around rare council creatures such as Lumen the jellyfish
> Particles must always be subtle, slow, and lightweight. No explosive, fast, or busy particle effects.

## 💬 SPEECH & OBSERVATION BUBBLES
Very small, soft, semi‑transparent speech/thought bubbles:
- They are never loud, large, or intrusive
- They fade away slowly after only a few moments
- They only appear rarely, during special quiet sightings
- Full separate dialogue text will be stored in external dialogue files, uploaded independently of the main game code

## 🛠️ DEVELOPMENT ROADMAP
**Phase 1 — Simple, Stable Base**
- Keep only the original core pond, goldfish, lily pads, and single heron
- Fix every bug completely
- Make sure it runs perfectly smoothly on mobile
- This is our solid, reliable foundation

**Phase 2 — Gentle Additions**
- Add subtle bubbles and simple particle effects
- Introduce the second heron with different behaviour

**Phase 3 — Expanding the World**
- New pond biomes
- Ordinary small pond creatures: minnows, newts, snails, water striders

**Phase 4 — Rare Council Sightings**
- Solon, Prism, Lumen, Vertex, Ripple
- Rare thought/observation bubbles
- Ambient soundscapes

**Phase 5 — Further polish**
- Custom sprites replacing temporary emojis
- Full ambient music and atmosphere refinement
