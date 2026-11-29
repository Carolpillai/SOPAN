import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSopan } from '@/context/SopanContext';
import { classifyUserIntent } from '@/services/ai/orchestrator';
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
  const { t, language, profile, scaledFont } = useSopan();
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const history = await loadConversationHistory(20);
      setMessages(history);
    })();
    return () => {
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
      const result = await classifyUserIntent(clean, language);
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

      if (profile?.accessibility.voiceOutputEnabled) {
        void speechService.speak(replyText, {
          language,
          rate: profile.accessibility.speechRate,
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

  const handleVoiceTap = () => {
    // Native continuous STT requires a development build speech recognizer plugin;
    // surface a clear, honest message and offer one-tap multilingual samples or typing.
    setVoiceNotice(t.assistant.speechUnavailable);
    void speechService.speak(t.assistant.speechUnavailable, {
      language,
      rate: profile?.accessibility.speechRate ?? 0.9,
    });
  };

  const samples = [
    t.assistant.samplePrompt1,
    t.assistant.samplePrompt2,
    t.assistant.samplePrompt3,
  ];

  return (
    <SopanScreenContainer
      title={t.assistant.title}
      subtitle={t.assistant.subtitle}
      scrollable={false}
    >
      {/* Quick Voice & Sample Prompts */}
      <View style={styles.topControls}>
        <SopanButton
          label={isSpeaking ? t.assistant.stopSpeaking : t.assistant.tapToSpeak}
          icon={isSpeaking ? 'stop-circle' : 'mic'}
          variant={isSpeaking ? 'danger' : 'primary'}
          onPress={
            isSpeaking
              ? () => {
                  void speechService.stop();
                  setIsSpeaking(false);
                }
              : handleVoiceTap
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
