import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

/**
 * Writes the service worker after the build, listing every built file so the
 * whole app is saved on the first visit and works offline afterwards.
 */
function offline(): Plugin {
  return {
    name: "offline-sw",
    apply: "build",
    closeBundle() {
      const dist = join(process.cwd(), "dist");
      const files: string[] = [];
      const walk = (dir: string) => {
        for (const f of readdirSync(dir)) {
          const p = join(dir, f);
          if (statSync(p).isDirectory()) walk(p);
          else if (f !== "sw.js" && !p.includes("screenshots")) files.push("/" + relative(dist, p).split("\\").join("/"));
        }
      };
      walk(dist);
      const version = Date.now().toString(36);
      const template = readFileSync(join(process.cwd(), "sw-template.js"), "utf8");
      const sw = template.replace("__VERSION__", version).replace("__FILES__", JSON.stringify(["/", ...files.filter((f) => f !== "/index.html"), "/index.html"]));
      writeFileSync(join(dist, "sw.js"), sw);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
  resolve: { alias: { "@": resolve(process.cwd(), "src") } },
  test: { environment: "node" },
} as never);
