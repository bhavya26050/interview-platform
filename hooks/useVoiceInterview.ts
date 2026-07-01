'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSpeechRecognition } from './useSpeechRecognition';
import { useSpeechSynthesis } from './useSpeechSynthesis';

type VoiceStatus = 'idle' | 'ai-speaking' | 'listening' | 'processing' | 'error' | 'complete';

interface UseVoiceInterviewReturn {
  status: VoiceStatus;
  liveTranscript: string;
  conversationHistory: { role: 'ai' | 'user'; content: string }[];
  sessionId: string | null;
  isComplete: boolean;
  error: string | null;
  startInterview: (params: { interviewType: string; jobRole: string; experienceLevel: string }) => Promise<void>;
  endInterview: () => Promise<void>;
  isSpeechSupported: boolean;
}

export function useVoiceInterview(token: string): UseVoiceInterviewReturn {
  const [status, setStatus] = useState<VoiceStatus>('idle');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isComplete, setIsComplete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationHistory, setConversationHistory] = useState<{ role: 'ai' | 'user'; content: string }[]>([]);
  const [liveTranscript, setLiveTranscript] = useState('');
  const sessionIdRef = useRef<string | null>(null);
  const isProcessingRef = useRef(false);
  const startListeningRef = useRef<() => void>(() => {});
  const stopListeningRef = useRef<() => void>(() => {});

  const { speak, stop: stopSpeaking } = useSpeechSynthesis();

  const handleCandidateResponse = useCallback(async (userMessage: string) => {
    if (isProcessingRef.current || !sessionIdRef.current) return;
    isProcessingRef.current = true;
    setStatus('processing');
    setLiveTranscript('');

    setConversationHistory(prev => [...prev, { role: 'user', content: userMessage }]);

    try {
      const res = await fetch(`/api/sessions/${sessionIdRef.current}/turn`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userMessage }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to process turn');

      const { aiResponse, isComplete: done } = data;

      setConversationHistory(prev => [...prev, { role: 'ai', content: aiResponse }]);

      if (done) {
        setIsComplete(true);
        setStatus('complete');
        speak(aiResponse);
      } else {
        setStatus('ai-speaking');
        speak(aiResponse, () => {
          isProcessingRef.current = false;
          setStatus('listening');
          startListeningRef.current();
        });
      }
    } catch (err) {
      console.error('Turn error:', err);
      setError('Something went wrong. Please try again.');
      setStatus('error');
      isProcessingRef.current = false;
    }
  }, [token, speak]);

  const { startListening, stopListening, supported } = useSpeechRecognition(
    (finalText) => {
      stopListeningRef.current();
      handleCandidateResponse(finalText);
    }
  );

  useEffect(() => {
    startListeningRef.current = startListening;
    stopListeningRef.current = stopListening;
  }, [startListening, stopListening]);

  const startInterview = useCallback(async (params: { interviewType: string; jobRole: string; experienceLevel: string }) => {
    setStatus('processing');
    setError(null);

    try {
      const res = await fetch('/api/sessions/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(params),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create session');

      const { sessionId: newSessionId, openingMessage } = data;
      setSessionId(newSessionId);
      sessionIdRef.current = newSessionId;

      setConversationHistory([{ role: 'ai', content: openingMessage }]);
      setStatus('ai-speaking');

      // Speak opening message then start listening
      speak(openingMessage, () => {
        isProcessingRef.current = false;
        setStatus('listening');
        startListening();
      });
    } catch (err) {
      console.error('Start interview error:', err);
      setError('Failed to start interview. Please check your connection.');
      setStatus('error');
    }
  }, [token, speak, startListening]);

  const endInterview = useCallback(async () => {
    if (!sessionIdRef.current) return;

    stopListening();
    stopSpeaking();
    setStatus('processing');

    try {
      const res = await fetch(`/api/sessions/${sessionIdRef.current}/end`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (data.closingMessage) {
        setConversationHistory(prev => [...prev, { role: 'ai', content: data.closingMessage }]);
        speak(data.closingMessage);
      }

      setIsComplete(true);
      setStatus('complete');
    } catch (err) {
      console.error('End interview error:', err);
      setIsComplete(true);
      setStatus('complete');
    }
  }, [token, stopListening, stopSpeaking, speak]);

  return {
    status,
    liveTranscript,
    conversationHistory,
    sessionId,
    isComplete,
    error,
    startInterview,
    endInterview,
    isSpeechSupported: supported,
  };
}
