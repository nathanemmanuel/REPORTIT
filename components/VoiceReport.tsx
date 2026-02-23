
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { Mic, MicOff, Loader2, Volume2, Waveform } from 'lucide-react';

interface VoiceReportProps {
  onTranscribe: (text: string) => void;
}

const VoiceReport: React.FC<VoiceReportProps> = ({ onTranscribe }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [transcription, setTranscription] = useState('');
  const [error, setError] = useState<string | null>(null);
  
  const sessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const encode = (bytes: Uint8Array) => {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const createBlob = (data: Float32Array) => {
    const l = data.length;
    const int16 = new Int16Array(l);
    for (let i = 0; i < l; i++) {
      int16[i] = data[i] * 32768;
    }
    return {
      data: encode(new Uint8Array(int16.buffer)),
      mimeType: 'audio/pcm;rate=16000',
    };
  };

  const startSession = async () => {
    try {
      setError(null);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const inputCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      audioContextRef.current = inputCtx;

      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            
            scriptProcessor.onaudioprocess = (event) => {
              const inputData = event.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then((session) => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
            setIsRecording(true);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              const text = message.serverContent.inputTranscription.text;
              setTranscription(prev => prev + ' ' + text);
              onTranscribe(transcription + ' ' + text);
            }
          },
          onerror: (e) => {
            console.error('Live API Error:', e);
            setError('Connection failed. Please try again.');
            stopSession();
          },
          onclose: () => {
            setIsRecording(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          systemInstruction: 'You are helping a Nigerian citizen record a medical complaint. Transcribe their speech accurately. Only respond if they ask for help, otherwise just transcribe.'
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      console.error(err);
      setError('Could not access microphone.');
    }
  };

  const stopSession = () => {
    if (sessionRef.current) {
      sessionRef.current.close();
      sessionRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setIsRecording(false);
  };

  return (
    <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 mb-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-full ${isRecording ? 'bg-red-100 animate-pulse' : 'bg-emerald-100'}`}>
            {isRecording ? <Mic className="h-5 w-5 text-red-600" /> : <Mic className="h-5 w-5 text-emerald-600" />}
          </div>
          <div>
            <h4 className="text-sm font-bold text-emerald-900">Voice Dictation</h4>
            <p className="text-xs text-emerald-700">{isRecording ? 'Listening to your report...' : 'Talk to record your feedback.'}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={isRecording ? stopSession : startSession}
          className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
            isRecording 
            ? 'bg-red-600 text-white hover:bg-red-700' 
            : 'bg-emerald-600 text-white hover:bg-emerald-700'
          }`}
        >
          {isRecording ? 'Stop & Save' : 'Start Voice Reporting'}
        </button>
      </div>

      {transcription && (
        <div className="bg-white p-3 rounded-lg border text-sm text-gray-700 italic max-h-24 overflow-y-auto animate-scale-up">
          "{transcription.trim()}"
        </div>
      )}
      
      {error && <p className="text-xs text-red-500 mt-2 font-medium">{error}</p>}
    </div>
  );
};

export default VoiceReport;
