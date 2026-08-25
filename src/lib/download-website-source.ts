import JSZip from "jszip";
import { saveAs } from "file-saver";

/* ------------------------------------------------------------------ */
/*  All project files are inlined at build time via Vite's glob import */
/*  so the browser can zip them without any server round-trip.        */
/* ------------------------------------------------------------------ */

// src/** — from src/lib/, "../**/*" resolves to everything under src/
// This captures src/App.tsx, src/components/**, src/pages/**, and src/lib/**
const srcFiles = import.meta.glob("../**/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

// Vite's glob "../**/*" does NOT reliably include files in the source file's
// own directory (src/lib/). Add an explicit glob for "./**/*" to capture them.
const srcLibFiles = import.meta.glob("./**/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

// supabase/** — from src/lib/, "../../supabase/**/*" resolves to supabase/
const supabaseFiles = import.meta.glob("../../supabase/**/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

// public/** — from src/lib/, "../../public/**/*" resolves to public/
const publicFiles = import.meta.glob("../../public/**/*", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

// Self-import: Vite reads ?raw from disk at build time (no circular dep at runtime).
// import.meta.glob excludes the module that defines the glob from its own results,
// so this explicit import is the only way to include this file's own source.
import selfSource from "./download-website-source.ts?raw";

// Root config files — imported individually (dotfiles don't glob reliably)
import pkgJson from "../../package.json?raw";
import pkgLock from "../../package-lock.json?raw";
import viteConfig from "../../vite.config.ts?raw";
import tsconfig from "../../tsconfig.json?raw";
import tsconfigApp from "../../tsconfig.app.json?raw";
import tsconfigNode from "../../tsconfig.node.json?raw";
import tailwindConfig from "../../tailwind.config.js?raw";
import postcssConfig from "../../postcss.config.js?raw";
import eslintConfig from "../../eslint.config.js?raw";
import indexHtml from "../../index.html?raw";
import gitignoreContent from "../../.gitignore?raw";

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

const SKIP_EXTS = [
  ".zip", ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico",
  ".woff", ".woff2", ".ttf", ".eot", ".pdf", ".mp4", ".mp3",
];

function shouldSkip(path: string): boolean {
  return SKIP_EXTS.some((ext) => path.endsWith(ext));
}

/** Convert glob-relative path to the correct zip path. */
function toZipPath(globPath: string, prefix: string, replacement: string): string {
  return globPath.replace(prefix, replacement);
}

/* ------------------------------------------------------------------ */
/*  Generated files (.env.example + README)                            */
/* ------------------------------------------------------------------ */

const ENV_EXAMPLE = `# Supabase credentials — fill these in with your own project values
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
`;

const README = `# ModForge Studio

Web application for creating Minecraft Forge mods visually.

## Setup

1. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

2. Copy the environment template and fill in your Supabase credentials:
   \`\`\`bash
   cp .env.example .env
   \`\`\`

3. Start the dev server:
   \`\`\`bash
   npm run dev
   \`\`\`

## Environment variables

| Variable | Description |
|---|---|
| \`VITE_SUPABASE_URL\` | Your Supabase project URL |
| \`VITE_SUPABASE_ANON_KEY\` | Your Supabase anon/public key |

## Scripts

- \`npm run dev\` — start the Vite dev server
- \`npm run build\` — production build
- \`npm run typecheck\` — TypeScript type checking
- \`npm run lint\` — ESLint

## Project structure

- \`src/\` — React application source
- \`src/components/\` — reusable UI components
- \`src/pages/\` — page-level views
- \`src/lib/\` — utilities and Supabase client
- \`supabase/\` — Supabase migrations and edge functions
- \`public/\` — static assets
`;

/* ------------------------------------------------------------------ */
/*  Validation                                                         */
/* ------------------------------------------------------------------ */

const REQUIRED_FILES = [
  "package.json",
  "package-lock.json",
  "index.html",
  "vite.config.ts",
  "tsconfig.json",
  "tsconfig.app.json",
  "src/main.tsx",
  "src/App.tsx",
  "src/index.css",
  "src/vite-env.d.ts",
  "src/components/Sidebar.tsx",
  "src/components/PageHeader.tsx",
  "src/components/FormControls.tsx",
  "src/pages/Dashboard.tsx",
  "src/pages/ProjectConfig.tsx",
  "src/pages/ItemsManager.tsx",
  "src/pages/BlocksManager.tsx",
  "src/pages/RecipesManager.tsx",
  "src/pages/ExportPage.tsx",
  "src/lib/supabase.ts",
  "src/lib/download.ts",
  "src/lib/download-website-source.ts",
  "supabase/functions/generate-mod-zip/index.ts",
  "supabase/migrations/20260803023347_create_modforge_schema.sql",
  "supabase/migrations/20260804010315_add_custom_texture_to_items.sql",
];

/** Patterns that indicate an absolute path from the build environment. */
const ABSOLUTE_PATH_PATTERNS = [
  /\/tmp\/[a-zA-Z0-9_/-]+/g,
  /\/home\/[a-zA-Z0-9_/-]+/g,
  /\/Users\/[a-zA-Z0-9_/-]+/g,
  /\/root\/[a-zA-Z0-9_/-]+/g,
];

interface ValidationError {
  missingFiles: string[];
  absolutePathHits: { file: string; matches: string[] }[];
}

async function validateZip(zip: JSZip): Promise<ValidationError | null> {
  const missingFiles: string[] = [];
  for (const required of REQUIRED_FILES) {
    if (!zip.file(required)) missingFiles.push(required);
  }

  // Collect file objects to inspect
  const filesToCheck: { path: string; file: JSZip.JSZipObject }[] = [];
  zip.forEach((relativePath, file) => {
    if (file.dir) return;
    if (shouldSkip(relativePath)) return;
    filesToCheck.push({ path: relativePath, file });
  });

  const absolutePathHits: { file: string; matches: string[] }[] = [];
  for (const { path, file } of filesToCheck) {
    const content = await file.async("string");
    for (const pattern of ABSOLUTE_PATH_PATTERNS) {
      const matches = content.match(pattern);
      if (matches && matches.length > 0) {
        // Filter out false positives — node_modules paths in lock files are fine
        const real = matches.filter(
          (m: string) => !m.includes("node_modules") && !m.includes(".cache"),
        );
        if (real.length > 0) {
          absolutePathHits.push({ file: path, matches: real });
        }
      }
    }
  }

  if (missingFiles.length > 0 || absolutePathHits.length > 0) {
    return { missingFiles, absolutePathHits };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/*  Main entry                                                         */
/* ------------------------------------------------------------------ */

export async function downloadWebsiteSource(): Promise<{ fileCount: number }> {
  const zip = new JSZip();

  /* --- Root config files --- */
  const rootFiles: Record<string, string> = {
    "package.json": pkgJson,
    "package-lock.json": pkgLock,
    "vite.config.ts": viteConfig,
    "tsconfig.json": tsconfig,
    "tsconfig.app.json": tsconfigApp,
    "tsconfig.node.json": tsconfigNode,
    "tailwind.config.js": tailwindConfig,
    "postcss.config.js": postcssConfig,
    "eslint.config.js": eslintConfig,
    "index.html": indexHtml,
    ".gitignore": gitignoreContent,
    ".env.example": ENV_EXAMPLE,
    "README.md": README,
  };

  for (const [name, content] of Object.entries(rootFiles)) {
    zip.file(name, content);
  }

  /* --- src/ files --- */
  // glob keys for srcFiles look like "../App.tsx", "../components/Sidebar.tsx", etc.
  // Replace "../" with "src/" to get correct zip paths.
  for (const [path, content] of Object.entries(srcFiles)) {
    if (shouldSkip(path)) continue;
    const clean = toZipPath(path, "../", "src/");
    zip.file(clean, content);
  }

  // src/lib/ files — glob keys for srcLibFiles look like "./supabase.ts", "./download.ts"
  // Replace "./" with "src/lib/" to get correct zip paths.
  for (const [path, content] of Object.entries(srcLibFiles)) {
    if (shouldSkip(path)) continue;
    const clean = toZipPath(path, "./", "src/lib/");
    zip.file(clean, content);
  }

  // Explicit self-inclusion: the glob cannot capture the module that defines it.
  zip.file("src/lib/download-website-source.ts", selfSource);

  // Verify the self-import is the real implementation, not a stub.
  if (
    typeof selfSource !== "string" ||
    selfSource.trim().length === 0 ||
    !selfSource.includes("downloadWebsiteSource") ||
    selfSource.trim().startsWith("throw new Error")
  ) {
    throw new Error(
      "src/lib/download-website-source.ts self-import validation failed: " +
        "content is empty, missing downloadWebsiteSource, or is a stub.",
    );
  }

  /* --- supabase/ files --- */
  // glob keys look like "../../supabase/functions/.../index.ts"
  // Strip "../../" to get "supabase/..." paths.
  for (const [path, content] of Object.entries(supabaseFiles)) {
    if (shouldSkip(path)) continue;
    const clean = toZipPath(path, "../../", "");
    zip.file(clean, content);
  }

  /* --- public/ files --- */
  for (const [path, content] of Object.entries(publicFiles)) {
    if (shouldSkip(path)) continue;
    const clean = toZipPath(path, "../../", "");
    zip.file(clean, content);
  }

  /* --- Validation --- */
  const error = await validateZip(zip);
  if (error) {
    const parts: string[] = [];
    if (error.missingFiles.length > 0) {
      parts.push(
        `Missing required files:\n  - ${error.missingFiles.join("\n  - ")}`,
      );
    }
    if (error.absolutePathHits.length > 0) {
      parts.push(
        `Absolute environment paths found:\n` +
          error.absolutePathHits
            .map((h) => `  ${h.file}: ${h.matches.join(", ")}`)
            .join("\n"),
      );
    }
    throw new Error(parts.join("\n\n"));
  }

  /* --- Download --- */
  const blob = await zip.generateAsync({ type: "blob" });
  saveAs(blob, "modforge-studio-source.zip");

  // Count actual files in the zip (excluding directories)
  let fileCount = 0;
  zip.forEach((_, file) => {
    if (!file.dir) fileCount++;
  });

  return { fileCount };
}
