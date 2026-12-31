import type Phaser from 'phaser';

/** Textures nobody has needed yet: how to paint each of them. */
const waiting = new Map<string, () => void>();
const watched = new WeakSet<Phaser.Textures.TextureManager>();

/**
 * Lazy loading for textures drawn in code: `paint` makes the texture `key` when something first asks for it
 * (an image, setTexture, textures.get), so the game starts faster and never paints costumes or cars nobody sees.
 */
export function paintLater(textures: Phaser.Textures.TextureManager, key: string, paint: () => void): void {
  if (textures.exists(key)) return;
  waiting.set(key, paint);
  if (watched.has(textures)) return;
  watched.add(textures);
  const get = textures.get.bind(textures);
  textures.get = (wanted) => {
    const paintNow = typeof wanted === 'string' ? waiting.get(wanted) : undefined;
    if (paintNow) {
      waiting.delete(wanted as string); // first: painting looks its own texture up too
      paintNow();
    }
    return get(wanted);
  };
}
