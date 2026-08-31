import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Form,
  InputNumber,
  Modal,
  Row,
  Segmented,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import dayjs from 'dayjs';
import { salaryPaymentsApi, statsApi } from '../../api/endpoints';
import { DoctorReportRow, StatsSummary } from '../../types';

type Period = 'day' | 'week' | 'month';

export function ReportsPage() {
  const [period, setPeriod] = useState<Period>('month');
  const [summary, setSummary] = useState<StatsSummary | null>(null);
  const [doctorReport, setDoctorReport] = useState<DoctorReportRow[]>([]);
  const [payoutTarget, setPayoutTarget] = useState<DoctorReportRow | null>(null);
  const [payoutForm] = Form.useForm();

  const reload = () => {
    statsApi.summary({ by: period }).then(setSummary);
    statsApi.doctors({ by: period }).then(setDoctorReport);
  };

  useEffect(reload, [period]);

  const payout = async () => {
    const values = await payoutForm.validateFields();
    const now = dayjs();
    const periodStart =
      period === 'month' ? now.startOf('month') : period === 'week' ? now.startOf('week') : now.startOf('day');
    await salaryPaymentsApi.create({
      doctorId: payoutTarget!.doctorId,
      periodStart: periodStart.format('YYYY-MM-DD'),
      periodEnd: now.format('YYYY-MM-DD'),
      amountPaid: values.amount,
    });
    message.success('Выплата зарегистрирована');
    setPayoutTarget(null);
    reload();
  };

  return (
    <div>
      <Typography.Title level={3}>Отчёты</Typography.Title>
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

      <Row gutter={16}>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Пациентов" value={summary?.visitsServed ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Выручка" value={summary?.totalRevenue ?? 0} suffix="с." />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic title="Общие расходы" value={summary?.generalExpenses ?? 0} suffix="с." />
          </Card>
        </Col>
        <Col xs={12} md={6}>
          <Card>
            <Statistic
              title="Чистая прибыль"
              value={summary?.netProfit ?? 0}
              suffix="с."
              valueStyle={{ color: (summary?.netProfit ?? 0) >= 0 ? '#3f8600' : '#cf1322' }}
            />
          </Card>
        </Col>
      </Row>

      <Card title="По врачам" style={{ marginTop: 24 }}>
        <Table<DoctorReportRow>
          rowKey="doctorId"
          dataSource={doctorReport}
          pagination={false}
          scroll={{ x: true }}
          columns={[
            { title: 'Врач', dataIndex: 'doctorName' },
            { title: 'Выручка', dataIndex: 'revenue', render: (v) => `${v} с.` },
            {
              title: 'Персональные расходы',
              dataIndex: 'personalExpenses',
              render: (v) => `${v} с.`,
            },
            { title: 'Чистая база', dataIndex: 'netBase', render: (v) => `${v} с.` },
            { title: 'Начислено', dataIndex: 'commissionEarned', render: (v) => `${v} с.` },
            { title: 'Выплачено', dataIndex: 'amountPaid', render: (v) => `${v} с.` },
            {
              title: 'Остаток',
              dataIndex: 'remainingToPay',
              render: (v) => (
                <Tag color={v > 0 ? 'orange' : 'green'}>{v > 0 ? `${v} с.` : 'Выплачено'}</Tag>
              ),
            },
            {
              title: '',
              render: (_, row) => (
                <Button
                  size="small"
                  disabled={row.remainingToPay <= 0}
                  onClick={() => {
                    setPayoutTarget(row);
                    payoutForm.setFieldsValue({ amount: row.remainingToPay });
                  }}
                >
                  Выплатить
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title={`Выплата — ${payoutTarget?.doctorName ?? ''}`}
        open={!!payoutTarget}
        onCancel={() => setPayoutTarget(null)}
        onOk={payout}
        okText="Подтвердить выплату"
      >
        <Form form={payoutForm} layout="vertical">
          <Form.Item name="amount" label="Сумма выплаты (сомони)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
