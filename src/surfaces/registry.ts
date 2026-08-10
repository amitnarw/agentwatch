import { Surface } from '../core/types.js';
import { telegramSurface } from './telegram/index.js';

const surfaces: Map<string, Surface> = new Map();

export function registerSurface(surface: Surface): void {
  surfaces.set(surface.id, surface);
}

export function getSurface(id: string): Surface | null {
  return surfaces.get(id) ?? null;
}

export function getActiveSurfaces(): Surface[] {
  return Array.from(surfaces.values());
}

export async function startSurfaces(ids: string[]): Promise<void> {
  for (const id of ids) {
    const surface = getSurface(id);
    if (surface) {
      await surface.start();
    }
  }
}

export async function stopSurfaces(): Promise<void> {
  for (const surface of surfaces.values()) {
    await surface.stop();
  }
}

registerSurface(telegramSurface);
