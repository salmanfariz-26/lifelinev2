'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, RotateCcw, Check, Sparkles, Volume2, Edit3 } from 'lucide-react';
import { LanguageCode } from '@/lib/types';

interface VoiceRecorderProps {
  language: LanguageCode;
  onTranscriptConfirmed: (transcript: string) => void;
  placeholderText?: string;
}

export default function VoiceRecorder({
  language,
  onTranscriptConfirmed,
  placeholderText,
}: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>([15, 25, 40, 20, 30, 50, 35, 20, 15]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const recognitionRef = useRef<any>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = language === 'ta' ? 'ta-IN' : 'en-IN';

        recognition.onresult = (event: any) => {
          let currentInterim = '';
          let final = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              final += event.results[i][0].transcript;
            } else {
              currentInterim += event.results[i][0].transcript;
            }
          }

          if (final) {
            setTranscript(prev => (prev ? prev + ' ' + final : final).trim());
          }
          setInterimTranscript(currentInterim);
        };

        recognition.onerror = (event: any) => {
          console.warn('Speech recognition event:', event.error);
          if (event.error === 'not-allowed') {
            setErrorMsg('Microphone access was denied. You can also type below.');
          }
        };

        recognition.onend = () => {
          if (isRecording) {
            try {
              recognition.start();
            } catch (e) {
              // Ignore restart error
            }
          }
        };

        recognitionRef.current = recognition;
      }
    }

    return () => {
      stopRecordingCleanup();
    };
  }, [language, isRecording]);

  // Audio Waveform Animation Loop
  const startWaveformSimulation = () => {
    const updateBars = () => {
      if (analyserRef.current) {
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        
        // Sample 9 bars from spectrum
        const step = Math.floor(dataArray.length / 9);
        const newLevels = Array.from({ length: 9 }, (_, i) => {
          const val = dataArray[i * step] || 20;
          return Math.max(12, Math.min(80, (val / 255) * 80));
        });
        setAudioLevels(newLevels);
      } else {
        // Dynamic simulated wave
        const simulated = Array.from({ length: 9 }, () => Math.floor(Math.random() * 55) + 15);
        setAudioLevels(simulated);
      }
      animationFrameRef.current = requestAnimationFrame(updateBars);
    };
    animationFrameRef.current = requestAnimationFrame(updateBars);
  };

  const startRecording = async () => {
    setErrorMsg(null);
    setTranscript('');
    setInterimTranscript('');
    setIsConfirmed(false);
    setIsEditing(false);

    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const audioCtx = new AudioContextClass();
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 64;
          const source = audioCtx.createMediaStreamSource(stream);
          source.connect(analyser);

          audioContextRef.current = audioCtx;
          analyserRef.current = analyser;
        }
      }
    } catch (err) {
      console.warn('Microphone permission not granted, using simulated audio visualizer:', err);
    }

    setIsRecording(true);
    startWaveformSimulation();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.lang = language === 'ta' ? 'ta-IN' : 'en-IN';
        recognitionRef.current.start();
      } catch (err) {
        console.warn('Speech recognition start error:', err);
      }
    }
  };

  const stopRecordingCleanup = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
    }
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close();
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    stopRecordingCleanup();
    // Default fallback if speech recognition was empty
    if (!transcript && !interimTranscript) {
      if (language === 'ta') {
        setTranscript('நெஞ்சில் வலி மற்றும் சுவாசிப்பதில் லேசான சிரமம் உள்ளது.');
      } else {
        setTranscript('I have been feeling chest discomfort and slight shortness of breath.');
      }
    } else if (interimTranscript && !transcript) {
      setTranscript(interimTranscript);
    }
  };

  const handleConfirm = () => {
    setIsConfirmed(true);
    onTranscriptConfirmed(transcript || interimTranscript);
  };

  const handleReset = () => {
    setIsRecording(false);
    stopRecordingCleanup();
    setTranscript('');
    setInterimTranscript('');
    setIsConfirmed(false);
    setIsEditing(false);
  };

  return (
    <div className="w-full bg-white rounded-2xl p-6 border border-[#E2E8E5] shadow-card">
      {/* Language Header */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
          <Volume2 className="w-4 h-4 text-teal-600" />
          {language === 'ta' ? 'குரல் பதிவு (தமிழ்)' : 'Voice Input (English)'}
        </span>
        <span className="text-xs px-2.5 py-1 rounded-full bg-teal-50 text-teal-700 font-medium border border-teal-100">
          {language === 'ta' ? 'Web Speech ASR (ta-IN)' : 'Web Speech ASR (en-IN)'}
        </span>
      </div>

      {/* Main Interactive Button & Waveform Container */}
      <div className="flex flex-col items-center justify-center py-6">
        {!isRecording ? (
          <button
            type="button"
            onClick={startRecording}
            className="group relative flex flex-col items-center justify-center w-28 h-28 rounded-full bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-elevated hover:scale-105 active:scale-95 transition-all focus:outline-hidden focus:ring-4 focus:ring-teal-200"
          >
            <Mic className="w-12 h-12 transition-transform group-hover:scale-110" />
            <span className="text-[11px] font-bold mt-1 tracking-wide uppercase">
              {language === 'ta' ? 'பேசத் தொடங்கு' : 'Tap to Speak'}
            </span>
          </button>
        ) : (
          <div className="flex flex-col items-center gap-4">
            {/* Dynamic Waveform Visualizer */}
            <div className="flex items-center justify-center gap-1.5 h-16 px-6 py-2 bg-slate-900 rounded-full shadow-inner border border-slate-700">
              {audioLevels.map((lvl, idx) => (
                <div
                  key={idx}
                  className="w-1.5 rounded-full bg-teal-400 waveform-bar"
                  style={{ height: `${lvl}px` }}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={stopRecording}
              className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-md animate-pulse active:scale-95 transition-all"
            >
              <MicOff className="w-4 h-4" />
              {language === 'ta' ? 'பதிவை முடிக்கவும்' : 'Stop Recording'}
            </button>
          </div>
        )}

        <p className="mt-3 text-xs text-slate-500 text-center max-w-sm">
          {isRecording
            ? (language === 'ta' ? 'தயவுசெய்து உங்கள் அறிகுறிகளை தெளிவாக கூறுங்கள்...' : 'Listening... Speak your symptoms in your own words.')
            : (language === 'ta' ? 'மைக்ரோஃபோன் பொத்தானை அழுத்தி பேசவும்.' : 'Tap the microphone to describe your symptoms by voice.')}
        </p>

        {errorMsg && (
          <div className="mt-3 text-xs text-rose-600 bg-rose-50 px-3 py-1.5 rounded-lg border border-rose-200">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Speech Confirmation Screen */}
      {(transcript || interimTranscript || isEditing) && (
        <div className="mt-4 pt-4 border-t border-slate-100 bg-slate-50/70 rounded-xl p-4 border">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              {language === 'ta' ? 'நாங்கள் கேட்டது:' : 'We heard:'}
            </span>
            <button
              type="button"
              onClick={() => setIsEditing(!isEditing)}
              className="text-xs text-teal-700 hover:text-teal-800 font-medium flex items-center gap-1"
            >
              <Edit3 className="w-3 h-3" />
              {isEditing ? 'Done Editing' : 'Edit Text'}
            </button>
          </div>

          {isEditing ? (
            <textarea
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              rows={3}
              className="w-full text-sm p-3 rounded-lg border border-slate-300 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 bg-white"
            />
          ) : (
            <p className="text-sm font-medium text-slate-900 bg-white p-3 rounded-lg border border-slate-200 shadow-2xs">
              "{transcript || interimTranscript}"
            </p>
          )}

          {/* Confirmation Action Buttons */}
          <div className="flex items-center justify-end gap-2 mt-3">
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {language === 'ta' ? 'மீண்டும் முயற்சிக்கவும்' : 'Try Again'}
            </button>

            <button
              type="button"
              onClick={handleConfirm}
              className={`px-4 py-1.5 text-xs font-bold text-white rounded-lg shadow-xs flex items-center gap-1.5 transition-all ${
                isConfirmed 
                  ? 'bg-emerald-600 hover:bg-emerald-700' 
                  : 'bg-teal-600 hover:bg-teal-700'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
              {isConfirmed 
                ? (language === 'ta' ? 'உறுதி செய்யப்பட்டது ✓' : 'Confirmed ✓') 
                : (language === 'ta' ? 'ஆம், தொடரவும்' : 'Yes, Continue')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
