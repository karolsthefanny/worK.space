import type {
  RepositoryMode,
  TableName,
  TableRowMap,
  UserProfile,
  VaultEntry,
  VaultInput,
  WorkspaceSnapshot,
} from '@/types/workspace';

/**
 * Contrato unico de persistencia. A interface nao sabe se esta falando com
 * o Supabase (PostgreSQL + RLS) ou com o localStorage do navegador.
 */
export interface WorkspaceRepository {
  mode: RepositoryMode;
  loadAll(fallbackUser: { name: string; email: string }): Promise<WorkspaceSnapshot>;
  saveProfile(profile: Partial<UserProfile>): Promise<void>;
  upsert<T extends TableName>(table: T, rows: TableRowMap[T][]): Promise<void>;
  remove(table: TableName, ids: string[]): Promise<void>;
  saveVault(inputs: VaultInput[]): Promise<VaultEntry[]>;
  deleteVault(id: string): Promise<void>;
  revealVault(id: string): Promise<string>;
  clearAllLocal(): Promise<void>;
}
