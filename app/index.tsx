import { t } from '@zk/i18n';
import { Banner, Btn, CodeBoxes, Input, Link, PinPad, Row, Scaffold, Txt } from '@zk/mobile-ui';
import { useRouter, type Href } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ApiError, isSession, request, send } from '../src/api';
import { phoneDetails } from '../src/device';
import { useLocale } from '../src/locale';
import { deviceId, readSession, saveSession } from '../src/session';
import { SignInHero } from '../src/signin-hero';
import { deviceStore } from '../src/store';
import { say } from '../src/text';
import { warning, warningInk, warningSoft, white } from '../src/theme/tokens';

const PENDING = 'zk.rider.pending';
/** Kept after sign-out so the next sign-in on this phone is just the PIN. */
const PIN_PHONE = 'zk.rider.pinPhone';
const PIN_NAME = 'zk.rider.pinName';
/** Signed in by code but the PIN is not chosen yet: finish that before the day opens. */
const NEEDS_PIN = 'zk.rider.needsPin';

type Step = 'loading' | 'pin' | 'phone' | 'code' | 'pending' | 'create' | 'confirm';
type Rider = { name: string; phone: string; hasPin: boolean };

function riderOf(payload: unknown): Rider | null {
  const rider = typeof payload === 'object' && payload !== null && 'rider' in payload ? payload.rider : null;
  if (typeof rider !== 'object' || rider === null || !('name' in rider) || !('phone' in rider)) {
    return null;
  }
  return { name: String(rider.name), phone: String(rider.phone), hasPin: 'hasPin' in rider && rider.hasPin === true };
}

function firstName(name: string): string {
  return name.split(' ')[0] ?? name;
}

/** First time on a phone: number, code (SMS and WhatsApp), then a new PIN. After that: just the PIN. */
export default function SignInScreen() {
  const router = useRouter();
  const { locale, toggle } = useLocale();
  const [step, setStep] = useState<Step>('loading');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [chosen, setChosen] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const store = deviceStore();
    void readSession(store).then(async (session) => {
      const [pending, needsPin, savedPhone, savedName] = await Promise.all([store.get(PENDING), store.get(NEEDS_PIN), store.get(PIN_PHONE), store.get(PIN_NAME)]);
      if (session && needsPin) {
        setStep('create');
      } else if (session) {
        router.replace('/shift' as Href);
      } else if (pending) {
        setStep('pending');
      } else if (savedPhone) {
        setPhone(savedPhone);
        setName(savedName ?? '');
        setStep('pin');
      } else {
        setStep('phone');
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

  const remember = async (rider: Rider) => {
    const store = deviceStore();
    await store.set(PIN_PHONE, rider.phone);
    await store.set(PIN_NAME, firstName(rider.name));
  };

  const accept = async (payload: unknown) => {
    const store = deviceStore();
    if (isSession(payload)) {
      await store.remove(PENDING);
      await saveSession(store, { accessToken: payload.accessToken, refreshToken: payload.refreshToken });
      const rider = riderOf(payload);
      if (rider && !rider.hasPin) {
        setName(firstName(rider.name));
        setPhone(rider.phone);
        await store.set(NEEDS_PIN, '1');
        setPin('');
        setStep('create');
        return;
      }
      if (rider) {
        await remember(rider);
      }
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

  const pinSignIn = (entered: string) =>
    run(async () => {
      const store = deviceStore();
      try {
        await accept(await request('/auth/rider/pin', 'POST', undefined, { phone, pin: entered, deviceId: await deviceId(store) }));
      } catch (error) {
        setPin('');
        if (error instanceof ApiError && (error.reason === 'NO_PIN' || error.reason === 'NEW_DEVICE')) {
          await store.remove(PIN_PHONE);
          setStep('phone');
        }
        if (error instanceof ApiError && error.reason === 'WRONG_PIN') {
          const left = typeof error.body === 'object' && error.body !== null && 'triesLeft' in error.body ? Number(error.body.triesLeft) : 0;
          throw new ApiError(say(locale, 'run.pin.wrong', { count: left }), 401);
        }
        throw error;
      }
    });

  // The fourth digit signs in straight away.
  useEffect(() => {
    if (step === 'pin' && pin.length === 4 && !busy) {
      pinSignIn(pin);
    }
  }, [step, pin, busy]);

  const choosePin = (value: string) => {
    setMessage('');
    if (step === 'create') {
      setPin(value.length === 4 ? '' : value);
      if (value.length === 4) {
        setChosen(value);
        setStep('confirm');
      }
      return;
    }
    setPin(value);
    if (value.length < 4) {
      return;
    }
    if (value !== chosen) {
      setPin('');
      setChosen('');
      setStep('create');
      setMessage(t(locale, 'run.pin.mismatch'));
      return;
    }
    run(async () => {
      try {
        await send('/auth/rider/pin/set', { pin: value });
      } catch (error) {
        setPin('');
        setChosen('');
        setStep('create');
        throw error;
      }
      const store = deviceStore();
      await store.remove(NEEDS_PIN);
      await remember({ name, phone, hasPin: true });
      router.replace('/shift' as Href);
    });
  };

  const useCode = () => {
    setPin('');
    setMessage('');
    setStep('phone');
  };

  const otherNumber = () => {
    const store = deviceStore();
    void store.remove(PIN_PHONE);
    void store.remove(PIN_NAME);
    setPhone('');
    setName('');
    useCode();
  };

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
        step === 'loading' || step === 'pin' || step === 'create' || step === 'confirm' ? undefined : step === 'phone' ? (
          <Btn label={t(locale, 'run.signin.send')} onPress={sendCode} disabled={busy || phone.replace(/\D/g, '').length < 10} />
        ) : step === 'code' ? (
          <Btn label={t(locale, 'run.signin.verify')} onPress={verify} disabled={busy || code.length !== 6} />
        ) : (
          <Btn kind="secondary" label={t(locale, 'run.pending.check')} onPress={check} disabled={busy} />
        )
      }
    >
      {step === 'loading' ? null : step === 'pin' || step === 'create' || step === 'confirm' ? (
        <View style={{ gap: 12, paddingTop: 2 }}>
          <View style={{ gap: 6 }}>
            <Txt v="h1">{step === 'pin' ? (name ? say(locale, 'run.pin.welcome', { name }) : t(locale, 'run.pin.title')) : t(locale, step === 'create' ? 'run.pin.createTitle' : 'run.pin.confirmTitle')}</Txt>
            <Txt v="lead">{step === 'pin' ? say(locale, 'run.pin.lead', { phone }) : t(locale, step === 'create' ? 'run.pin.createLead' : 'run.pin.confirmLead')}</Txt>
          </View>
          {message.length > 0 ? <Banner tone="danger" text={message} /> : null}
          <PinPad value={pin} onChange={step === 'pin' ? setPin : choosePin} eraseLabel={t(locale, 'run.pin.erase')} />
          {step === 'pin' ? (
            <Row style={{ justifyContent: 'space-between', paddingTop: 4 }}>
              <Link label={t(locale, 'run.pin.useCode')} onPress={useCode} />
              <Link label={t(locale, 'run.pin.other')} onPress={otherNumber} />
            </Row>
          ) : null}
        </View>
      ) : (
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
      )}
    </Scaffold>
  );
}
