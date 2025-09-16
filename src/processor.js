import { experimental_AstroContainer } from "astro/container";

export default async function processor(Component, opts = {}) {
  const container = await experimental_AstroContainer.create();
  const result = await container.renderToString(Component, opts);

  return result;
}