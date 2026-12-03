import { PrismaAdapter } from '@auth/prisma-adapter';
import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { cache } from 'react';

import { db } from './db';
import { loadSessionUser, refreshTokenUser, toSessionUser } from './session-user';

const MAX_FAILED_LOGIN_ATTEMPTS = 10;
const LOCKOUT_MINUTES = 15;

/** Hash of a throwaway string, compared against when no account matches so both paths cost the same. */
const DUMMY_PASSWORD_HASH = '$2b$12$MtWXywgtzRaeJ59mRPNQLOodJ560kDUbnTog5QZKcA9NmhMSf5wOy';

/** One user query per render, however often the render calls `auth()`. */
const loadSessionUserCached = cache((userId: string) => loadSessionUser(db, userId));

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: {
    signIn: '/auth/login',
  },
  session: {
    strategy: 'jwt', //(1)
  },
  adapter: PrismaAdapter(db),
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const user = await db.user.findUnique({
          where: { email: credentials.email as string },
          include: {
            managerOf: true,
            lenders: true,
          },
        });

        const { verifyPassword } = await import('./utils/password');

        if (!user?.password) {
          await verifyPassword(credentials.password as string, DUMMY_PASSWORD_HASH);
          throw new Error('error.auth.invalidCredentials');
        }

        const now = new Date();
        const isLocked = Boolean(user.lockedUntil && user.lockedUntil > now);
        const failedLoginAttempts = user.lockedUntil && user.lockedUntil <= now ? 0 : user.failedLoginAttempts;

        const isValid = await verifyPassword(credentials.password as string, user.password);

        if (isLocked || !isValid) {
          if (!isLocked) {
            const nextAttempts = failedLoginAttempts + 1;
            await db.user.update({
              where: { id: user.id },
              data: {
                failedLoginAttempts: nextAttempts,
                lockedUntil:
                  nextAttempts >= MAX_FAILED_LOGIN_ATTEMPTS ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000) : null,
              },
            });
          }
          throw new Error('error.auth.invalidCredentials');
        }
        await db.user.update({
          where: { id: user.id },
          data: { lastLogin: new Date(), failedLoginAttempts: 0, lockedUntil: null },
        });
        return toSessionUser(user);
      },
    }),
  ],
  callbacks: {
    async session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          ...(token.user && typeof token.user === 'object' ? token.user : {}),
        },
      };
    },

    async jwt({ token, user, account }) {
      if (account && account.type === 'credentials') {
        // Sign-in: `authorize` has just built the user from the database.
        token.user = user;
        return token;
      }
      // Every other request: rights come from the database, not from the token (ADR 0016).
      return refreshTokenUser(token, loadSessionUserCached);
    },
  },
});
