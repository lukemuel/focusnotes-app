import { useEffect, useState } from 'react'
import { View, ActivityIndicator } from 'react-native'
import 'react-native-url-polyfill/auto'
import { supabase } from './lib/supabase'
import Auth from './components/Auth'
import Dashboard from './components/Dashboard'

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })
    supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })
  }, [])

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0d0d12' }}>
        <ActivityIndicator color="#7C5CFC" size="large" />
      </View>
    )
  }

  return session ? <Dashboard session={session} /> : <Auth />
}
