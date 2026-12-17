import { pathToFileURL } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import env from '../config/env.js';
import User from '../models/User.js';

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

export const parseCliArgs = (argv = []) => {
  let email = '';
  let confirm = false;

  for (const arg of argv) {
    if (arg === '--confirm') {
      confirm = true;
    } else if (arg.startsWith('--email=')) {
      email = arg.slice('--email='.length);
    } else if (arg.startsWith('--role')) {
      throw new Error(
        'Arbitrary role arguments are not permitted. This utility only promotes a student to instructor.'
      );
    } else if (!arg.startsWith('-') && !email) {
      email = arg;
    }
  }

  return { email, confirm };
};

export const promoteStudentToInstructor = async ({
  email,
  confirm = false,
  nodeEnv = env.nodeEnv,
  userModel = User,
  connectDb = connectDatabase,
  disconnectDb = disconnectDatabase,
} = {}) => {
  if (nodeEnv !== 'development') {
    throw new Error(
      `Refusing to run: promoteInstructor is restricted to NODE_ENV=development (current: "${nodeEnv}").`
    );
  }

  if (confirm !== true) {
    throw new Error(
      'Confirmation flag required. Re-run with --confirm to promote the specified student account to instructor.'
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

    if (user.role === 'admin') {
      throw new Error(
        'Refusing to modify administrator account. Admin accounts cannot be altered by this utility.'
      );
    }

    if (user.role === 'instructor') {
      return {
        status: 'unchanged',
        id: String(user._id),
        email: user.email,
        role: user.role,
        message: 'Account already has the instructor role.',
      };
    }

    if (user.role !== 'student') {
      throw new Error(
        `Cannot promote account with unsupported role "${user.role}".`
      );
    }

    user.role = 'instructor';
    await user.save();

    return {
      status: 'promoted',
      id: String(user._id),
      email: user.email,
      role: user.role,
      message: 'Student account promoted to instructor.',
    };
  } finally {
    await disconnectDb();
  }
};

const runCli = async () => {
  try {
    const { email, confirm } = parseCliArgs(process.argv.slice(2));
    const result = await promoteStudentToInstructor({ email, confirm });
    console.log(
      JSON.stringify({
        success: true,
        status: result.status,
        id: result.id,
        email: result.email,
        role: result.role,
        message: result.message,
      })
    );
    process.exit(0);
  } catch (error) {
    console.error(`Promotion failed: ${error.message}`);
    process.exit(1);
  }
};

const isDirectExecution =
  Boolean(process.argv[1]) &&
  pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectExecution) {
  runCli();
}
