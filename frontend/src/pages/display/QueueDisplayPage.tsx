import { useEffect, useState } from 'react';
import { Typography } from 'antd';
import { queueApi } from '../../api/endpoints';
import { useQueueSocket } from '../../sockets/useQueueSocket';
import { QueueDisplayEntry, VisitStatus } from '../../types';

export function QueueDisplayPage() {
  const [entries, setEntries] = useState<QueueDisplayEntry[]>([]);
  const [blinking, setBlinking] = useState<number | null>(null);

  useEffect(() => {
    queueApi.display().then(setEntries);
  }, []);

  useQueueSocket({
    display: true,
    onQueueUpdated: (payload: any) => {
      if (Array.isArray(payload)) {
        setEntries(payload);
      }
    },
    onPatientCalled: (payload: any) => {
      setBlinking(payload.visitId);
      setTimeout(() => setBlinking(null), 3200);
    },
  });

  return (
    <div
      style={{
        minHeight: '100vh',
        background: '#0b1f3a',
        color: '#fff',
        padding: '32px 48px',
      }}
    >
      <Typography.Title style={{ color: '#fff', textAlign: 'center', marginBottom: 32 }}>
        Электронная очередь
      </Typography.Title>

      {entries.length === 0 ? (
        <Typography.Title level={3} style={{ color: '#8aa2c8', textAlign: 'center' }}>
          Очередь пуста
        </Typography.Title>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 24,
          }}
        >
          {entries.map((entry) => (
            <div
              key={entry.visitId}
              className={blinking === entry.visitId ? 'blink-card' : undefined}
              style={{
                background: entry.status === VisitStatus.CALLED ? '#1d4e2f' : '#132c52',
                border:
                  entry.status === VisitStatus.CALLED ? '3px solid #52c41a' : '2px solid #22407a',
                borderRadius: 16,
                padding: '24px 28px',
              }}
            >
              <div style={{ fontSize: 56, fontWeight: 700, lineHeight: 1 }}>
                №{entry.queueNumber}
              </div>
              <div style={{ fontSize: 30, marginTop: 12 }}>{entry.patientName}</div>
              <div style={{ fontSize: 22, marginTop: 8, color: '#a8c1ea' }}>
                {entry.doctorName}
                {entry.roomNumber ? ` · кабинет ${entry.roomNumber}` : ''}
              </div>
              <div style={{ fontSize: 20, marginTop: 12, fontWeight: 600 }}>
                {entry.status === VisitStatus.CALLED ? 'ПРИГЛАШАЕТСЯ' : 'Ожидает'}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
