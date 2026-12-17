import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import env from '../config/env.js';
import User from '../models/User.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export const parseAdminCliArgs = (
  argv = [],
  processEnv = process.env
) => {
  let email = '';
  let confirm = false;

  for (const arg of argv) {
    if (arg === '--confirm') {
      confirm = true;
    } else if (arg.startsWith('--email=')) {
      email = arg.slice('--email='.length);
    } else if (arg.startsWith('--role')) {
      throw new Error(
        'Arbitrary role arguments are not permitted. This utility only promotes an existing active account to admin.'
      );
    } else if (!arg.startsWith('-') && !email) {
      email = arg;
    }
  }

  if (!email && typeof processEnv?.PROMOTE_ADMIN_EMAIL === 'string') {
    email = processEnv.PROMOTE_ADMIN_EMAIL;
  }

  return { email, confirm };
};

export const promoteUserToAdmin = async ({
  email,
  confirm = false,
  nodeEnv = env.nodeEnv,
  userModel = User,
  connectDb = connectDatabase,
  disconnectDb = disconnectDatabase,
} = {}) => {
  if (nodeEnv !== 'development') {
    throw new Error(
      `Refusing to run: promoteAdmin is restricted to NODE_ENV=development (current: "${nodeEnv}").`
    );
  }

  if (confirm !== true) {
    throw new Error(
      'Confirmation flag required. Re-run with --confirm to promote the specified account to admin.'
    );
  }

  const normalizedEmail =
    typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new Error('Please provide a valid registered email address.');
  }

  await connectDb();
  try {
    const user = await userModel.findOne({ email: normalizedEmail });
    if (!user) {
      throw new Error('No registered user found with the provided email.');
    }

    if (user.isActive === false) {
      throw new Error(
        'Account is inactive and cannot be promoted to administrator.'
      );
    }

    if (user.role === 'admin') {
      return {
        status: 'unchanged',
        id: String(user._id),
        email: user.email,
        previousRole: 'admin',
        role: user.role,
        message: 'Account already has the admin role.',
      };
    }

    const previousRole = user.role;
    user.role = 'admin';
    await user.save();

    return {
      status: 'promoted',
      id: String(user._id),
      email: user.email,
      previousRole,
      role: user.role,
      message: `Account promoted from ${previousRole} to admin.`,
    };
  } finally {
    await disconnectDb();
  }
};

const runCli = async () => {
  try {
    const { email, confirm } = parseAdminCliArgs(
      process.argv.slice(2),
      process.env
    );
    const result = await promoteUserToAdmin({ email, confirm });
    console.log(
      JSON.stringify({
        success: true,
        status: result.status,
        id: result.id,
        email: result.email,
        previousRole: result.previousRole,
        role: result.role,
        message: result.message,
      })
    );
    process.exit(0);
  } catch (error) {
    console.error(`Admin promotion failed: ${error.message}`);
    process.exit(1);
  }
};

const isDirectExecution =
  Boolean(process.argv[1]) &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectExecution) {
  runCli();
}
