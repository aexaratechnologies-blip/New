export const FILM_DURATION_SECONDS = 360;

export type SpeakerRole =
  | 'narrator'
  | 'arjun'
  | 'arjun_whisper'
  | 'arjun_scream'
  | 'arjun_phone'
  | 'girl_whisper'
  | 'sister_phone'
  | 'girl_sad'
  | 'manager'
  | 'manager_whisper';

export interface SceneSegment {
  id: string;
  number: number;
  title: string;
  hindiTitle: string;
  start: number;
  end: number;
  summary: string;
}

export interface DialogueCue {
  id: string;
  sceneNumber: number;
  speaker: SpeakerRole;
  speakerLabel: string;
  start: number;
  end: number;
  hindiText: string;
  englishMeaning: string;
  redHighlights: string[];
  voiceStyle: string;
  voiceName: 'Charon' | 'Puck' | 'Kore' | 'Fenrir';
  audioFilter: 'normal' | 'phone' | 'ghost_whisper' | 'echo_reverb';
}

export interface SilenceWindow {
  id: string;
  start: number;
  end: number;
  precedesScareId: string;
}

export interface JumpScareCue {
  id: string;
  sceneNumber: number;
  start: number;
  end: number;
  variant:
    | 'corridor_lunge'
    | 'shoulder_grab'
    | 'elevator_slam'
    | 'final_phone_lunge';
  intensity: number;
}

export interface SoundEventCue {
  id: string;
  time: number;
  duration: number;
  type:
    | 'phone_ring'
    | 'scream_recording'
    | 'thunder'
    | 'door_creak'
    | 'lights_out'
    | 'child_laughter'
    | 'tv_static_on'
    | 'heartbeat_rise'
    | 'fire_whoosh'
    | 'handprints_slap'
    | 'elevator_crash'
    | 'final_ring';
}

export const SCENES: SceneSegment[] = [
  {
    id: 'scene-1',
    number: 1,
    title: 'The Mysterious Call',
    hindiTitle: 'रहस्यमयी कॉल',
    start: 0,
    end: 50,
    summary: 'At 2:17 AM, Arjun receives a voice recording from his sister who vanished seven years ago.',
  },
  {
    id: 'scene-2',
    number: 2,
    title: 'The Abandoned Hotel',
    hindiTitle: 'वीरान होटल',
    start: 50,
    end: 100,
    summary: 'Through heavy rain, Arjun reaches the derelict Royal Crown Hotel and receives a chilling warning.',
  },
  {
    id: 'scene-3',
    number: 3,
    title: 'The Corridor',
    hindiTitle: 'अँधेरा गलियारा',
    start: 100,
    end: 155,
    summary: 'The hallway lights die one by one as a pale figure in a white nightdress stalks him toward Room 309.',
  },
  {
    id: 'scene-4',
    number: 4,
    title: 'The Room That Remembers',
    hindiTitle: 'वह कमरा जो सब याद रखता है',
    start: 155,
    end: 215,
    summary: 'Inside Room 309, walls of surveillance photos and a self-igniting television reveal someone standing behind him.',
  },
  {
    id: 'scene-5',
    number: 5,
    title: 'The Terrifying Truth',
    hindiTitle: 'भयानक सच्चाई',
    start: 215,
    end: 285,
    summary: 'A seven-year-old newspaper, CCTV fire footage, and the cracked mirror shatter Arjun’s reality.',
  },
  {
    id: 'scene-6',
    number: 6,
    title: 'The Final Nightmare',
    hindiTitle: 'आखिरी दुस्वप्न',
    start: 285,
    end: 335,
    summary: 'Black handprints engulf the walls, every corridor door turns to 309, and the elevator doors slam shut.',
  },
  {
    id: 'scene-7',
    number: 7,
    title: 'The Final Twist',
    hindiTitle: 'आखिरी मोड़',
    start: 335,
    end: 360,
    summary: 'Morning arrives. Police find an old phone in Room 309—and the last recording begins again.',
  },
];

export const DIALOGUE_CUES: DialogueCue[] = [
  {
    id: 'cue_01_whisper_intro',
    sceneNumber: 1,
    speaker: 'girl_whisper',
    speakerLabel: 'The Girl',
    start: 1.4,
    end: 7.4,
    hindiText: 'अर्जुन... तुम मुझे लेने क्यों नहीं आए?',
    englishMeaning: 'Arjun... why did you not come to get me?',
    redHighlights: ['लेने क्यों नहीं आए'],
    voiceStyle: 'Eerie, breathy, trembling young Indian woman whispering softly in Hindi with chilling sorrow and dread',
    voiceName: 'Kore',
    audioFilter: 'ghost_whisper',
  },
  {
    id: 'cue_02_sister_voicemail',
    sceneNumber: 1,
    speaker: 'sister_phone',
    speakerLabel: 'Sister (Recording)',
    start: 16.0,
    end: 32.0,
    hindiText: 'भैया... मैं होटल में हूँ... कमरा नंबर 309... जल्दी आओ... वो मेरे पीछे है!',
    englishMeaning: 'Brother... I am in the hotel... Room 309... come quickly... it is behind me!',
    redHighlights: ['कमरा नंबर 309', 'मेरे पीछे है'],
    voiceStyle: 'Terrified young Indian woman speaking urgently in Hindi, breathless panic, voice cracking with fear',
    voiceName: 'Kore',
    audioFilter: 'phone',
  },
  {
    id: 'cue_03_narrator_intro',
    sceneNumber: 1,
    speaker: 'narrator',
    speakerLabel: 'Narrator',
    start: 37.2,
    end: 49.4,
    hindiText: 'सात साल पहले अर्जुन की बहन रहस्यमयी तरीके से गायब हो गई थी। पुलिस ने उसे मृत मान लिया था। लेकिन आज रात... उसका फोन आया था।',
    englishMeaning: 'Seven years ago, Arjun’s sister mysteriously disappeared. Police presumed her dead. But tonight... her call came.',
    redHighlights: ['गायब', 'मृत', 'उसका फोन आया था'],
    voiceStyle: 'Deep, gravelly, cinematic Indian male documentary horror narrator speaking slow measured Hindi with ominous gravitas',
    voiceName: 'Charon',
    audioFilter: 'normal',
  },
  {
    id: 'cue_04_arjun_room309',
    sceneNumber: 2,
    speaker: 'arjun',
    speakerLabel: 'Arjun',
    start: 74.0,
    end: 78.6,
    hindiText: 'मुझे कमरा नंबर 309 में जाना है।',
    englishMeaning: 'I need to go to Room number 309.',
    redHighlights: ['कमरा नंबर 309'],
    voiceStyle: 'Intense, anxious 26-year-old Indian man speaking determined yet shaken Hindi',
    voiceName: 'Puck',
    audioFilter: 'normal',
  },
  {
    id: 'cue_05_manager_no_room',
    sceneNumber: 2,
    speaker: 'manager',
    speakerLabel: 'Hotel Manager',
    start: 80.2,
    end: 85.8,
    hindiText: 'साहब... इस होटल में कमरा 309 है ही नहीं।',
    englishMeaning: 'Sir... there is no Room 309 in this hotel.',
    redHighlights: ['है ही नहीं'],
    voiceStyle: 'Creepy elderly Indian man speaking slow raspy Hindi with an unsettling cold smile in his voice',
    voiceName: 'Fenrir',
    audioFilter: 'normal',
  },
  {
    id: 'cue_06_arjun_call_here',
    sceneNumber: 2,
    speaker: 'arjun',
    speakerLabel: 'Arjun',
    start: 86.8,
    end: 90.8,
    hindiText: 'लेकिन मुझे इसी होटल से फोन आया है!',
    englishMeaning: 'But I received a call from this very hotel!',
    redHighlights: ['इसी होटल से'],
    voiceStyle: 'Urgent, desperate 26-year-old Indian man raising his voice in Hindi with trembling disbelief',
    voiceName: 'Puck',
    audioFilter: 'normal',
  },
  {
    id: 'cue_07_manager_warning',
    sceneNumber: 2,
    speaker: 'manager_whisper',
    speakerLabel: 'Hotel Manager',
    start: 92.0,
    end: 99.4,
    hindiText: 'अगर अंदर से कोई आपका नाम लेकर बुलाए... तो जवाब मत देना।',
    englishMeaning: 'If someone calls out your name from inside... do not answer.',
    redHighlights: ['जवाब मत देना'],
    voiceStyle: 'Sinister elderly Indian man whispering menacingly close to the ear in Hindi, slow chilling warning',
    voiceName: 'Fenrir',
    audioFilter: 'ghost_whisper',
  },
  {
    id: 'cue_08_arjun_impossible',
    sceneNumber: 4,
    speaker: 'arjun_whisper',
    speakerLabel: 'Arjun',
    start: 170.5,
    end: 175.5,
    hindiText: 'ये... ये सब कैसे संभव है?',
    englishMeaning: 'How... how is all of this possible?',
    redHighlights: ['कैसे संभव है'],
    voiceStyle: 'Stunned, trembling young Indian man whispering in Hindi in sheer shock and dread',
    voiceName: 'Puck',
    audioFilter: 'normal',
  },
  {
    id: 'cue_09_girl_dont_look_back',
    sceneNumber: 4,
    speaker: 'girl_whisper',
    speakerLabel: 'The Girl',
    start: 208.0,
    end: 211.8,
    hindiText: 'पीछे मत देखना...',
    englishMeaning: 'Do not look behind you...',
    redHighlights: ['पीछे मत देखना'],
    voiceStyle: 'Terrifying icy ghostly female whisper directly behind the ear in Hindi, slow sinister cadence',
    voiceName: 'Kore',
    audioFilter: 'ghost_whisper',
  },
  {
    id: 'cue_10_girl_remember',
    sceneNumber: 5,
    speaker: 'girl_sad',
    speakerLabel: 'The Girl',
    start: 259.0,
    end: 264.6,
    hindiText: 'भैया... अब तुम्हें याद आया?',
    englishMeaning: 'Brother... do you remember now?',
    redHighlights: ['याद आया'],
    voiceStyle: 'Haunting sorrowful ghostly young Indian woman speaking softly in Hindi with hollow echo and heartbreak',
    voiceName: 'Kore',
    audioFilter: 'echo_reverb',
  },
  {
    id: 'cue_11_girl_left_alone',
    sceneNumber: 5,
    speaker: 'girl_sad',
    speakerLabel: 'The Girl',
    start: 269.0,
    end: 279.5,
    hindiText: 'तुम मुझे बचाने वापस आए थे... लेकिन उस रात तुमने मुझे अकेला छोड़ दिया था।',
    englishMeaning: 'You came back to save me... but that night you left me all alone.',
    redHighlights: ['अकेला छोड़ दिया था'],
    voiceStyle: 'Heartbroken yet terrifyingly accusatory ghostly young Indian woman speaking slow emotional Hindi with trembling grief',
    voiceName: 'Kore',
    audioFilter: 'echo_reverb',
  },
  {
    id: 'cue_12_arjun_what_want',
    sceneNumber: 6,
    speaker: 'arjun_scream',
    speakerLabel: 'Arjun',
    start: 292.5,
    end: 296.5,
    hindiText: 'तुम मुझसे क्या चाहती हो?',
    englishMeaning: 'What do you want from me?',
    redHighlights: ['क्या चाहती हो'],
    voiceStyle: 'Panicked terrified Indian man screaming desperately in Hindi with raw fear',
    voiceName: 'Puck',
    audioFilter: 'echo_reverb',
  },
  {
    id: 'cue_13_girl_come_with_me',
    sceneNumber: 6,
    speaker: 'girl_whisper',
    speakerLabel: 'The Girl',
    start: 297.2,
    end: 301.2,
    hindiText: 'बस... मेरे साथ चलो।',
    englishMeaning: 'Just... come with me.',
    redHighlights: ['मेरे साथ चलो'],
    voiceStyle: 'Hypnotic eerie spectral female whisper in Hindi, calm and terrifyingly inevitable',
    voiceName: 'Kore',
    audioFilter: 'ghost_whisper',
  },
  {
    id: 'cue_14_manager_no_escape',
    sceneNumber: 6,
    speaker: 'manager',
    speakerLabel: 'Hotel Manager',
    start: 322.0,
    end: 328.8,
    hindiText: 'मैंने कहा था ना साहब... यहाँ से कोई बाहर नहीं जाता।',
    englishMeaning: 'Didn’t I tell you, sir... nobody ever leaves this place.',
    redHighlights: ['कोई बाहर नहीं जाता'],
    voiceStyle: 'Darkly amused elderly Indian man speaking slow sinister Hindi inside a cramped metal elevator',
    voiceName: 'Fenrir',
    audioFilter: 'echo_reverb',
  },
  {
    id: 'cue_15_arjun_trapped_phone',
    sceneNumber: 7,
    speaker: 'arjun_phone',
    speakerLabel: 'Arjun (Phone)',
    start: 344.8,
    end: 349.5,
    hindiText: 'हेल्प मी... मैं कमरा 309 में फँसा हूँ...',
    englishMeaning: 'Help me... I am trapped in Room 309...',
    redHighlights: ['कमरा 309 में फँसा हूँ'],
    voiceStyle: 'Desperate terrified young Indian man whispering frantically through a crackling phone line in Hindi',
    voiceName: 'Puck',
    audioFilter: 'phone',
  },
  {
    id: 'cue_16_final_whisper',
    sceneNumber: 7,
    speaker: 'girl_whisper',
    speakerLabel: 'The Girl',
    start: 356.1,
    end: 358.8,
    hindiText: 'अगली बार... तुम्हारी बारी है।',
    englishMeaning: 'Next time... it is your turn.',
    redHighlights: ['तुम्हारी बारी है'],
    voiceStyle: 'Razor-cold terrifying ghostly female whisper right against the microphone in Hindi',
    voiceName: 'Kore',
    audioFilter: 'ghost_whisper',
  },
];

export const SILENCE_WINDOWS: SilenceWindow[] = [
  { id: 'silence_1', start: 133.0, end: 136.0, precedesScareId: 'scare_1_corridor' },
  { id: 'silence_2', start: 206.0, end: 208.0, precedesScareId: 'scare_2_shoulder' },
  { id: 'silence_3', start: 329.0, end: 330.5, precedesScareId: 'scare_3_elevator' },
  { id: 'silence_4', start: 353.2, end: 354.3, precedesScareId: 'scare_4_final' },
];

export const JUMP_SCARES: JumpScareCue[] = [
  {
    id: 'scare_1_corridor',
    sceneNumber: 3,
    start: 136.0,
    end: 140.5,
    variant: 'corridor_lunge',
    intensity: 0.95,
  },
  {
    id: 'scare_2_shoulder',
    sceneNumber: 4,
    start: 212.0,
    end: 214.8,
    variant: 'shoulder_grab',
    intensity: 0.9,
  },
  {
    id: 'scare_3_elevator',
    sceneNumber: 6,
    start: 330.5,
    end: 334.6,
    variant: 'elevator_slam',
    intensity: 0.92,
  },
  {
    id: 'scare_4_final',
    sceneNumber: 7,
    start: 354.3,
    end: 356.0,
    variant: 'final_phone_lunge',
    intensity: 1.0,
  },
];

export const SOUND_EVENTS: SoundEventCue[] = [
  { id: 'sfx_ring_1', time: 8.2, duration: 5.5, type: 'phone_ring' },
  { id: 'sfx_scream_1', time: 32.2, duration: 3.4, type: 'scream_recording' },
  { id: 'sfx_thunder_1', time: 62.5, duration: 4.0, type: 'thunder' },
  { id: 'sfx_lights_out', time: 114.5, duration: 3.5, type: 'lights_out' },
  { id: 'sfx_child_laugh', time: 118.2, duration: 4.2, type: 'child_laughter' },
  { id: 'sfx_door_creak', time: 155.5, duration: 4.5, type: 'door_creak' },
  { id: 'sfx_tv_on', time: 176.0, duration: 5.0, type: 'tv_static_on' },
  { id: 'sfx_heartbeat', time: 190.0, duration: 15.5, type: 'heartbeat_rise' },
  { id: 'sfx_fire_flashback', time: 274.0, duration: 10.5, type: 'fire_whoosh' },
  { id: 'sfx_handprints', time: 286.0, duration: 12.0, type: 'handprints_slap' },
  { id: 'sfx_elevator_crash', time: 330.5, duration: 4.0, type: 'elevator_crash' },
  { id: 'sfx_ring_police', time: 342.0, duration: 2.6, type: 'phone_ring' },
  { id: 'sfx_final_ring', time: 358.2, duration: 1.8, type: 'final_ring' },
];

export function clampFilmTime(seconds: number): number {
  if (!Number.isFinite(seconds)) return 0;
  return Math.max(0, Math.min(FILM_DURATION_SECONDS, seconds));
}

export function formatTimecode(seconds: number): string {
  const clamped = Math.floor(clampFilmTime(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getActiveScene(time: number): SceneSegment {
  const t = clampFilmTime(time);
  for (let i = SCENES.length - 1; i >= 0; i--) {
    if (t >= SCENES[i].start) {
      return SCENES[i];
    }
  }
  return SCENES[0];
}

export function getActiveDialogue(time: number): DialogueCue | null {
  const t = clampFilmTime(time);
  return DIALOGUE_CUES.find((cue) => t >= cue.start && t <= cue.end) ?? null;
}

export function getActiveJumpScare(time: number): JumpScareCue | null {
  const t = clampFilmTime(time);
  return JUMP_SCARES.find((scare) => t >= scare.start && t <= scare.end) ?? null;
}

export function isInDeadSilence(time: number): boolean {
  const t = clampFilmTime(time);
  return SILENCE_WINDOWS.some((win) => t >= win.start && t < win.end);
}

export interface SubtitleToken {
  text: string;
  highlighted: boolean;
}

export function splitSubtitleTokens(
  text: string,
  highlights: string[]
): SubtitleToken[] {
  if (!highlights.length) {
    return [{ text, highlighted: false }];
  }
  const escaped = highlights
    .filter((h) => h.length > 0)
    .map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!escaped.length) {
    return [{ text, highlighted: false }];
  }
  const regex = new RegExp(`(${escaped.join('|')})`, 'g');
  const parts = text.split(regex).filter((p) => p.length > 0);
  return parts.map((part) => ({
    text: part,
    highlighted: highlights.includes(part),
  }));
}

export function computeSceneProgress(time: number, scene: SceneSegment): number {
  const duration = Math.max(0.001, scene.end - scene.start);
  return Math.max(0, Math.min(1, (time - scene.start) / duration));
}
