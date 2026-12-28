import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const distDirectory = join(root, "dist");
const server = await createServer({
  root,
  appType: "custom",
  logLevel: "error",
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
});

try {
  const { buildPublicPages } = await server.ssrLoadModule("/src/publicPages/buildPublicPages.tsx");
  const files = buildPublicPages({ template: await readFile(join(distDirectory, "index.html"), "utf8") });
  await Promise.all(
    files.map(async ({ path, content }) => {
      const file = join(distDirectory, path);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, content);
    }),
  );
  console.log(`public pages: ${files.length} files`);
} finally {
  await server.close();
}
