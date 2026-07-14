// Dicționare de traduceri (scop: UI principal + mesaje-cheie de API). Folosibile atât pe server, cât și pe client.
import type { Locale } from "./config"
import { defaultLocale } from "./config"

type Dict = Record<string, string>

const en: Dict = {
  // Navigație
  "nav.dashboard": "Dashboard",
  "nav.transactions": "Transactions",
  "nav.transfer": "Transfer",
  "nav.virtualCards": "Virtual Cards",
  "nav.trustedCircles": "Trusted Circles",
  "nav.settings": "Settings",
  "nav.securityInbox": "Security Inbox",
  "nav.admin": "Admin Panel",
  "common.signOut": "Sign out",
  "common.language": "Language",

  // Dashboard
  "dashboard.welcome": "Welcome back, {name}",
  "dashboard.overview": "Here is your financial overview",
  "dashboard.totalBalance": "Total Balance",
  "dashboard.account": "Account",
  "dashboard.securityStatus": "Security Status",
  "dashboard.accountActive": "Account Active",
  "dashboard.twoFA": "2FA",
  "dashboard.encryptedStorage": "Encrypted Storage",
  "dashboard.recentTransactions": "Recent Transactions",
  "dashboard.noTransactions": "No transactions yet.",
  "dashboard.flagged": "Flagged",

  // Transfer
  "transfer.title": "Transfer Money",
  "transfer.subtitle": "Protected by Risk-Based Authentication",

  // Transactions
  "transactions.title": "Transactions",
  "transactions.subtitle": "Your full transaction history",
  "transactions.all": "All Transactions",
  "transactions.total": "total",
  "transactions.none": "No transactions yet.",

  // Statusuri
  "status.ACTIVE": "Active",
  "status.QUARANTINED": "Quarantined",
  "status.SUSPENDED": "Suspended",
  "status.RECOVERING": "Recovering",
  "status.enabled": "Enabled",
  "status.disabled": "Not Enabled",

  // Mesaje API
  "api.insufficientFunds": "Insufficient funds",
  "api.accountQuarantined": "Account is quarantined",
  "api.accountQuarantinedFailures": "Account quarantined due to multiple security failures.",
  "api.recipientNotFound": "Recipient account not found",
  "api.sameAccount": "Cannot transfer to same account",
  "api.accountNotFound": "Account not found",
  "api.invalidInput": "Invalid input",
  "api.twoFANotSetup": "2FA required but not set up. Please enable 2FA first.",
  "api.invalidTwoFA": "Invalid 2FA code. Trust score: {score}%",
  "api.transferSuccess": "Transfer successful",
  "api.transferFlagged": "Transfer completed but flagged for review",
}

const ro: Dict = {
  // Navigație
  "nav.dashboard": "Panou principal",
  "nav.transactions": "Tranzacții",
  "nav.transfer": "Transfer",
  "nav.virtualCards": "Carduri virtuale",
  "nav.trustedCircles": "Cercuri de încredere",
  "nav.settings": "Setări",
  "nav.securityInbox": "Inbox de securitate",
  "nav.admin": "Panou administrator",
  "common.signOut": "Deconectare",
  "common.language": "Limbă",

  // Dashboard
  "dashboard.welcome": "Bine ai revenit, {name}",
  "dashboard.overview": "Iată privirea de ansamblu a finanțelor tale",
  "dashboard.totalBalance": "Sold total",
  "dashboard.account": "Cont",
  "dashboard.securityStatus": "Stare de securitate",
  "dashboard.accountActive": "Cont activ",
  "dashboard.twoFA": "2FA",
  "dashboard.encryptedStorage": "Stocare criptată",
  "dashboard.recentTransactions": "Tranzacții recente",
  "dashboard.noTransactions": "Nicio tranzacție încă.",
  "dashboard.flagged": "Semnalată",

  // Transfer
  "transfer.title": "Transfer de bani",
  "transfer.subtitle": "Protejat prin autentificare bazată pe risc",

  // Transactions
  "transactions.title": "Tranzacții",
  "transactions.subtitle": "Istoricul complet al tranzacțiilor tale",
  "transactions.all": "Toate tranzacțiile",
  "transactions.total": "în total",
  "transactions.none": "Nicio tranzacție încă.",

  // Statusuri
  "status.ACTIVE": "Activ",
  "status.QUARANTINED": "În carantină",
  "status.SUSPENDED": "Suspendat",
  "status.RECOVERING": "În recuperare",
  "status.enabled": "Activat",
  "status.disabled": "Neactivat",

  // Mesaje API
  "api.insufficientFunds": "Fonduri insuficiente",
  "api.accountQuarantined": "Contul este în carantină",
  "api.accountQuarantinedFailures": "Cont pus în carantină din cauza mai multor eșecuri de securitate.",
  "api.recipientNotFound": "Contul destinatarului nu a fost găsit",
  "api.sameAccount": "Nu poți transfera către același cont",
  "api.accountNotFound": "Cont negăsit",
  "api.invalidInput": "Date invalide",
  "api.twoFANotSetup": "2FA necesar, dar neconfigurat. Activează mai întâi 2FA.",
  "api.invalidTwoFA": "Cod 2FA invalid. Scor de încredere: {score}%",
  "api.transferSuccess": "Transfer reușit",
  "api.transferFlagged": "Transfer finalizat, dar semnalat pentru verificare",
}

export const dictionaries: Record<Locale, Dict> = { en, ro }

// Traduce o cheie, cu interpolare opțională {placeholder}. Cade pe engleză, apoi pe cheia brută.
export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  const dict = dictionaries[locale] ?? dictionaries[defaultLocale]
  let str = dict[key] ?? dictionaries[defaultLocale][key] ?? key
  if (vars) for (const [k, v] of Object.entries(vars)) str = str.replace(`{${k}}`, String(v))
  return str
}
