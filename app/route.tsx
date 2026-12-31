import { t } from '@zk/i18n';
import { Badge, Banner, Btn, Card, Empty, Grow, Row, Segmented, Txt } from '@zk/mobile-ui';
import { useRouter, type Href } from 'expo-router';
import { Check, Clock, Navigation, Package, Route as RouteIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { currentRoute, isDone, nextStop, type Route, type Stop } from '../src/day';
import { Page, Progress, SyncPill, Waiting } from '../src/frame';
import { useLocale } from '../src/locale';
import { useRun } from '../src/run';
import { amountOf, distance, metresBetween, money, reasonName, say, slotName } from '../src/text';
import { brand, heroMuted, heroTrack, ink, line, warningSoft, white } from '../src/theme/tokens';
import { currentPlace, type Place } from '../src/track';

export default function RouteScreen() {
  const { locale } = useLocale();
  const { day } = useRun();
  const [chosen, setChosen] = useState<string | null>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const insets = useSafeAreaInsets();
  const routes = day?.routes ?? [];
  const route = routes.find((row) => row.id === chosen) ?? currentRoute(routes);
  const finished = route ? route.stops.filter(isDone).length : 0;
  const total = route?.stops.length ?? 0;

  useEffect(() => {
    void currentPlace()
      .then(setPlace)
      .catch(() => undefined);
  }, []);

  return (
    <Page
      tab="route"
      title={t(locale, 'run.route.title')}
      hero={
        <View style={{ backgroundColor: ink, paddingHorizontal: 20, paddingTop: insets.top + 12, paddingBottom: 18, gap: 10 }}>
          <StatusBar style="light" />
          <Row>
            <Grow>
              {route ? <Txt v="caption" color={heroMuted}>{[slotName(locale, route.slot), route.zones.join(', ')].filter((text) => text.length > 0).join(' · ')}</Txt> : null}
              <Txt v="h1" color={white}>{t(locale, 'run.route.title')}</Txt>
            </Grow>
            <SyncPill />
          </Row>
          {route ? (
            <>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt v="small" color={white}>{say(locale, 'run.done', { done: finished, total })}</Txt>
                <Txt v="label" color={white}>{say(locale, 'run.cashAmount', { amount: money(locale, day?.home.collected ?? 0) })}</Txt>
              </Row>
              <Progress share={total === 0 ? 0 : finished / total} label={t(locale, 'run.progress')} track={heroTrack} />
            </>
          ) : null}
        </View>
      }
    >
      {!day ? <Waiting /> : null}
      {day && !route ? <Empty icon={RouteIcon} title={t(locale, 'run.noRoute')} detail={t(locale, 'run.noRouteLead')} /> : null}
      {routes.length > 1 && route ? (
        <Segmented options={routes.map((row) => ({ value: row.id, label: slotName(locale, row.slot) }))} value={route.id} onChange={setChosen} />
      ) : null}
      {day && route ? <RouteBody route={route} shiftOpen={day.home.shiftOpen} place={place} /> : null}
    </Page>
  );
}

function RouteBody({ route, shiftOpen, place }: { route: Route; shiftOpen: boolean; place: Place | null }) {
  const router = useRouter();
  const { locale } = useLocale();
  const finished = route.stops.filter(isDone);
  const next = nextStop(route);
  const coming = route.stops.filter((stop) => !isDone(stop) && stop.id !== next?.id);
  return (
    <>
      {!shiftOpen && next ? (
        <Card>
          <Banner tone="warning" icon={Clock} text={t(locale, 'run.startFirst')} />
          <Btn small kind="soft" label={t(locale, 'run.start')} onPress={() => router.navigate('/shift' as Href)} />
        </Card>
      ) : null}
      {shiftOpen && !route.loaded ? (
        <Card>
          <Banner tone="warning" icon={Package} text={t(locale, 'run.loadFirst')} />
          <Btn small kind="soft" label={t(locale, 'run.load.title')} onPress={() => router.navigate('/load' as Href)} />
        </Card>
      ) : null}
      {next ? (
        <NextCard stop={next} place={place} />
      ) : (
        <Card>
          <Empty icon={Check} title={t(locale, 'run.allDone')} detail={t(locale, 'run.allDoneLead')} />
          <Btn kind="dark" label={t(locale, 'run.end')} onPress={() => router.push('/end' as Href)} />
        </Card>
      )}
      {coming.length > 0 ? <StopList title={t(locale, 'run.coming')} stops={coming} /> : null}
      {finished.length > 0 ? <StopList title={t(locale, 'run.finished')} stops={finished} cards /> : null}
    </>
  );
}

function NextCard({ stop, place }: { stop: Stop; place: Place | null }) {
  const router = useRouter();
  const { locale } = useLocale();
  const metres = metresBetween(place, stop.lat, stop.lng);
  return (
    <Card style={{ padding: 18, gap: 10, borderColor: brand, borderWidth: 1.5 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="eyebrow" color={brand}>{say(locale, 'run.next', { number: stop.index })}</Txt>
        {metres === null ? null : <Txt v="caption">{distance(locale, metres)}</Txt>}
      </Row>
      <Txt v="h3">{stop.name}</Txt>
      <Txt>{stop.address}</Txt>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        <Badge label={amountOf(stop.qty, stop.unit)} />
        {stop.extras.map((extra) => (
          <Badge key={`${extra.name}${extra.unit}`} tone="warning" label={`+ ${amountOf(extra.qty, `${extra.name} ${extra.unit}`)}`} />
        ))}
        <Badge tone="neutral" label={payLabel(locale, stop)} />
      </Row>
      {stop.instructions.length > 0 ? (
        <View style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, backgroundColor: warningSoft }}>
          <Txt v="small">{stop.instructions}</Txt>
        </View>
      ) : null}
      <Row gap={8}>
        <Btn grow kind="secondary" icon={Navigation} label={t(locale, 'run.navigate')} onPress={() => router.push(`/stop/${stop.id}/map` as Href)} />
        <Btn grow label={t(locale, 'run.atDoor')} onPress={() => router.push(`/stop/${stop.id}` as Href)} />
      </Row>
    </Card>
  );
}

function payLabel(locale: 'en' | 'ur', stop: Stop): string {
  if (stop.wallet !== null) {
    return t(locale, 'run.walletNoCash');
  }
  return stop.cashDue > 0 ? say(locale, 'run.cashDue', { amount: money(locale, stop.cashDue) }) : t(locale, 'run.noCash');
}

function StopList({ title, stops, cards }: { title: string; stops: readonly Stop[]; cards?: boolean }) {
  return (
    <View style={{ gap: 10 }}>
      <Txt v="eyebrow">{title}</Txt>
      {cards ? (
        stops.map((stop) => <StopRow key={stop.id} stop={stop} />)
      ) : (
        <View style={{ borderRadius: 16, borderWidth: 1, borderColor: line, backgroundColor: white, overflow: 'hidden' }}>
          {stops.map((stop, index) => (
            <StopRow key={stop.id} stop={stop} first={index === 0} inset />
          ))}
        </View>
      )}
    </View>
  );
}

function StopRow({ stop, first, inset }: { stop: Stop; first?: boolean; inset?: boolean }) {
  const router = useRouter();
  const { locale } = useLocale();
  const title = `${stop.index} · ${stop.name}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => router.push(`/stop/${stop.id}` as Href)}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: 64,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: inset ? 0 : 16,
        borderWidth: inset ? 0 : 1,
        borderTopWidth: inset && !first ? 1 : inset ? 0 : 1,
        borderColor: line,
        backgroundColor: white,
      }}
    >
      <Grow>
        <Txt v="strong" style={{ fontSize: 14 }}>{title}</Txt>
        <Txt v="caption">{stop.address}</Txt>
      </Grow>
      <Txt v="small">{amountOf(stop.qty, stop.unit)}</Txt>
      <RowBadge stop={stop} />
    </Pressable>
  );

  function RowBadge({ stop: row }: { stop: Stop }) {
    if (row.status === 'DELIVERED') {
      return <Badge tone="success" label={t(locale, 'run.delivered')} />;
    }
    if (isDone(row)) {
      return <Badge tone="danger" label={row.status === 'FAILED' ? reasonName(locale, row.reason) : t(locale, 'run.failed')} />;
    }
    if (row.extras.length > 0) {
      return <Badge tone="warning" label={`+ ${row.extras.map((extra) => extra.name).join(', ')}`} />;
    }
    return row.cashDue > 0 ? <Badge tone="warning" label={t(locale, 'run.cash')} /> : null;
  }
}
