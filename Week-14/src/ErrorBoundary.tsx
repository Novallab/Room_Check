import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { UI_MESSAGES } from './apiError';
import { DEBUG_MODE } from './env';
import { log } from './logger';
import { C, T, s } from './shared';

/**
 * Unexpected state (Sprint 12 · Error handling): menangkap error render yang tidak terduga agar
 * aplikasi tidak blank/crash. Alur: Detect → Classify → Inform → Recover.
 *  - Inform : pesan aman, tanpa stack trace / detail internal (detail hanya muncul saat DEBUG_MODE)
 *  - Recover: "Coba Lagi" membangun ulang tampilan ke state yang valid
 */
type Props = { children: React.ReactNode; onReset?: () => void };
type State = { error: Error | null; attempt: number };

export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null, attempt: 0 };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    log.error('ui.unexpected', { error, komponen: info.componentStack?.split('\n').slice(0, 3).join(' ') });
  }

  reset = () => {
    this.props.onReset?.();
    this.setState((st) => ({ error: null, attempt: st.attempt + 1 }));
  };

  render() {
    if (!this.state.error) {
      return <React.Fragment key={this.state.attempt}>{this.props.children}</React.Fragment>;
    }
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }} accessibilityLiveRegion="assertive">
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: T('#FEE2E2'), alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 34, color: T('#DC2626'), fontWeight: '800' }}>!</Text>
        </View>
        <Text style={[s.h1, { fontSize: 22, marginTop: 16, textAlign: 'center' }]} accessibilityRole="header">
          {UI_MESSAGES.unexpected.title}
        </Text>
        <Text style={[s.p, { textAlign: 'center', marginTop: 6 }]}>{UI_MESSAGES.unexpected.message}</Text>
        <Pressable
          onPress={this.reset}
          accessibilityRole="button"
          accessibilityLabel="Coba lagi"
          style={{ marginTop: 20, minHeight: 52, minWidth: 180, borderRadius: 14, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 }}
        >
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Coba Lagi</Text>
        </Pressable>
        {DEBUG_MODE && (
          <ScrollView style={{ maxHeight: 140, marginTop: 20, alignSelf: 'stretch' }}>
            <Text selectable style={{ color: C.muted, fontSize: 12 }}>[debug] {String(this.state.error.message)}</Text>
          </ScrollView>
        )}
      </View>
    );
  }
}
