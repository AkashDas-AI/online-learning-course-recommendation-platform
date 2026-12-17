import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { authService } from '../services/authService';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const requestSeqRef = useRef(0);
  const initializedRef = useRef(false);

  const refreshUser = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const currentUser = await authService.getCurrentUser();
      if (seq === requestSeqRef.current) {
        setUser(currentUser);
      }
      return currentUser;
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setUser(null);
        // 401 means no active session cookie; only surface network/server errors
        if (err?.status !== 401) {
          setError(err?.message || 'Unable to verify session.');
        }
      }
      return null;
    } finally {
      if (seq === requestSeqRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (credentials) => {
    const seq = ++requestSeqRef.current;
    setError(null);

    const authenticatedUser = await authService.login(credentials);
    if (seq === requestSeqRef.current) {
      setUser(authenticatedUser);
      setIsLoading(false);
    }
    return authenticatedUser;
  }, []);

  const register = useCallback(async (userData) => {
    const seq = ++requestSeqRef.current;
    setError(null);

    const registeredUser = await authService.register(userData);
    if (seq === requestSeqRef.current) {
      setUser(registeredUser);
      setIsLoading(false);
    }
    return registeredUser;
  }, []);

  const logout = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setError(null);

    try {
      await authService.logout();
    } catch (err) {
      if (seq === requestSeqRef.current) {
        setError(err?.message || 'Logout request failed.');
      }
    } finally {
      if (seq === requestSeqRef.current) {
        setUser(null);
        setIsLoading(false);
      }
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      error,
      role: user?.role || 'guest',
      isAuthImplemented: true,
      login,
      register,
      logout,
      refreshUser,
      clearError,
    }),
    [user, isLoading, error, login, register, logout, refreshUser, clearError]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
