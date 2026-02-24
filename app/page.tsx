'use client'

import React, { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { cn } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  FiPhone, FiCalendar, FiMessageSquare, FiSettings, FiSearch,
  FiFilter, FiDownload, FiMic, FiMicOff, FiPhoneCall, FiPhoneOff,
  FiClock, FiUser, FiMapPin, FiBell, FiHeadphones,
  FiActivity, FiCheckCircle, FiAlertCircle, FiXCircle, FiChevronRight,
  FiSave, FiRefreshCw, FiGrid, FiList, FiVolume2
} from 'react-icons/fi'

// ========== Constants ==========
const VOICE_AGENT_ID = '699d95f511babb6bd9bda527'
const BOOKING_AGENT_ID = '699d961a878ad4c6b7212e8e'
const RAG_ID = '699d95e2e9e49857cb79f918'

// ========== Types ==========
interface CallLogEntry {
  id: string
  callerName: string
  callerPhone: string
  time: string
  date: string
  duration: string
  durationSeconds: number
  status: 'answered' | 'missed' | 'booked'
  summary: string
  reason: string
  transcript: TranscriptTurn[]
  appointmentDetails?: {
    date: string
    time: string
    reason: string
  }
}

interface TranscriptTurn {
  role: 'user' | 'agent'
  text: string
  timestamp: string
}

interface BookingResult {
  booking_status?: string
  appointment_date?: string
  appointment_time?: string
  appointment_duration?: string
  caller_name?: string
  caller_phone?: string
  appointment_reason?: string
  calendar_event_id?: string
  available_slots?: string[]
  confirmation_message?: string
}

interface BusinessSettings {
  name: string
  hours: string
  address: string
  services: string
}

interface GreetingSettings {
  tone: string
  openingMessage: string
}

interface NotificationSettings {
  email: string
  missedCallAlerts: boolean
  bookingConfirmations: boolean
}

// ========== Mock Data ==========
const MOCK_CALLS: CallLogEntry[] = [
  {
    id: 'c1', callerName: 'Sarah Mitchell', callerPhone: '(555) 234-5678',
    time: '9:15 AM', date: '2026-02-24', duration: '3:42', durationSeconds: 222,
    status: 'booked', summary: 'Wanted to schedule a consultation for next week',
    reason: 'Initial consultation',
    transcript: [
      { role: 'agent', text: 'Good morning, thank you for calling Heritage Premium. How may I assist you today?', timestamp: '0:00' },
      { role: 'user', text: 'Hi, I would like to book a consultation for next Tuesday.', timestamp: '0:05' },
      { role: 'agent', text: 'Of course! I would be happy to help you schedule that. May I have your name please?', timestamp: '0:10' },
      { role: 'user', text: 'Sarah Mitchell.', timestamp: '0:15' },
      { role: 'agent', text: 'Thank you, Sarah. Let me check availability for next Tuesday. We have slots at 10 AM and 2 PM. Which would you prefer?', timestamp: '0:20' },
      { role: 'user', text: 'The 10 AM slot works for me.', timestamp: '0:28' },
      { role: 'agent', text: 'I have booked your consultation for Tuesday at 10 AM. You will receive a confirmation shortly.', timestamp: '0:35' },
    ],
    appointmentDetails: { date: '2026-03-03', time: '10:00 AM', reason: 'Initial consultation' }
  },
  {
    id: 'c2', callerName: 'James Rivera', callerPhone: '(555) 345-6789',
    time: '10:30 AM', date: '2026-02-24', duration: '1:15', durationSeconds: 75,
    status: 'answered', summary: 'Asked about business hours and weekend availability',
    reason: 'General inquiry',
    transcript: [
      { role: 'agent', text: 'Hello, Heritage Premium. How can I help?', timestamp: '0:00' },
      { role: 'user', text: 'What are your business hours?', timestamp: '0:04' },
      { role: 'agent', text: 'We are open Monday through Friday, 9 AM to 6 PM, and Saturdays from 10 AM to 2 PM.', timestamp: '0:08' },
      { role: 'user', text: 'Great, thank you!', timestamp: '0:15' },
    ],
    appointmentDetails: undefined
  },
  {
    id: 'c3', callerName: 'Unknown Caller', callerPhone: '(555) 456-7890',
    time: '11:45 AM', date: '2026-02-24', duration: '0:00', durationSeconds: 0,
    status: 'missed', summary: 'Missed call - no voicemail left',
    reason: 'Unknown',
    transcript: [],
    appointmentDetails: undefined
  },
  {
    id: 'c4', callerName: 'Emily Chen', callerPhone: '(555) 567-8901',
    time: '1:00 PM', date: '2026-02-24', duration: '5:18', durationSeconds: 318,
    status: 'booked', summary: 'Detailed inquiry about premium services and pricing, booked a follow-up',
    reason: 'Premium services inquiry',
    transcript: [
      { role: 'agent', text: 'Good afternoon, Heritage Premium speaking.', timestamp: '0:00' },
      { role: 'user', text: 'Hi, I wanted to learn more about your premium service packages.', timestamp: '0:05' },
      { role: 'agent', text: 'Certainly! We offer three tiers of premium services. Would you like me to walk you through each one?', timestamp: '0:10' },
      { role: 'user', text: 'Yes please.', timestamp: '0:15' },
      { role: 'agent', text: 'Our Gold tier includes quarterly reviews and priority scheduling. Platinum adds dedicated account management. Diamond is our all-inclusive package with 24/7 support.', timestamp: '0:18' },
      { role: 'user', text: 'I am interested in the Platinum tier. Can I schedule a meeting to discuss the details?', timestamp: '0:45' },
      { role: 'agent', text: 'Absolutely. I have availability this Thursday at 3 PM. Shall I book that for you?', timestamp: '0:52' },
      { role: 'user', text: 'That works perfectly.', timestamp: '0:58' },
    ],
    appointmentDetails: { date: '2026-02-27', time: '3:00 PM', reason: 'Platinum service discussion' }
  },
  {
    id: 'c5', callerName: 'David Thompson', callerPhone: '(555) 678-9012',
    time: '2:30 PM', date: '2026-02-24', duration: '2:05', durationSeconds: 125,
    status: 'answered', summary: 'Inquiry about pricing for basic consultation package',
    reason: 'Pricing inquiry',
    transcript: [
      { role: 'agent', text: 'Heritage Premium, how may I help you?', timestamp: '0:00' },
      { role: 'user', text: 'I wanted to ask about the pricing for a basic consultation.', timestamp: '0:04' },
      { role: 'agent', text: 'Our basic consultation starts at $150 for an hour-long session. Would you like more details?', timestamp: '0:09' },
      { role: 'user', text: 'That sounds reasonable. I will call back to book. Thanks.', timestamp: '0:18' },
    ],
    appointmentDetails: undefined
  },
  {
    id: 'c6', callerName: 'Unknown Caller', callerPhone: '(555) 789-0123',
    time: '3:15 PM', date: '2026-02-24', duration: '0:00', durationSeconds: 0,
    status: 'missed', summary: 'Missed call during peak hours',
    reason: 'Unknown',
    transcript: [],
    appointmentDetails: undefined
  },
  {
    id: 'c7', callerName: 'Maria Gonzalez', callerPhone: '(555) 890-1234',
    time: '4:00 PM', date: '2026-02-24', duration: '4:30', durationSeconds: 270,
    status: 'booked', summary: 'Rescheduling existing appointment to next month',
    reason: 'Reschedule appointment',
    transcript: [
      { role: 'agent', text: 'Good afternoon, Heritage Premium.', timestamp: '0:00' },
      { role: 'user', text: 'Hi, I need to reschedule my appointment from March 5th.', timestamp: '0:04' },
      { role: 'agent', text: 'Of course. Let me pull up your record. Maria Gonzalez, correct?', timestamp: '0:10' },
      { role: 'user', text: 'Yes, that is correct.', timestamp: '0:14' },
      { role: 'agent', text: 'I can move it to March 12th at the same time. Does that work for you?', timestamp: '0:20' },
      { role: 'user', text: 'Perfect, thank you so much.', timestamp: '0:28' },
    ],
    appointmentDetails: { date: '2026-03-12', time: '2:00 PM', reason: 'Rescheduled consultation' }
  },
  {
    id: 'c8', callerName: 'Robert Kim', callerPhone: '(555) 901-2345',
    time: '9:00 AM', date: '2026-02-23', duration: '1:45', durationSeconds: 105,
    status: 'answered', summary: 'Asked about office location and parking availability',
    reason: 'Location inquiry',
    transcript: [
      { role: 'agent', text: 'Heritage Premium, good morning.', timestamp: '0:00' },
      { role: 'user', text: 'Where exactly is your office located? Is there parking?', timestamp: '0:03' },
      { role: 'agent', text: 'We are at 450 Heritage Boulevard, Suite 200. Free parking is available in the building garage.', timestamp: '0:08' },
      { role: 'user', text: 'Thank you very much.', timestamp: '0:15' },
    ],
    appointmentDetails: undefined
  },
  {
    id: 'c9', callerName: 'Lisa Patel', callerPhone: '(555) 012-3456',
    time: '11:00 AM', date: '2026-02-23', duration: '6:12', durationSeconds: 372,
    status: 'booked', summary: 'New client onboarding call, booked initial assessment',
    reason: 'New client onboarding',
    transcript: [
      { role: 'agent', text: 'Hello, Heritage Premium. How may I help you today?', timestamp: '0:00' },
      { role: 'user', text: 'I was referred by a colleague and would like to become a new client.', timestamp: '0:05' },
      { role: 'agent', text: 'Welcome! We would love to have you. Let me explain our onboarding process.', timestamp: '0:10' },
      { role: 'user', text: 'That sounds great. When can we start?', timestamp: '0:30' },
      { role: 'agent', text: 'I can schedule your initial assessment for Monday at 11 AM.', timestamp: '0:35' },
      { role: 'user', text: 'Monday works perfectly.', timestamp: '0:40' },
    ],
    appointmentDetails: { date: '2026-03-02', time: '11:00 AM', reason: 'Initial assessment' }
  },
  {
    id: 'c10', callerName: 'Unknown Caller', callerPhone: '(555) 123-4567',
    time: '2:00 PM', date: '2026-02-23', duration: '0:00', durationSeconds: 0,
    status: 'missed', summary: 'Missed call - caller did not leave a message',
    reason: 'Unknown',
    transcript: [],
    appointmentDetails: undefined
  },
  {
    id: 'c11', callerName: 'Andrew Baker', callerPhone: '(555) 234-5679',
    time: '3:30 PM', date: '2026-02-23', duration: '2:50', durationSeconds: 170,
    status: 'answered', summary: 'Follow-up on previous consultation, requested documentation',
    reason: 'Follow-up',
    transcript: [
      { role: 'agent', text: 'Heritage Premium, how can I assist you?', timestamp: '0:00' },
      { role: 'user', text: 'Hi, I had a consultation last week and was wondering if you could send me the follow-up documents.', timestamp: '0:05' },
      { role: 'agent', text: 'Of course, Andrew. I will have those emailed to you by end of day.', timestamp: '0:12' },
    ],
    appointmentDetails: undefined
  },
  {
    id: 'c12', callerName: 'Jennifer Wu', callerPhone: '(555) 345-6780',
    time: '10:15 AM', date: '2026-02-22', duration: '3:05', durationSeconds: 185,
    status: 'booked', summary: 'Scheduled annual review appointment',
    reason: 'Annual review',
    transcript: [
      { role: 'agent', text: 'Good morning, Heritage Premium.', timestamp: '0:00' },
      { role: 'user', text: 'I need to schedule my annual review.', timestamp: '0:04' },
      { role: 'agent', text: 'I have several slots available next week. Would Tuesday at 9 AM work?', timestamp: '0:10' },
      { role: 'user', text: 'Yes, please book that.', timestamp: '0:15' },
    ],
    appointmentDetails: { date: '2026-03-04', time: '9:00 AM', reason: 'Annual review' }
  },
  {
    id: 'c13', callerName: 'Michael Foster', callerPhone: '(555) 456-7891',
    time: '1:45 PM', date: '2026-02-22', duration: '0:45', durationSeconds: 45,
    status: 'answered', summary: 'Quick question about cancellation policy',
    reason: 'Policy inquiry',
    transcript: [
      { role: 'agent', text: 'Heritage Premium, hello.', timestamp: '0:00' },
      { role: 'user', text: 'What is your cancellation policy?', timestamp: '0:03' },
      { role: 'agent', text: 'Appointments can be cancelled up to 24 hours in advance at no charge.', timestamp: '0:06' },
    ],
    appointmentDetails: undefined
  },
  {
    id: 'c14', callerName: 'Rachel Adams', callerPhone: '(555) 567-8902',
    time: '4:30 PM', date: '2026-02-22', duration: '7:20', durationSeconds: 440,
    status: 'booked', summary: 'Comprehensive service discussion, booked strategy session',
    reason: 'Strategy session',
    transcript: [
      { role: 'agent', text: 'Good afternoon, Heritage Premium. How may I help?', timestamp: '0:00' },
      { role: 'user', text: 'I am looking for a comprehensive strategy session. Can you tell me what that involves?', timestamp: '0:05' },
      { role: 'agent', text: 'Our strategy sessions are two-hour deep dives tailored to your needs. They include a full analysis and action plan.', timestamp: '0:12' },
      { role: 'user', text: 'That is exactly what I need. Can we book one for next Friday?', timestamp: '0:25' },
      { role: 'agent', text: 'Friday March 7th at 1 PM is available. I will get that scheduled for you.', timestamp: '0:32' },
    ],
    appointmentDetails: { date: '2026-03-07', time: '1:00 PM', reason: 'Strategy session' }
  },
  {
    id: 'c15', callerName: 'Unknown Caller', callerPhone: '(555) 678-9013',
    time: '5:45 PM', date: '2026-02-22', duration: '0:00', durationSeconds: 0,
    status: 'missed', summary: 'After hours missed call',
    reason: 'Unknown',
    transcript: [],
    appointmentDetails: undefined
  },
  {
    id: 'c16', callerName: 'Patricia Morgan', callerPhone: '(555) 789-0124',
    time: '10:00 AM', date: '2026-02-21', duration: '2:15', durationSeconds: 135,
    status: 'answered', summary: 'Requested information packet be mailed to home address',
    reason: 'Information request',
    transcript: [
      { role: 'agent', text: 'Heritage Premium, good morning.', timestamp: '0:00' },
      { role: 'user', text: 'Could you mail me an information packet about your services?', timestamp: '0:04' },
      { role: 'agent', text: 'Absolutely. May I have your mailing address?', timestamp: '0:08' },
    ],
    appointmentDetails: undefined
  },
  {
    id: 'c17', callerName: 'Thomas Lee', callerPhone: '(555) 890-1235',
    time: '2:30 PM', date: '2026-02-21', duration: '4:50', durationSeconds: 290,
    status: 'booked', summary: 'Booked quarterly review meeting with account manager',
    reason: 'Quarterly review',
    transcript: [
      { role: 'agent', text: 'Hello, Heritage Premium.', timestamp: '0:00' },
      { role: 'user', text: 'I would like to set up my quarterly review.', timestamp: '0:03' },
      { role: 'agent', text: 'Of course, Thomas. Let me check your account manager\'s schedule.', timestamp: '0:08' },
    ],
    appointmentDetails: { date: '2026-03-10', time: '2:00 PM', reason: 'Quarterly review' }
  },
]

// ========== ErrorBoundary ==========
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ========== Helpers ==========
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'answered':
      return <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-0"><FiCheckCircle className="w-3 h-3 mr-1" />Answered</Badge>
    case 'missed':
      return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-0"><FiXCircle className="w-3 h-3 mr-1" />Missed</Badge>
    case 'booked':
      return <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100 border-0"><FiCalendar className="w-3 h-3 mr-1" />Booked</Badge>
    default:
      return <Badge variant="secondary">{status}</Badge>
  }
}

// ========== Voice Call Component ==========
function VoiceCallPanel({ onCallEnd }: { onCallEnd: (transcript: TranscriptTurn[]) => void }) {
  const [callState, setCallState] = useState<'idle' | 'connecting' | 'active' | 'ended'>('idle')
  const [isMuted, setIsMuted] = useState(false)
  const isMutedRef = useRef(false)
  const [callDuration, setCallDuration] = useState(0)
  const [transcript, setTranscript] = useState<TranscriptTurn[]>([])
  const [isThinking, setIsThinking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [audioLevel, setAudioLevel] = useState(0)

  const wsRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const nextPlayTimeRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const sampleRateRef = useRef(24000)
  const transcriptRef = useRef<TranscriptTurn[]>([])

  useEffect(() => {
    return () => {
      endCall()
    }
  }, [])

  const startCall = async () => {
    setCallState('connecting')
    setError(null)
    setTranscript([])
    transcriptRef.current = []
    setCallDuration(0)

    try {
      const res = await fetch('https://voice-sip.studio.lyzr.ai/session/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: VOICE_AGENT_ID }),
      })

      if (!res.ok) {
        throw new Error('Failed to start voice session')
      }

      const data = await res.json()
      const wsUrl = data?.wsUrl
      const sampleRate = data?.audioConfig?.sampleRate ?? 24000
      sampleRateRef.current = sampleRate

      if (!wsUrl) {
        throw new Error('No WebSocket URL received')
      }

      const ws = new WebSocket(wsUrl)
      wsRef.current = ws

      ws.onopen = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamRef.current = stream

          const audioCtx = new AudioContext({ sampleRate })
          audioContextRef.current = audioCtx

          const source = audioCtx.createMediaStreamSource(stream)
          const processor = audioCtx.createScriptProcessor(4096, 1, 1)
          processorRef.current = processor

          const silentGain = audioCtx.createGain()
          silentGain.gain.value = 0
          silentGain.connect(audioCtx.destination)

          source.connect(processor)
          processor.connect(silentGain)

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current) return
            const inputData = e.inputBuffer.getChannelData(0)
            let sum = 0
            for (let i = 0; i < inputData.length; i++) {
              sum += Math.abs(inputData[i])
            }
            const avg = sum / inputData.length
            setAudioLevel(Math.min(avg * 5, 1))

            const pcm16 = new Int16Array(inputData.length)
            for (let i = 0; i < inputData.length; i++) {
              const s = Math.max(-1, Math.min(1, inputData[i]))
              pcm16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF
            }
            const uint8 = new Uint8Array(pcm16.buffer)
            let binary = ''
            for (let i = 0; i < uint8.length; i++) {
              binary += String.fromCharCode(uint8[i])
            }
            const base64 = btoa(binary)

            if (ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'audio',
                audio: base64,
                sampleRate: sampleRate,
              }))
            }
          }

          setCallState('active')
          nextPlayTimeRef.current = 0

          timerRef.current = setInterval(() => {
            setCallDuration(prev => prev + 1)
          }, 1000)
        } catch (micErr) {
          setError('Microphone access denied. Please allow microphone access and try again.')
          setCallState('idle')
          ws.close()
        }
      }

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data)
          if (msg.type === 'audio' && msg.audio) {
            playAudioChunk(msg.audio)
          } else if (msg.type === 'transcript') {
            setIsThinking(false)
            const turn: TranscriptTurn = {
              role: msg.role === 'user' ? 'user' : 'agent',
              text: msg.text ?? '',
              timestamp: formatDuration(callDuration),
            }
            setTranscript(prev => {
              const updated = [...prev, turn]
              transcriptRef.current = updated
              return updated
            })
          } else if (msg.type === 'thinking') {
            setIsThinking(true)
          } else if (msg.type === 'clear') {
            setIsThinking(false)
          } else if (msg.type === 'error') {
            setError(msg.message ?? 'Voice agent error')
          }
        } catch {
          // ignore parse errors
        }
      }

      ws.onerror = () => {
        setError('WebSocket connection error')
        setCallState('idle')
      }

      ws.onclose = () => {
        if (callState !== 'ended') {
          cleanupAudio()
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start call')
      setCallState('idle')
    }
  }

  const playAudioChunk = (base64Audio: string) => {
    if (!audioContextRef.current) return
    try {
      const audioData = atob(base64Audio)
      const arrayBuffer = new ArrayBuffer(audioData.length)
      const view = new Uint8Array(arrayBuffer)
      for (let i = 0; i < audioData.length; i++) {
        view[i] = audioData.charCodeAt(i)
      }
      const float32 = new Float32Array(audioData.length / 2)
      const dataView = new DataView(arrayBuffer)
      for (let i = 0; i < float32.length; i++) {
        float32[i] = dataView.getInt16(i * 2, true) / 32768
      }
      const audioBuffer = audioContextRef.current.createBuffer(1, float32.length, sampleRateRef.current)
      audioBuffer.getChannelData(0).set(float32)
      const sourceNode = audioContextRef.current.createBufferSource()
      sourceNode.buffer = audioBuffer
      sourceNode.connect(audioContextRef.current.destination)
      const now = audioContextRef.current.currentTime
      const startTime = Math.max(now, nextPlayTimeRef.current)
      sourceNode.start(startTime)
      nextPlayTimeRef.current = startTime + audioBuffer.duration
    } catch {
      // ignore decode errors
    }
  }

  const cleanupAudio = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop())
      streamRef.current = null
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(() => {})
      audioContextRef.current = null
    }
  }

  const endCall = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.close()
    }
    wsRef.current = null
    cleanupAudio()
    if (callState === 'active' || callState === 'connecting') {
      setCallState('ended')
      onCallEnd(transcriptRef.current)
    }
    nextPlayTimeRef.current = 0
  }

  const toggleMute = () => {
    const newVal = !isMuted
    setIsMuted(newVal)
    isMutedRef.current = newVal
  }

  const formatDuration = (seconds: number) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const resetCall = () => {
    setCallState('idle')
    setError(null)
    setCallDuration(0)
    setTranscript([])
    transcriptRef.current = []
    setIsThinking(false)
    setAudioLevel(0)
  }

  return (
    <Card className="shadow-sm border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={cn("w-10 h-10 rounded-full flex items-center justify-center", callState === 'active' ? "bg-green-100" : "bg-muted")}>
              <FiHeadphones className={cn("w-5 h-5", callState === 'active' ? "text-green-700" : "text-muted-foreground")} />
            </div>
            <div>
              <CardTitle className="text-lg font-serif">Voice Receptionist</CardTitle>
              <CardDescription className="font-sans text-xs">
                {callState === 'idle' && 'Ready to take calls'}
                {callState === 'connecting' && 'Connecting...'}
                {callState === 'active' && `In call - ${formatDuration(callDuration)}`}
                {callState === 'ended' && `Call ended - ${formatDuration(callDuration)}`}
              </CardDescription>
            </div>
          </div>
          {callState === 'active' && (
            <div className="flex items-center gap-1">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500" />
              </span>
              <span className="text-xs text-green-700 font-sans font-medium ml-1">Live</span>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && (
          <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm font-sans flex items-center gap-2">
            <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        {callState === 'idle' && (
          <div className="text-center py-8">
            <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <FiPhoneCall className="w-8 h-8 text-primary" />
            </div>
            <p className="text-muted-foreground font-sans text-sm mb-6">Press the button below to start a voice call with the AI receptionist</p>
            <Button onClick={startCall} size="lg" className="px-8">
              <FiPhone className="w-4 h-4 mr-2" />
              Start Call
            </Button>
          </div>
        )}

        {callState === 'connecting' && (
          <div className="text-center py-8">
            <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-4 animate-pulse">
              <FiPhoneCall className="w-8 h-8 text-primary" />
            </div>
            <p className="text-muted-foreground font-sans text-sm">Connecting to voice agent...</p>
          </div>
        )}

        {callState === 'active' && (
          <>
            {/* Audio level indicator */}
            <div className="flex items-center gap-2 px-2">
              <FiVolume2 className="w-4 h-4 text-muted-foreground" />
              <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-green-500 rounded-full transition-all duration-100" style={{ width: `${Math.max(audioLevel * 100, 5)}%` }} />
              </div>
            </div>

            {/* Transcript */}
            <ScrollArea className="h-60 rounded-md border border-border p-3">
              <div className="space-y-3">
                {transcript.length === 0 && !isThinking && (
                  <p className="text-muted-foreground text-sm font-sans text-center py-4">Waiting for conversation to begin...</p>
                )}
                {transcript.map((turn, i) => (
                  <div key={i} className={cn("flex gap-2", turn.role === 'user' ? 'justify-end' : 'justify-start')}>
                    <div className={cn("max-w-[80%] rounded-lg px-3 py-2 text-sm font-sans", turn.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground')}>
                      <p className="text-xs opacity-70 mb-0.5">{turn.role === 'user' ? 'You' : 'Receptionist'}</p>
                      {turn.text}
                    </div>
                  </div>
                ))}
                {isThinking && (
                  <div className="flex justify-start">
                    <div className="bg-muted rounded-lg px-3 py-2 text-sm font-sans">
                      <div className="flex gap-1 items-center">
                        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Controls */}
            <div className="flex items-center justify-center gap-4">
              <Button variant={isMuted ? 'destructive' : 'secondary'} size="lg" className="rounded-full w-14 h-14" onClick={toggleMute}>
                {isMuted ? <FiMicOff className="w-5 h-5" /> : <FiMic className="w-5 h-5" />}
              </Button>
              <Button variant="destructive" size="lg" className="rounded-full w-14 h-14" onClick={endCall}>
                <FiPhoneOff className="w-5 h-5" />
              </Button>
            </div>
          </>
        )}

        {callState === 'ended' && (
          <div className="space-y-4">
            <div className="text-center py-4">
              <FiCheckCircle className="w-10 h-10 text-green-600 mx-auto mb-2" />
              <p className="font-serif text-lg">Call Ended</p>
              <p className="text-muted-foreground text-sm font-sans">Duration: {formatDuration(callDuration)}</p>
            </div>
            {transcript.length > 0 && (
              <div>
                <h4 className="text-sm font-medium font-sans mb-2">Call Transcript</h4>
                <ScrollArea className="h-40 rounded-md border border-border p-3">
                  <div className="space-y-2">
                    {transcript.map((turn, i) => (
                      <div key={i} className="text-sm font-sans">
                        <span className="font-medium">{turn.role === 'user' ? 'Caller' : 'Receptionist'}:</span>{' '}
                        <span className="text-muted-foreground">{turn.text}</span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
            <div className="flex gap-3 justify-center">
              <Button onClick={resetCall} variant="outline">
                <FiRefreshCw className="w-4 h-4 mr-2" />
                New Call
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ========== Appointment Booking Component ==========
function AppointmentBookingPanel({ prefill, onClose }: { prefill?: { name?: string; phone?: string; reason?: string }; onClose?: () => void }) {
  const [formData, setFormData] = useState({
    callerName: prefill?.name ?? '',
    callerPhone: prefill?.phone ?? '',
    preferredDate: '',
    preferredTime: '',
    reason: prefill?.reason ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<BookingResult | null>(null)
  const [bookingError, setBookingError] = useState<string | null>(null)
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!formData.callerName || !formData.callerPhone || !formData.preferredDate || !formData.preferredTime || !formData.reason) {
      setBookingError('Please fill in all required fields.')
      return
    }
    setLoading(true)
    setBookingError(null)
    setResult(null)

    const message = `Book an appointment for ${formData.callerName}, phone: ${formData.callerPhone}, on ${formData.preferredDate} at ${formData.preferredTime}. Reason: ${formData.reason}. Please check availability and create the calendar event.`

    try {
      const agentResult = await callAIAgent(message, BOOKING_AGENT_ID)
      if (agentResult.success) {
        const data = agentResult?.response?.result ?? {}
        setResult({
          booking_status: data?.booking_status ?? '',
          appointment_date: data?.appointment_date ?? '',
          appointment_time: data?.appointment_time ?? '',
          appointment_duration: data?.appointment_duration ?? '',
          caller_name: data?.caller_name ?? '',
          caller_phone: data?.caller_phone ?? '',
          appointment_reason: data?.appointment_reason ?? '',
          calendar_event_id: data?.calendar_event_id ?? '',
          available_slots: Array.isArray(data?.available_slots) ? data.available_slots : [],
          confirmation_message: data?.confirmation_message ?? '',
        })
      } else {
        setBookingError(agentResult?.error ?? 'Failed to book appointment')
      }
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Network error')
    }
    setLoading(false)
  }

  const handleSlotSelect = (slot: string) => {
    setSelectedSlot(slot)
    const parts = slot.split(' ')
    if (parts.length >= 1) {
      setFormData(prev => ({ ...prev, preferredTime: slot }))
    }
  }

  return (
    <div className="space-y-4">
      {!result ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="bk-name" className="font-sans text-sm">Caller Name *</Label>
              <Input id="bk-name" placeholder="Full name" value={formData.callerName} onChange={(e) => setFormData(prev => ({ ...prev, callerName: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bk-phone" className="font-sans text-sm">Phone Number *</Label>
              <Input id="bk-phone" type="tel" placeholder="(555) 123-4567" value={formData.callerPhone} onChange={(e) => setFormData(prev => ({ ...prev, callerPhone: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bk-date" className="font-sans text-sm">Preferred Date *</Label>
              <Input id="bk-date" type="date" value={formData.preferredDate} onChange={(e) => setFormData(prev => ({ ...prev, preferredDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="bk-time" className="font-sans text-sm">Preferred Time *</Label>
              <Input id="bk-time" type="time" value={formData.preferredTime} onChange={(e) => setFormData(prev => ({ ...prev, preferredTime: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bk-reason" className="font-sans text-sm">Reason for Appointment *</Label>
            <Textarea id="bk-reason" placeholder="Describe the reason for the appointment..." rows={3} value={formData.reason} onChange={(e) => setFormData(prev => ({ ...prev, reason: e.target.value }))} />
          </div>

          {bookingError && (
            <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm font-sans flex items-center gap-2">
              <FiAlertCircle className="w-4 h-4 flex-shrink-0" />
              {bookingError}
            </div>
          )}

          <div className="flex gap-3 justify-end">
            {onClose && <Button variant="outline" onClick={onClose}>Cancel</Button>}
            <Button onClick={handleSubmit} disabled={loading || !formData.callerName || !formData.callerPhone || !formData.preferredDate || !formData.preferredTime || !formData.reason}>
              {loading ? (
                <><FiRefreshCw className="w-4 h-4 mr-2 animate-spin" /> Booking...</>
              ) : (
                <><FiCalendar className="w-4 h-4 mr-2" /> Book Appointment</>
              )}
            </Button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="text-center py-2">
            <div className={cn("w-12 h-12 mx-auto rounded-full flex items-center justify-center mb-3", result.booking_status?.toLowerCase()?.includes('confirm') || result.booking_status?.toLowerCase()?.includes('success') ? 'bg-green-100' : 'bg-blue-100')}>
              {result.booking_status?.toLowerCase()?.includes('confirm') || result.booking_status?.toLowerCase()?.includes('success') ? (
                <FiCheckCircle className="w-6 h-6 text-green-700" />
              ) : (
                <FiCalendar className="w-6 h-6 text-blue-700" />
              )}
            </div>
            <h3 className="font-serif text-lg">{result.booking_status || 'Booking Processed'}</h3>
          </div>

          <div className="bg-muted rounded-lg p-4 space-y-2 font-sans text-sm">
            {result.appointment_date && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Date</span>
                <span className="font-medium">{result.appointment_date}</span>
              </div>
            )}
            {result.appointment_time && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time</span>
                <span className="font-medium">{result.appointment_time}</span>
              </div>
            )}
            {result.appointment_duration && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-medium">{result.appointment_duration}</span>
              </div>
            )}
            {result.caller_name && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Name</span>
                <span className="font-medium">{result.caller_name}</span>
              </div>
            )}
            {result.caller_phone && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Phone</span>
                <span className="font-medium">{result.caller_phone}</span>
              </div>
            )}
            {result.appointment_reason && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reason</span>
                <span className="font-medium">{result.appointment_reason}</span>
              </div>
            )}
            {result.calendar_event_id && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Event ID</span>
                <span className="font-medium text-xs">{result.calendar_event_id}</span>
              </div>
            )}
          </div>

          {result.confirmation_message && (
            <div className="p-3 rounded-md bg-green-50 border border-green-200 text-green-800 text-sm font-sans">
              {renderMarkdown(result.confirmation_message)}
            </div>
          )}

          {Array.isArray(result.available_slots) && result.available_slots.length > 0 && (
            <div className="space-y-2">
              <Label className="font-sans text-sm font-medium">Available Slots</Label>
              <div className="flex flex-wrap gap-2">
                {result.available_slots.map((slot, i) => (
                  <Button key={i} variant={selectedSlot === slot ? 'default' : 'outline'} size="sm" onClick={() => handleSlotSelect(slot)} className="text-xs">
                    {slot}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-3 justify-end">
            {onClose && <Button variant="outline" onClick={onClose}>Close</Button>}
            <Button variant="outline" onClick={() => { setResult(null); setBookingError(null) }}>
              <FiRefreshCw className="w-4 h-4 mr-2" />
              Book Another
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

// ========== Stat Card ==========
function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string | number; sub?: string }) {
  return (
    <Card className="shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-muted-foreground font-sans text-xs uppercase tracking-wide">{label}</p>
            <p className="text-2xl font-serif font-bold mt-1">{value}</p>
            {sub && <p className="text-muted-foreground font-sans text-xs mt-1">{sub}</p>}
          </div>
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ========== Agent Status ==========
function AgentStatusPanel({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: VOICE_AGENT_ID, name: 'Voice Receptionist Agent', purpose: 'Handles inbound voice calls, greets callers, answers FAQs, captures caller info' },
    { id: BOOKING_AGENT_ID, name: 'Appointment Booking Agent', purpose: 'Checks calendar availability and creates appointments via Google Calendar' },
  ]
  return (
    <Card className="shadow-sm">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-sm font-sans font-medium flex items-center gap-2">
          <FiActivity className="w-4 h-4 text-primary" />
          Agent Status
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0">
        <div className="space-y-2">
          {agents.map(a => (
            <div key={a.id} className="flex items-center gap-2 text-xs font-sans">
              <span className={cn("w-2 h-2 rounded-full flex-shrink-0", activeAgentId === a.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/40')} />
              <div className="min-w-0">
                <span className="font-medium block truncate">{a.name}</span>
                <span className="text-muted-foreground block truncate">{a.purpose}</span>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ========== Main Page ==========
export default function Page() {
  const [screen, setScreen] = useState<'dashboard' | 'calllog' | 'settings'>('dashboard')
  const [showSampleData, setShowSampleData] = useState(false)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [callLog, setCallLog] = useState<CallLogEntry[]>([])
  const [selectedCall, setSelectedCall] = useState<CallLogEntry | null>(null)
  const [showCallDetail, setShowCallDetail] = useState(false)
  const [showBookingDialog, setShowBookingDialog] = useState(false)
  const [bookingPrefill, setBookingPrefill] = useState<{ name?: string; phone?: string; reason?: string }>({})

  // Call log filters
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'answered' | 'missed' | 'booked'>('all')
  const [dateFilter, setDateFilter] = useState('')

  // Settings state
  const [businessSettings, setBusinessSettings] = useState<BusinessSettings>({
    name: '', hours: '', address: '', services: '',
  })
  const [greetingSettings, setGreetingSettings] = useState<GreetingSettings>({
    tone: 'professional', openingMessage: '',
  })
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>({
    email: '', missedCallAlerts: true, bookingConfirmations: true,
  })
  const [settingsSaved, setSettingsSaved] = useState<Record<string, boolean>>({})

  // Sample data
  useEffect(() => {
    if (showSampleData) {
      setCallLog(MOCK_CALLS)
      setBusinessSettings({
        name: 'Heritage Premium Consulting',
        hours: 'Mon-Fri 9:00 AM - 6:00 PM, Sat 10:00 AM - 2:00 PM',
        address: '450 Heritage Boulevard, Suite 200',
        services: 'We provide premium consulting services including strategy sessions, quarterly reviews, annual assessments, and comprehensive business analysis. Our team specializes in tailored solutions for growing enterprises.',
      })
      setGreetingSettings({
        tone: 'professional',
        openingMessage: 'Good morning, thank you for calling Heritage Premium Consulting. How may I assist you today?',
      })
      setNotificationSettings({
        email: 'reception@heritagepremium.com',
        missedCallAlerts: true,
        bookingConfirmations: true,
      })
    } else {
      setCallLog([])
      setBusinessSettings({ name: '', hours: '', address: '', services: '' })
      setGreetingSettings({ tone: 'professional', openingMessage: '' })
      setNotificationSettings({ email: '', missedCallAlerts: true, bookingConfirmations: true })
    }
  }, [showSampleData])

  // Computed stats
  const todayDate = '2026-02-24'
  const todayCalls = callLog.filter(c => c.date === todayDate)
  const totalCallsToday = todayCalls.length
  const missedCallsToday = todayCalls.filter(c => c.status === 'missed').length
  const bookedToday = todayCalls.filter(c => c.status === 'booked').length
  const messagesCapt = todayCalls.filter(c => c.status === 'answered' || c.status === 'booked').length

  // Filtered calls
  const filteredCalls = callLog.filter(c => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false
    if (dateFilter && c.date !== dateFilter) return false
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      if (!c.callerName.toLowerCase().includes(q) && !c.callerPhone.includes(q)) return false
    }
    return true
  })

  const recentCalls = [...callLog].slice(0, 10)

  const handleSaveSection = (section: string) => {
    setSettingsSaved(prev => ({ ...prev, [section]: true }))
    setTimeout(() => {
      setSettingsSaved(prev => ({ ...prev, [section]: false }))
    }, 2000)
  }

  const handleBookFromCall = (call: CallLogEntry) => {
    setBookingPrefill({
      name: call.callerName !== 'Unknown Caller' ? call.callerName : '',
      phone: call.callerPhone,
      reason: call.reason !== 'Unknown' ? call.reason : '',
    })
    setShowBookingDialog(true)
  }

  const handleCallEnd = (transcript: TranscriptTurn[]) => {
    setActiveAgentId(null)
    // Could add to call log here
  }

  const exportCallLog = () => {
    const data = JSON.stringify(filteredCalls, null, 2)
    const blob = new Blob([data], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'call-log-export.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        {/* Navigation */}
        <header className="border-b border-border bg-card sticky top-0 z-40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between h-16">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
                  <FiHeadphones className="w-5 h-5 text-primary-foreground" />
                </div>
                <h1 className="font-serif text-xl font-bold tracking-tight">VoiceReceptionist AI</h1>
              </div>

              <nav className="hidden sm:flex items-center gap-1">
                <Button variant={screen === 'dashboard' ? 'default' : 'ghost'} size="sm" onClick={() => setScreen('dashboard')} className="font-sans text-sm">
                  <FiGrid className="w-4 h-4 mr-1.5" />
                  Dashboard
                </Button>
                <Button variant={screen === 'calllog' ? 'default' : 'ghost'} size="sm" onClick={() => setScreen('calllog')} className="font-sans text-sm">
                  <FiList className="w-4 h-4 mr-1.5" />
                  Call Log
                </Button>
                <Button variant={screen === 'settings' ? 'default' : 'ghost'} size="sm" onClick={() => setScreen('settings')} className="font-sans text-sm">
                  <FiSettings className="w-4 h-4 mr-1.5" />
                  Settings
                </Button>
              </nav>

              <div className="flex items-center gap-3">
                <Label htmlFor="sample-toggle" className="text-xs font-sans text-muted-foreground cursor-pointer">Sample Data</Label>
                <Switch id="sample-toggle" checked={showSampleData} onCheckedChange={setShowSampleData} />
              </div>
            </div>
            {/* Mobile nav */}
            <div className="sm:hidden flex items-center gap-1 pb-2">
              <Button variant={screen === 'dashboard' ? 'default' : 'ghost'} size="sm" onClick={() => setScreen('dashboard')} className="font-sans text-xs flex-1">
                <FiGrid className="w-3 h-3 mr-1" />Dashboard
              </Button>
              <Button variant={screen === 'calllog' ? 'default' : 'ghost'} size="sm" onClick={() => setScreen('calllog')} className="font-sans text-xs flex-1">
                <FiList className="w-3 h-3 mr-1" />Calls
              </Button>
              <Button variant={screen === 'settings' ? 'default' : 'ghost'} size="sm" onClick={() => setScreen('settings')} className="font-sans text-xs flex-1">
                <FiSettings className="w-3 h-3 mr-1" />Settings
              </Button>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">

          {/* ========== DASHBOARD SCREEN ========== */}
          {screen === 'dashboard' && (
            <>
              {/* Stats Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard icon={<FiPhone className="w-5 h-5 text-primary" />} label="Total Calls Today" value={totalCallsToday} sub={showSampleData ? 'From all channels' : 'No calls yet'} />
                <StatCard icon={<FiXCircle className="w-5 h-5 text-primary" />} label="Missed Calls" value={missedCallsToday} sub={showSampleData ? 'Follow up recommended' : 'None missed'} />
                <StatCard icon={<FiCalendar className="w-5 h-5 text-primary" />} label="Appointments Booked" value={bookedToday} sub={showSampleData ? 'Via voice agent' : 'No bookings yet'} />
                <StatCard icon={<FiMessageSquare className="w-5 h-5 text-primary" />} label="Messages Captured" value={messagesCapt} sub={showSampleData ? 'Caller info saved' : 'No messages'} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Voice Call Panel - Left */}
                <div className="lg:col-span-1 space-y-4">
                  <VoiceCallPanel onCallEnd={handleCallEnd} />
                  <AgentStatusPanel activeAgentId={activeAgentId} />
                </div>

                {/* Recent Calls - Right */}
                <div className="lg:col-span-2">
                  <Card className="shadow-sm">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="font-serif text-lg">Recent Calls</CardTitle>
                        <Button variant="ghost" size="sm" onClick={() => setScreen('calllog')} className="text-xs font-sans">
                          View All <FiChevronRight className="w-3 h-3 ml-1" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      {recentCalls.length === 0 ? (
                        <div className="text-center py-12 px-6">
                          <FiPhone className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                          <p className="font-sans text-sm text-muted-foreground">No calls recorded yet. Enable sample data to see examples, or start a voice call above.</p>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="font-sans text-xs">Caller</TableHead>
                                <TableHead className="font-sans text-xs">Time</TableHead>
                                <TableHead className="font-sans text-xs hidden md:table-cell">Duration</TableHead>
                                <TableHead className="font-sans text-xs">Status</TableHead>
                                <TableHead className="font-sans text-xs hidden lg:table-cell">Summary</TableHead>
                                <TableHead className="font-sans text-xs w-10" />
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {recentCalls.map(call => (
                                <TableRow key={call.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setSelectedCall(call); setShowCallDetail(true) }}>
                                  <TableCell className="font-sans text-sm">
                                    <div>
                                      <p className="font-medium">{call.callerName}</p>
                                      <p className="text-xs text-muted-foreground">{call.callerPhone}</p>
                                    </div>
                                  </TableCell>
                                  <TableCell className="font-sans text-sm text-muted-foreground">{call.time}</TableCell>
                                  <TableCell className="font-sans text-sm text-muted-foreground hidden md:table-cell">{call.duration}</TableCell>
                                  <TableCell>{getStatusBadge(call.status)}</TableCell>
                                  <TableCell className="font-sans text-xs text-muted-foreground hidden lg:table-cell max-w-[200px] truncate">{call.summary}</TableCell>
                                  <TableCell>
                                    {call.status !== 'booked' && call.status !== 'missed' && (
                                      <Button variant="ghost" size="sm" className="h-7 px-2" onClick={(e) => { e.stopPropagation(); handleBookFromCall(call) }}>
                                        <FiCalendar className="w-3 h-3" />
                                      </Button>
                                    )}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Quick Book */}
                  <Card className="shadow-sm mt-4">
                    <CardHeader className="pb-3">
                      <CardTitle className="font-serif text-lg flex items-center gap-2">
                        <FiCalendar className="w-5 h-5 text-primary" />
                        Book Appointment
                      </CardTitle>
                      <CardDescription className="font-sans text-xs">Schedule a new appointment through the booking agent</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <AppointmentBookingPanel />
                    </CardContent>
                  </Card>
                </div>
              </div>
            </>
          )}

          {/* ========== CALL LOG SCREEN ========== */}
          {screen === 'calllog' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <h2 className="font-serif text-2xl font-bold">Call Log</h2>
                <Button variant="outline" size="sm" onClick={exportCallLog} className="font-sans text-xs" disabled={filteredCalls.length === 0}>
                  <FiDownload className="w-3 h-3 mr-1.5" />
                  Export JSON
                </Button>
              </div>

              {/* Filters */}
              <Card className="shadow-sm">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input placeholder="Search by name or phone..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 font-sans text-sm" />
                    </div>
                    <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="font-sans text-sm w-full sm:w-40" />
                    <div className="flex gap-1">
                      {(['all', 'answered', 'missed', 'booked'] as const).map(s => (
                        <Button key={s} variant={statusFilter === s ? 'default' : 'outline'} size="sm" onClick={() => setStatusFilter(s)} className="font-sans text-xs capitalize">
                          {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Results */}
              <Card className="shadow-sm">
                <CardContent className="p-0">
                  {filteredCalls.length === 0 ? (
                    <div className="text-center py-12 px-6">
                      <FiFilter className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
                      <p className="font-sans text-sm text-muted-foreground">
                        {callLog.length === 0 ? 'No calls recorded yet. Enable sample data to see examples.' : 'No calls match your filters.'}
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="font-sans text-xs">Caller</TableHead>
                            <TableHead className="font-sans text-xs">Date</TableHead>
                            <TableHead className="font-sans text-xs">Time</TableHead>
                            <TableHead className="font-sans text-xs">Duration</TableHead>
                            <TableHead className="font-sans text-xs">Status</TableHead>
                            <TableHead className="font-sans text-xs hidden md:table-cell">Summary</TableHead>
                            <TableHead className="font-sans text-xs w-20">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredCalls.map(call => (
                            <TableRow key={call.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setSelectedCall(call); setShowCallDetail(true) }}>
                              <TableCell className="font-sans text-sm">
                                <div>
                                  <p className="font-medium">{call.callerName}</p>
                                  <p className="text-xs text-muted-foreground">{call.callerPhone}</p>
                                </div>
                              </TableCell>
                              <TableCell className="font-sans text-sm text-muted-foreground">{call.date}</TableCell>
                              <TableCell className="font-sans text-sm text-muted-foreground">{call.time}</TableCell>
                              <TableCell className="font-sans text-sm text-muted-foreground">{call.duration}</TableCell>
                              <TableCell>{getStatusBadge(call.status)}</TableCell>
                              <TableCell className="font-sans text-xs text-muted-foreground hidden md:table-cell max-w-[250px] truncate">{call.summary}</TableCell>
                              <TableCell>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="sm" className="h-7 px-2" onClick={(e) => { e.stopPropagation(); setSelectedCall(call); setShowCallDetail(true) }}>
                                    <FiChevronRight className="w-3 h-3" />
                                  </Button>
                                  {call.status !== 'booked' && call.callerName !== 'Unknown Caller' && (
                                    <Button variant="ghost" size="sm" className="h-7 px-2" onClick={(e) => { e.stopPropagation(); handleBookFromCall(call) }}>
                                      <FiCalendar className="w-3 h-3" />
                                    </Button>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </CardContent>
              </Card>

              <p className="text-xs text-muted-foreground font-sans text-right">{filteredCalls.length} {filteredCalls.length === 1 ? 'result' : 'results'}</p>
            </div>
          )}

          {/* ========== SETTINGS SCREEN ========== */}
          {screen === 'settings' && (
            <div className="space-y-6 max-w-3xl">
              <h2 className="font-serif text-2xl font-bold">Settings</h2>

              {/* Business Info */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="font-serif text-lg flex items-center gap-2">
                    <FiMapPin className="w-4 h-4 text-primary" />
                    Business Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="font-sans text-sm">Business Name</Label>
                      <Input placeholder="Your business name" value={businessSettings.name} onChange={(e) => setBusinessSettings(prev => ({ ...prev, name: e.target.value }))} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="font-sans text-sm">Business Hours</Label>
                      <Input placeholder="e.g. Mon-Fri 9AM-6PM" value={businessSettings.hours} onChange={(e) => setBusinessSettings(prev => ({ ...prev, hours: e.target.value }))} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-sans text-sm">Address</Label>
                    <Input placeholder="Street address, city, state" value={businessSettings.address} onChange={(e) => setBusinessSettings(prev => ({ ...prev, address: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-sans text-sm">Services Description</Label>
                    <Textarea placeholder="Describe your services..." rows={4} value={businessSettings.services} onChange={(e) => setBusinessSettings(prev => ({ ...prev, services: e.target.value }))} />
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={() => handleSaveSection('business')} className="font-sans text-sm">
                      {settingsSaved['business'] ? <><FiCheckCircle className="w-4 h-4 mr-2" /> Saved</> : <><FiSave className="w-4 h-4 mr-2" /> Save</>}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Greeting Customization */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="font-serif text-lg flex items-center gap-2">
                    <FiMessageSquare className="w-4 h-4 text-primary" />
                    Greeting Customization
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="font-sans text-sm">Tone</Label>
                    <Select value={greetingSettings.tone} onValueChange={(val) => setGreetingSettings(prev => ({ ...prev, tone: val }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select tone" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="professional">Professional</SelectItem>
                        <SelectItem value="friendly">Friendly</SelectItem>
                        <SelectItem value="formal">Formal</SelectItem>
                        <SelectItem value="casual">Casual</SelectItem>
                        <SelectItem value="warm">Warm</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="font-sans text-sm">Opening Message</Label>
                    <Textarea placeholder="e.g. Thank you for calling [Business Name]. How may I help you?" rows={3} value={greetingSettings.openingMessage} onChange={(e) => setGreetingSettings(prev => ({ ...prev, openingMessage: e.target.value }))} />
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={() => handleSaveSection('greeting')} className="font-sans text-sm">
                      {settingsSaved['greeting'] ? <><FiCheckCircle className="w-4 h-4 mr-2" /> Saved</> : <><FiSave className="w-4 h-4 mr-2" /> Save</>}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Knowledge Base */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="font-serif text-lg flex items-center gap-2">
                    <FiList className="w-4 h-4 text-primary" />
                    Knowledge Base
                  </CardTitle>
                  <CardDescription className="font-sans text-xs">Upload documents that the voice receptionist will use to answer caller questions</CardDescription>
                </CardHeader>
                <CardContent>
                  <KnowledgeBaseUpload ragId={RAG_ID} />
                </CardContent>
              </Card>

              {/* Calendar Connection */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="font-serif text-lg flex items-center gap-2">
                    <FiCalendar className="w-4 h-4 text-primary" />
                    Calendar Connection
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-3 p-4 rounded-lg bg-green-50 border border-green-200">
                    <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                      <FiCheckCircle className="w-4 h-4 text-green-700" />
                    </div>
                    <div>
                      <p className="font-sans text-sm font-medium text-green-800">Google Calendar Connected</p>
                      <p className="font-sans text-xs text-green-600">The appointment booking agent can create events and check availability</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Notification Preferences */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="font-serif text-lg flex items-center gap-2">
                    <FiBell className="w-4 h-4 text-primary" />
                    Notification Preferences
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5">
                    <Label className="font-sans text-sm">Notification Email</Label>
                    <Input type="email" placeholder="alerts@yourcompany.com" value={notificationSettings.email} onChange={(e) => setNotificationSettings(prev => ({ ...prev, email: e.target.value }))} />
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-sans text-sm font-medium">Missed Call Alerts</p>
                      <p className="font-sans text-xs text-muted-foreground">Receive email notification when a call is missed</p>
                    </div>
                    <Switch checked={notificationSettings.missedCallAlerts} onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, missedCallAlerts: checked }))} />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-sans text-sm font-medium">Booking Confirmations</p>
                      <p className="font-sans text-xs text-muted-foreground">Receive email when an appointment is booked</p>
                    </div>
                    <Switch checked={notificationSettings.bookingConfirmations} onCheckedChange={(checked) => setNotificationSettings(prev => ({ ...prev, bookingConfirmations: checked }))} />
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={() => handleSaveSection('notifications')} className="font-sans text-sm">
                      {settingsSaved['notifications'] ? <><FiCheckCircle className="w-4 h-4 mr-2" /> Saved</> : <><FiSave className="w-4 h-4 mr-2" /> Save</>}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </main>

        {/* ========== CALL DETAIL DIALOG ========== */}
        <Dialog open={showCallDetail} onOpenChange={setShowCallDetail}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg">Call Details</DialogTitle>
              <DialogDescription className="font-sans text-xs">
                {selectedCall?.date} at {selectedCall?.time}
              </DialogDescription>
            </DialogHeader>
            {selectedCall && (
              <div className="space-y-4">
                {/* Caller Info */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-muted rounded-lg p-3">
                    <p className="text-xs text-muted-foreground font-sans flex items-center gap-1"><FiUser className="w-3 h-3" /> Caller</p>
                    <p className="font-sans text-sm font-medium mt-0.5">{selectedCall.callerName}</p>
                  </div>
                  <div className="bg-muted rounded-lg p-3">
                    <p className="text-xs text-muted-foreground font-sans flex items-center gap-1"><FiPhone className="w-3 h-3" /> Phone</p>
                    <p className="font-sans text-sm font-medium mt-0.5">{selectedCall.callerPhone}</p>
                  </div>
                  <div className="bg-muted rounded-lg p-3">
                    <p className="text-xs text-muted-foreground font-sans flex items-center gap-1"><FiClock className="w-3 h-3" /> Duration</p>
                    <p className="font-sans text-sm font-medium mt-0.5">{selectedCall.duration || 'N/A'}</p>
                  </div>
                  <div className="bg-muted rounded-lg p-3">
                    <p className="text-xs text-muted-foreground font-sans flex items-center gap-1"><FiActivity className="w-3 h-3" /> Status</p>
                    <div className="mt-0.5">{getStatusBadge(selectedCall.status)}</div>
                  </div>
                </div>

                {/* Summary */}
                <div>
                  <p className="text-xs text-muted-foreground font-sans mb-1">Summary</p>
                  <p className="font-sans text-sm">{selectedCall.summary}</p>
                </div>

                {/* Reason */}
                {selectedCall.reason && selectedCall.reason !== 'Unknown' && (
                  <div>
                    <p className="text-xs text-muted-foreground font-sans mb-1">Reason</p>
                    <p className="font-sans text-sm">{selectedCall.reason}</p>
                  </div>
                )}

                {/* Appointment */}
                {selectedCall.appointmentDetails && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs text-blue-700 font-sans font-medium mb-2 flex items-center gap-1"><FiCalendar className="w-3 h-3" /> Appointment Booked</p>
                    <div className="grid grid-cols-2 gap-2 text-sm font-sans">
                      <div>
                        <span className="text-blue-600 text-xs">Date</span>
                        <p className="font-medium text-blue-900">{selectedCall.appointmentDetails.date}</p>
                      </div>
                      <div>
                        <span className="text-blue-600 text-xs">Time</span>
                        <p className="font-medium text-blue-900">{selectedCall.appointmentDetails.time}</p>
                      </div>
                      <div className="col-span-2">
                        <span className="text-blue-600 text-xs">Reason</span>
                        <p className="font-medium text-blue-900">{selectedCall.appointmentDetails.reason}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Transcript */}
                {Array.isArray(selectedCall.transcript) && selectedCall.transcript.length > 0 && (
                  <div>
                    <p className="text-xs text-muted-foreground font-sans mb-2">Transcript</p>
                    <ScrollArea className="h-48 rounded-md border border-border p-3">
                      <div className="space-y-2">
                        {selectedCall.transcript.map((turn, i) => (
                          <div key={i} className="font-sans text-sm">
                            <span className="text-xs text-muted-foreground">[{turn.timestamp}]</span>{' '}
                            <span className={cn("font-medium", turn.role === 'user' ? 'text-primary' : 'text-foreground')}>
                              {turn.role === 'user' ? 'Caller' : 'Receptionist'}:
                            </span>{' '}
                            <span className="text-muted-foreground">{turn.text}</span>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                {/* Actions */}
                {selectedCall.status !== 'booked' && selectedCall.callerName !== 'Unknown Caller' && (
                  <div className="flex justify-end">
                    <Button size="sm" onClick={() => { setShowCallDetail(false); handleBookFromCall(selectedCall) }}>
                      <FiCalendar className="w-4 h-4 mr-2" />
                      Book Appointment
                    </Button>
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* ========== BOOKING DIALOG ========== */}
        <Dialog open={showBookingDialog} onOpenChange={setShowBookingDialog}>
          <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="font-serif text-lg flex items-center gap-2">
                <FiCalendar className="w-5 h-5 text-primary" />
                Book Appointment
              </DialogTitle>
              <DialogDescription className="font-sans text-xs">Fill in the details and the booking agent will check calendar availability</DialogDescription>
            </DialogHeader>
            <AppointmentBookingPanel prefill={bookingPrefill} onClose={() => setShowBookingDialog(false)} />
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  )
}
