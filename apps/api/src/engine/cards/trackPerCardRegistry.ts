import { perCardRegistries } from "#api/engine/cards/perCardRegistries";

export function trackPerCardRegistry<Registry extends (typeof perCardRegistries)[number]>(
  registry: Registry,
): Registry {
  perCardRegistries.push(registry);
  return registry;
}
