import { useState, useEffect } from 'react'
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import * as AuthSession from 'expo-auth-session'
import { supabase } from '../lib/supabase'

WebBrowser.maybeCompleteAuthSession()

export default function Auth() {
  const [loading, setLoading] = useState(false)

  const redirectUrl = AuthSession.makeRedirectUri({
    scheme: 'focusnotes',
    path: 'auth/callback'
  })

  async function signInWithGoogle() {
    setLoading(true)
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
        }
      })
      if (error) throw error
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl)
      if (result.type === 'success') {
        const url = result.url
        const params = new URLSearchParams(url.split('#')[1] || url.split('?')[1])
        const access_token = params.get('access_token')
        const refresh_token = params.get('refresh_token')
        if (access_token) {
          await supabase.auth.setSession({ access_token, refresh_token })
        }
      }
    } catch (e) {
      console.log('Auth error:', e)
    } finally {
      setLoading(false)
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.bg1} />
      <View style={styles.bg2} />
      <View style={styles.content}>
        <View style={styles.logoWrap}>
          <Image source={require('../assets/icon.png')} style={styles.logo} />
        </View>
        <Text style={styles.title}>FocusNotes</Text>
        <Text style={styles.subtitle}>Your second brain.{'\n'}Capture thoughts, organize automatically.</Text>
        <TouchableOpacity
          style={[styles.btn, loading && styles.btnDisabled]}
          onPress={signInWithGoogle}
          disabled={loading}
        >
          <Text style={styles.btnText}>{loading ? 'connecting...' : 'Continue with Google'}</Text>
        </TouchableOpacity>
        <Text style={styles.fine}>free forever · no credit card</Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0d0d12', justifyContent: 'center', alignItems: 'center' },
  bg1: { position: 'absolute', width: 600, height: 600, borderRadius: 300, backgroundColor: 'rgba(124,92,252,0.15)', top: -150, left: -100 },
  bg2: { position: 'absolute', width: 400, height: 400, borderRadius: 200, backgroundColor: 'rgba(99,73,207,0.1)', bottom: -80, right: -80 },
  content: { alignItems: 'center', paddingHorizontal: 40 },
  logoWrap: { width: 80, height: 80, borderRadius: 20, overflow: 'hidden', marginBottom: 20, shadowColor: '#7C5CFC', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16 },
  logo: { width: 80, height: 80 },
  title: { fontSize: 32, fontWeight: '800', color: '#f0f0f2', letterSpacing: -1, marginBottom: 10 },
  subtitle: { fontSize: 16, color: 'rgba(240,240,242,0.45)', textAlign: 'center', lineHeight: 24, marginBottom: 48 },
  btn: { backgroundColor: '#7C5CFC', paddingVertical: 16, paddingHorizontal: 40, borderRadius: 14, width: '100%', alignItems: 'center', shadowColor: '#7C5CFC', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 16 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  fine: { color: 'rgba(240,240,242,0.25)', fontSize: 12, marginTop: 16 },
})
