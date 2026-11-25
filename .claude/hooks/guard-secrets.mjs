// PreToolUse (Bash) : bloque (exit 2) les commandes qui exposent un secret
// ou contournent les git hooks. stderr est renvoyé à Claude.

const RULES = [
  [
    /\.env(\.[\w-]+)?\.local\b|(^|[\s/"'])\.env(\s|$|["'])/,
    "lecture/écriture d'un fichier .env (demande la valeur au dev)",
  ],
  [/--no-verify\b/, "--no-verify contourne lefthook"],
  [/INTERNAL_KEY\s*=\s*\S+/, "INTERNAL_KEY en clair dans une commande"],
  [/hook\.[\w-]+\.make\.com/, "URL de webhook Make en clair dans une commande"],
];

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

let command = "";
try {
  command = JSON.parse(raw)?.tool_input?.command ?? "";
} catch {
  process.exit(0);
}

for (const [pattern, reason] of RULES) {
  if (pattern.test(command)) {
    process.stderr.write(`Bloqué par guard-secrets : ${reason}.\n`);
    process.exit(2);
  }
}
process.exit(0);
