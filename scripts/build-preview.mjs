// Builds a single self-contained HTML file (demo mode, hash routing) for static hosting/preview.
import { build } from "esbuild";
import { execSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
mkdirSync("dist-preview", { recursive: true });
execSync("npx tailwindcss -c tailwind.config.ts -i app/globals.css -o dist-preview/app.css --minify", { stdio: "inherit" });

const alias = {
  name: "alias",
  setup(b) {
    b.onResolve({ filter: /^@\// }, (args) => {
      if (args.path === "@/lib/nav") return { path: path.join(root, "preview/nav-hash.tsx") };
      const base = path.join(root, args.path.slice(2));
      for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) if (existsSync(base + ext)) return { path: base + ext };
      return { path: base };
    });
    b.onResolve({ filter: /^\.\.?\/.*nav$/ }, (args) => (path.resolve(args.resolveDir, args.path) === path.join(root, "lib/nav") ? { path: path.join(root, "preview/nav-hash.tsx") } : undefined));
  },
};
await build({
  entryPoints: ["preview/main.tsx"], bundle: true, minify: true, format: "iife", target: "es2020", jsx: "automatic",
  outfile: "dist-preview/app.js", plugins: [alias], define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_STATIC_PREVIEW": '"1"' }, logLevel: "warning",
});
const css = readFileSync("dist-preview/app.css", "utf8");
const js = readFileSync("dist-preview/app.js", "utf8").replace(/<\/script/gi, "<\\/script");
const html = `<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>HALOL KADRLAR</title><meta name="description" content="HALOL KADRLAR — adolatli tanlov, shaffof baholash va korrupsiya xavfini erta aniqlash (demo prototip).">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`;
writeFileSync("dist-preview/index.html", html);
console.log("dist-preview/index.html", (html.length / 1024).toFixed(0), "KB");
