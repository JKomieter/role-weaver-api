import { createClient } from '@supabase/supabase-js'
import envConfig from '../config/envConfig'

const supabaseUrl = 'https://acaqzbtxrwoozsgosvzm.supabase.co'
const supabaseKey = envConfig.supabaseKey
const supabase = createClient(supabaseUrl, supabaseKey);

export default supabase;