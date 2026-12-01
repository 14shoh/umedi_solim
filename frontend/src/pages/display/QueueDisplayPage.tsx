import { useCallback, useEffect, useMemo, useState } from 'react';
import '@fontsource-variable/onest';
import dayjs from 'dayjs';
import 'dayjs/locale/ru';
import { queueApi } from '../../api/endpoints';
import { useQueueSocket } from '../../sockets/useQueueSocket';
import { QueueDisplayEntry, VisitStatus } from '../../types';
import { Call, useAnnouncer } from './useAnnouncer';
import { useFlip } from './useFlip';
import './display.css';

/** Two patients per row, three rows: readable from the far end of the hall. */
const PAGE_SIZE = 6;
const PAGE_MS = 10_000;
const REFRESH_MS = 60_000;

/** Called patients first (the latest on top), then everyone else by number. */
function sortForDisplay(entries: QueueDisplayEntry[]): QueueDisplayEntry[] {
  const isCalled = (e: QueueDisplayEntry) => e.status === VisitStatus.CALLED;
  return [...entries].sort((a, b) => {
    if (isCalled(a) !== isCalled(b)) return isCalled(a) ? -1 : 1;
    if (isCalled(a)) return (b.calledAt ?? '').localeCompare(a.calledAt ?? '');
    return a.queueNumber - b.queueNumber;
  });
}

/** Long names shrink instead of being cut off. */
function nameSizeClass(name: string): string {
  if (name.length > 30) return 'is-longest';
  return name.length > 20 ? 'is-long' : '';
}

function Clock() {
  const [now, setNow] = useState(() => dayjs());
  useEffect(() => {
    const timer = setInterval(() => setNow(dayjs()), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <div className="qd-clock">
      <span className="qd-clock-date">{now.locale('ru').format('dddd, D MMMM')}</span>
      <span className="qd-clock-time">{now.format('HH:mm')}</span>
    </div>
  );
}

function PatientCard({
  entry,
  index,
  isNext,
}: {
  entry: QueueDisplayEntry;
  index: number;
  isNext: boolean;
}) {
  const called = entry.status === VisitStatus.CALLED;
  const status = called ? 'Приглашается' : isNext ? 'Следующий' : 'Ожидает';
  return (
    <div className="qd-slot" data-flip={entry.visitId}>
      <div
        // A new key on status change restarts the entrance and the five blinks.
        key={entry.status}
        className={`qd-card ${called ? 'is-called' : ''} ${isNext ? 'is-next' : ''}`}
        style={{ animationDelay: `${index * 90}ms` }}
      >
        <div className="qd-number">{entry.queueNumber}</div>
        <div className="qd-info">
          <div className="qd-status">
            <i className="qd-dot" />
            {status}
          </div>
          <div className={`qd-name ${nameSizeClass(entry.patientName)}`}>{entry.patientName}</div>
          <div className="qd-doctor">{entry.doctorName}</div>
        </div>
        {entry.roomNumber && (
          <div className="qd-room">
            <span>Кабинет</span>
            <b className={entry.roomNumber.length > 3 ? 'is-long' : ''}>{entry.roomNumber}</b>
          </div>
        )}
      </div>
    </div>
  );
}

function Invitation({ call }: { call: Call }) {
  return (
    <div className="qd-invite" key={`${call.visitId}:${call.calledAt}`}>
      <div className="qd-invite-rings">
        <i />
        <i />
        <i />
      </div>
      <div className="qd-invite-body">
        <div className="qd-invite-title">Приглашается пациент</div>
        <div className="qd-invite-number">№ {call.queueNumber}</div>
        <div className={`qd-invite-name ${nameSizeClass(call.patientName)}`}>
          {call.patientName}
        </div>
        <div className="qd-invite-place">
          {call.roomNumber && <b>Кабинет {call.roomNumber}</b>}
          <span>{call.doctorName}</span>
        </div>
        <div className="qd-wave">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ animationDelay: `${-i * 0.17}s` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function QueueDisplayPage() {
  const [entries, setEntries] = useState<QueueDisplayEntry[]>([]);
  const [page, setPage] = useState(0);
  const { current, announce, soundReady, enableSound } = useAnnouncer();

  const reload = useCallback(() => {
    queueApi.display().then(setEntries).catch(() => undefined);
  }, []);

  useEffect(() => {
    reload();
    // The TV stays on for days: recover on its own if an update was missed.
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const { connected } = useQueueSocket({
    display: true,
    onConnect: reload,
    onQueueUpdated: (payload: any) => {
      if (Array.isArray(payload)) {
        setEntries(payload);
      }
    },
    onPatientCalled: (payload: any) => announce(payload),
  });

  // Any key on the remote or any click unlocks the sound.
  useEffect(() => {
    if (soundReady) return undefined;
    window.addEventListener('keydown', enableSound);
    window.addEventListener('click', enableSound);
    return () => {
      window.removeEventListener('keydown', enableSound);
      window.removeEventListener('click', enableSound);
    };
  }, [soundReady, enableSound]);

  const sorted = useMemo(() => sortForDisplay(entries), [entries]);
  const nextIds = useMemo(() => {
    const doctors = new Set<string>();
    const ids = new Set<number>();
    sorted.forEach((e) => {
      const queue = `${e.doctorName}|${e.roomNumber}`;
      if (e.status === VisitStatus.WAITING && !doctors.has(queue)) {
        doctors.add(queue);
        ids.add(e.visitId);
      }
    });
    return ids;
  }, [sorted]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const activePage = page % pageCount;
  useEffect(() => {
    // Hold the page still while a patient is being invited.
    if (pageCount < 2 || current) return undefined;
    const timer = setInterval(() => setPage((p) => (p + 1) % pageCount), PAGE_MS);
    return () => clearInterval(timer);
  }, [pageCount, current]);

  // After an invitation, return to the first page, where the called card is.
  useEffect(() => {
    if (current) setPage(0);
  }, [current]);

  const visible = sorted.slice(activePage * PAGE_SIZE, (activePage + 1) * PAGE_SIZE);
  const grid = useFlip<HTMLDivElement>(
    `${activePage}/${visible.map((e) => e.visitId).join(',')}`,
  );
  const waitingCount = sorted.filter((e) => e.status === VisitStatus.WAITING).length;

  return (
    <div className="qd">
      <div className="qd-aurora">
        <i />
        <i />
        <i />
      </div>

      <header className="qd-header">
        <div>
          <h1>Электронная очередь</h1>
          <p>
            {connected ? (
              <>
                Ожидают приёма: <b>{waitingCount}</b>
              </>
            ) : (
              'Восстанавливаем связь…'
            )}
          </p>
        </div>
        <Clock />
      </header>

      {visible.length === 0 ? (
        <div className="qd-empty">
          <svg viewBox="0 0 600 100" aria-hidden="true">
            <path d="M0 50h190l18-16 18 16h28l14 12 20-56 22 86 16-42h28l20-20 22 20h204" />
          </svg>
          <h2>Очередь пуста</h2>
        </div>
      ) : (
        <div className="qd-grid" ref={grid}>
          {visible.map((entry, index) => (
            <PatientCard
              key={entry.visitId}
              entry={entry}
              index={index}
              isNext={nextIds.has(entry.visitId)}
            />
          ))}
        </div>
      )}

      <footer className="qd-footer">
        {pageCount > 1 && (
          <div className="qd-pages">
            {Array.from({ length: pageCount }, (_, i) => (
              <i key={i} className={i === activePage ? 'is-active' : ''} />
            ))}
          </div>
        )}
        {!soundReady && (
          <button type="button" className="qd-sound" autoFocus onClick={enableSound}>
            Нажмите ОК, чтобы включить голос
          </button>
        )}
      </footer>

      {current && <Invitation call={current} />}
    </div>
  );
}
