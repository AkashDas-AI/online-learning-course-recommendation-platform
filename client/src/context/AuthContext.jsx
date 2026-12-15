import { createContext, useMemo, useState } from 'react';

export const AuthContext = createContext(null);

/**
 * Context API foundation for future authentication & session management (Phase 5).
 * Currently provides non-authenticated placeholder state only.
 */
export function AuthProvider({ children }) {
  const [user] = useState(null);
  const [isLoading] = useState(false);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      role: user?.role || 'guest',
      isAuthImplemented: false,
    }),
    [user, isLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
