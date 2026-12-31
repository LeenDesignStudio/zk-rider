import { t } from '@zk/i18n';
import { Banner, Btn, CodeBoxes, Input, Link, Row, Scaffold, Txt } from '@zk/mobile-ui';
import { useRouter, type Href } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ApiError, isSession, request } from '../src/api';
import { phoneDetails } from '../src/device';
import { useLocale } from '../src/locale';
import { deviceId, readSession, saveSession } from '../src/session';
import { SignInHero } from '../src/signin-hero';
import { deviceStore } from '../src/store';
import { say } from '../src/text';
import { warning, warningInk, warningSoft, white } from '../src/theme/tokens';

const PENDING = 'zk.rider.pending';

type Step = 'phone' | 'code' | 'pending';

/** Phone, code, and the wait for a supervisor are one screen. */
export default function SignInScreen() {
  const router = useRouter();
  const { locale, toggle } = useLocale();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const store = deviceStore();
    void readSession(store).then(async (session) => {
      if (session) {
        router.replace('/shift' as Href);
      } else if (await store.get(PENDING)) {
        setStep('pending');
      }
    });
  }, [router]);

  const run = (work: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    void work()
      .catch((caught: unknown) => setMessage(caught instanceof ApiError && caught.message ? caught.message : t(locale, caught instanceof ApiError ? 'run.error' : 'run.needsSignal')))
      .finally(() => setBusy(false));
  };

  const accept = async (payload: unknown) => {
    const store = deviceStore();
    if (isSession(payload)) {
      await store.remove(PENDING);
      await saveSession(store, { accessToken: payload.accessToken, refreshToken: payload.refreshToken });
      router.replace('/shift' as Href);
      return;
    }
    const token = typeof payload === 'object' && payload !== null && 'pendingToken' in payload ? payload.pendingToken : null;
    if (typeof token !== 'string') {
      throw new ApiError('', 500);
    }
    await store.set(PENDING, token);
    setStep('pending');
  };

  const sendCode = () =>
    run(async () => {
      await request('/auth/rider/otp', 'POST', undefined, { phone });
      setCode('');
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      const device = await deviceId(deviceStore());
      await accept(await request('/auth/rider/otp/verify', 'POST', undefined, { phone, code, deviceId: device, ...phoneDetails() }));
    });

  const check = () =>
    run(async () => {
      const store = deviceStore();
      const pendingToken = await store.get(PENDING);
      if (!pendingToken) {
        setStep('phone');
        return;
      }
      try {
        const payload = await request('/auth/rider/device', 'POST', undefined, { pendingToken });
        await accept(payload);
        if (!isSession(payload)) {
          setMessage(t(locale, 'run.pending.still'));
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          await store.remove(PENDING);
          setStep('phone');
          return;
        }
        throw error;
      }
    });

  const restart = () => {
    void deviceStore().remove(PENDING);
    setCode('');
    setMessage('');
    setStep('phone');
  };

  return (
    <Scaffold
      locale={locale}
      surface={white}
      flushHeader
      header={
        <SignInHero
          title={t(locale, 'run.signin.title')}
          lead={t(locale, 'run.signin.lead')}
          welcome={t(locale, 'run.signin.welcome')}
          language={t(locale, 'run.language')}
          onLanguage={toggle}
        />
      }
      footer={
        step === 'phone' ? (
          <Btn label={t(locale, 'run.signin.send')} onPress={sendCode} disabled={busy || phone.replace(/\D/g, '').length < 10} />
        ) : step === 'code' ? (
          <Btn label={t(locale, 'run.signin.verify')} onPress={verify} disabled={busy || code.length !== 6} />
        ) : (
          <Btn kind="secondary" label={t(locale, 'run.pending.check')} onPress={check} disabled={busy} />
        )
      }
    >
      <View style={{ gap: 16, paddingTop: 2 }}>
        <View style={{ gap: 6 }}>
          <Txt v="h1">{t(locale, step === 'pending' ? 'run.pending.title' : 'run.signin.heading')}</Txt>
          <Txt v="lead">
            {step === 'phone'
              ? t(locale, 'run.signin.phoneLead')
              : step === 'code'
                ? say(locale, 'run.signin.codeHint', { phone })
                : t(locale, 'run.pending.lead')}
          </Txt>
        </View>
        <Input
          label={t(locale, 'run.signin.phone')}
          value={phone}
          onChangeText={setPhone}
          keyboard="phone-pad"
          placeholder="+92 301 555 0192"
          maxLength={20}
          disabled={step !== 'phone'}
        />
        {step === 'code' ? (
          <>
            <Txt v="label">{t(locale, 'run.signin.code')}</Txt>
            <CodeBoxes length={6} value={code} onChange={setCode} label={t(locale, 'run.signin.code')} />
            <Row style={{ justifyContent: 'space-between' }}>
              <Link label={t(locale, 'run.signin.change')} onPress={restart} />
              <Link label={t(locale, 'run.signin.resend')} onPress={sendCode} />
            </Row>
          </>
        ) : null}
        {step === 'pending' ? (
          <>
            <View style={{ gap: 10, padding: 14, borderRadius: 12, backgroundColor: warningSoft }}>
              <Row gap={8}>
                <Lock size={18} color={warning} strokeWidth={2} />
                <Txt v="strong" color={warningInk}>{t(locale, 'run.pending.wait')}</Txt>
              </Row>
            </View>
            <Link label={t(locale, 'run.signin.change')} onPress={restart} />
          </>
        ) : null}
        {message.length > 0 ? <Banner tone={step === 'pending' ? 'neutral' : 'danger'} text={message} /> : null}
      </View>
    </Scaffold>
  );
}
