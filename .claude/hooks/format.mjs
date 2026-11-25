// PostToolUse (Edit|Write|MultiEdit) : formate le fichier modifié avec Biome.
// Ne bloque jamais : sort toujours en 0.
import { spawnSync } from "node:child_process";

const FORMATTABLE = /\.(ts|tsx|js|mjs|cjs|json|jsonc|css)$/;

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

try {
  const filePath = JSON.parse(raw)?.tool_input?.file_path;
  if (typeof filePath === "string" && FORMATTABLE.test(filePath)) {
    spawnSync(
      "pnpm",
      [
        "biome",
        "check",
        "--write",
        "--no-errors-on-unmatched",
        "--files-ignore-unknown=true",
        filePath,
      ],
      {
        cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
        stdio: "ignore",
        shell: process.platform === "win32",
      },
    );
  }
} catch {
  // Entrée illisible : on laisse passer.
}
process.exit(0);
