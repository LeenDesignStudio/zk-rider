import { Image, View } from 'react-native';
import mark from '../assets/mark.png';
import { white } from './theme/tokens';

/** ZK mark in the rounded tile used on sign-in. */
export function LogoTile({ size = 48 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 16,
        backgroundColor: white,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <Image source={mark} accessibilityLabel="ZK Rider" resizeMode="contain" style={{ width: size - 10, height: size - 10 }} />
    </View>
  );
}
