// Background thread: builds a biome's scenery layers on OffscreenCanvas so the game's frames
// never have to wait for that drawing. The finished images are sent back as ImageBitmaps.
import { setWidth } from './constants';
import { BIOMES, buildBiome } from './background';

self.onmessage = (e) => {
  const { i, w } = e.data;
  try {
    setWidth(w);
    const set = buildBiome(BIOMES[i]);
    const sky = set.sky.transferToImageBitmap();
    const layers = set.layers.map((c) => c.transferToImageBitmap());
    self.postMessage({ i, w, sky, layers, rows: set.rows }, [sky, ...layers]);
  } catch (err) {
    self.postMessage({ i, w, error: String(err) });
  }
};
