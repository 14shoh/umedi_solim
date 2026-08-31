import { useEffect, useState } from 'react';
import { Card, Col, Row, Segmented, Statistic, Table, Typography } from 'antd';
import dayjs from 'dayjs';
import { salaryPaymentsApi, statsApi } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { DoctorReportRow, SalaryPayment } from '../../types';

type Period = 'day' | 'week' | 'month';

export function DoctorHistoryPage() {
  const { user } = useAuth();
  const doctorId = user!.doctorId!;
  const [period, setPeriod] = useState<Period>('month');
  const [report, setReport] = useState<DoctorReportRow | null>(null);
  const [payments, setPayments] = useState<SalaryPayment[]>([]);

  useEffect(() => {
    statsApi.doctors({ by: period, doctorId }).then((rows) => setReport(rows[0] ?? null));
  }, [period, doctorId]);

  useEffect(() => {
    salaryPaymentsApi.list(doctorId).then(setPayments);
  }, [doctorId]);

  return (
    <div>
      <Typography.Title level={3}>История и заработок</Typography.Title>
      <Segmented
        value={period}
        onChange={(v) => setPeriod(v as Period)}
        options={[
          { label: 'День', value: 'day' },
          { label: 'Неделя', value: 'week' },
          { label: 'Месяц', value: 'month' },
        ]}
        style={{ marginBottom: 16 }}
      />

      <Row gutter={[16, 16]}>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Выручка" value={report?.revenue ?? 0} suffix="с." />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Мои расходы" value={report?.personalExpenses ?? 0} suffix="с." />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Начислено" value={report?.commissionEarned ?? 0} suffix="с." />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="Остаток к выплате"
              value={report?.remainingToPay ?? 0}
              suffix="с."
              valueStyle={{ color: (report?.remainingToPay ?? 0) > 0 ? '#cf1322' : '#3f8600' }}
            />
          </Card>
        </Col>
      </Row>

      <Card title="История выплат" style={{ marginTop: 24 }}>
        <Table<SalaryPayment>
          rowKey="id"
          dataSource={payments}
          pagination={false}
          columns={[
            {
              title: 'Период',
              render: (_, p) =>
                `${dayjs(p.periodStart).format('DD.MM.YYYY')} — ${dayjs(p.periodEnd).format('DD.MM.YYYY')}`,
            },
            { title: 'Выплачено', dataIndex: 'amountPaid', render: (v) => `${v} с.` },
            { title: 'Примечание', dataIndex: 'note' },
          ]}
        />
      </Card>
    </div>
  );
}
