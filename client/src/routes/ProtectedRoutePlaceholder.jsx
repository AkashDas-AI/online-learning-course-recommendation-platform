import { Outlet } from 'react-router-dom';

/**
 * Placeholder route guard for Phase 2 UI navigation.
 * Real JWT session & role-based access enforcement will be implemented in Phase 5.
 */
export function ProtectedRoutePlaceholder() {
  return <Outlet />;
}
