import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { ErrorState } from '../components/common/ErrorState';
import { Input } from '../components/common/Input';
import { Loader } from '../components/common/Loader';
import { Modal } from '../components/common/Modal';
import { PasswordInput } from '../components/common/PasswordInput';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { MainLayout } from '../layouts/MainLayout';

function renderLayout(element) {
  const authValue = {
    user: { id: 'stu-1', name: 'Student One', email: 'stu@example.com', role: 'student' },
    isAuthenticated: true,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    clearError: vi.fn(),
  };

  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <Routes>
          <Route element={element}>
            <Route path="/" element={<div>Page Body</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe('Phase 10 Task 3: UI Consistency & Accessibility Polish', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('associates Input labels, required state, and role="alert" errors via unique IDs', () => {
    render(<Input label="Course Title" required error="Title is required." />);

    const input = screen.getByLabelText('Course Title');
    expect(input.required).toBe(true);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const errorEl = screen.getByRole('alert');
    expect(errorEl.textContent).toBe('Title is required.');
    expect(input.getAttribute('aria-describedby')).toBe(errorEl.id);
  });

  it('toggles PasswordInput visibility with aria-pressed and announces errors', () => {
    render(
      <PasswordInput
        name="password"
        label="Password"
        value="Secret123!"
        onChange={vi.fn()}
        error="Password too weak."
      />
    );

    const input = screen.getByLabelText('Password');
    expect(input.type).toBe('password');

    const toggle = screen.getByRole('button', { name: 'Show Password' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(toggle);

    expect(input.type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide Password' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('alert').textContent).toBe('Password too weak.');
  });

  it('exposes aria-busy and disabled on pending Button, polite Loader, and alert ErrorState', () => {
    const onRetry = vi.fn();
    render(
      <div>
        <Button isLoading>Saving</Button>
        <Loader label="Fetching data..." />
        <ErrorState message="Request failed" onRetry={onRetry} />
      </div>
    );

    const btn = screen.getByRole('button', { name: 'Saving' });
    expect(btn.disabled).toBe(true);
    expect(btn.getAttribute('aria-busy')).toBe('true');

    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toContain('Fetching data...');

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Request failed');
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('moves focus into Modal on open and restores focus to trigger on close', () => {
    function ModalHarness() {
      const [open, setOpen] = useState(false);
      return (
        <div>
          <button type="button" onClick={() => setOpen(true)}>
            Open Dialog
          </button>
          <Modal isOpen={open} onClose={() => setOpen(false)} title="Confirm">
            <p>Modal content</p>
          </Modal>
        </div>
      );
    }

    render(<ModalHarness />);
    const trigger = screen.getByRole('button', { name: 'Open Dialog' });
    trigger.focus();
    expect(document.activeElement).toBe(trigger);

    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('contains Tab and Shift+Tab focus within an open Modal so background controls cannot be focused', () => {
    render(
      <div>
        <button type="button">Background Button</button>
        <Modal
          isOpen
          onClose={vi.fn()}
          title="Confirm Delete"
          footer={<button type="button">Confirm Action</button>}
        >
          <p>Are you sure?</p>
        </Modal>
      </div>
    );

    const closeBtn = screen.getByRole('button', { name: 'Close modal' });
    const confirmBtn = screen.getByRole('button', { name: 'Confirm Action' });
    const backgroundBtn = screen.getByRole('button', { name: 'Background Button' });

    // Shift+Tab from first focusable element wraps to last focusable element inside Modal
    closeBtn.focus();
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(confirmBtn);

    // Tab from last focusable element wraps to first focusable element inside Modal
    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(closeBtn);
    expect(document.activeElement).not.toBe(backgroundBtn);
  });

  it('provides Skip to main content links targeting #main-content in MainLayout and DashboardLayout', () => {
    renderLayout(<MainLayout />);
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe('#main-content');
    expect(screen.getByRole('main').id).toBe('main-content');

    cleanup();

    renderLayout(<DashboardLayout />);
    expect(screen.getByRole('link', { name: 'Skip to main content' }).getAttribute('href')).toBe('#main-content');
    expect(screen.getByRole('main').id).toBe('main-content');
  });
});
