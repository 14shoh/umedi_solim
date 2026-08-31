import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Table, Tag, Typography, message } from 'antd';
import { CheckCircleOutlined, PlayCircleOutlined } from '@ant-design/icons';
import { queueApi, visitsApi } from '../../api/endpoints';
import { useQueueSocket } from '../../sockets/useQueueSocket';
import { Visit, VisitStatus } from '../../types';

const STATUS_LABEL: Record<VisitStatus, string> = {
  [VisitStatus.WAITING]: 'Ожидает',
  [VisitStatus.CALLED]: 'В кабинете',
  [VisitStatus.COMPLETED]: 'Завершён',
  [VisitStatus.CANCELLED]: 'Отменён',
};

/**
 * Reception's fallback control over every doctor/specialist's queue at once —
 * for when a staff member's own panel isn't working and the queue would
 * otherwise get stuck.
 */
export function QueueControlPage() {
  const [queue, setQueue] = useState<Visit[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [justCalled, setJustCalled] = useState<number | null>(null);

  const reload = useCallback(() => {
    queueApi.full().then(setQueue);
  }, []);

  useEffect(reload, [reload]);

  useQueueSocket({
    onQueueUpdated: (payload: any) => {
      if (payload?.fullQueue) {
        setQueue(payload.fullQueue);
      }
    },
    onPatientCalled: (payload: any) => {
      if (payload?.visitId) {
        setJustCalled(payload.visitId);
        setTimeout(() => setJustCalled(null), 3200);
      }
    },
  });

  const call = async (visitId: number) => {
    setBusyId(visitId);
    try {
      await visitsApi.call(visitId);
      reload();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось вызвать пациента');
    } finally {
      setBusyId(null);
    }
  };

  const complete = async (visitId: number) => {
    setBusyId(visitId);
    try {
      await visitsApi.complete(visitId);
      reload();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось завершить приём');
    } finally {
      setBusyId(null);
    }
  };

  const sorted = [...queue].sort((a, b) => {
    if (a.doctorId !== b.doctorId) {
      return a.doctor.fullName.localeCompare(b.doctor.fullName);
    }
    return a.queueNumber - b.queueNumber;
  });

  return (
    <div>
      <Typography.Title level={3}>Общая очередь</Typography.Title>
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Резервное управление всеми очередями"
        description="Используйте эту страницу, если у врача или исполнителя не работает его собственная панель — здесь можно вызвать следующего или завершить приём за любого, чтобы очередь не застряла."
      />

      <Table<Visit>
        rowKey="id"
        dataSource={sorted}
        scroll={{ x: true }}
        pagination={false}
        columns={[
          { title: '№', dataIndex: 'queueNumber', width: 60 },
          {
            title: 'Пациент',
            render: (_, v) => `${v.patient.firstName} ${v.patient.lastName}`,
          },
          { title: 'Врач / исполнитель', render: (_, v) => v.doctor.fullName },
          { title: 'Кабинет', render: (_, v) => v.doctor.roomNumber ?? '—' },
          {
            title: 'Статус',
            dataIndex: 'status',
            render: (v: VisitStatus) => (
              <Tag color={v === VisitStatus.CALLED ? 'green' : 'default'}>{STATUS_LABEL[v]}</Tag>
            ),
          },
          {
            title: '',
            render: (_, v) =>
              v.status === VisitStatus.WAITING ? (
                <Button
                  size="small"
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  loading={busyId === v.id}
                  onClick={() => call(v.id)}
                >
                  Вызвать
                </Button>
              ) : (
                <Button
                  size="small"
                  icon={<CheckCircleOutlined />}
                  loading={busyId === v.id}
                  onClick={() => complete(v.id)}
                >
                  Завершить
                </Button>
              ),
          },
        ]}
        rowClassName={(v) => (justCalled === v.id ? 'blink-card' : '')}
        locale={{ emptyText: 'Очередь пуста' }}
      />
    </div>
  );
}
