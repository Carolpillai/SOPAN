import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import { File } from 'expo-file-system';
import { useSopan } from '@/context/SopanContext';
import { interpolate, pickLang, SUPPORTED_LANGUAGES } from '@/i18n';
import { classifyUserIntent, sendVoiceAudioToAI } from '@/services/ai/orchestrator';
import { speechService } from '@/services/speech/speechService';
import { webAudioRecorder } from '@/services/speech/webAudioRecorder';
import { loadConversationHistory, saveConversationMessage } from '@/storage/database';
import { ConversationMessage } from '@/types/domain';
import { SopanScreenContainer } from '@/components/ui/SopanScreenContainer';
import { SopanCard } from '@/components/ui/SopanCard';
import { SopanText } from '@/components/ui/SopanText';
import { SopanButton } from '@/components/ui/SopanButton';
import { MIN_TOUCH_TARGET, SOPAN_COLORS, SOPAN_RADII, SOPAN_SPACING } from '@/theme/tokens';

export default function HomeDashboardScreen() {
  const {
    profile,
    language,
    setLanguage,
    t,
    scaledFont,
    screenStatus,
    isScreenGuidanceActive,
    screenGoal,
    setScreenGoal,
    webScreenPreviewUrl,
    latestScreenSnapshot,
    latestScreenInterpretation,
    startScreenGuidance,
    stopScreenGuidance,
  } = useSopan();

  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showGoalPrompt, setShowGoalPrompt] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [webTextInput, setWebTextInput] = useState('');
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const displayName = profile?.preferredName || t.home.greetingDefaultName;
  const greetingText = interpolate(t.home.greeting, { name: displayName });

  useEffect(() => {
    void (async () => {
      const history = await loadConversationHistory(12);
      setMessages(history);
    })();
  }, []);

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

  const getScreenContext = () =>
    latestScreenSnapshot && !latestScreenSnapshot.isSensitiveScreen
      ? {
          screenTitle: latestScreenSnapshot.screenTitle,
          visibleText: latestScreenSnapshot.visibleText.slice(0, 12),
          detectedButtons: latestScreenSnapshot.detectedButtons.slice(0, 8),
        }
      : null;

  const speakReply = (text: string) => {
    if (!(profile?.accessibility.voiceOutputEnabled ?? true)) return;
    void speechService.speak(text, {
      language,
      rate: profile?.accessibility.speechRate ?? 0.9,
      onStart: () => setIsSpeaking(true),
      onDone: () => setIsSpeaking(false),
      onError: () => setIsSpeaking(false),
    });
  };

  const handleVoiceSubmitText = async (transcript: string) => {
    const clean = transcript.trim();
    if (!clean || isLoading) return;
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
      const result = await classifyUserIntent(clean, language, {
        history: messages.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        userName: profile?.preferredName,
        screenContext: getScreenContext(),
      });
      const replyText =
        result.needsClarification && result.clarificationQuestion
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
      if (isScreenGuidanceActive) {
        setScreenGoal(clean);
      }
      speakReply(replyText);
    } finally {
      setIsLoading(false);
    }
  };

  const submitVoiceAudio = async (audioBase64: string, mimeType: string) => {
    const recentConversation = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));
    const voiceResp = await sendVoiceAudioToAI(audioBase64, mimeType, language, {
      userName: profile?.preferredName,
      recentConversation,
      screenContext: getScreenContext(),
    });
    if (!voiceResp.ok) {
      setNotice(voiceResp.errorDetail);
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
    if (isScreenGuidanceActive && voiceResult.transcript !== '(Voice message)') {
      setScreenGoal(voiceResult.transcript);
    }
    speakReply(voiceResult.replyText);
  };

  const handleMicPress = async () => {
    if (isLoading) return;

    if (Platform.OS === 'web') {
      if (webAudioRecorder.isSupported()) {
        if (isListening) {
          setIsListening(false);
          setIsLoading(true);
          try {
            const recorded = await webAudioRecorder.stop();
            if (!recorded) {
              setNotice(
                pickLang(language, {
                  en: 'No voice captured. Click the mic, speak clearly, and click again when done.',
                  hi: 'आवाज़ सुनाई नहीं दी। माइक दबाएं, बोलें और बोलने के बाद फिर दबाएं।',
                  mr: 'आवाज ऐकू आला नाही. माइक दाबा, बोला आणि बोलून झाल्यावर पुन्हा दाबा.',
                })
              );
              return;
            }
            await submitVoiceAudio(recorded.base64, recorded.mimeType);
          } catch {
            setNotice(t.assistant.errorMessage);
          } finally {
            setIsLoading(false);
          }
          return;
        }
        setNotice(null);
        await speechService.stop();
        setIsSpeaking(false);
        const started = await webAudioRecorder.start();
        if (started) {
          setIsListening(true);
        } else {
          setNotice(
            pickLang(language, {
              en: 'Microphone permission blocked in your browser. Allow mic access or type below.',
              hi: 'ब्राउज़र में माइक की अनुमति बंद है। अनुमति दें या नीचे लिखकर पूछें।',
              mr: 'ब्राउझरमध्ये माइकची परवानगी बंद आहे. परवानगी द्या किंवा खाली लिहा.',
            })
          );
        }
        return;
      }

      if (isListening) {
        speechService.stopListening();
        setIsListening(false);
        return;
      }
      setNotice(null);
      await speechService.stop();
      setIsSpeaking(false);
      const started = speechService.startListening({
        language,
        onResult: (transcript) => {
          setIsListening(false);
          void handleVoiceSubmitText(transcript);
        },
        onError: (reason) => {
          setIsListening(false);
          setNotice(`${t.assistant.speechUnavailable} (${reason})`);
        },
        onEnd: () => setIsListening(false),
      });
      if (started) setIsListening(true);
      return;
    }

    if (isListening) {
      setIsListening(false);
      setIsLoading(true);
      try {
        await audioRecorder.stop();
        // Reset audio routing back to loudspeaker immediately before TTS speaks
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
        const uri = audioRecorder.uri;
        if (!uri) {
          setNotice(t.assistant.errorMessage);
          return;
        }
        const audioBase64 = await uriToBase64(uri);
        if (!audioBase64 || audioBase64.length < 100) {
          setNotice(
            pickLang(language, {
              en: 'No voice captured. Tap the mic, speak clearly, and tap again when done.',
              hi: 'आवाज़ सुनाई नहीं दी। माइक दबाएं, बोलें और बोलने के बाद फिर दबाएं।',
              mr: 'आवाज ऐकू आला नाही. माइक दाबा, बोला आणि बोलून झाल्यावर पुन्हा दाबा.',
            })
          );
          return;
        }
        const mimeType = uri.toLowerCase().endsWith('.3gp') ? 'audio/3gpp' : 'audio/mp4';
        await submitVoiceAudio(audioBase64, mimeType);
      } catch {
        setNotice(t.assistant.errorMessage);
      } finally {
        await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
        setIsLoading(false);
      }
      return;
    }

    // Start continuous voice recording until user taps to stop
    setNotice(null);
    await speechService.stop();
    setIsSpeaking(false);
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      setNotice(
        pickLang(language, {
          en: 'Microphone permission is needed. Tap Settings at top right to allow it.',
          hi: 'माइक की अनुमति ज़रूरी है। ऊपर दाईं ओर सेटिंग्स दबाकर अनुमति दें।',
          mr: 'माइकची परवानगी आवश्यक आहे. वर उजवीकडे सेटिंग्ज दाबून परवानगी द्या.',
        })
      );
      return;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await audioRecorder.prepareToRecordAsync();
    audioRecorder.record();
    setIsListening(true);
  };

  const handleScreenSharePress = async () => {
    if (isScreenGuidanceActive) {
      setShowGoalPrompt(false);
      await stopScreenGuidance();
      return;
    }
    if (screenStatus?.nativeModuleAvailable && !screenStatus.accessibilityEnabled) {
      router.push('/permissions');
      return;
    }
    const started = await startScreenGuidance();
    if (!started) return;
    setGoalInput(screenGoal ?? '');
    setShowGoalPrompt(true);
  };

  const applyScreenGoal = (goal: string) => {
    const clean = goal.trim();
    setScreenGoal(clean || null);
    setShowGoalPrompt(false);
    if (clean) {
      speakReply(
        pickLang(language, {
          en: `Got it, I will guide you for ${clean}. Open the app now and I will tell you if each step is right or wrong.`,
          hi: `ठीक है, मैं ${clean} में आपकी मदद करूंगा। अब ऐप खोलें, मैं बताऊंगा कि हर कदम सही है या गलत।`,
          mr: `ठीक आहे, मी ${clean} साठी तुम्हाला मदत करेन. आता अ‍ॅप उघडा, प्रत्येक पायरी बरोबर की चूक ते मी सांगेन.`,
        })
      );
    }
  };

  const handleSpeakGoal = () => {
    setShowGoalPrompt(false);
    void handleMicPress();
  };

  const recentMessages = messages.slice(-2);
  const homeSpeakPrompt = pickLang(language, {
    en: `${greetingText}. Tap the mic button to speak, or tap Start Screen Share.`,
    hi: `${greetingText}। बोलने के लिए माइक का बटन दबाएं, या स्क्रीन शेयर शुरू करें।`,
    mr: `${greetingText}। बोलण्यासाठी माइकचे बटण दाबा, किंवा स्क्रीन शेअर सुरू करा.`,
  });

  return (
    <SopanScreenContainer
      title={t.appName}
      showBack={false}
      scrollable={false}
      speakText={homeSpeakPrompt}
      autoSpeak={!isScreenGuidanceActive && !isListening}
      headerRight={
        <Pressable
          onPress={() => router.push('/profile')}
          accessibilityRole="button"
          accessibilityLabel={pickLang(language, { en: 'Settings', hi: 'सेटिंग्स', mr: 'सेटिंग्ज' })}
          style={styles.headerIconBtn}
        >
          <Ionicons name="settings-outline" size={22} color={SOPAN_COLORS.navy} />
        </Pressable>
      }
    >
      <View style={styles.root}>
        {/* Language selector right at the start */}
        <View style={styles.langBar}>
          <Ionicons name="language-outline" size={18} color={SOPAN_COLORS.tealDark} />
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <Pressable
                key={lang.code}
                onPress={() => {
                  void setLanguage(lang.code);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.langPill, active && styles.langPillActive]}
              >
                <SopanText
                  size={13}
                  weight="700"
                  color={active ? '#FFFFFF' : SOPAN_COLORS.navy}
                >
                  {lang.nativeName}
                </SopanText>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.greetingBox}>
          <SopanText size={24} weight="800">
            {greetingText}
          </SopanText>
        </View>

        <ScrollView
          ref={scrollRef}
          style={styles.feed}
          contentContainerStyle={styles.feedContent}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {/* Compact Live Screen Guide Card (with Goal + Right/Wrong feedback) */}
          {isScreenGuidanceActive ? (
            <SopanCard
              tone={
                latestScreenSnapshot?.isSensitiveScreen ||
                latestScreenInterpretation?.stepStatus === 'wrong_step'
                  ? 'danger'
                  : latestScreenInterpretation?.stepStatus === 'on_track' ||
                      latestScreenInterpretation?.stepStatus === 'completed'
                    ? 'safe'
                    : 'tinted'
              }
              style={{ padding: 12 }}
            >
              <View style={styles.statusHeader}>
                <Ionicons
                  name={
                    latestScreenSnapshot?.isSensitiveScreen
                      ? 'lock-closed'
                      : latestScreenInterpretation?.stepStatus === 'wrong_step'
                        ? 'close-circle'
                        : latestScreenInterpretation?.stepStatus === 'on_track' ||
                            latestScreenInterpretation?.stepStatus === 'completed'
                          ? 'checkmark-circle'
                          : 'eye'
                  }
                  size={20}
                  color={
                    latestScreenSnapshot?.isSensitiveScreen ||
                    latestScreenInterpretation?.stepStatus === 'wrong_step'
                      ? SOPAN_COLORS.danger
                      : latestScreenInterpretation?.stepStatus === 'on_track' ||
                          latestScreenInterpretation?.stepStatus === 'completed'
                        ? SOPAN_COLORS.safe
                        : SOPAN_COLORS.tealDark
                  }
                />
                <SopanText size={14} weight="800" color={SOPAN_COLORS.navy} style={{ flex: 1 }}>
                  {latestScreenSnapshot?.isSensitiveScreen
                    ? t.screenUnderstanding.sensitiveBlockedTitle
                    : latestScreenSnapshot
                      ? `${latestScreenSnapshot.screenTitle} (${pickLang(language, {
                          en: 'Live',
                          hi: 'चालू',
                          mr: 'सुरू',
                        })})`
                      : pickLang(language, {
                          en: 'Screen Share On',
                          hi: 'स्क्रीन शेयर चालू है',
                          mr: 'स्क्रीन शेअर सुरू आहे',
                        })}
                </SopanText>
                <Pressable
                  onPress={() => {
                    setGoalInput(screenGoal ?? '');
                    setShowGoalPrompt(true);
                  }}
                  style={styles.goalEditPill}
                >
                  <Ionicons name="create-outline" size={14} color={SOPAN_COLORS.tealDark} />
                  <SopanText size={12} weight="700" color={SOPAN_COLORS.tealDark}>
                    {screenGoal
                      ? pickLang(language, { en: 'Goal', hi: 'लक्ष्य', mr: 'ध्येय' })
                      : pickLang(language, { en: 'Set Goal', hi: 'लक्ष्य चुनें', mr: 'ध्येय ठरवा' })}
                  </SopanText>
                </Pressable>
              </View>

              {screenGoal ? (
                <SopanText size={12} muted style={{ marginTop: 4 }} numberOfLines={1}>
                  {pickLang(language, { en: 'Doing:', hi: 'काम:', mr: 'काम:' })} {screenGoal}
                </SopanText>
              ) : null}

              {latestScreenInterpretation?.stepStatus &&
              latestScreenInterpretation.stepStatus !== 'neutral' &&
              !latestScreenSnapshot?.isSensitiveScreen ? (
                <View style={styles.stepBadgeRow}>
                  <SopanText
                    size={13}
                    weight="800"
                    color={
                      latestScreenInterpretation.stepStatus === 'wrong_step'
                        ? SOPAN_COLORS.danger
                        : SOPAN_COLORS.safe
                    }
                  >
                    {latestScreenInterpretation.stepStatus === 'wrong_step'
                      ? pickLang(language, {
                          en: '✕ Wrong step',
                          hi: '✕ गलत कदम',
                          mr: '✕ चुकीची पायरी',
                        })
                      : latestScreenInterpretation.stepStatus === 'completed'
                        ? pickLang(language, {
                            en: '★ Goal completed',
                            hi: '★ काम पूरा हुआ',
                            mr: '★ काम पूर्ण झाले',
                          })
                        : pickLang(language, {
                            en: '✓ Right step',
                            hi: '✓ सही कदम',
                            mr: '✓ बरोबर पायरी',
                          })}
                    {latestScreenInterpretation.feedback
                      ? ` — ${latestScreenInterpretation.feedback}`
                      : ''}
                  </SopanText>
                </View>
              ) : null}

              {latestScreenInterpretation && !latestScreenSnapshot?.isSensitiveScreen ? (
                <SopanText size={14} weight="700" color={SOPAN_COLORS.navy} style={{ marginTop: 4 }}>
                  {latestScreenInterpretation.suggestedNextAction}
                </SopanText>
              ) : null}

              {Platform.OS === 'web' && webScreenPreviewUrl ? (
                <Image
                  source={{ uri: webScreenPreviewUrl }}
                  style={styles.webPreviewImg}
                  resizeMode="contain"
                />
              ) : null}
            </SopanCard>
          ) : null}

          {notice ? (
            <SopanCard tone="warning" style={{ padding: 12 }}>
              <SopanText size={13} weight="600">
                {notice}
              </SopanText>
            </SopanCard>
          ) : null}

          {recentMessages.map((msg) => (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                msg.role === 'user' ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <SopanText
                size={15}
                color={msg.role === 'user' ? '#FFFFFF' : SOPAN_COLORS.navy}
              >
                {msg.text}
              </SopanText>
            </View>
          ))}

          {isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator color={SOPAN_COLORS.teal} />
              <SopanText size={14} muted>
                {pickLang(language, {
                  en: 'Thinking…',
                  hi: 'समझ रहा हूँ…',
                  mr: 'समजून घेत आहे…',
                })}
              </SopanText>
            </View>
          ) : null}
        </ScrollView>

        {/* Bottom Primary Controls: Web quick type bar + Screen Share + Mic */}
        <View style={styles.bottomControls}>
          {Platform.OS === 'web' ? (
            <View style={styles.webInputRow}>
              <TextInput
                value={webTextInput}
                onChangeText={setWebTextInput}
                placeholder={t.assistant.inputPlaceholder}
                placeholderTextColor={SOPAN_COLORS.textMuted}
                returnKeyType="send"
                onSubmitEditing={() => {
                  const text = webTextInput.trim();
                  if (!text || isLoading) return;
                  setWebTextInput('');
                  void handleVoiceSubmitText(text);
                }}
                style={[styles.webTextInput, { fontSize: scaledFont(14) }]}
              />
              <Pressable
                onPress={() => {
                  const text = webTextInput.trim();
                  if (!text || isLoading) return;
                  setWebTextInput('');
                  void handleVoiceSubmitText(text);
                }}
                style={styles.webSendBtn}
              >
                <Ionicons name="send" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          ) : null}

          {isSpeaking ? (
            <SopanButton
              label={t.assistant.stopSpeaking}
              icon="volume-mute"
              variant="outline"
              onPress={() => {
                void speechService.stop();
                setIsSpeaking(false);
              }}
            />
          ) : null}

          <SopanButton
            label={
              isScreenGuidanceActive
                ? pickLang(language, {
                    en: 'Stop Screen Share',
                    hi: 'स्क्रीन शेयर बंद करें',
                    mr: 'स्क्रीन शेअर बंद करा',
                  })
                : screenStatus?.nativeModuleAvailable && !screenStatus.accessibilityEnabled
                  ? t.screenUnderstanding.enableAccess
                  : pickLang(language, {
                      en: 'Start Screen Share',
                      hi: 'स्क्रीन शेयर शुरू करें',
                      mr: 'स्क्रीन शेअर सुरू करा',
                    })
            }
            icon={isScreenGuidanceActive ? 'stop-circle' : 'phone-portrait-outline'}
            variant={isScreenGuidanceActive ? 'danger' : 'secondary'}
            onPress={() => void handleScreenSharePress()}
          />

          <Pressable
            onPress={() => void handleMicPress()}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel={isListening ? t.common.listening : t.assistant.tapToSpeak}
            style={({ pressed }) => [
              styles.micBtn,
              isListening && styles.micBtnListening,
              (pressed || isLoading) && { opacity: 0.88 },
            ]}
          >
            <Ionicons
              name={isListening ? 'stop-circle' : 'mic'}
              size={28}
              color="#FFFFFF"
            />
            <SopanText size={19} weight="800" color="#FFFFFF" style={styles.micLabel}>
              {isLoading
                ? pickLang(language, {
                    en: 'Thinking…',
                    hi: 'सोच रहा हूँ…',
                    mr: 'विचार करत आहे…',
                  })
                : isListening
                  ? pickLang(language, {
                      en: 'Listening… Tap When Done',
                      hi: 'सुन रहा हूँ… बोलकर दबाएं',
                      mr: 'ऐकत आहे… बोलून झाल्यावर दाबा',
                    })
                  : t.assistant.tapToSpeak}
            </SopanText>
          </Pressable>
        </View>
      </View>

      {/* Ask What User Wants To Do When Screen Share Turns On */}
      <Modal
        visible={showGoalPrompt}
        transparent
        animationType="fade"
        onRequestClose={() => setShowGoalPrompt(false)}
      >
        <View style={styles.modalBackdrop}>
          <SopanCard style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <SopanText size={18} weight="800" style={{ flex: 1 }}>
                {pickLang(language, {
                  en: 'What do you want to do?',
                  hi: 'आप क्या करना चाहते हैं?',
                  mr: 'तुम्हाला काय करायचे आहे?',
                })}
              </SopanText>
              <Pressable onPress={() => setShowGoalPrompt(false)} style={styles.modalCloseBtn}>
                <Ionicons name="close" size={20} color={SOPAN_COLORS.navy} />
              </Pressable>
            </View>

            <SopanText size={13} muted>
              {pickLang(language, {
                en: 'Tell me so I can guide you and check if each step is right or wrong.',
                hi: 'बताएं ताकि मैं हर कदम पर बता सकूं कि सही है या गलत।',
                mr: 'सांगा म्हणजे मी प्रत्येक पायरी बरोबर आहे की चूक ते सांगेन.',
              })}
            </SopanText>

            <SopanButton
              label={pickLang(language, {
                en: 'Speak What You Want',
                hi: 'बोलकर बताएं',
                mr: 'बोलून सांगा',
              })}
              icon="mic"
              onPress={handleSpeakGoal}
            />

            <View style={styles.quickGoalRow}>
              {[
                pickLang(language, {
                  en: 'Send WhatsApp message',
                  hi: 'व्हाट्सऐप संदेश भेजें',
                  mr: 'व्हॉट्सॲप संदेश पाठवा',
                }),
                pickLang(language, {
                  en: 'Pay a bill',
                  hi: 'बिल भरें',
                  mr: 'बिल भरा',
                }),
                pickLang(language, {
                  en: 'Open Camera / Photo',
                  hi: 'कैमरा / फ़ोटो खोलें',
                  mr: 'कॅमेरा / फोटो उघडा',
                }),
              ].map((preset) => (
                <Pressable
                  key={preset}
                  onPress={() => applyScreenGoal(preset)}
                  style={styles.quickGoalChip}
                >
                  <SopanText size={13} weight="700" color={SOPAN_COLORS.tealDark}>
                    {preset}
                  </SopanText>
                </Pressable>
              ))}
            </View>

            <View style={styles.goalInputRow}>
              <TextInput
                value={goalInput}
                onChangeText={setGoalInput}
                placeholder={pickLang(language, {
                  en: 'Or type here…',
                  hi: 'या यहाँ लिखें…',
                  mr: 'किंवा येथे लिहा…',
                })}
                placeholderTextColor={SOPAN_COLORS.textMuted}
                returnKeyType="done"
                onSubmitEditing={() => applyScreenGoal(goalInput)}
                style={[styles.goalInput, { fontSize: scaledFont(14) }]}
              />
              <Pressable
                onPress={() => applyScreenGoal(goalInput)}
                style={styles.goalGoBtn}
              >
                <SopanText size={14} weight="800" color="#FFFFFF">
                  {pickLang(language, { en: 'Go', hi: 'शुरू', mr: 'सुरू' })}
                </SopanText>
              </Pressable>
            </View>

            <Pressable onPress={() => setShowGoalPrompt(false)} style={styles.skipGoalBtn}>
              <SopanText size={13} weight="700" muted>
                {pickLang(language, {
                  en: 'Just watch & read my screen',
                  hi: 'बस स्क्रीन देखकर बताएं',
                  mr: 'फक्त स्क्रीन पाहून सांगा',
                })}
              </SopanText>
            </Pressable>
          </SopanCard>
        </View>
      </Modal>
    </SopanScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    gap: SOPAN_SPACING.sm,
  },
  headerIconBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  greetingBox: {
    gap: 2,
  },
  langBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  langPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: SOPAN_RADII.pill,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.borderStrong,
    backgroundColor: SOPAN_COLORS.surface,
  },
  langPillActive: {
    backgroundColor: SOPAN_COLORS.teal,
    borderColor: SOPAN_COLORS.tealDark,
  },
  feed: {
    flex: 1,
  },
  feedContent: {
    gap: SOPAN_SPACING.sm,
    paddingBottom: SOPAN_SPACING.sm,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bubble: {
    padding: SOPAN_SPACING.md,
    borderRadius: SOPAN_RADII.lg,
    maxWidth: '90%',
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: SOPAN_COLORS.teal,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.border,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  bottomControls: {
    gap: SOPAN_SPACING.sm,
    paddingTop: SOPAN_SPACING.xs,
  },
  micBtn: {
    minHeight: 68,
    borderRadius: SOPAN_RADII.xl,
    backgroundColor: SOPAN_COLORS.teal,
    paddingHorizontal: SOPAN_SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  micBtnListening: {
    backgroundColor: SOPAN_COLORS.danger,
  },
  micLabel: {
    flexShrink: 1,
    textAlign: 'center',
  },
  goalEditPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: SOPAN_RADII.pill,
    backgroundColor: SOPAN_COLORS.surface,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.borderStrong,
  },
  stepBadgeRow: {
    marginTop: 4,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(29, 34, 56, 0.45)',
    justifyContent: 'center',
    padding: SOPAN_SPACING.md,
  },
  modalCard: {
    padding: SOPAN_SPACING.md,
    gap: 12,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
  },
  webPreviewImg: {
    width: '100%',
    height: 140,
    borderRadius: SOPAN_RADII.sm,
    marginTop: 8,
    backgroundColor: '#111827',
  },
  webInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  webTextInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: SOPAN_RADII.md,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    paddingHorizontal: 12,
    backgroundColor: SOPAN_COLORS.surface,
    color: SOPAN_COLORS.navy,
  },
  webSendBtn: {
    width: 46,
    height: 46,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: SOPAN_COLORS.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickGoalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickGoalChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: SOPAN_RADII.pill,
    backgroundColor: SOPAN_COLORS.surfaceTinted,
    borderWidth: 1,
    borderColor: SOPAN_COLORS.teal,
  },
  goalInputRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  goalInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: SOPAN_RADII.md,
    borderWidth: 1.5,
    borderColor: SOPAN_COLORS.borderStrong,
    paddingHorizontal: 12,
    backgroundColor: SOPAN_COLORS.background,
    color: SOPAN_COLORS.navy,
  },
  goalGoBtn: {
    minHeight: 46,
    paddingHorizontal: 16,
    borderRadius: SOPAN_RADII.md,
    backgroundColor: SOPAN_COLORS.teal,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipGoalBtn: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
});
