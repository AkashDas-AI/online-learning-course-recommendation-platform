import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../constants/routes';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setNotice(
      'Login UI validated locally. Authentication API & JWT cookies will be connected in Phase 5.'
    );
  };

  return (
    <div>
      <Badge variant="info">Phase 5 Auth Placeholder</Badge>
      <h1 className="mt-3 text-2xl font-bold text-slate-900">Sign in to LearnPath</h1>
      <p className="mt-1 text-sm text-slate-600">
        Access your personalized recommendations and learning progress.
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Input
          id="login-email"
          name="email"
          type="email"
          label="Email address"
          placeholder="student@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          id="login-password"
          name="password"
          type="password"
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />

        {notice && (
          <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-xs text-brand-800">
            {notice}
          </div>
        )}

        <Button type="submit" className="w-full">
          Sign In (Preview)
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New to LearnPath?{' '}
        <Link to={ROUTES.REGISTER} className="font-semibold text-brand-600 hover:text-brand-700">
          Create an account
        </Link>
      </p>
    </div>
  );
}
