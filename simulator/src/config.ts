export interface Config {
  targetUrl: string;
  secret: string;
  limit: number;
  rate: number;
  seed: number;
  fraudRatio: number;
  cardShare: number;
  cards: number;
  duplicateRate: number;
  badSignatureRate: number;
  malformedRate: number;
  maxAttempts: number;
  dryRun: boolean;
  baseDate: string;
}

// CLI values arrive as strings, so convert them once at the boundary instead
// of making every module know how command-line arguments are represented.
const numberFlag = (args: Map<string, string | boolean>, name: string, fallback: number): number => {
  const raw = args.get(name);
  if (raw === undefined || raw === true) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new Error(`--${name} must be a number`);
  return value;
};

const ratioFlag = (args: Map<string, string | boolean>, name: string, fallback: number): number => {
  const value = numberFlag(args, name, fallback);
  if (value < 0 || value > 1) throw new Error(`--${name} must be between 0 and 1`);
  return value;
};

export function parseConfig(argv: string[], env: NodeJS.ProcessEnv = process.env): Config {
  const args = new Map<string, string | boolean>();
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const [key, inline] = token.slice(2).split("=", 2);
    // Support both "--limit 20" and "--limit=20" forms.
    if (inline !== undefined) args.set(key, inline);
    else if (argv[i + 1] && !argv[i + 1].startsWith("--")) args.set(key, argv[++i]);
    else args.set(key, true);
  }
  // Signing without the same secret as the receiver would create misleading
  // failures, so fail before generating or sending any payments.
  const secret = env.WEBHOOK_SECRET;
  if (!secret) throw new Error("WEBHOOK_SECRET is required. Set it in the environment before running the simulator.");
  const targetUrl = String(args.get("target-url") ?? env.TARGET_URL ?? "http://localhost:3000/api/webhooks/payments");
  const config: Config = {
    targetUrl,
    secret,
    limit: numberFlag(args, "limit", 20),
    rate: numberFlag(args, "rate", 2),
    seed: numberFlag(args, "seed", 20261001),
    fraudRatio: ratioFlag(args, "fraud-ratio", 0.05),
    cardShare: ratioFlag(args, "card-share", 0),
    cards: numberFlag(args, "cards", 5),
    duplicateRate: ratioFlag(args, "duplicate-rate", 0),
    badSignatureRate: ratioFlag(args, "bad-signature-rate", 0),
    malformedRate: ratioFlag(args, "malformed-rate", 0),
    maxAttempts: numberFlag(args, "max-attempts", 5),
    dryRun: args.has("dry-run"),
    baseDate: String(args.get("base-date") ?? "2026-10-01T00:00:00Z")
  };
  // Reject invalid values here so the sender and generator can rely on their
  // inputs instead of silently doing something different from the CLI request.
    if (!Number.isInteger(config.limit) || config.limit < 0 || config.rate <= 0 || !Number.isInteger(config.maxAttempts) || config.maxAttempts < 1) {
    throw new Error("--limit must be a non-negative integer, --rate must be positive, and --max-attempts must be a positive integer");
  }
  if (!Number.isInteger(config.cards) || config.cards < 1) {
    throw new Error("--cards must be a whole number of at least 1");
  }
  return config;
}

export function scenarioArgs(name: string): string[] {
  // Scenarios are just reproducible flag presets; the normal run path still
  // performs all sending and reporting, keeping scenario behavior consistent.
  switch (name) {
    case "happy": return ["--limit", "10"];
    case "duplicates": return ["--limit", "10", "--duplicate-rate", "1"];
    case "bad-signature": return ["--limit", "1", "--bad-signature-rate", "1"];
    case "malformed": return ["--limit", "1", "--malformed-rate", "1"];
    case "wallet": return ["--card-share", "0", "--limit", "20"];
    case "card": return ["--card-share", "1", "--cards", "5", "--limit", "400", "--rate", "5", "--fraud-ratio", "0.2"];
    case "mixed": return ["--card-share", "0.5", "--cards", "5", "--limit", "800", "--rate", "5", "--fraud-ratio", "0.2"];
    default: throw new Error(`Unknown scenario "${name}". Use happy, duplicates, bad-signature, malformed, wallet, card, or mixed.`);
  }
}
