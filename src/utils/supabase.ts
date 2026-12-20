import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface UniversityKeyRecord {
  key_id: string;
  uni_id: string;
  name: string;
  public_key: string;
  created_at?: string;
}

export interface IssuedCertificateRecord {
  cert_id: string;
  uni_id: string;
  key_id: string;
  student_name: string;
  degree: string;
  grad_date: string;
  signature: string;
  issued_by?: string;
  created_at?: string;
}