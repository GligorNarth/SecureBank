import NextAuth from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { prisma } from "./prisma"
import bcrypt from "bcryptjs"
import { applyTrustScoreInfraction } from "./services/trustScore"
import { registerDevice } from "./services/deviceFingerprint"

const config = {
  session: { strategy: "jwt" as const },
  pages: { signIn: "/login" },
  callbacks: {
    async jwt({ token, user }: { token: any, user: any }) {
      if (user) {
        token.id = user.id
        token.role = user.role
        token.twoFactorEnabled = user.twoFactorEnabled
        token.trustScore = user.trustScore
      }
      return token
    },
    async session({ session, token }: { session: any, token: any }) {
      if (token && session.user) {
        session.user.id = token.id
        session.user.role = token.role
        session.user.twoFactorEnabled = token.twoFactorEnabled
        session.user.trustScore = token.trustScore
      }
      return session
    },
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        fingerprint: { label: "Fingerprint", type: "text" },
        ipAddress: { label: "IP", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const user = await prisma.user.findUnique({
          where: { email: credentials.email as string },
        })

        if (!user) return null

        const passwordMatch = await bcrypt.compare(
          credentials.password as string,
          user.password
        )

        const ip = (credentials.ipAddress as string) ?? "unknown"
        const fp = (credentials.fingerprint as string) ?? "unknown"

        if (!passwordMatch) {
          const newAttempts = (user.failedLoginAttempts ?? 0) + 1

          await prisma.user.update({
            where: { id: user.id },
            data: { failedLoginAttempts: newAttempts },
          })

          await prisma.loginHistory.create({
            data: {
              userId: user.id,
              ipAddress: ip,
              userAgent: fp,
              success: false,
            },
          })

          if (newAttempts >= 3) {
            await applyTrustScoreInfraction(
              user.id,
              "WRONG_PASSWORD",
              ip,
              `${newAttempts} consecutive failed login attempts`
            )
            await prisma.auditLog.create({
              data: {
                userId: user.id,
                action: "LOGIN_FAILED_3X",
                details: `3 consecutive failed login attempts from IP: ${ip}`,
                ip,
                severity: "WARNING",
              },
            })
          }

          return null
        }

        // Reset failed attempts on success
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0 },
        })

        // Register device and session
        await registerDevice(user.id, {
          userAgent: fp,
          ipAddress: ip,
          fingerprint: fp,
        })

        // Small trust recovery on successful login
        await applyTrustScoreInfraction(
          user.id,
          "NORMAL_LOGIN_SUCCESS",
          ip,
          "Successful login"
        )

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          twoFactorEnabled: user.twoFactorEnabled,
          trustScore: user.trustScore,
        }
      },
    }),
  ],
}

const { handlers, signIn, signOut, auth } = NextAuth(config)
export { handlers, signIn, signOut, auth }
export const { GET, POST } = handlers
