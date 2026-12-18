import type pg from 'pg';
import { pool } from './db.js';

export interface UserRow {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: 'client' | 'employee';
  password_hash: string;
}

export const publicUser = (row: UserRow) => ({ id: row.id, name: row.name, email: row.email, phone: row.phone, role: row.role });

export async function findUserById(id: number, db: pg.Pool | pg.PoolClient = pool) {
  return (await db.query<UserRow>('SELECT * FROM users WHERE id = $1', [id])).rows[0];
}

export async function findUserByEmail(email: string, db: pg.Pool | pg.PoolClient = pool) {
  return (await db.query<UserRow>('SELECT * FROM users WHERE lower(email) = lower($1)', [email.trim()])).rows[0];
}

export const isUniqueViolation = (error: unknown) => (error as { code?: string }).code === '23505';
