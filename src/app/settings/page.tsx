'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BrainCircuit,
  Mic,
  SlidersHorizontal,
  Check,
  Loader2,
  PlugZap,
  Volume2,
  Eye,
  EyeOff,
  Info,
  Save,
  FlaskConical,
} from 'lucide-react';
import { TopBar } from '@/components/TopBar';
import { Card, Input, Select, Label, Button, Badge, Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';

type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'freellmapi' | 'demo';
type VoiceId = 'elevenlabs' | 'kokoro' | 'espeak';

const LLM_PROVIDERS: Array<{ id: ProviderId; label: string; blurb: string; models: string[]; keyHint: string }> = [
  { id: 'openai', label: 'OpenAI', blurb: 'GPT-4o & friends', models: ['gpt-4o', 'gpt-4o-mini', 'gpt-5.2', 'gpt-5.2-mini'], keyHint: 'sk-…' },
  { id: 'anthropic', label: 'Anthropic Claude', blurb: 'Creative writing at its best', models: ['claude-sonnet-4-5', 'claude-opus-4-5', 'claude-haiku-4-5'], keyHint: 'sk-ant-…' },
  { id: 'gemini', label: 'Google Gemini', blurb: 'Fast + huge context', models: ['gemini-2.0-flash', 'gemini-2.5-pro', 'gemini-2.5-flash'], keyHint: 'AIza…' },
  { id: 'openrouter', label: 'OpenRouter', blurb: 'Any model, one key', models: ['openai/gpt-4o', 'anthropic/claude-sonnet-4.5', 'google/gemini-2.5-pro', 'meta-llama/llama-4-maverick'], keyHint: 'sk-or-…' },
  { id: 'freellmapi', label: 'FreeLLMAPI', blurb: '87 free providers · 1 router', models: ['auto', 'fusion'], keyHint: 'freellmapi-…' },
  { id: 'demo', label: 'Demo (Offline)', blurb: 'No key needed — deterministic', models: ['demo-offline'], keyHint: '' },
];

const VOICE_PROVIDERS: Array<{ id: VoiceId; label: string; blurb: string }> = [
  { id: 'elevenlabs', label: 'ElevenLabs', blurb: 'Studio-grade neural voices' },
  { id: 'kokoro', label: 'Kokoro (Local)', blurb: 'Open-source neural TTS, runs on your CPU' },
  { id: 'espeak', label: 'eSpeak NG', blurb: '100% offline, robotic but instant' },
];

const MOODS = ['auto', 'mysterious', 'energetic', 'cinematic', 'chill', 'epic'] as const;
const CAPTIONS = [
  { id: 'karaoke', label: 'Karaoke', hint: 'current word glows' },
  { id: 'pop', label: 'Pop', hint: 'word on an accent pill' },
  { id: 'minimal', label: 'Minimal', hint: 'clean lower-third' },
] as const;
const LENGTHS = [30, 45, 60] as const;

interface MaskedSettings {
  llm: { provider: ProviderId; apiKey: string; model: string; baseUrl: string; hasApiKey: boolean };
  voice: {
    provider: VoiceId;
    apiKey: string;
    voiceId: string;
    kokoroVoice: string;
    espeakVoice: string;
    espeakWpm: number;
    espeakPitch: number;
    hasApiKey: boolean;
  };
  defaults: { lengthSec: number; mood: string; captionStyle: 'karaoke' | 'pop' | 'minimal' };
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<MaskedSettings | null>(null);
  const [llmDraft, setLlmDraft] = useState({ provider: 'demo' as ProviderId, apiKey: '', model: 'gpt-4o', baseUrl: '' });
  const [voiceDraft, setVoiceDraft] = useState({ provider: 'espeak' as VoiceId, apiKey: '', voiceId: '', kokoroVoice: 'af_heart', espeakVoice: 'en-us', espeakWpm: 175, espeakPitch: 52 });
  const [defaults, setDefaults] = useState({ lengthSec: 45, mood: 'auto', captionStyle: 'karaoke' as 'karaoke' | 'pop' | 'minimal' });
  const [showKey, setShowKey] = useState(false);
  const [showVoiceKey, setShowVoiceKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingVoice, setTestingVoice] = useState(false);
  const [voiceResult, setVoiceResult] = useState<{ ok: boolean; message?: string } | null>(null);
  const [voices, setVoices] = useState<Array<{ id: string; label: string }>>([]);
  const [voicesLoading, setVoicesLoading] = useState(false);
  const [voicesError, setVoicesError] = useState<string | null>(null);
  const [remoteModels, setRemoteModels] = useState<string[] | null>(null);
  const [modelsBusy, setModelsBusy] = useState(false);
  const [modelsNote, setModelsNote] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => r.json())
      .then((d) => {
        const s: MaskedSettings = d.settings;
        setSettings(s);
        setLlmDraft({ provider: s.llm.provider, apiKey: '', model: s.llm.model, baseUrl: s.llm.baseUrl });
        setVoiceDraft({
          provider: s.voice.provider,
          apiKey: '',
          voiceId: s.voice.voiceId,
          kokoroVoice: s.voice.kokoroVoice,
          espeakVoice: s.voice.espeakVoice,
          espeakWpm: s.voice.espeakWpm,
          espeakPitch: s.voice.espeakPitch,
        });
        setDefaults(s.defaults);
      })
      .catch(() => {});
  }, []);

  const loadVoices = async (provider: VoiceId, apiKey?: string) => {
    setVoicesLoading(true);
    setVoicesError(null);
    try {
      const qs = new URLSearchParams({ provider });
      if (apiKey) qs.set('apiKey', apiKey);
      const res = await fetch(`/api/voices?${qs}`);
      const data = await res.json();
      if (!res.ok) setVoicesError(data.error ?? 'Could not load voices');
      setVoices(data.voices ?? []);
    } catch {
      setVoicesError('Could not load voices');
      setVoices([]);
    } finally {
      setVoicesLoading(false);
    }
  };

  useEffect(() => {
    if (!settings) return;
    loadVoices(voiceDraft.provider);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.voice.provider]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          llm: { ...llmDraft, apiKey: llmDraft.apiKey },
          voice: { ...voiceDraft, apiKey: voiceDraft.apiKey },
          defaults,
        }),
      });
      const data = await res.json();
      setSettings(data.settings);
      setLlmDraft((s) => ({ ...s, apiKey: '' }));
      setVoiceDraft((s) => ({ ...s, apiKey: '' }));
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 2200);
    } finally {
      setSaving(false);
    }
  };

  const fetchModels = async () => {
    setModelsBusy(true);
    setModelsNote(null);
    try {
      const res = await fetch('/api/llm/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llm: { ...llmDraft, apiKey: llmDraft.apiKey } }),
      });
      const data = await res.json();
      if (data.ok) {
        setRemoteModels(data.models ?? []);
        setModelsNote(`${(data.models ?? []).length} models reachable via your router`);
      } else {
        setRemoteModels(null);
        setModelsNote(data.message ?? 'Could not list models.');
      }
    } catch {
      setModelsNote('Could not reach the model list — is FreeLLMAPI running?');
    } finally {
      setModelsBusy(false);
    }
  };

  const testLlm = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ llm: { ...llmDraft, apiKey: llmDraft.apiKey } }),
      });
      setTestResult(await res.json());
    } finally {
      setTesting(false);
    }
  };

  const testVoice = async () => {
    setTestingVoice(true);
    setVoiceResult(null);
    try {
      const res = await fetch('/api/settings/test-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voice: { ...voiceDraft, apiKey: voiceDraft.apiKey } }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setVoiceResult({ ok: true });
        new Audio(data.url).play().catch(() => {});
      } else {
        setVoiceResult({ ok: false, message: data.message ?? 'Voice synthesis failed' });
      }
    } finally {
      setTestingVoice(false);
    }
  };

  if (!settings) {
    return (
      <div className="min-h-screen bg-void">
        <TopBar />
        <div className="flex h-[60vh] items-center justify-center"><Spinner className="h-7 w-7 text-white/30" /></div>
      </div>
    );
  }

  const llmProvider = LLM_PROVIDERS.find((p) => p.id === llmDraft.provider)!;

  return (
    <div className="min-h-screen bg-void bg-studio-grid bg-[size:44px_44px]">
      <TopBar />
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <Link href="/" className="mb-5 inline-flex items-center gap-2 text-[12px] font-semibold text-white/45 transition-colors hover:text-white">
          <ArrowLeft size={15} /> Back to studio
        </Link>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.26em] text-cyan-300/80">
              <SlidersHorizontal size={13} /> Control room
            </div>
            <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">Settings</h1>
            <p className="mt-2 max-w-lg text-[13px] leading-relaxed text-white/50">Keys are stored only on this server in <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300">data/settings.json</code> — never committed, never sent anywhere except the provider you choose.</p>
          </div>
          <Button onClick={save} disabled={saving} variant="cyan" size="lg" className="shadow-glowCyan">
            {saving ? <Spinner className="h-4 w-4" /> : savedAt ? <Check size={17} strokeWidth={3} /> : <Save size={17} />}
            {saving ? 'Saving…' : savedAt ? 'Saved' : 'Save changes'}
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* ============ LLM PROVIDER ============ */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/12 text-violet-300">
                <BrainCircuit size={21} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-white">LLM Provider</h2>
                <p className="text-[11px] font-medium text-white/40">Powers all eight agents</p>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
              {LLM_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { setLlmDraft((s) => ({ ...s, provider: p.id, model: p.models[0] })); setRemoteModels(null); setModelsNote(null); }}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-all',
                    llmDraft.provider === p.id
                      ? 'border-violet-400/60 bg-violet-500/15 ring-2 ring-violet-500/25'
                      : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20',
                  )}
                >
                  <div className="text-[12px] font-extrabold text-white/90">{p.label}</div>
                  <div className="mt-0.5 text-[9.5px] leading-tight text-white/40">{p.blurb}</div>
                </button>
              ))}
            </div>

            {llmDraft.provider !== 'demo' ? (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="llm-key">API key</Label>
                  <div className="relative mt-1.5">
                    <Input
                      id="llm-key"
                      type={showKey ? 'text' : 'password'}
                      value={llmDraft.apiKey}
                      onChange={(e) => setLlmDraft((s) => ({ ...s, apiKey: e.target.value }))}
                      placeholder={settings.llm.hasApiKey ? `Stored: ${settings.llm.apiKey} — leave blank to keep` : llmProvider.keyHint}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button onClick={() => setShowKey((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/35 hover:text-white/70" aria-label="Toggle key visibility">
                      {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="llm-model">Model</Label>
                    {llmDraft.provider === 'freellmapi' ? (
                      <>
                        <Input
                          id="llm-model"
                          value={llmDraft.model}
                          onChange={(e) => setLlmDraft((s) => ({ ...s, model: e.target.value }))}
                          list="freellmapi-models"
                          placeholder="auto"
                          className="mt-1.5 font-mono text-[12px]"
                          spellCheck={false}
                          autoComplete="off"
                        />
                        <datalist id="freellmapi-models">
                          {[...llmProvider.models, ...(remoteModels ?? [])].map((m) => (
                            <option key={m} value={m} />
                          ))}
                        </datalist>
                        <button
                          type="button"
                          onClick={fetchModels}
                          disabled={modelsBusy}
                          className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-cyan-300/80 transition-colors hover:text-cyan-200 disabled:opacity-40"
                        >
                          {modelsBusy ? <Spinner className="h-3 w-3" /> : null} Fetch live model list
                        </button>
                        {modelsNote ? <p className="mt-1 text-[9.5px] leading-snug text-white/35">{modelsNote}</p> : null}
                      </>
                    ) : (
                      <Select id="llm-model" value={llmDraft.model} onChange={(e) => setLlmDraft((s) => ({ ...s, model: e.target.value }))} className="mt-1.5">
                        {llmProvider.models.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                        {!llmProvider.models.includes(llmDraft.model) && <option value={llmDraft.model}>{llmDraft.model}</option>}
                      </Select>
                    )}
                  </div>
                  <div>
                    <Label htmlFor="llm-base">Base URL <span className="normal-case text-white/25">(optional)</span></Label>
                    <Input
                      id="llm-base"
                      value={llmDraft.baseUrl}
                      onChange={(e) => setLlmDraft((s) => ({ ...s, baseUrl: e.target.value }))}
                      placeholder={llmDraft.provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : llmDraft.provider === 'freellmapi' ? 'http://localhost:3001/v1' : 'https://api.openai.com/v1'}
                      className="mt-1.5 font-mono text-[12px]"
                      spellCheck={false}
                    />
                  </div>
                </div>
                <p className="flex items-start gap-1.5 text-[10px] leading-snug text-white/32">
                  <Info size={11} className="mt-0.5 shrink-0" />{' '}
                  {llmDraft.provider === 'freellmapi' ? (
                    <span>FreeLLMAPI aggregates 80+ free provider free tiers behind one local OpenAI-compatible endpoint. Run it (Docker/desktop from <span className="font-mono text-cyan-300/90">freellmapi.co</span>), paste the <span className="font-mono">freellmapi-…</span> unified key from its Keys page. <span className="font-mono">auto</span> lets the router pick the best model per request; <span className="font-mono">fusion</span> fans out to a panel. Blank Base URL targets <span className="font-mono">http://localhost:3001/v1</span>.</span>
                  ) : llmDraft.provider === 'openrouter' ? (
                    <span>OpenRouter routes any model — swap providers by changing only this block. Custom OpenAI-compatible endpoints (Ollama, vLLM, LiteLLM) work via Base URL.</span>
                  ) : (
                    <span>OpenAI-compatible gateways (Ollama, vLLM, LiteLLM) work via Base URL.</span>
                  )}
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-[11.5px] leading-relaxed text-amber-200/85">
                <FlaskConical size={16} className="mt-0.5 shrink-0" />
                Demo mode generates a complete Short with zero API calls using a deterministic offline pipeline. Perfect for trying the studio — connect a real provider for bespoke, title-specific storytelling.
              </div>
            )}

            <div className="mt-4 flex items-center gap-3 border-t border-white/[0.06] pt-4">
              <Button onClick={testLlm} disabled={testing} variant="outline" size="md">
                {testing ? <Spinner className="h-4 w-4" /> : <PlugZap size={16} />} Test connection
              </Button>
              {testResult && (
                <span className={cn('flex items-start gap-1.5 text-[11px] font-semibold leading-snug', testResult.ok ? 'text-emerald-300' : 'text-rose-300')}>
                  {testResult.ok ? <Check size={13} className="mt-0.5 shrink-0" /> : null}{testResult.message}
                </span>
              )}
            </div>
          </Card>

          {/* ============ VOICE ============ */}
          <Card className="p-6">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/12 text-cyan-300">
                <Mic size={21} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-white">Voice Director</h2>
                <p className="text-[11px] font-medium text-white/40">Neural narration, frame-timed</p>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2">
              {VOICE_PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setVoiceDraft((s) => ({ ...s, provider: p.id }));
                    loadVoices(p.id);
                  }}
                  className={cn(
                    'rounded-xl border p-3 text-left transition-all',
                    voiceDraft.provider === p.id
                      ? 'border-cyan-400/60 bg-cyan-500/12 ring-2 ring-cyan-500/25'
                      : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20',
                  )}
                >
                  <div className="text-[12px] font-extrabold text-white/90">{p.label}</div>
                  <div className="mt-0.5 text-[9px] leading-tight text-white/40">{p.blurb}</div>
                </button>
              ))}
            </div>

            {voiceDraft.provider === 'elevenlabs' && (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="el-key">ElevenLabs API key</Label>
                  <div className="relative mt-1.5">
                    <Input
                      id="el-key"
                      type={showVoiceKey ? 'text' : 'password'}
                      value={voiceDraft.apiKey}
                      onChange={(e) => setVoiceDraft((s) => ({ ...s, apiKey: e.target.value }))}
                      placeholder={settings.voice.hasApiKey ? `Stored: ${settings.voice.apiKey} — leave blank to keep` : 'sk_…'}
                      autoComplete="off"
                      spellCheck={false}
                    />
                    <button onClick={() => setShowVoiceKey((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/35 hover:text-white/70" aria-label="Toggle key visibility">
                      {showVoiceKey ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="el-voice">Voice</Label>
                    <button onClick={() => loadVoices('elevenlabs', voiceDraft.apiKey || undefined)} className="text-[10px] font-bold uppercase tracking-[0.16em] text-cyan-300/80 hover:text-cyan-200">
                      {voicesLoading ? 'Loading…' : 'Load my voices'}
                    </button>
                  </div>
                  <Select id="el-voice" value={voiceDraft.voiceId} onChange={(e) => setVoiceDraft((s) => ({ ...s, voiceId: e.target.value }))} className="mt-1.5">
                    {voices.length === 0 && <option value={voiceDraft.voiceId}>{voiceDraft.voiceId || 'Paste key & load voices'}</option>}
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>{v.label}</option>
                    ))}
                  </Select>
                  {voicesError && <p className="mt-1.5 text-[10.5px] text-rose-300/90">{voicesError}</p>}
                </div>
              </div>
            )}

            {voiceDraft.provider === 'kokoro' && (
              <div className="space-y-3">
                <div>
                  <Label htmlFor="kokoro-voice">Kokoro voice</Label>
                  <Select id="kokoro-voice" value={voiceDraft.kokoroVoice} onChange={(e) => setVoiceDraft((s) => ({ ...s, kokoroVoice: e.target.value }))} className="mt-1.5">
                    {(voices.length ? voices : [
                      { id: 'af_heart', label: 'Heart — US, warm female' },
                      { id: 'af_bella', label: 'Bella — US, bright female' },
                      { id: 'am_michael', label: 'Michael — US, steady male' },
                      { id: 'bm_george', label: 'George — British, rich male' },
                    ]).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                  </Select>
                </div>
                <p className="flex items-start gap-1.5 text-[10px] leading-snug text-white/32">
                  <Info size={11} className="mt-0.5 shrink-0" /> Kokoro runs locally via <code className="font-mono">kokoro-js</code>. One-time setup: <code className="font-mono">npm i kokoro-js</code> — the ~90MB ONNX model downloads on first synthesis.
                </p>
              </div>
            )}

            {voiceDraft.provider === 'espeak' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="es-voice">eSpeak voice</Label>
                    <Select id="es-voice" value={voiceDraft.espeakVoice} onChange={(e) => setVoiceDraft((s) => ({ ...s, espeakVoice: e.target.value }))} className="mt-1.5">
                      {(voices.length ? voices : [{ id: 'en-us', label: 'English — US' }]).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="es-wpm">Rate · {voiceDraft.espeakWpm} wpm</Label>
                    <input id="es-wpm" type="range" min={110} max={320} step={5} value={voiceDraft.espeakWpm} onChange={(e) => setVoiceDraft((s) => ({ ...s, espeakWpm: Number(e.target.value) }))} className="mt-3 w-full accent-cyan-400" />
                  </div>
                </div>
                <Label htmlFor="es-pitch">Pitch · {voiceDraft.espeakPitch}</Label>
                <input id="es-pitch" type="range" min={20} max={80} step={1} value={voiceDraft.espeakPitch} onChange={(e) => setVoiceDraft((s) => ({ ...s, espeakPitch: Number(e.target.value) }))} className="w-full accent-cyan-400" />
                <p className="flex items-start gap-1.5 text-[10px] leading-snug text-white/32">
                  <Info size={11} className="mt-0.5 shrink-0" /> Fully offline robotic narration via eSpeak NG. Ships with <code className="font-mono">scripts/espeak_tts.py</code> + <code className="font-mono">pip install espeakng-loader</code>. ElevenLabs or Kokoro sound far better — eSpeak guarantees a voice everywhere, always.
                </p>
              </div>
            )}

            <div className="mt-4 flex items-center gap-3 border-t border-white/[0.06] pt-4">
              <Button onClick={testVoice} disabled={testingVoice} variant="outline" size="md">
                {testingVoice ? <Spinner className="h-4 w-4" /> : <Volume2 size={16} />} Test voice
              </Button>
              {voiceResult && (
                <span className={cn('text-[11px] font-semibold leading-snug', voiceResult.ok ? 'text-emerald-300' : 'text-rose-300')}>
                  {voiceResult.ok ? 'Sample played — how it sounds.' : voiceResult.message}
                </span>
              )}
            </div>
          </Card>
        </div>

        {/* ============ DEFAULTS ============ */}
        <Card className="mt-6 p-6">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/25 bg-amber-500/10 text-amber-300">
              <SlidersHorizontal size={21} />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-white">Generation Defaults</h2>
              <p className="text-[11px] font-medium text-white/40">Applied to every new Short</p>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <div>
              <Label>Target length</Label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {LENGTHS.map((len) => (
                  <button
                    key={len}
                    onClick={() => setDefaults((d) => ({ ...d, lengthSec: len }))}
                    className={cn(
                      'h-14 rounded-xl border text-lg font-black transition-all',
                      defaults.lengthSec === len ? 'border-violet-400/60 bg-violet-500/15 text-white ring-2 ring-violet-500/25' : 'border-white/[0.08] bg-white/[0.03] text-white/55 hover:text-white',
                    )}
                  >
                    {len}<span className="text-xs">s</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Score mood</Label>
              <Select value={defaults.mood} onChange={(e) => setDefaults((d) => ({ ...d, mood: e.target.value }))} className="mt-1.5 capitalize">
                {MOODS.map((m) => <option key={m} value={m}>{m === 'auto' ? 'Auto — picked by the Creative Director' : m}</option>)}
              </Select>
              <p className="mt-2 text-[10px] leading-snug text-white/32">The Sound Designer composes a fully procedural stereo score in this mode — no audio files involved.</p>
            </div>
            <div>
              <Label>Caption style</Label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {CAPTIONS.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setDefaults((d) => ({ ...d, captionStyle: c.id }))}
                    className={cn(
                      'rounded-xl border px-2 py-3 text-center transition-all',
                      defaults.captionStyle === c.id ? 'border-violet-400/60 bg-violet-500/15 ring-2 ring-violet-500/25' : 'border-white/[0.08] bg-white/[0.03] hover:border-white/20',
                    )}
                  >
                    <div className="text-[12px] font-extrabold text-white/90">{c.label}</div>
                    <div className="mt-1 text-[8.5px] leading-tight text-white/38">{c.hint}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
