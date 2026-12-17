import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Modal } from '../components/common/Modal';
import { Navbar } from '../components/layout/Navbar';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { MainLayout } from '../layouts/MainLayout';

function renderWithAuth(ui, user = { id: 'stu-1', name: 'Student One', email: 'stu@example.com', role: 'student' }) {
  const authValue = {
    user,
    isAuthenticated: Boolean(user),
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>{ui}</MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Phase 10 Task 2: Responsive Layout & Mobile Navigation', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('toggles Navbar mobile navigation menu and closes on Escape or link selection', () => {
    renderWithAuth(<Navbar />, null);

    const toggleBtn = screen.getByRole('button', { name: 'Open navigation menu' });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn.getAttribute('aria-controls')).toBe('mobile-nav-menu');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('navigation', { name: 'Mobile navigation' })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();

    // Reopen and close via mobile link click
    fireEvent.click(toggleBtn);
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
    fireEvent.click(mobileNav.querySelector('a'));
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();
  });

  it('toggles DashboardLayout mobile sidebar drawer, closes on Escape, and applies min-w-0 on main', () => {
    renderWithAuth(
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<div>Dashboard Content</div>} />
        </Route>
      </Routes>
    );

    const mainEl = screen.getByRole('main');
    expect(mainEl.className).toContain('min-w-0');

    const sidebarToggle = screen.getByRole('button', {
      name: 'Toggle dashboard sidebar',
    });
    expect(sidebarToggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(sidebarToggle);
    expect(sidebarToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('button', { name: 'Close sidebar' })).toHaveLength(2);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(sidebarToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryAllByRole('button', { name: 'Close sidebar' })).toHaveLength(1);
  });

  it('applies min-w-0 on MainLayout main container and scrollable viewport bounds on Modal', () => {
    renderWithAuth(
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<div>Main Content</div>} />
        </Route>
      </Routes>
    );
    expect(screen.getByRole('main').className).toContain('min-w-0');

    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Confirm Action" footer={<button type="button">OK</button>}>
        <p>Body</p>
      </Modal>
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.firstElementChild.className).toContain('max-h-[90vh]');
    expect(dialog.firstElementChild.className).toContain('overflow-y-auto');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
