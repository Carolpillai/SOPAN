import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useSopan } from '@/context/SopanContext';
import { classifyUserIntent, sendVoiceAudioToAI } from '@/services/ai/orchestrator';
import { speechService } from '@/services/speech/speechService';
import {
  loadConversationHistory,
  saveConversationMessage,
} from '@/storage/database';
import { ConversationMessage } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function AssistantScreen() {
  const { autovoice } = useLocalSearchParams<{ autovoice?: string }>();
  const { t, language, profile, scaledFont, latestScreenSnapshot } = useSopan();
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const didAutoVoiceRef = useRef(false);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const uriToBase64 = async (uri: string): Promise<string> => {
    const file = new File(uri);
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const chunkSize = 0x8000;
    let binary = '';
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  };

  useEffect(() => {
    void (async () => {
      const history = await loadConversationHistory(20);
      setMessages(history);
    })();
    return () => {
      speechService.stopListening();
      void speechService.stop();
    };
  }, []);

  const handleSend = async (textToSubmit?: string) => {
    const clean = (textToSubmit ?? inputText).trim();
    if (!clean || isLoading) return;

    setVoiceNotice(null);
    if (!textToSubmit) setInputText('');

    const userMsg: ConversationMessage = {
      id: `msg_u_${Date.now()}`,
      role: 'user',
      text: clean,
      language,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    await saveConversationMessage(userMsg);

    setIsLoading(true);
    try {
      const screenContext =
        latestScreenSnapshot && !latestScreenSnapshot.isSensitiveScreen
          ? {
              screenTitle: latestScreenSnapshot.screenTitle,
              visibleText: latestScreenSnapshot.visibleText.slice(0, 12),
              detectedButtons: latestScreenSnapshot.detectedButtons.slice(0, 8),
            }
          : null;
      const result = await classifyUserIntent(clean, language, {
        history: messages.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        userName: profile?.preferredName,
        screenContext,
      });
      const replyText = result.needsClarification && result.clarificationQuestion
        ? `${result.replyText}\n\n${result.clarificationQuestion}`
        : result.replyText;

      const assistantMsg: ConversationMessage = {
        id: `msg_a_${Date.now()}`,
        role: 'assistant',
        text: replyText,
        language,
        suggestedWorkflowId: result.suggestedWorkflowId,
        isFallback: result.isFallback,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      await saveConversationMessage(assistantMsg);

      if (profile?.accessibility.voiceOutputEnabled ?? true) {
        void speechService.speak(replyText, {
          language,
          rate: profile?.accessibility.speechRate ?? 0.9,
          onStart: () => setIsSpeaking(true),
          onDone: () => setIsSpeaking(false),
          onError: () => setIsSpeaking(false),
        });
      }
    } catch {
      const errMsg: ConversationMessage = {
        id: `msg_e_${Date.now()}`,
        role: 'assistant',
        text: t.assistant.errorMessage,
        language,
        isFallback: true,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVoiceTap = async () => {
    // Web uses built-in Web Speech API
    if (Platform.OS === 'web') {
      if (isListening) {
        speechService.stopListening();
        setIsListening(false);
        return;
      }

      setVoiceNotice(null);
      await speechService.stop();
      const started = speechService.startListening({
        language,
        onResult: (transcript) => {
          setIsListening(false);
          void handleSend(transcript);
        },
        onError: (reason) => {
          setIsListening(false);
          setVoiceNotice(`${t.assistant.speechUnavailable} (${reason})`);
        },
        onEnd: () => setIsListening(false),
      });

      if (started) setIsListening(true);
      return;
    }

    // Android / iOS (including Expo Go): record real microphone audio and send to Gemini voice API
    if (isListening) {
      setIsListening(false);
      setIsLoading(true);
      try {
        await audioRecorder.stop();
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const uri = audioRecorder.uri;
        if (!uri) {
          setVoiceNotice(t.assistant.errorMessage);
          return;
        }
        const audioBase64 = await uriToBase64(uri);
        if (!audioBase64 || audioBase64.length < 100) {
          setVoiceNotice('Recorded audio was empty. Please hold/speak for at least 1 second and tap again.');
          return;
        }
        const mimeType = uri.toLowerCase().endsWith('.3gp') ? 'audio/3gpp' : 'audio/mp4';
        const recentConversation = messages.slice(-8).map((m) => ({
          role: m.role,
          text: m.text,
        }));
        const screenContext =
          latestScreenSnapshot && !latestScreenSnapshot.isSensitiveScreen
            ? {
                screenTitle: latestScreenSnapshot.screenTitle,
                visibleText: latestScreenSnapshot.visibleText.slice(0, 12),
                detectedButtons: latestScreenSnapshot.detectedButtons.slice(0, 8),
              }
            : null;
        const voiceResp = await sendVoiceAudioToAI(audioBase64, mimeType, language, {
          userName: profile?.preferredName,
          recentConversation,
          screenContext,
        });
        if (!voiceResp.ok) {
          const isQuota = voiceResp.errorDetail.includes('429');
          setVoiceNotice(
            isQuota
              ? 'Voice audio quota is full on your Gemini API key right now. Tap the microphone on your phone keyboard to speak into the box below, or type a message!'
              : voiceResp.errorDetail
          );
          return;
        }
        const voiceResult = voiceResp.data;

        const userMsg: ConversationMessage = {
          id: `msg_u_${Date.now()}`,
          role: 'user',
          text: voiceResult.transcript,
          language,
          timestamp: new Date().toISOString(),
        };
        const assistantMsg: ConversationMessage = {
          id: `msg_a_${Date.now()}`,
          role: 'assistant',
          text: voiceResult.replyText,
          language,
          suggestedWorkflowId: voiceResult.suggestedWorkflowId,
          isFallback: false,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        await saveConversationMessage(userMsg);
        await saveConversationMessage(assistantMsg);

        if (profile?.accessibility.voiceOutputEnabled ?? true) {
          void speechService.speak(voiceResult.replyText, {
            language,
            rate: profile?.accessibility.speechRate ?? 0.9,
            onStart: () => setIsSpeaking(true),
            onDone: () => setIsSpeaking(false),
            onError: () => setIsSpeaking(false),
          });
        }
      } catch {
        setVoiceNotice(t.assistant.errorMessage);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Start recording
    setVoiceNotice(null);
    await speechService.stop();
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setVoiceNotice('Microphone permission is needed to listen to your voice.');
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await audioRecorder.prepareToRecordAsync();
    audioRecorder.record();
    setIsListening(true);
  };

  useEffect(() => {
    if (autovoice !== '1' || didAutoVoiceRef.current) return;
    didAutoVoiceRef.current = true;
    const timer = setTimeout(() => {
      void handleVoiceTap();
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autovoice]);

  const samples = [
    t.assistant.samplePrompt1,
    t.assistant.samplePrompt2,
    t.assistant.samplePrompt3,
  ];

  return (
    <SopanScreenContainer
      title={t.assistant.title}
      subtitle={t.assistant.subtitle}
      speakText={autovoice === '1' ? undefined : t.assistant.subtitle}
      autoSpeak={autovoice !== '1'}
      scrollable={false}
    >
      {/* Quick Voice & Sample Prompts */}
      <View style={styles.topControls}>
        <SopanButton
          label={
            isSpeaking
              ? t.assistant.stopSpeaking
              : isListening
                ? t.common.listening
                : t.assistant.tapToSpeak
          }
          icon={isSpeaking ? 'stop-circle' : isListening ? 'radio' : 'mic'}
          variant={isSpeaking ? 'danger' : isListening ? 'warning' : 'primary'}
          onPress={
            isSpeaking
              ? () => {
                void speechService.stop();
                setIsSpeaking(false);
              }
              : () => void handleVoiceTap()
          }
          style={{ flex: 1 }}
        />
        <SopanButton
          label={t.common.repeat}
          icon="refresh"
          variant="secondary"
          onPress={() => void speechService.repeatLast()}
        />
      </View>

      {voiceNotice ? (
        <SopanCard tone="warning">
          <SopanText size={14} weight="600">
            {voiceNotice}
          </SopanText>
        </SopanCard>
      ) : null}

      <ScrollView
        style={styles.chatScroll}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
      >
        {messages.length === 0 ? (
          <View style={styles.samplesBox}>
            <SopanText size={15} weight="700" muted>
              {t.assistant.subtitle}
            </SopanText>
            {samples.map((sample) => (
              <Pressable
                key={sample}
                onPress={() => void handleSend(sample)}
                style={styles.sampleChip}
              >
                <Ionicons name="chatbubble-outline" size={18} color={SOPAN_COLORS.tealDark} />
                <SopanText size={15} weight="600" style={{ flex: 1 }}>
                  “{sample}”
                </SopanText>
              </Pressable>
            ))}
          </View>
        ) : (
          messages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                msg.role === 'user' ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <SopanText
                size={16}
                color={msg.role === 'user' ? '#FFFFFF' : SOPAN_COLORS.navy}
              >
                {msg.text}
              </SopanText>

              {msg.role === 'assistant' && msg.isFallback ? (
                <SopanText size={12} muted style={styles.fallbackTag}>
                  {t.common.offlineBadge}
                </SopanText>
              ) : null}

              {msg.role === 'assistant' && msg.suggestedWorkflowId ? (
                <View style={styles.suggestedAction}>
                  <SopanButton
                    label={t.assistant.startSuggestedTask}
                    icon="play-circle"
                    onPress={() =>
                      router.push({
                        pathname: '/guided-learning',
                        params: { workflowId: msg.suggestedWorkflowId },
                      })
                    }
                  />
                </View>
              ) : null}
            </View>
          ))
        )}

        {isLoading ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={SOPAN_COLORS.teal} />
            <SopanText size={15} muted>
              {t.common.loading}
            </SopanText>
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom Input + Human Escalation */}
      <View style={styles.inputRow}>
        <TextInput
          value={inputText}
          onChangeText={setInputText}
          placeholder={t.assistant.inputPlaceholder}
          placeholderTextColor={SOPAN_COLORS.textMuted}
          onSubmitEditing={() => void handleSend()}
          style={[styles.textInput, { fontSize: scaledFont(16) }]}
        />
        <Pressable
          onPress={() => void handleSend()}
          accessibilityRole="button"
          accessibilityLabel={t.assistant.send}
          style={styles.sendBtn}
        >
          <Ionicons name="send" size={22} color="#FFFFFF" />
        </Pressable>
      </View>

      <SopanButton
        label={t.assistant.askHuman}
        variant="outline"
        icon="people-outline"
        onPress={() => router.push('/trusted-contacts')}
      />
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  topControls: {
    flexDirection: 'row',
    gap: 10,
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    gap: 12,
    paddingVertical: 8,
  },
  samplesBox: {
    gap: 10,
  },
  sampleChip: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bubble: {
    borderRadius: SOPAN_RADII.lg,
    padding: 14,
    maxWidth: '92%',
    gap: 8,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: SOPAN_COLORS.navy,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.border,
  },
  fallbackTag: {
    marginTop: 2,
  },
  suggestedAction: {
    marginTop: 6,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    borderRadius: SOPAN_RADII.md,
    paddingHorizontal: 14,
    color: SOPAN_COLORS.navy,
  },
  sendBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
