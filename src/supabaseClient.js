import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://qaryudpzfclvtwfrogkv.supabase.co';
// Voltando para a chave pública (anon) padrão que você tinha me enviado, pois o navegador bloqueia a chave secreta por segurança.
const supabaseKey = 'sb_publishable_7GRqzx_NKgD-lq34MSpYYQ_MHxnM31H';

export const supabase = createClient(supabaseUrl, supabaseKey);
