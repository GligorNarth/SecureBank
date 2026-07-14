import { prisma } from "@/lib/prisma"
import { encrypt, decrypt } from "./encryption"
import { createHmac, randomBytes } from "crypto"

// ============================================
// 3-DIGIT TOTP CVV GENERATOR
// Changes every 2 minutes based on card seed
// ============================================
export function generateDynamicCVV(seed: string): {
  cvv: string
  validFor: number
  expiresAt: Date
} {
  const PERIOD = 120 // 2 minutes in seconds
  const counter = Math.floor(Date.now() / 1000 / PERIOD)
  const secondsRemaining = PERIOD - (Math.floor(Date.now() / 1000) % PERIOD)

  const hmac = createHmac("sha256", seed)
  hmac.update(counter.toString())
  const hash = hmac.digest()

  const offset = hash[hash.length - 1] & 0x0f
  const code =
    ((hash[offset] & 0x7f) << 24) |
    ((hash[offset + 1] & 0xff) << 16) |
    ((hash[offset + 2] & 0xff) << 8) |
    (hash[offset + 3] & 0xff)

  const cvv = String(code % 1000).padStart(3, "0")
  const expiresAt = new Date(Date.now() + secondsRemaining * 1000)

  return { cvv, validFor: secondsRemaining, expiresAt }
}

export function validateDynamicCVV(seed: string, submittedCVV: string): boolean {
  const PERIOD = 120
  // Check current and previous window (±1 period tolerance)
  for (let delta = -1; delta <= 1; delta++) {
    const counter = Math.floor(Date.now() / 1000 / PERIOD) + delta
    const hmac = createHmac("sha256", seed)
    hmac.update(counter.toString())
    const hash = hmac.digest()
    const offset = hash[hash.length - 1] & 0x0f
    const code =
      ((hash[offset] & 0x7f) << 24) |
      ((hash[offset + 1] & 0xff) << 16) |
      ((hash[offset + 2] & 0xff) << 8) |
      (hash[offset + 3] & 0xff)
    const cvv = String(code % 1000).padStart(3, "0")
    if (cvv === submittedCVV) return true
  }
  return false
}

export function generateCardNumber(): string {
  // Luhn algorithm compliant card number
  const prefix = "4532" // Visa prefix
  let number = prefix
  for (let i = 0; i < 11; i++) {
    number += Math.floor(Math.random() * 10)
  }
  // Calculate Luhn check digit
  let sum = 0
  let isEven = true
  for (let i = number.length - 1; i >= 0; i--) {
    let digit = parseInt(number[i])
    if (isEven) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    isEven = !isEven
  }
  const checkDigit = (10 - (sum % 10)) % 10
  return number + checkDigit
}

export function generateExpiryDate(): string {
  const date = new Date()
  date.setFullYear(date.getFullYear() + 3)
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const year = String(date.getFullYear()).slice(-2)
  return `${month}/${year}`
}

export async function createVirtualCard(userId: string) {
  const cardNumber = generateCardNumber()
  const cvvSeed = randomBytes(32).toString("hex")
  const expiryDate = generateExpiryDate()

  const card = await prisma.virtualCard.create({
    data: {
      userId,
      cardNumber: encrypt(cardNumber),
      expiryDate,
      cvvSeed: encrypt(cvvSeed),
    },
  })

  await prisma.auditLog.create({
    data: {
      userId,
      action: "VIRTUAL_CARD_CREATED",
      details: `Virtual card created ending in ${cardNumber.slice(-4)}`,
      severity: "INFO",
    },
  })

  const { cvv, validFor } = generateDynamicCVV(cvvSeed)

  return {
    id: card.id,
    cardNumber,
    expiryDate,
    cvv,
    validFor,
  }
}

export async function getCardCVV(cardId: string, userId: string) {
  const card = await prisma.virtualCard.findUnique({ where: { id: cardId } })
  if (!card || card.userId !== userId) throw new Error("Card not found")

  const cvvSeed = decrypt(card.cvvSeed)
  const cardNumber = decrypt(card.cardNumber)
  const { cvv, validFor, expiresAt } = generateDynamicCVV(cvvSeed)

  return {
    cvv,
    validFor,
    expiresAt,
    last4: cardNumber.slice(-4),
  }
}
