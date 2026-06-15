import { createClient } from '@supabase/supabase-js'
import AsyncStorage from '@react-native-async-storage/async-storage'

const supabaseUrl = 'https://wsjokwgqsxprvawlvpdp.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indzam9rd2dxc3hwcnZhd2x2cGRwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5MzYxODUsImV4cCI6MjA5NjUxMjE4NX0.KbAY-_3lERvc1McJwp-jnhA5ikA9RzqCSY_Vt73darE'

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
})
