// ============================================
// INTENT DETECTION ENGINE
// Rule-based NLP with keyword matching
// No external API needed - runs locally
// ============================================

export type Intent =
  | "GET_ACCOUNT_NUMBER"
  | "GET_BALANCE"
  | "GET_LAST_TRANSACTION"
  | "GET_TRANSACTION_HISTORY"
  | "GET_SECURITY_STATUS"
  | "GET_IBAN"
  | "HELP"
  | "UNKNOWN"

export type Entity = {
  type: "AMOUNT" | "DATE" | "COUNT"
  value: string
}

export type ParsedIntent = {
  intent: Intent
  confidence: number
  entities: Entity[]
  rawInput: string
}

const INTENT_PATTERNS: Record<Intent, RegExp[]> = {
  GET_ACCOUNT_NUMBER: [
    /account\s*number/i,
    /my\s*account/i,
    /what\s*is\s*my\s*(acc|account)/i,
    /show\s*account/i,
  ],
  GET_BALANCE: [
    /balance/i,
    /how\s*much\s*(money|funds|do i have)/i,
    /available\s*funds/i,
    /my\s*money/i,
    /current\s*balance/i,
  ],
  GET_LAST_TRANSACTION: [
    /last\s*transaction/i,
    /latest\s*transaction/i,
    /recent\s*transaction/i,
    /last\s*payment/i,
    /last\s*transfer/i,
  ],
  GET_TRANSACTION_HISTORY: [
    /transaction\s*history/i,
    /all\s*transactions/i,
    /show\s*(me\s*)?transactions/i,
    /payment\s*history/i,
    /transfer\s*history/i,
  ],
  GET_SECURITY_STATUS: [
    /security\s*status/i,
    /is\s*(my\s*)?(account\s*)?secure/i,
    /2fa/i,
    /two\s*factor/i,
    /account\s*status/i,
  ],
  GET_IBAN: [
    /iban/i,
    /international\s*bank/i,
    /bank\s*number/i,
  ],
  HELP: [
    /help/i,
    /what\s*can\s*you\s*do/i,
    /commands/i,
    /options/i,
  ],
  UNKNOWN: [],
}

const ENTITY_PATTERNS = {
  AMOUNT: /\$?\d+(\.\d{2})?/,
  DATE: /today|yesterday|last\s*week|last\s*month/i,
  COUNT: /\d+\s*(transactions?|payments?)/i,
}

export function detectIntent(input: string): ParsedIntent {
  const entities: Entity[] = []

  // Extract entities
  for (const [type, pattern] of Object.entries(ENTITY_PATTERNS)) {
    const match = input.match(pattern)
    if (match) {
      entities.push({ type: type as Entity["type"], value: match[0] })
    }
  }

  // Match intents
  let bestIntent: Intent = "UNKNOWN"
  let bestScore = 0

  for (const [intent, patterns] of Object.entries(INTENT_PATTERNS)) {
    if (intent === "UNKNOWN") continue
    for (const pattern of patterns) {
      if (pattern.test(input)) {
        const score = 1.0
        if (score > bestScore) {
          bestScore = score
          bestIntent = intent as Intent
        }
      }
    }
  }

  return {
    intent: bestIntent,
    confidence: bestScore,
    entities,
    rawInput: input,
  }
}

export function generateFallbackResponse(input: string): string {
  const suggestions = [
    "What is my account number?",
    "What is my balance?",
    "Show me my last transaction",
    "What is my security status?",
  ]
  return `I did not understand "${input}". Try asking:\n${suggestions.map(s => `• ${s}`).join("\n")}`
}
