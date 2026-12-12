let audioContext: AudioContext | null = null;

type AudioContextConstructor = typeof AudioContext;

function getAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const candidate =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: AudioContextConstructor })
      .webkitAudioContext;
  return candidate ?? null;
}

export function primeAudio(): void {
  if (audioContext) {
    if (audioContext.state === 'suspended') {
      void audioContext.resume();
    }
    return;
  }

  const Constructor = getAudioContextConstructor();
  if (!Constructor) return;

  try {
    audioContext = new Constructor();
  } catch {
    audioContext = null;
  }
}

export function playChime(): void {
  if (!audioContext) primeAudio();
  if (!audioContext) return;

  if (audioContext.state === 'suspended') {
    void audioContext.resume();
  }

  const now = audioContext.currentTime;
  const notes = [
    { frequency: 880, delay: 0 },
    { frequency: 1174.66, delay: 0.18 },
  ];

  for (const note of notes) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = note.frequency;
    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(0.12, now + note.delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + 0.7);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(now + note.delay);
    oscillator.stop(now + note.delay + 0.75);
  }
}
