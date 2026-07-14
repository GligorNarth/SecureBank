import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto"

const ALGORITHM = "aes-256-gcm"
const SECRET_KEY = process.env.ENCRYPTION_KEY ?? "banking-thesis-encryption-key-32b"
const KEY = scryptSync(SECRET_KEY, "salt", 32)

export function encrypt(plaintext: string): string {
  const iv = randomBytes(16)
  const cipher = createCipheriv(ALGORITHM, KEY, iv)
  
  let encrypted = cipher.update(plaintext, "utf8", "hex")
  encrypted += cipher.final("hex")
  
  const authTag = cipher.getAuthTag().toString("hex")
  
  // Format: iv:authTag:encrypted
  return `${iv.toString("hex")}:${authTag}:${encrypted}`
}

export function decrypt(ciphertext: string): string {
  try {
    const [ivHex, authTagHex, encrypted] = ciphertext.split(":")
    
    if (!ivHex || !authTagHex || !encrypted) {
      // Return as-is if not encrypted format
      return ciphertext
    }
    
    const iv = Buffer.from(ivHex, "hex")
    const authTag = Buffer.from(authTagHex, "hex")
    const decipher = createDecipheriv(ALGORITHM, KEY, iv)
    decipher.setAuthTag(authTag)
    
    let decrypted = decipher.update(encrypted, "hex", "utf8")
    decrypted += decipher.final("utf8")
    
    return decrypted
  } catch {
    // If decryption fails, return original (backwards compat)
    return ciphertext
  }
}

export function encryptAmount(amount: number): string {
  return encrypt(amount.toString())
}

export function decryptAmount(encrypted: string): number {
  return parseFloat(decrypt(encrypted))
}

// Hash for searchable fields (one-way)
export function hashForSearch(value: string): string {
  const { createHash } = require("crypto")
  return createHash("sha256").update(value + SECRET_KEY).digest("hex")
}
