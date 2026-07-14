// Utilitar IP — distinge IP-urile "reale" (publice, rutabile) de sentinele/locale/private.
// Motiv: în dezvoltare, cererile au adesea IP "unknown" sau localhost; aceste valori NU trebuie
// puse vreodată pe lista neagră (altfel un singur incident ar bloca toți utilizatorii de pe localhost).
// Lista neagră se aplică DOAR pe IP-uri reale, în urma unei infracțiuni critice (trustScore→0 / geofencing).

export function isRealIp(ip: string | null | undefined): boolean {
  if (!ip) return false
  const v = ip.trim().toLowerCase()
  if (v === "" || v === "unknown" || v === "::1" || v === "localhost") return false

  // x-forwarded-for poate conține o listă "client, proxy1, proxy2" — luăm primul
  const first = v.split(",")[0].trim()

  // IPv4-mapped IPv6 (::ffff:127.0.0.1) -> normalizează la IPv4
  const ipv4 = first.startsWith("::ffff:") ? first.slice(7) : first

  // Loopback
  if (ipv4 === "127.0.0.1" || ipv4.startsWith("127.")) return false

  // Rețele private (RFC 1918) + link-local
  if (ipv4.startsWith("10.")) return false
  if (ipv4.startsWith("192.168.")) return false
  if (ipv4.startsWith("169.254.")) return false
  const m = ipv4.match(/^172\.(\d{1,3})\./)
  if (m) { const second = Number(m[1]); if (second >= 16 && second <= 31) return false }

  // IPv6 private/link-local (fc00::/7, fe80::/10)
  if (ipv4.startsWith("fc") || ipv4.startsWith("fd") || ipv4.startsWith("fe80")) return false

  return true
}
