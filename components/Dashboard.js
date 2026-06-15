import { useEffect, useState, useRef } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  StyleSheet, Modal, Alert, Dimensions, KeyboardAvoidingView,
  Platform, TouchableWithoutFeedback, Keyboard, StatusBar,
  Animated, Easing, Image
} from 'react-native'
import { BlurView } from 'expo-blur'
import * as Haptics from 'expo-haptics'
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition'
import { supabase } from '../lib/supabase'

const { width, height } = Dimensions.get('window')

const APP_SECRET = 'focusnotes-x7k2m9-secret'

const C = {
  bg:        '#050507',
  surface:   '#0f0f14',
  card:      '#141419',
  elevated:  '#1c1c24',
  divider:   'rgba(255,255,255,0.06)',
  text:      '#F5F5F7',
  secondary: '#98989F',
  muted:     '#636366',
  accent:    '#8B5CF6',
  success:   '#34C759',
  warning:   '#FF9F0A',
  urgent:    '#FF3B30',
}

const CALM = [
  'Everything is organized.',
  'Nothing urgent needs attention.',
  'Your mind is clear.',
  'Take a walk.',
  'You have earned a break.',
  'One thing at a time.',
  'Your thoughts are safe here.',
]

const PRIORITY = {
  urgent:    { bg:'rgba(255,59,48,0.1)',   text:'#FF3B30', dot:'#FF3B30' },
  important: { bg:'rgba(255,159,10,0.1)',  text:'#FF9F0A', dot:'#FF9F0A' },
  whenever:  { bg:'rgba(139,92,246,0.1)',  text:'#A78BFA', dot:'#8B5CF6' },
}

const MOOD_CONFIG = {
  hyperfocused:    { label: 'Focused',             color: '#8B5CF6', sub: 'Deep work mode.' },
  foggy:           { label: 'Take it slow',         color: '#636366', sub: 'Easy does it.' },
  overwhelmed:     { label: 'Let it out',           color: '#FF3B30', sub: 'Brain dump time.' },
  understimulated: { label: 'Need stimulation',     color: '#FF9F0A', sub: 'Something light.' },
  scattered:       { label: 'One thing at a time',  color: '#34C759', sub: 'Stay present.' },
  good:            { label: 'Lets get it',          color: '#0A84FF', sub: 'Ready for anything.' },
}

const MOODS = [
  { id: 'hyperfocused',    title: 'Focused',       desc: 'Locked in, deep work ready' },
  { id: 'foggy',           title: 'Foggy',         desc: 'Brain is slow today' },
  { id: 'overwhelmed',     title: 'Overwhelmed',   desc: 'Need to dump everything out' },
  { id: 'understimulated', title: 'Low energy',    desc: 'Need something stimulating' },
  { id: 'scattered',       title: 'Scattered',     desc: 'All over the place' },
  { id: 'good',            title: 'Feeling good',  desc: 'Ready for anything' },
]

function getGreeting() {
  const h = new Date().getHours()
  if (h >= 5  && h < 12) return 'Good morning'
  if (h >= 12 && h < 17) return 'Good afternoon'
  if (h >= 17 && h < 21) return 'Good evening'
  return 'Still up'
}

function hapticLight()  { try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)  } catch {} }
function hapticMedium() { try { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) } catch {} }
function hapticSelect() { try { Haptics.selectionAsync() } catch {} }

// ── Confetti ──────────────────────────────────────────────────────
function Confetti({ visible }) {
  const particles = useRef(
    Array.from({ length: 20 }, (_, i) => ({
      x: new Animated.Value(0), y: new Animated.Value(0),
      o: new Animated.Value(0), sc: new Animated.Value(0),
      tx: (Math.random() - 0.5) * width * 0.8,
      ty: -(Math.random() * 280 + 60),
    }))
  ).current

  useEffect(() => {
    if (!visible) return
    particles.forEach((p, i) => {
      p.x.setValue(0); p.y.setValue(0); p.o.setValue(0); p.sc.setValue(0)
      Animated.sequence([
        Animated.delay(i * 18),
        Animated.parallel([
          Animated.timing(p.o,  { toValue: 1, duration: 60, useNativeDriver: true }),
          Animated.spring(p.sc, { toValue: 1, tension: 150, friction: 6, useNativeDriver: true }),
          Animated.timing(p.x,  { toValue: p.tx, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.timing(p.y,  { toValue: p.ty, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        ]),
        Animated.timing(p.o, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start()
    })
  }, [visible])

  if (!visible) return null
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 999, pointerEvents: 'none' }]}>
      {particles.map((p, i) => (
        <Animated.View key={i} style={{
          position: 'absolute', bottom: '38%', left: '50%',
          width: 8, height: i % 2 === 0 ? 8 : 5,
          borderRadius: i % 2 === 0 ? 4 : 2,
          backgroundColor: [C.accent, C.success, C.warning, '#F43F5E', '#C4B5FD', '#6EE7B7'][i % 6],
          opacity: p.o,
          transform: [{ translateX: p.x }, { translateY: p.y }, { scale: p.sc }]
        }} />
      ))}
    </View>
  )
}

// ── Toggle ────────────────────────────────────────────────────────
function Toggle({ dark, onToggle }) {
  const slide = useRef(new Animated.Value(dark ? 1 : 0)).current
  const spin  = useRef(new Animated.Value(dark ? 1 : 0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.spring(slide, { toValue: dark ? 1 : 0, tension: 160, friction: 9, useNativeDriver: true }),
      Animated.timing(spin,  { toValue: dark ? 1 : 0, duration: 280, useNativeDriver: true }),
    ]).start()
  }, [dark])

  const tx  = slide.interpolate({ inputRange: [0, 1], outputRange: [2, 20] })
  const rot = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] })

  return (
    <TouchableOpacity onPress={() => { hapticSelect(); onToggle() }} activeOpacity={0.85}>
      <View style={[s.toggleTrack, { backgroundColor: dark ? C.accent : 'rgba(0,0,0,0.12)' }]}>
        <Animated.View style={[s.toggleThumb, { transform: [{ translateX: tx }, { rotate: rot }] }]}>
          <Text style={{ fontSize: 10 }}>{dark ? '🌙' : '☀️'}</Text>
        </Animated.View>
      </View>
    </TouchableOpacity>
  )
}

// ── Flip Card ─────────────────────────────────────────────────────
function NoteCard({ note, onPress, onDelete, onComplete, dark, index, onBoom }) {
  const flipAnim  = useRef(new Animated.Value(0)).current
  const fadeAnim  = useRef(new Animated.Value(0)).current
  const scaleAnim = useRef(new Animated.Value(0.97)).current
  const [flipped, setFlipped] = useState(false)
  const pc = PRIORITY[note.priority] || PRIORITY.whenever

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 300, delay: index * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, delay: index * 45, tension: 140, friction: 10, useNativeDriver: true }),
    ]).start()
  }, [])

  function doFlip() {
    hapticSelect()
    Animated.spring(flipAnim, { toValue: flipped ? 0 : 1, tension: 55, friction: 8, useNativeDriver: true }).start()
    setFlipped(f => !f)
  }

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] })
  const backRotate  = flipAnim.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] })
  const frontOp     = flipAnim.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [1, 1, 0, 0] })
  const backOp      = flipAnim.interpolate({ inputRange: [0, 0.49, 0.5, 1], outputRange: [0, 0, 1, 1] })
  const cardBg      = dark ? C.card     : '#ffffff'
  const cardBgBack  = dark ? C.elevated : '#f5f5f7'

  return (
    <View style={{ marginBottom: 10, height: flipped ? 210 : 88 }}>
      <Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ scale: scaleAnim }] }}>

        {/* FRONT */}
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: frontOp, transform: [{ perspective: 1200 }, { rotateY: frontRotate }] }]}
          pointerEvents={flipped ? 'none' : 'auto'}
        >
          <TouchableOpacity
            onPress={doFlip} activeOpacity={0.82}
            style={[s.card, { backgroundColor: cardBg, height: 88, flexDirection: 'row', alignItems: 'center' }]}
          >
            <View style={[s.priorityDot, { backgroundColor: pc.dot }]} />
            <View style={{ flex: 1, paddingHorizontal: 18, justifyContent: 'center' }}>
              <Text style={[s.cardTitle, { color: dark ? C.text : '#0a0a0f', marginBottom: 4 }]} numberOfLines={1}>
                {note.title || 'Untitled'}
              </Text>
              <Text style={{ fontSize: 12, color: dark ? C.muted : '#A1A1AA', fontWeight: '500' }} numberOfLines={1}>
                {note.body || note.topic}
              </Text>
            </View>
            <View style={[s.pill, { backgroundColor: pc.bg, marginRight: 18 }]}>
              <Text style={[s.pillText, { color: pc.text }]}>{note.priority}</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>

        {/* BACK */}
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: backOp, transform: [{ perspective: 1200 }, { rotateY: backRotate }] }]}
          pointerEvents={flipped ? 'auto' : 'none'}
        >
          <View style={[s.card, { backgroundColor: cardBgBack, height: 210, flexDirection: 'column' }]}>
            <View style={{
              position: 'absolute', left: 0, top: 0, bottom: 0, width: 3,
              backgroundColor: pc.dot, borderTopLeftRadius: 20, borderBottomLeftRadius: 20
            }} />
            <View style={{ flex: 1, paddingHorizontal: 20, paddingLeft: 24, paddingTop: 18 }}>
              <Text style={[s.cardTitle, { color: dark ? C.text : '#0a0a0f', marginBottom: 8, fontSize: 17 }]}>
                {note.title || 'Untitled'}
              </Text>
              <Text style={{ fontSize: 14, lineHeight: 21, color: dark ? C.secondary : '#636366' }} numberOfLines={4}>
                {note.body || 'No content added yet.'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 16, gap: 8 }}>
              <TouchableOpacity
                style={[s.flipBtn, { flex: 1, backgroundColor: C.success }]}
                onPress={() => { hapticLight(); onBoom(); onComplete(note.id) }}
              >
                <Text style={s.flipBtnTextWhite}>Done</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.flipBtn, { backgroundColor: dark ? C.card : '#ebebef' }]}
                onPress={() => { hapticSelect(); onPress() }}
              >
                <Text style={[s.flipBtnText, { color: dark ? C.secondary : '#52525B' }]}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.flipBtn, { backgroundColor: dark ? C.card : '#ebebef' }]}
                onPress={() => Alert.alert('Delete note?', 'This cannot be undone.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => { hapticMedium(); onDelete(note.id) } }
                ])}
              >
                <Text style={[s.flipBtnText, { color: C.urgent }]}>Delete</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.flipBtn, { backgroundColor: dark ? C.card : '#ebebef' }]}
                onPress={doFlip}
              >
                <Text style={[s.flipBtnText, { color: dark ? C.muted : '#A1A1AA' }]}>↩</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

      </Animated.View>
    </View>
  )
}

// ── Voice Modal ───────────────────────────────────────────────────
function VoiceModal({ visible, onClose, onOrganize, dark }) {
  const [transcript, setTranscript] = useState('')
  const [listening,  setListening]  = useState(false)
  const [processing, setProcessing] = useState(false)
  const pulse = useRef(new Animated.Value(1)).current
  const txt   = dark ? C.text      : '#0a0a0f'
  const sec   = dark ? C.secondary : '#636366'
  const muted = dark ? C.muted     : '#A1A1AA'
  const bg    = dark ? C.card      : '#f5f5f7'
  const div   = dark ? C.divider   : 'rgba(0,0,0,0.06)'

  useSpeechRecognitionEvent('result', e => {
    setTranscript(e.results[0]?.transcript || '')
  })

  useSpeechRecognitionEvent('end', () => {
    setListening(false)
  })

  useEffect(() => {
    if (!visible) {
      setTranscript('')
      setListening(false)
    }
  }, [visible])

  useEffect(() => {
    if (listening) {
      Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1.2, duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1,   duration: 600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])).start()
    } else {
      pulse.stopAnimation()
      pulse.setValue(1)
    }
  }, [listening])

  async function startListening() {
    try {
      const { granted } = await ExpoSpeechRecognitionModule.requestPermissionsAsync()
      if (!granted) { Alert.alert('Permission needed', 'Please allow microphone access in Settings.'); return }
      await ExpoSpeechRecognitionModule.start({ lang: 'en-US', continuous: false, interimResults: true })
      setListening(true)
      hapticLight()
    } catch (e) {
      Alert.alert('Error', 'Could not start voice capture.')
    }
  }

  async function stopListening() {
    try { await ExpoSpeechRecognitionModule.stop() } catch {}
    setListening(false)
  }

  async function handleOrganize() {
    if (!transcript.trim()) return
    setProcessing(true)
    await onOrganize(transcript)
    setTranscript(''); setProcessing(false); onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen">
      <View style={s.modalOverlay}>
        <TouchableWithoutFeedback onPress={() => { stopListening(); onClose() }}>
          <View style={s.modalDismiss} />
        </TouchableWithoutFeedback>
        <View style={[s.modalSheet, { backgroundColor: dark ? C.surface : '#fafafa' }]}>
          <View style={[s.modalHandle, { backgroundColor: div }]} />
          <Text style={[s.modalTitle, { color: txt }]}>Voice Capture</Text>
          <Text style={[s.modalSub, { color: sec }]}>Speak freely — AI organizes for you</Text>

          <View style={[s.voiceBox, { backgroundColor: bg, borderColor: listening ? C.accent + '60' : div }]}>
            <Text style={{ fontSize: 16, lineHeight: 24, color: transcript ? txt : muted }}>
              {transcript || (listening ? 'Listening...' : 'Press the mic to start speaking')}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 24 }}>
            <Animated.View style={{ transform: [{ scale: pulse }] }}>
              <TouchableOpacity
                style={[s.micBtn, { backgroundColor: listening ? C.urgent : C.accent }]}
                onPress={listening ? stopListening : startListening}
              >
                <Text style={{ fontSize: 22, color: '#fff' }}>{listening ? '■' : '◉'}</Text>
              </TouchableOpacity>
            </Animated.View>
            {transcript.trim() !== '' && (
              <TouchableOpacity
                style={[s.organizeBtn, { width: 'auto', paddingHorizontal: 28 }, processing && s.organizeBtnOff]}
                onPress={handleOrganize} disabled={processing}
              >
                <Text style={s.organizeBtnText}>{processing ? 'Organizing...' : 'Organize'}</Text>
              </TouchableOpacity>
            )}
          </View>

          {transcript.trim() !== '' && (
            <TouchableOpacity onPress={() => setTranscript('')} style={{ marginTop: 12, alignItems: 'center' }}>
              <Text style={{ color: muted, fontSize: 13 }}>Clear</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity onPress={() => { stopListening(); onClose() }} style={{ marginTop: 16 }}>
            <Text style={{ textAlign: 'center', fontSize: 15, color: muted }}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  )
}

// ── Completed Section ─────────────────────────────────────────────
function CompletedSection({ notes, dark }) {
  const [open, setOpen] = useState(false)
  const h     = useRef(new Animated.Value(0)).current
  const r     = useRef(new Animated.Value(0)).current
  const muted = dark ? C.muted     : '#A1A1AA'
  const sec   = dark ? C.secondary : '#636366'
  const div   = dark ? C.divider   : 'rgba(0,0,0,0.06)'

  function toggle() {
    hapticSelect()
    const v = open ? 0 : 1
    Animated.parallel([
      Animated.spring(h, { toValue: v, tension: 80, friction: 10, useNativeDriver: false }),
      Animated.timing(r, { toValue: v, duration: 240, useNativeDriver: true }),
    ]).start()
    setOpen(!open)
  }

  const rot  = r.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] })
  const maxH = h.interpolate({ inputRange: [0, 1], outputRange: [0, notes.length * 56] })

  return (
    <View style={{ marginTop: 32, marginBottom: 60 }}>
      <TouchableOpacity style={s.completedHeader} onPress={toggle} activeOpacity={0.7}>
        <Text style={[s.sectionLabel, { color: muted, marginBottom: 0 }]}>COMPLETED  ·  {notes.length}</Text>
        <Animated.Text style={{ color: muted, fontSize: 18, transform: [{ rotate: rot }] }}>⌄</Animated.Text>
      </TouchableOpacity>
      <Animated.View style={{ maxHeight: maxH, overflow: 'hidden' }}>
        {notes.map(n => (
          <View key={n.id} style={[s.completedRow, { borderBottomColor: div }]}>
            <Text style={{ color: C.success, fontSize: 13, fontWeight: '700' }}>✓</Text>
            <Text style={{ color: sec, fontSize: 15, textDecorationLine: 'line-through', flex: 1 }}>
              {n.title || 'Untitled'}
            </Text>
          </View>
        ))}
      </Animated.View>
    </View>
  )
}

// ── Dashboard ─────────────────────────────────────────────────────
export default function Dashboard({ session }) {
  const [notes,         setNotes]         = useState([])
  const [view,          setView]          = useState('grid')
  const [currentNote,   setCurrentNote]   = useState(null)
  const [mood,          setMood]          = useState(null)
  const [showMood,      setShowMood]      = useState(false)
  const [showVoice,     setShowVoice]     = useState(false)
  const [brainText,     setBrainText]     = useState('')
  const [aiLoading,     setAiLoading]     = useState(false)
  const [aiPhase,       setAiPhase]       = useState('')
  const [aiAction,      setAiAction]      = useState(null)
  const [aiResult,      setAiResult]      = useState('')
  const [saving,        setSaving]        = useState(false)
  const [saved,         setSaved]         = useState(false)
  const [search,        setSearch]        = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [dark,          setDark]          = useState(true)
  const [confetti,      setConfetti]      = useState(false)
  const [calmMsg]                         = useState(() => CALM[Math.floor(Math.random() * CALM.length)])
  const brainAnim = useRef(new Animated.Value(0)).current
  const newScale  = useRef(new Animated.Value(1)).current
  const saveTimer = useRef(null)

  const user      = session.user
  const firstName = user?.user_metadata?.full_name?.split(' ')[0] || user?.email?.split('@')[0] || 'there'
  const moodCfg   = mood ? MOOD_CONFIG[mood] : null
  const bg        = dark ? C.bg        : '#f5f5f7'
  const card      = dark ? C.card      : '#ffffff'
  const txt       = dark ? C.text      : '#0a0a0f'
  const sec       = dark ? C.secondary : '#52525B'
  const muted     = dark ? C.muted     : '#A1A1AA'
  const div       = dark ? C.divider   : 'rgba(0,0,0,0.06)'

  useEffect(() => { loadNotes(); setShowMood(true) }, [])

  async function loadNotes() {
    const { data } = await supabase.from('notes').select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (data) setNotes(data)
  }

  async function createNote() {
    const note = { user_id: user.id, title: '', body: '', topic: 'General', priority: 'whenever', done: false, grad: 0 }
    const { data } = await supabase.from('notes').insert(note).select().single()
    if (data) { setNotes(p => [data, ...p]); setCurrentNote(data); setView('editor') }
  }

  async function saveNote(updates) {
    if (!currentNote) return
    const updated = { ...currentNote, ...updates }
    setCurrentNote(updated)
    setNotes(p => p.map(n => n.id === updated.id ? updated : n))
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async () => {
      setSaving(true)
      await supabase.from('notes').update(updates).eq('id', currentNote.id)
      setSaving(false); setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }, 700)
  }

  async function forceSave() {
    if (!currentNote) return
    setSaving(true)
    await supabase.from('notes').update({
      title: currentNote.title, body: currentNote.body,
      priority: currentNote.priority, topic: currentNote.topic
    }).eq('id', currentNote.id)
    setSaving(false); setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  async function goBack() {
    if (currentNote) {
      if (!currentNote.title && !currentNote.body) await handleDelete(currentNote.id)
      else await forceSave()
    }
    setCurrentNote(null); setView('grid'); setAiResult('')
  }

  async function handleDelete(id) {
    await supabase.from('notes').delete().eq('id', id)
    setNotes(p => p.filter(n => n.id !== id))
    if (currentNote?.id === id) { setCurrentNote(null); setView('grid') }
  }

  async function handleComplete(id) {
    await supabase.from('notes').update({ done: true }).eq('id', id)
    setNotes(p => p.map(n => n.id === id ? { ...n, done: true } : n))
    if (currentNote?.id === id) { setCurrentNote(null); setView('grid') }
  }

  function boom() { setConfetti(true); setTimeout(() => setConfetti(false), 1400) }

  async function completeCurrentNote() {
    if (!currentNote) return
    hapticLight(); boom(); await handleComplete(currentNote.id)
  }

  function openBrain() {
    setBrainText('')
    Animated.spring(brainAnim, { toValue: 1, tension: 80, friction: 8, useNativeDriver: true }).start()
    setView('brain')
  }

  function closeBrain() {
    Animated.timing(brainAnim, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setView('grid'))
  }

  function pressNew() {
    Animated.sequence([
      Animated.timing(newScale, { toValue: 0.95, duration: 80, useNativeDriver: true }),
      Animated.spring(newScale, { toValue: 1, tension: 240, friction: 8, useNativeDriver: true }),
    ]).start()
    hapticLight(); createNote()
  }

  async function organizeWithAI(override) {
    const raw = override || brainText
    if (!raw.trim()) return
    if (!override) Keyboard.dismiss()
    setAiLoading(true)
    const phases = ['Reading your thoughts...', 'Finding patterns...', 'Organizing...', 'Almost done...']
    let p = 0; setAiPhase(phases[0])
    const iv = setInterval(() => { p = Math.min(p + 1, phases.length - 1); setAiPhase(phases[p]) }, 900)
    try {
      const res = await fetch('https://focusnotes-psi.vercel.app/api/organize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-app-secret': APP_SECRET },
        body: JSON.stringify({ text: raw })
      })
      const { notes: aiNotes, error } = await res.json()
      if (error || !aiNotes) throw new Error()
      const inserts = aiNotes.map(n => ({ ...n, user_id: user.id, done: false, grad: 0 }))
      const { data } = await supabase.from('notes').insert(inserts).select()
      if (data) {
        setNotes(prev => [...data, ...prev])
        setBrainText('')
        if (!override) closeBrain()
        boom(); hapticLight()
      }
    } catch { Alert.alert('Error', 'Could not organize. Try again.') }
    finally { clearInterval(iv); setAiLoading(false); setAiPhase('') }
  }

  async function runAI(action) {
    if (!currentNote) return
    setAiAction(action); setAiResult('')
    try {
      const res = await fetch('https://focusnotes-psi.vercel.app/api/organize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-app-secret': APP_SECRET },
        body: JSON.stringify({ text: currentNote.title + '\n\n' + currentNote.body, action })
      })
      const { result, error } = await res.json()
      if (error) throw new Error()
      setAiResult(result)
    } catch { setAiResult('Something went wrong — try again.') }
    finally { setAiAction(null) }
  }

  const searched    = search.trim()
    ? notes.filter(n =>
        n.title?.toLowerCase().includes(search.toLowerCase()) ||
        n.body?.toLowerCase().includes(search.toLowerCase())
      )
    : notes
  const activeNotes = searched.filter(n => !n.done)
  const doneNotes   = notes.filter(n => n.done)
  const allDone     = activeNotes.length === 0 && doneNotes.length > 0
  const brainScale  = brainAnim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] })

  return (
    <View style={[s.root, { backgroundColor: bg }]}>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      <Confetti visible={confetti} />

      {moodCfg && (
        <View style={[s.moodStrip, { backgroundColor: moodCfg.color + '18' }]}>
          <View style={[s.moodDot, { backgroundColor: moodCfg.color }]} />
          <Text style={[s.moodStripText, { color: moodCfg.color }]}>{moodCfg.label}</Text>
          <Text style={[s.moodStripSub, { color: moodCfg.color + '99' }]}>{moodCfg.sub}</Text>
          <TouchableOpacity onPress={() => setShowMood(true)} style={{ marginLeft: 'auto' }}>
            <Text style={[s.moodChange, { color: moodCfg.color + '80' }]}>change</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={{ overflow: 'hidden', borderBottomWidth: 0.5, borderBottomColor: div }}>
        <BlurView intensity={dark ? 60 : 80} tint={dark ? 'dark' : 'light'} style={s.topbar}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Image source={require('../assets/icon.png')} style={s.topbarIcon} />
            <Text style={[s.topbarLogo, { color: txt }]}>FocusNotes</Text>
          </View>
          <View style={s.topbarRight}>
            {view === 'editor' ? (
              <>
                <TouchableOpacity style={[s.ghostBtn, { borderColor: div }]} onPress={forceSave}>
                  <Text style={[s.ghostBtnText, { color: saved ? C.success : muted }]}>
                    {saving ? '···' : saved ? '✓ saved' : 'Save'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity style={[s.ghostBtn, { borderColor: div }]} onPress={goBack}>
                  <Text style={[s.ghostBtnText, { color: muted }]}>Back</Text>
                </TouchableOpacity>
              </>
            ) : view !== 'brain' ? (
              <Animated.View style={{ transform: [{ scale: newScale }] }}>
                <TouchableOpacity style={s.newBtn} onPress={pressNew} activeOpacity={0.88}>
                  <Text style={s.newBtnText}>+ New</Text>
                </TouchableOpacity>
              </Animated.View>
            ) : null}
            <Toggle dark={dark} onToggle={() => setDark(d => !d)} />
          </View>
        </BlurView>
      </View>

      {view === 'grid' && (
        <FlatList
          data={activeNotes}
          keyExtractor={n => n.id}
          contentContainerStyle={s.listContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View>
              <View style={s.hero}>
                <Text style={[s.heroSub, { color: muted }]}>{getGreeting()}  ·  Today</Text>
                <Text style={[s.heroName, { color: txt }]}>{firstName}</Text>
                <Text style={[s.heroCaption, { color: sec }]}>
                  {allDone
                    ? calmMsg
                    : activeNotes.length === 0
                      ? 'Capture thoughts whenever they appear.'
                      : 'Capture every thought. Your brain is for thinking, not remembering.'}
                </Text>
              </View>

              <TouchableOpacity
                style={[s.brainCard, { backgroundColor: card }]}
                onPress={openBrain} activeOpacity={0.82}
              >
                <View style={s.brainCardLeft}>
                  <View style={[s.brainIconWrap, { backgroundColor: C.accent + '14' }]}>
                    <Text style={{ fontSize: 20, color: C.accent }}>○</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.brainCardTitle, { color: txt }]}>Quick Capture</Text>
                    <Text style={[s.brainCardSub, { color: sec }]}>Speak or type anything — AI sorts it into notes, reminders, and ideas</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <TouchableOpacity
                    style={[s.micCircle, { backgroundColor: C.accent + '14' }]}
                    onPress={e => { e.stopPropagation?.(); setShowVoice(true) }}
                  >
                    <Text style={{ fontSize: 15, color: C.accent }}>◉</Text>
                  </TouchableOpacity>
                  <Text style={{ color: muted, fontSize: 22, fontWeight: '300' }}>›</Text>
                </View>
              </TouchableOpacity>

              <View style={[s.searchWrap, { backgroundColor: card, borderColor: searchFocused ? C.accent + '50' : div }]}>
                <Text style={{ color: muted, fontSize: 16 }}>⌕</Text>
                <TextInput
                  value={search} onChangeText={setSearch}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setSearchFocused(false)}
                  placeholder="Search notes, reminders, ideas..."
                  placeholderTextColor={muted}
                  style={[s.searchInput, { color: txt }]}
                  returnKeyType="search"
                />
                {search.length > 0 && (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <Text style={{ color: muted, fontSize: 14 }}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              {activeNotes.length > 0 && (
                <Text style={[s.sectionLabel, { color: muted }]}>Notes</Text>
              )}

              {activeNotes.length === 0 && (
                <View style={s.empty}>
                  <Text style={[s.emptyTitle, { color: txt }]}>Your mind is clear.</Text>
                  <Text style={[s.emptySub, { color: sec }]}>Capture thoughts whenever they appear.</Text>
                  <TouchableOpacity
                    style={[s.emptyBtn, { backgroundColor: C.accent + '14', borderColor: C.accent + '35' }]}
                    onPress={pressNew}
                  >
                    <Text style={{ color: C.accent, fontWeight: '600', fontSize: 15 }}>Create first note</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          }
          renderItem={({ item, index }) => (
            <NoteCard
              note={item} index={index}
              onPress={() => { setCurrentNote(item); setView('editor') }}
              onDelete={handleDelete}
              onComplete={handleComplete}
              onBoom={boom}
              dark={dark}
            />
          )}
          ListFooterComponent={
            doneNotes.length > 0
              ? <CompletedSection notes={doneNotes} dark={dark} />
              : <View style={{ height: 60 }} />
          }
        />
      )}

      {view === 'editor' && currentNote && (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <FlatList
            data={[]}
            renderItem={null}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              <View style={s.listContent}>
                <View style={s.priorityRow}>
                  {['urgent','important','whenever'].map(p => {
                    const pc = PRIORITY[p]
                    return (
                      <TouchableOpacity key={p}
                        style={[s.priorityChip, {
                          borderColor: currentNote.priority === p ? pc.dot : div,
                          backgroundColor: currentNote.priority === p ? pc.bg : 'transparent'
                        }]}
                        onPress={() => { hapticSelect(); saveNote({ priority: p }) }}
                      >
                        <View style={[s.chipDot, { backgroundColor: currentNote.priority === p ? pc.dot : muted }]} />
                        <Text style={[s.priorityChipText, { color: currentNote.priority === p ? pc.text : muted }]}>{p}</Text>
                      </TouchableOpacity>
                    )
                  })}
                </View>

                <View style={[s.editorCard, { backgroundColor: card }]}>
                  <TextInput
                    value={currentNote.title || ''} onChangeText={t => saveNote({ title: t })}
                    placeholder="Title" placeholderTextColor={muted}
                    style={[s.editorTitle, { color: txt }]}
                  />
                  <View style={[{ height: 0.5, marginBottom: 16 }, { backgroundColor: div }]} />
                  <TextInput
                    value={currentNote.body || ''} onChangeText={t => saveNote({ body: t })}
                    placeholder="Start writing..." placeholderTextColor={muted}
                    style={[s.editorBody, { color: sec }]}
                    multiline textAlignVertical="top"
                  />
                </View>

                <View style={[s.aiCard, { backgroundColor: card }]}>
                  <Text style={[s.aiCardLabel, { color: muted }]}>AI ACTIONS</Text>
                  <FlatList
                    data={[
                      { id:'summarize', label:'Summarize' },
                      { id:'tasks',     label:'Make tasks' },
                      { id:'rewrite',   label:'Rewrite' },
                      { id:'flashcards',label:'Flashcards' },
                      { id:'expand',    label:'Expand' },
                    ]}
                    keyExtractor={a => a.id}
                    horizontal showsHorizontalScrollIndicator={false}
                    renderItem={({ item: a }) => (
                      <TouchableOpacity
                        style={[s.aiChip, {
                          borderColor: aiAction === a.id ? C.accent + '70' : div,
                          backgroundColor: aiAction === a.id ? C.accent + '18' : 'transparent'
                        }]}
                        onPress={() => { hapticSelect(); runAI(a.id) }} disabled={!!aiAction}
                      >
                        <Text style={[s.aiChipText, { color: aiAction === a.id ? '#C4B5FD' : muted }]}>
                          {aiAction === a.id ? 'Thinking...' : a.label}
                        </Text>
                      </TouchableOpacity>
                    )}
                  />
                  {aiResult !== '' && (
                    <View style={[s.aiResult, { borderTopColor: div }]}>
                      <Text style={[s.aiResultText, { color: sec }]}>{aiResult}</Text>
                      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                        <TouchableOpacity
                          style={[s.aiResultBtn, { backgroundColor: C.accent + '14', borderColor: C.accent + '35' }]}
                          onPress={() => saveNote({ body: (currentNote.body || '') + '\n\n---\n' + aiResult })}
                        >
                          <Text style={{ color: C.accent, fontSize: 14, fontWeight: '600' }}>Add to note</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setAiResult('')} style={{ justifyContent: 'center' }}>
                          <Text style={{ color: muted, fontSize: 14 }}>Dismiss</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>

                <View style={s.editorActions}>
                  <TouchableOpacity style={s.doneBtn} onPress={completeCurrentNote}>
                    <Text style={s.doneBtnText}>Mark Complete</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[s.delBtn, { borderColor: div }]}
                    onPress={() => Alert.alert('Delete note?', 'This cannot be undone.', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => handleDelete(currentNote.id) }
                    ])}
                  >
                    <Text style={{ color: muted, fontSize: 15 }}>Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            }
          />
        </KeyboardAvoidingView>
      )}

      {view === 'brain' && (
        <Animated.View style={[{ flex: 1 }, { opacity: brainAnim, transform: [{ scale: brainScale }] }]}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={[s.brainScreen, { backgroundColor: bg }]}>
                <TouchableOpacity style={[s.closeBtn, { borderColor: div }]} onPress={closeBrain}>
                  <Text style={{ color: muted, fontSize: 14, fontWeight: '600' }}>Close</Text>
                </TouchableOpacity>
                <Text style={[s.brainScreenTitle, { color: txt }]}>
                  Empty your mind.
                </Text>
                <Text style={[s.brainScreenSub, { color: sec }]}>
                  Type or speak naturally. AI will organize it for you.{'\n'}No folders. No tags. Just think out loud.
                </Text>
                <View style={[s.brainInputCard, { backgroundColor: card, borderColor: brainText ? C.accent + '55' : div }]}>
                  <TextInput
                    value={brainText} onChangeText={setBrainText}
                    placeholder="call mom, pay rent, idea for app, buy dog food, book haircut..."
                    placeholderTextColor={muted}
                    style={[s.brainInput, { color: txt }]}
                    multiline textAlignVertical="top" autoFocus
                  />
                  {brainText.trim() !== '' && (
                    <Text style={{ color: muted, fontSize: 11, fontWeight: '600', textAlign: 'right', marginTop: 8 }}>
                      {brainText.split(' ').filter(Boolean).length} words
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={[s.brainMicBtn, { backgroundColor: C.accent + '12', borderColor: C.accent + '28' }]}
                  onPress={() => { hapticLight(); setShowVoice(true) }}
                >
                  <Text style={{ color: C.accent, fontSize: 15, fontWeight: '500' }}>Use voice instead</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.organizeBtn, (aiLoading || !brainText.trim()) && s.organizeBtnOff]}
                  onPress={() => organizeWithAI()}
                  disabled={aiLoading || !brainText.trim()}
                >
                  <Text style={s.organizeBtnText}>
                    {aiLoading ? aiPhase : 'Organize with AI'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setBrainText('')} style={{ marginTop: 16 }}>
                  <Text style={{ color: muted, fontSize: 15, textAlign: 'center' }}>Clear</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </Animated.View>
      )}

      <Modal visible={showMood} animationType="slide" transparent presentationStyle="overFullScreen">
        <View style={s.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => mood && setShowMood(false)}>
            <View style={s.modalDismiss} />
          </TouchableWithoutFeedback>
          <View style={[s.modalSheet, { backgroundColor: dark ? C.surface : '#fafafa', maxHeight: height * 0.88 }]}>
            <View style={[s.modalHandle, { backgroundColor: dark ? C.divider : 'rgba(0,0,0,0.1)' }]} />
            <Text style={[s.modalTitle, { color: txt }]}>How is your brain right now?</Text>
            <Text style={[s.modalSub, { color: sec }]}>We will set your view based on this</Text>
            <FlatList
              data={MOODS}
              keyExtractor={m => m.id}
              showsVerticalScrollIndicator={false}
              renderItem={({ item: m }) => {
                const mc = MOOD_CONFIG[m.id]
                return (
                  <TouchableOpacity
                    style={[s.moodRow, {
                      borderColor: mood === m.id ? mc.color + '60' : div,
                      backgroundColor: mood === m.id ? mc.color + '10' : dark ? C.card : '#f4f4f8'
                    }]}
                    onPress={() => { hapticSelect(); setMood(m.id); setShowMood(false) }}
                  >
                    <View style={[s.moodDotLarge, { backgroundColor: mc.color }]} />
                    <View style={{ flex: 1 }}>
                      <Text style={[s.moodRowTitle, { color: txt }]}>{m.title}</Text>
                      <Text style={[s.moodRowDesc, { color: sec }]}>{m.desc}</Text>
                    </View>
                    {mood === m.id && <Text style={{ color: mc.color, fontSize: 15, fontWeight: '700' }}>✓</Text>}
                  </TouchableOpacity>
                )
              }}
            />
          </View>
        </View>
      </Modal>

      <VoiceModal
        visible={showVoice}
        onClose={() => setShowVoice(false)}
        onOrganize={organizeWithAI}
        dark={dark}
      />
    </View>
  )
}

const s = StyleSheet.create({
  root:             { flex: 1 },
  moodStrip:        { paddingHorizontal: 24, paddingVertical: 8, paddingTop: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  moodDot:          { width: 6, height: 6, borderRadius: 3 },
  moodDotLarge:     { width: 10, height: 10, borderRadius: 5, marginRight: 4 },
  moodStripText:    { fontSize: 13, fontWeight: '600' },
  moodStripSub:     { fontSize: 13 },
  moodChange:       { fontSize: 12, fontWeight: '500' },
  topbar:           { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 14 },
  topbarIcon:       { width: 24, height: 24, borderRadius: 6 },
  topbarLogo:       { fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
  topbarRight:      { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ghostBtn:         { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10, borderWidth: 0.5 },
  ghostBtnText:     { fontSize: 13, fontWeight: '600' },
  newBtn:           { height: 36, paddingHorizontal: 16, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', shadowColor: C.accent, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.22, shadowRadius: 8 },
  newBtnText:       { color: '#fff', fontSize: 14, fontWeight: '600' },
  toggleTrack:      { width: 42, height: 25, borderRadius: 12.5, justifyContent: 'center' },
  toggleThumb:      { width: 21, height: 21, borderRadius: 10.5, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.18, shadowRadius: 3 },
  listContent:      { paddingHorizontal: 24, paddingTop: 4, paddingBottom: 60 },
  hero:             { paddingTop: 32, paddingBottom: 24 },
  heroSub:          { fontSize: 12, fontWeight: '500', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 8 },
  heroName:         { fontSize: 48, fontWeight: '700', letterSpacing: -1.5, lineHeight: 52, marginBottom: 10 },
  heroCaption:      { fontSize: 17, lineHeight: 25, marginBottom: 6 },
  heroStat:         { fontSize: 13, marginTop: 4 },
  brainCard:        { borderRadius: 20, padding: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 12 },
  brainCardLeft:    { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  brainIconWrap:    { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  brainCardTitle:   { fontSize: 16, fontWeight: '600', marginBottom: 3 },
  brainCardSub:     { fontSize: 13, lineHeight: 18 },
  micCircle:        { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  searchWrap:       { borderRadius: 14, borderWidth: 0.5, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 13, gap: 10, marginBottom: 24, marginTop: 10 },
  searchInput:      { flex: 1, fontSize: 16 },
  sectionLabel:     { fontSize: 11, fontWeight: '600', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 12 },
  empty:            { alignItems: 'center', paddingVertical: 48 },
  emptyTitle:       { fontSize: 22, fontWeight: '700', letterSpacing: -0.5, marginBottom: 10, textAlign: 'center' },
  emptySub:         { fontSize: 16, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  emptyBtn:         { borderWidth: 0.5, borderRadius: 14, paddingHorizontal: 24, paddingVertical: 14 },
  card:             { borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 10 },
  priorityDot:      { width: 3, minHeight: 88 },
  pill:             { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20 },
  pillText:         { fontSize: 11, fontWeight: '700' },
  cardTitle:        { fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  flipBtn:          { height: 36, paddingHorizontal: 14, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  flipBtnTextWhite: { color: '#fff', fontSize: 14, fontWeight: '600' },
  flipBtnText:      { fontSize: 14, fontWeight: '500' },
  completedHeader:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  completedRow:     { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 0.5 },
  priorityRow:      { flexDirection: 'row', gap: 8, marginBottom: 16 },
  priorityChip:     { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 0.5 },
  chipDot:          { width: 6, height: 6, borderRadius: 3 },
  priorityChipText: { fontSize: 13, fontWeight: '600' },
  editorCard:       { borderRadius: 20, padding: 22, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10 },
  editorTitle:      { fontSize: 26, fontWeight: '700', letterSpacing: -0.6, marginBottom: 14 },
  editorBody:       { fontSize: 17, lineHeight: 27, minHeight: 180 },
  aiCard:           { borderRadius: 20, padding: 20, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10 },
  aiCardLabel:      { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase', marginBottom: 14 },
  aiChip:           { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 0.5, marginRight: 8 },
  aiChipText:       { fontSize: 13, fontWeight: '500' },
  aiResult:         { marginTop: 16, paddingTop: 16, borderTopWidth: 0.5 },
  aiResultText:     { fontSize: 15, lineHeight: 24 },
  aiResultBtn:      { borderWidth: 0.5, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9 },
  editorActions:    { flexDirection: 'row', gap: 10, marginTop: 4 },
  doneBtn:          { flex: 1, height: 54, borderRadius: 16, backgroundColor: C.success, alignItems: 'center', justifyContent: 'center' },
  doneBtnText:      { color: '#fff', fontSize: 16, fontWeight: '600' },
  delBtn:           { height: 54, paddingHorizontal: 20, borderRadius: 16, borderWidth: 0.5, alignItems: 'center', justifyContent: 'center' },
  brainScreen:      { flex: 1, paddingHorizontal: 24, paddingTop: 88, paddingBottom: 40 },
  closeBtn:         { position: 'absolute', top: 24, right: 24, borderWidth: 0.5, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 9 },
  brainScreenTitle: { fontSize: 32, fontWeight: '700', letterSpacing: -1, lineHeight: 38, marginBottom: 10 },
  brainScreenSub:   { fontSize: 16, lineHeight: 22, marginBottom: 28 },
  brainInputCard:   { borderRadius: 20, borderWidth: 0.5, padding: 20, marginBottom: 14 },
  brainInput:       { fontSize: 17, lineHeight: 27, minHeight: 140 },
  brainMicBtn:      { borderRadius: 14, borderWidth: 0.5, paddingVertical: 14, alignItems: 'center', marginBottom: 14 },
  organizeBtn:      { height: 54, borderRadius: 16, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', width: '100%' },
  organizeBtnOff:   { backgroundColor: C.accent + '30' },
  organizeBtnText:  { color: '#fff', fontSize: 17, fontWeight: '600' },
  modalOverlay:     { flex: 1, justifyContent: 'flex-end' },
  modalDismiss:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  modalSheet:       { borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 48 },
  modalHandle:      { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 24 },
  modalTitle:       { fontSize: 26, fontWeight: '700', letterSpacing: -0.8, marginBottom: 6, textAlign: 'center' },
  modalSub:         { fontSize: 15, textAlign: 'center', marginBottom: 24 },
  moodRow:          { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 14, borderWidth: 0.5, marginBottom: 10 },
  moodRowTitle:     { fontSize: 16, fontWeight: '600', marginBottom: 2 },
  moodRowDesc:      { fontSize: 13 },
  voiceBox:         { borderRadius: 16, borderWidth: 0.5, padding: 18, minHeight: 88, marginBottom: 4 },
  micBtn:           { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
})