import type { SessionResource } from '@clerk/expo/types';
import { createContext, useContext } from 'react';
import type { PasswordResetChannel, PasswordResetOption } from '@/features/auth/password-reset';
import type { AppUser, UserRole } from '@/types';

/**
 * - `signedIn`: hay sesión.
 * - `cancelled`: el usuario cerró el navegador interno.
 * - `nativeIncomplete`: el selector nativo volvió sin cuenta. Android no
 *   distingue un cierre del usuario de un rechazo de Google (p. ej. huella
 *   SHA-1 sin registrar): ambos llegan como SIGN_IN_CANCELLED.
 */
export type OAuthResult = 'signedIn' | 'cancelled' | 'nativeIncomplete';
export type OAuthProvider = 'google' | 'apple';
export type OAuthOptions = { browser?: boolean; requestedRole?: 'client' | 'owner' };

export type AuthContextValue = {
  /** Sesión de Clerk. Ningún consumidor la usa directamente; queda expuesta
   *  para depuración y para quien necesite el token sin llamar a Clerk. */
  session: SessionResource | null;
  user: AppUser | null;
  role?: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  isRoleLoading: boolean;
  roleError: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { email: string; password: string; name: string; phone: string; role: 'client' | 'owner' }) => Promise<void>;
  verifyOtp: (email: string, token: string) => Promise<void>;
  resendSignupOtp: (email: string) => Promise<void>;
  /**
   * `browser: true` salta el selector nativo y usa el navegador interno.
   * `requestedRole` solo cuenta si el acceso crea la cuenta (desde el registro).
   */
  signInWithOAuth: (provider: 'google' | 'apple', options?: OAuthOptions) => Promise<OAuthResult>;
  /** Busca la cuenta y devuelve por dónde puede recibir el código (correo y, si lo verificó, SMS). */
  startPasswordReset: (email: string) => Promise<PasswordResetOption[]>;
  /** Envía el código por la vía elegida; requiere `startPasswordReset` antes. */
  sendPasswordResetCode: (channel: PasswordResetChannel) => Promise<void>;
  updateProfileName: (name: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signInDemo: (role?: UserRole) => Promise<void>;
  signOut: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
