import { create } from 'zustand';

const DEMO_ACCOUNTS_KEY = 'festao-demo-accounts';
const DEMO_SESSION_KEY = 'festao-demo-session';

export const DEMO_ACCOUNT = {
  email: 'demo@festao.com',
  password: 'Festao123!',
  name: 'Conta de demonstração',
};

export interface DemoUser {
  id: string;
  email: string;
  user_metadata: { display_name: string };
}

export interface DemoSession {
  user: DemoUser;
}

interface DemoAccount {
  id: string;
  email: string;
  password: string;
  name: string;
}

interface AuthResult {
  error: string | null;
  needsConfirmation?: boolean;
}

interface AuthState {
  session: DemoSession | null;
  user: DemoUser | null;
  initialized: boolean;
  setSession: (session: DemoSession | null) => void;
  initAuth: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  resetPassword: (password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

function getDemoAccounts(): DemoAccount[] {
  const saved = localStorage.getItem(DEMO_ACCOUNTS_KEY);
  let accounts: DemoAccount[] = [];
  if (saved) {
    try {
      accounts = JSON.parse(saved) as DemoAccount[];
    } catch {
      localStorage.removeItem(DEMO_ACCOUNTS_KEY);
    }
  }
  if (!accounts.some((account) => account.email === DEMO_ACCOUNT.email)) {
    accounts.push({ id: 'demo-default', ...DEMO_ACCOUNT });
    localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));
  }
  return accounts;
}

function persistDemoSession(account: DemoAccount, set: (state: Partial<AuthState>) => void) {
  localStorage.setItem(
    DEMO_SESSION_KEY,
    JSON.stringify({ id: account.id, email: account.email, name: account.name })
  );
  const user: DemoUser = {
    id: account.id,
    email: account.email,
    user_metadata: { display_name: account.name },
  };
  set({ session: { user }, user, initialized: true });
}

export const useAuth = create<AuthState>((set, get) => ({
  session: null,
  user: null,
  initialized: false,

  setSession: (session) => set({ session, user: session?.user ?? null }),

  initAuth: async () => {
    const saved = localStorage.getItem(DEMO_SESSION_KEY);
    if (saved) {
      try {
        const account = JSON.parse(saved) as Pick<DemoAccount, 'id' | 'email' | 'name'>;
        const user: DemoUser = {
          id: account.id,
          email: account.email,
          user_metadata: { display_name: account.name },
        };
        set({ session: { user }, user, initialized: true });
        return;
      } catch {
        localStorage.removeItem(DEMO_SESSION_KEY);
      }
    }
    set({ session: null, user: null, initialized: true });
  },

  signIn: async (email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    const account = getDemoAccounts().find(
      (item) => item.email === normalizedEmail && item.password === password
    );
    if (!account) return { error: 'E-mail ou senha inválidos. Verifique os dados e tente novamente.' };
    persistDemoSession(account, set);
    return { error: null };
  },

  signUp: async (name, email, password) => {
    const normalizedEmail = email.trim().toLowerCase();
    const accounts = getDemoAccounts();
    if (accounts.some((account) => account.email === normalizedEmail)) {
      return { error: 'Já existe uma conta com este e-mail. Use "Entrar" ou recupere a senha.' };
    }
    const account: DemoAccount = {
      id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      email: normalizedEmail,
      password,
      name: name.trim(),
    };
    localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify([...accounts, account]));
    persistDemoSession(account, set);
    return { error: null };
  },

  requestPasswordReset: async (email) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!getDemoAccounts().some((account) => account.email === normalizedEmail)) {
      return { error: null };
    }
    return { error: null };
  },

  resetPassword: async (password) => {
    const current = get().user;
    if (!current) return { error: 'Entre em uma conta antes de alterar a senha.' };
    const accounts = getDemoAccounts();
    const updated = accounts.map((account) =>
      account.id === current.id ? { ...account, password } : account
    );
    localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(updated));
    return { error: null };
  },

  signOut: async () => {
    localStorage.removeItem(DEMO_SESSION_KEY);
    set({ session: null, user: null });
  },
}));
