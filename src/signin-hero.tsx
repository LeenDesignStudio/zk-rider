import { Txt } from '@zk/mobile-ui';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import poster from '../assets/signin/cows.jpg';
import cows from '../assets/signin/cows.mp4';
import { LogoTile } from './logo';
import { dark, heroMuted, white } from './theme/tokens';

const HERO = 320;
const FILL = { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' } as const;
const LIP = 28;
// Bands from the middle of the video down, each a little darker: a gradient without a native module.
const SHADE = Array.from({ length: 14 }, (_, index) => Math.round(((index + 1) / 14) ** 1.6 * 0.6 * 100) / 100);

/**
 * Sign-in header: cows grazing on a muted loop under a green wash, with the logo and name.
 * Riders who ask for less motion get the still picture. The white lip at the bottom starts
 * the form sheet, so the form reads as a card pulled up over the video.
 */
export function SignInHero({ title, lead, welcome, language, onLanguage }: { title: string; lead: string; welcome: string; language: string; onLanguage: () => void }) {
  const insets = useSafeAreaInsets();
  const [still, setStill] = useState(false);
  const player = useVideoPlayer(cows, (video) => {
    video.loop = true;
    video.muted = true;
    video.play();
  });

  useEffect(() => {
    let alive = true;
    // Again once the view is attached: on the web the first call comes before the <video> exists.
    player.play();
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (alive && reduce) {
        player.pause();
        setStill(true);
      }
    });
    return () => {
      alive = false;
    };
  }, [player]);

  return (
    <View style={{ height: HERO + insets.top, backgroundColor: dark, overflow: 'hidden' }}>
      <StatusBar style="light" />
      <Image source={poster} resizeMode="cover" style={FILL} accessibilityIgnoresInvertColors />
      {still ? null : <VideoView player={player} style={FILL} contentFit="cover" nativeControls={false} accessible={false} />}
      {/* A light wash on top that deepens toward the text keeps it readable over bright grass. */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10, 64, 38, 0.35)' }]} />
      <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
        {SHADE.map((alpha, index) => (
          <View key={index} style={{ height: `${70 / SHADE.length}%`, backgroundColor: `rgba(10, 64, 38, ${alpha})` }} />
        ))}
      </View>
      <View style={{ flex: 1, width: '100%', maxWidth: 480, alignSelf: 'center', paddingTop: insets.top + 14, paddingHorizontal: 20, paddingBottom: LIP + 22, justifyContent: 'space-between' }}>
        <View style={{ alignItems: 'flex-end' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={language}
            onPress={onLanguage}
            style={{ minHeight: 36, paddingHorizontal: 14, borderRadius: 99, backgroundColor: 'rgba(255, 255, 255, 0.18)', borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.35)', alignItems: 'center', justifyContent: 'center' }}
          >
            <Txt v="label" color={white}>{language}</Txt>
          </Pressable>
        </View>
        <View style={{ gap: 14 }}>
          <LogoTile size={64} />
          <View style={{ gap: 4 }}>
            <Txt v="display" color={white}>{title}</Txt>
            <Txt v="strong" color={white}>{welcome}</Txt>
            <Txt v="small" color={heroMuted}>{lead}</Txt>
          </View>
        </View>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: LIP, backgroundColor: white, borderTopLeftRadius: LIP, borderTopRightRadius: LIP }} />
    </View>
  );
}
