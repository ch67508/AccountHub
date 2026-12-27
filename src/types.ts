export type VaultEntry = {
  id: string;
  title: string;
  email: string;
  login: string;
  password: string;
  website: string;
  phone: string;
  recoveryEmail: string;
  screenshot?: string;
  category?: string;
  updatedAt: number;
};