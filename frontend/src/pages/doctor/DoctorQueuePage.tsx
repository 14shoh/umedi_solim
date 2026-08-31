import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Empty, List, Tag, Typography, message } from 'antd';
import { CheckCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { queueApi, visitsApi } from '../../api/endpoints';
import { useQueueSocket } from '../../sockets/useQueueSocket';
import { useAuth } from '../../auth/AuthContext';
import { Visit, VisitStatus } from '../../types';

export function DoctorQueuePage() {
  const { user } = useAuth();
  const doctorId = user!.doctorId!;
  const [queue, setQueue] = useState<Visit[]>([]);
  const [busy, setBusy] = useState(false);
  const [justCalled, setJustCalled] = useState<number | null>(null);

  const reload = useCallback(() => {
    queueApi.forDoctor(doctorId).then(setQueue);
  }, [doctorId]);

  useEffect(reload, [reload]);

  useQueueSocket({
    onQueueUpdated: (payload: any) => {
      if (payload?.doctorQueue) {
        setQueue(payload.doctorQueue);
      }
    },
    onPatientCalled: (payload: any) => {
      if (payload?.doctorId === doctorId) {
        setJustCalled(payload.visitId);
        setTimeout(() => setJustCalled(null), 3200);
      }
    },
  });

  const waiting = queue.filter((v) => v.status === VisitStatus.WAITING);
  const called = queue.find((v) => v.status === VisitStatus.CALLED);

  const callNext = async () => {
    const next = waiting[0];
    if (!next) return;
    setBusy(true);
    try {
      await visitsApi.call(next.id);
      reload();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось вызвать пациента');
    } finally {
      setBusy(false);
    }
  };

  const completeCurrent = async () => {
    if (!called) return;
    setBusy(true);
    try {
      await visitsApi.complete(called.id);
      reload();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось завершить приём');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <Typography.Title level={3}>Моя очередь</Typography.Title>

      <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
        <Button
          type="primary"
          size="large"
          icon={<PlayCircleOutlined />}
          disabled={!waiting.length || !!called}
          loading={busy}
          onClick={callNext}
          style={{ minWidth: 220, height: 56, fontSize: 18 }}
        >
          Пригласить следующего
        </Button>
        <Button
          size="large"
          icon={<CheckCircleOutlined />}
          disabled={!called}
          loading={busy}
          onClick={completeCurrent}
          style={{ minWidth: 220, height: 56, fontSize: 18 }}
        >
          Завершить приём
        </Button>
      </div>

      {queue.length === 0 ? (
        <Empty description="Очередь пуста" />
      ) : (
        <Card>
          <List
            dataSource={queue}
            renderItem={(visit) => (
              <List.Item
                className={justCalled === visit.id ? 'blink-card' : undefined}
                style={{ padding: '12px 16px' }}
              >
                <List.Item.Meta
                  title={`№${visit.queueNumber} — ${visit.patient.firstName} ${visit.patient.lastName}`}
                  description={
                    visit.patient.birthYear ? `Год рождения: ${visit.patient.birthYear}` : undefined
                  }
                />
                <Tag color={visit.status === VisitStatus.CALLED ? 'green' : 'default'}>
                  {visit.status === VisitStatus.CALLED ? 'В кабинете' : 'Ожидает'}
                </Tag>
              </List.Item>
            )}
          />
        </Card>
      )}
    </div>
  );
}
