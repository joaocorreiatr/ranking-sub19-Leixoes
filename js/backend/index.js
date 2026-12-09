import { CONFIG } from '../config.js';

let instancia;
/** Escolhe o backend: nuvem se config.js tiver as chaves, senão demonstração. `?demo` força a demo. */
export async function backend() {
  if (instancia) return instancia;
  const forcarDemo = new URLSearchParams(location.search).has('demo');
  if (CONFIG.supabaseUrl && CONFIG.supabaseAnonKey && !forcarDemo) {
    const { SupabaseBackend } = await import('./supabase.js');
    instancia = new SupabaseBackend(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
  } else {
    const { LocalBackend } = await import('./local.js');
    instancia = new LocalBackend();
  }
  await instancia.init();
  return instancia;
}
