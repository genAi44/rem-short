import type { SceneKind, SfxKind, TransitionKind } from '@/lib/constants';

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export type LLMProviderId = 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'freellmapi' | 'demo';

export interface LLMConfig {
  provider: LLMProviderId;
  apiKey: string;
  model: string;
  baseUrl: string; // used by openai-compatible providers (openrouter / ollama / vllm …)
}

export type VoiceProviderId = 'elevenlabs' | 'kokoro' | 'espeak';

export interface VoiceConfig {
  provider: VoiceProviderId;
  apiKey: string; // ElevenLabs only
  voiceId: string; // ElevenLabs voice id
  kokoroVoice: string;
  espeakVoice: string;
  espeakWpm: number;
  espeakPitch: number;
}

export type CaptionStyle = 'karaoke' | 'pop' | 'minimal';

export interface AppSettings {
  llm: LLMConfig;
  voice: VoiceConfig;
  defaults: {
    lengthSec: number;
    mood: string; // auto | mysterious | energetic | cinematic | chill | epic
    captionStyle: CaptionStyle;
  };
}

/* ------------------------------------------------------------------ */
/* Creative direction (agent 1)                                        */
/* ------------------------------------------------------------------ */

export interface CreativeDirection {
  angle: string;
  tone: string;
  audience: string;
  hookStrategy: string;
  mood: 'mysterious' | 'energetic' | 'cinematic' | 'chill' | 'epic';
  palette: { bg: [string, string]; accent: string; accent2: string; text: string };
  keyPoints: string[];
  titlePunch: string;
}

/* ------------------------------------------------------------------ */
/* Scenes                                                              */
/* ------------------------------------------------------------------ */

export interface SceneSpec {
  id: string;
  index: number;
  kind: SceneKind;
  intent: 'hook' | 'context' | 'explain' | 'evidence' | 'compare' | 'summary' | 'cta';
  /** Short on-screen headline (rendered on canvas). */
  headline: string;
  narration: string;
  keywords: string[];
  durationInFrames: number;
  colors: { bg: [string, string]; accent: string; accent2: string; text: string };
  transition: TransitionKind;
  sfx: SfxKind;
  /** Kind-specific procedural visual parameters (validated & defaulted). */
  params: Record<string, unknown>;
  /** The code the Scene Code-Generator agent wrote for this scene (shown in UI). */
  codegen: { model: string; rationale: string; visualCode: string };
}

/* ------------------------------------------------------------------ */
/* Audio                                                               */
/* ------------------------------------------------------------------ */

export interface ProjectAudio {
  /** File name inside assets/ */
  musicFile: string | null;
  /** Per-scene voice file (index-aligned with scenes) */
  voiceFiles: (string | null)[];
  /** File names of generated sfx, reused across scenes */
  sfxFiles: Partial<Record<string, string>>;
  /** Measured per-scene voice duration in seconds */
  voiceDurations: (number | null)[];
}

/* ------------------------------------------------------------------ */
/* Project                                                             */
/* ------------------------------------------------------------------ */

export type ProjectStatus = 'queued' | 'running' | 'ready' | 'failed';

export interface AgentEvent {
  id: string;
  ts: number;
  agent: string;
  step: string;
  status: 'running' | 'done' | 'error' | 'info';
  message: string;
}

export interface RenderState {
  status: 'idle' | 'rendering' | 'done' | 'failed';
  progress: number; // 0-100
  file: string | null;
  error: string | null;
}

export interface Project {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  status: ProjectStatus;
  fps: number;
  width: number;
  height: number;
  lengthSec: number;
  mood: string;
  captionStyle: CaptionStyle;
  creative: CreativeDirection | null;
  scenes: SceneSpec[];
  audio: ProjectAudio;
  render: RenderState;
  events: AgentEvent[];
  warnings: string[];
  error: string | null;
  /** Increments on every regeneration — used as React key to remount players. */
  revision: number;
}

export interface ProjectSummary {
  id: string;
  title: string;
  status: ProjectStatus;
  createdAt: number;
  updatedAt: number;
  sceneCount: number;
  durationSec: number;
  renderStatus: RenderState['status'];
  accent: string;
  headlineWords: string[];
}
