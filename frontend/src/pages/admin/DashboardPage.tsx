import { useEffect, useState } from 'react';
import { Card, Col, Row, Statistic, Table, Typography, Tag, Spin } from 'antd';
import { Column } from '@ant-design/plots';
import { statsApi } from '../../api/endpoints';
import { DoctorReportRow, StatsSummary } from '../../types';

export function DashboardPage() {
  const [day, setDay] = useState<StatsSummary | null>(null);
  const [week, setWeek] = useState<StatsSummary | null>(null);
  const [month, setMonth] = useState<StatsSummary | null>(null);
  const [doctorReport, setDoctorReport] = useState<DoctorReportRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      statsApi.summary({ by: 'day' }),
      statsApi.summary({ by: 'week' }),
      statsApi.summary({ by: 'month' }),
      statsApi.doctors({ by: 'month' }),
    ])
      .then(([d, w, m, doctors]) => {
        setDay(d);
        setWeek(w);
        setMonth(m);
        setDoctorReport(doctors);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Spin size="large" style={{ display: 'block', marginTop: 80 }} />;
  }

  const chartData = [
    { period: 'Сегодня', value: day?.totalRevenue ?? 0, type: 'Выручка' },
    { period: 'Неделя', value: week?.totalRevenue ?? 0, type: 'Выручка' },
    { period: 'Месяц', value: month?.totalRevenue ?? 0, type: 'Выручка' },
    { period: 'Сегодня', value: day?.netProfit ?? 0, type: 'Чистая прибыль' },
    { period: 'Неделя', value: week?.netProfit ?? 0, type: 'Чистая прибыль' },
    { period: 'Месяц', value: month?.netProfit ?? 0, type: 'Чистая прибыль' },
  ];

  return (
    <div>
      <Typography.Title level={3}>Дашборд клиники</Typography.Title>
      <Row gutter={[16, 16]}>
        {[
          { label: 'Сегодня', data: day },
          { label: 'Неделя', data: week },
          { label: 'Месяц', data: month },
        ].map(({ label, data }) => (
          <Col xs={24} sm={12} lg={8} key={label}>
            <Card title={label}>
              <Statistic title="Пациентов обслужено" value={data?.visitsServed ?? 0} />
              <Statistic
                title="Выручка"
                value={data?.totalRevenue ?? 0}
                suffix="сомони"
                style={{ marginTop: 12 }}
              />
              <Statistic
                title="Чистая прибыль"
                value={data?.netProfit ?? 0}
                suffix="сомони"
                valueStyle={{ color: (data?.netProfit ?? 0) >= 0 ? '#3f8600' : '#cf1322' }}
                style={{ marginTop: 12 }}
              />
            </Card>
          </Col>
        ))}
      </Row>

      <Card title="Выручка и прибыль по периодам" style={{ marginTop: 24 }}>
        <Column
          data={chartData}
          xField="period"
          yField="value"
          seriesField="type"
          isGroup
          height={280}
          legend={{ position: 'top' }}
        />
      </Card>

      <Card title="Комиссии врачей за текущий месяц" style={{ marginTop: 24 }}>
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
            { title: 'Начислено', dataIndex: 'commissionEarned', render: (v) => `${v} с.` },
            { title: 'Выплачено', dataIndex: 'amountPaid', render: (v) => `${v} с.` },
            {
              title: 'Остаток',
              dataIndex: 'remainingToPay',
              render: (v) => (
                <Tag color={v > 0 ? 'orange' : 'green'}>{v > 0 ? `${v} с. к выплате` : 'Выплачено полностью'}</Tag>
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}
