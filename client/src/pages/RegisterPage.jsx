import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';

export function RegisterPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [skillLevel, setSkillLevel] = useState('Beginner');
  const [notice, setNotice] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setNotice(
      'Registration form preview submitted locally. Backend user creation will be connected in Phase 5.'
    );
  };

  return (
    <div>
      <Badge variant="info">Phase 5 Auth Placeholder</Badge>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">Create your account</h1>
      <p className="mt-1 text-sm text-slate-600">
        Set your learning profile to receive tailored course recommendations.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input
          id="register-name"
          name="name"
          type="text"
          label="Full name"
          placeholder="Akash Das"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Input
          id="register-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="student@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          id="register-password"
          name="password"
          type="password"
          label="Password"
          placeholder="Minimum 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        <div>
          <label
            htmlFor="register-skill-level"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Current Skill Level
          </label>
          <select
            id="register-skill-level"
            value={skillLevel}
            onChange={(e) => setSkillLevel(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
          >
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
        </div>

        {notice && (
          <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800">
            {notice}
          </div>
        )}

        <Button type="submit" className="w-full">
          Create Account (Preview)
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to={ROUTES.LOGIN} className="font-semibold text-brand-600 hover:text-brand-700">
          Sign in
        </Link>
      </p>
    </div>
  );
}
