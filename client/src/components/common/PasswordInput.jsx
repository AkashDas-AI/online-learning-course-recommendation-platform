import { useState } from 'react';

export function PasswordInput({
  id,
  name,
  label,
  value,
  onChange,
  error,
  helperText,
  autoComplete,
  placeholder,
  required = false,
  className = '',
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const inputId = id || name;

  const handleKeyEvent = (event) => {
    if (typeof event.getModifierState === 'function') {
      setCapsLockOn(event.getModifierState('CapsLock'));
    }
  };

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-slate-700"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={showPassword ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          onKeyDown={handleKeyEvent}
          onKeyUp={handleKeyEvent}
          onBlur={() => setCapsLockOn(false)}
          autoComplete={autoComplete}
          placeholder={placeholder}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${inputId}-error`
              : helperText
              ? `${inputId}-helper`
              : undefined
          }
          className={`w-full rounded-xl border bg-surface py-2 pl-3 pr-16 text-sm text-ink placeholder-slate-400 shadow-sm transition-colors focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
            error
              ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
              : 'border-stone-300'
          } ${className}`}
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? `Hide ${label || 'password'}` : `Show ${label || 'password'}`}
          aria-pressed={showPassword}
          className="absolute inset-y-0 right-0 flex items-center px-3 text-xs font-semibold text-brand-700 hover:text-brand-800"
        >
          {showPassword ? 'Hide' : 'Show'}
        </button>
      </div>

      {capsLockOn && (
        <p
          role="status"
          aria-live="polite"
          className="mt-1 text-xs font-medium text-amber-700"
        >
          Caps Lock is on.
        </p>
      )}

      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          aria-live="polite"
          className="mt-1 text-xs text-rose-600"
        >
          {error}
        </p>
      )}

      {!error && helperText && (
        <p id={`${inputId}-helper`} className="mt-1 text-xs text-slate-500">
          {helperText}
        </p>
      )}
    </div>
  );
}
