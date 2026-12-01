import { useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Row,
  Segmented,
  Select,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { DollarOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { doctorsApi, patientsApi, paymentsApi, servicesApi, statsApi, visitsApi } from '../../api/endpoints';
import { PatientFormModal } from '../../components/PatientFormModal';
import {
  Doctor,
  Patient,
  PatientStats,
  PatientStatsVisitRow,
  Service,
  StaffType,
  VisitServiceItem,
  VisitServiceStatus,
  VisitStatus,
} from '../../types';

const { RangePicker } = DatePicker;
type Period = 'day' | 'week' | 'month' | 'custom';

const STATUS_LABEL: Record<VisitStatus, string> = {
  [VisitStatus.WAITING]: 'Ожидает',
  [VisitStatus.CALLED]: 'В кабинете',
  [VisitStatus.COMPLETED]: 'Завершён',
  [VisitStatus.CANCELLED]: 'Отменён',
};

function VisitServicesModal({
  visitId,
  visitDoctorId,
  doctors,
  services,
  onClose,
  onChanged,
}: {
  visitId: number;
  visitDoctorId: number;
  doctors: Doctor[];
  services: Service[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [items, setItems] = useState<VisitServiceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [form] = Form.useForm();

  const reload = () => {
    setLoading(true);
    visitsApi
      .getServices(visitId)
      .then(setItems)
      .finally(() => setLoading(false));
  };

  useEffect(reload, [visitId]);

  const pay = async (visitServiceId: number) => {
    try {
      await paymentsApi.create({ visitServiceId });
      message.success('Оплата принята');
      reload();
      onChanged();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось принять оплату');
    }
  };

  const addAndPay = async () => {
    const values = await form.validateFields();
    try {
      const entry = await visitsApi.addService(visitId, {
        serviceId: values.serviceId,
        doctorId: values.doctorId,
        supervisingDoctorId: values.supervisingDoctorId,
      });
      if (values.payNow) {
        await paymentsApi.create({ visitServiceId: entry.id });
      }
      message.success('Услуга добавлена');
      form.resetFields();
      reload();
      onChanged();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось добавить услугу');
    }
  };

  return (
    <Modal title="Услуги и оплата" open onCancel={onClose} footer={null} width={640}>
      <Table<VisitServiceItem>
        size="small"
        rowKey="id"
        loading={loading}
        dataSource={items}
        pagination={false}
        style={{ marginBottom: 24 }}
        columns={[
          { title: 'Услуга', render: (_, i) => i.service?.name },
          { title: 'Исполнитель', render: (_, i) => i.doctor?.fullName },
          { title: 'Цена', dataIndex: 'price', render: (v) => `${v} с.` },
          {
            title: 'Статус',
            dataIndex: 'status',
            render: (v: VisitServiceStatus) => (
              <Tag color={v === VisitServiceStatus.COMPLETED ? 'green' : 'orange'}>
                {v === VisitServiceStatus.COMPLETED ? 'Оплачено' : 'Не оплачено'}
              </Tag>
            ),
          },
          {
            title: '',
            render: (_, i) =>
              i.status === VisitServiceStatus.PENDING ? (
                <Button size="small" icon={<DollarOutlined />} onClick={() => pay(i.id)}>
                  Оплатить
                </Button>
              ) : null,
          },
        ]}
      />

      <Typography.Title level={5}>Добавить услугу</Typography.Title>
      <Form form={form} layout="vertical" initialValues={{ doctorId: visitDoctorId, payNow: true }}>
        <Form.Item name="doctorId" label="Кто выполняет" rules={[{ required: true }]}>
          <Select
            showSearch
            optionFilterProp="label"
            onChange={() => form.resetFields(['serviceId', 'supervisingDoctorId'])}
            options={doctors.map((d) => ({
              value: d.id,
              label: `${d.fullName} — ${d.type === StaffType.DOCTOR ? 'Врач' : 'Исполнитель'}`,
            }))}
          />
        </Form.Item>
        <Form.Item noStyle shouldUpdate={(prev, cur) => prev.doctorId !== cur.doctorId}>
          {({ getFieldValue }) => {
            const performer = doctors.find((d) => d.id === getFieldValue('doctorId'));
            const own = services.filter((s) => performer?.services.some((ps) => ps.id === s.id));
            return (
              <Form.Item name="serviceId" label="Услуга" rules={[{ required: true }]}>
                <Select
                  placeholder="Выберите услугу"
                  notFoundContent="Для этого специалиста не выбраны услуги (страница «Врачи и специалисты»)"
                  options={own.map((s) => ({ value: s.id, label: `${s.name} — ${s.price} с.` }))}
                />
              </Form.Item>
            );
          }}
        </Form.Item>
        <Form.Item
          noStyle
          shouldUpdate={(prev, cur) => prev.doctorId !== cur.doctorId || prev.serviceId !== cur.serviceId}
        >
          {({ getFieldValue }) => {
            const performer = doctors.find((d) => d.id === getFieldValue('doctorId'));
            if (performer?.type !== StaffType.SPECIALIST) return null;
            const service = services.find((s) => s.id === getFieldValue('serviceId'));
            return (
              <Form.Item
                name="supervisingDoctorId"
                label="Врач, который тоже получит долю (необязательно)"
                extra={
                  service
                    ? `Получит ${Number(service.doctorSharePercent)}% от оплаты за «${service.name}» (настроено в каталоге услуг) — независимо от дохода исполнителя.`
                    : 'Сначала выберите услугу выше.'
                }
              >
                <Select
                  allowClear
                  placeholder="Не выбрано"
                  options={doctors
                    .filter((d) => d.type === StaffType.DOCTOR)
                    .map((d) => ({ value: d.id, label: d.fullName }))}
                />
              </Form.Item>
            );
          }}
        </Form.Item>
        <Form.Item name="payNow" initialValue={true}>
          <Select
            options={[
              { value: true, label: 'Оплатить сразу' },
              { value: false, label: 'Добавить без оплаты' },
            ]}
          />
        </Form.Item>
        <Button type="primary" icon={<PlusOutlined />} onClick={addAndPay} block>
          Добавить услугу
        </Button>
      </Form>
    </Modal>
  );
}

export function PatientsPage() {
  const [period, setPeriod] = useState<Period>('day');
  const [range, setRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [stats, setStats] = useState<PatientStats | null>(null);

  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState<Patient[]>([]);

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [activeVisit, setActiveVisit] = useState<{ id: number; doctorId: number } | null>(null);
  const [addPatientOpen, setAddPatientOpen] = useState(false);

  const reloadStats = () => {
    if (period === 'custom') {
      if (!range) return;
      statsApi
        .patients({
          by: 'day',
          from: range[0].format('YYYY-MM-DD'),
          to: range[1].format('YYYY-MM-DD'),
        })
        .then(setStats);
    } else {
      statsApi.patients({ by: period }).then(setStats);
    }
  };

  useEffect(reloadStats, [period, range]);

  useEffect(() => {
    doctorsApi.list().then(setDoctors);
    servicesApi.list().then(setServices);
  }, []);

  const reloadPatients = () => {
    if (query.trim().length >= 2) {
      patientsApi.search(query.trim()).then(setPatients);
    } else {
      patientsApi.list().then(setPatients);
    }
  };

  useEffect(reloadPatients, [query]);

  return (
    <div>
      <Typography.Title level={3}>Пациенты</Typography.Title>

      <Segmented
        value={period}
        onChange={(v) => setPeriod(v as Period)}
        options={[
          { label: 'Сегодня', value: 'day' },
          { label: 'Неделя', value: 'week' },
          { label: 'Месяц', value: 'month' },
          { label: 'Свой период', value: 'custom' },
        ]}
        style={{ marginBottom: 16 }}
      />
      {period === 'custom' && (
        <div style={{ marginBottom: 16 }}>
          <RangePicker
            value={range}
            onChange={(v) => setRange(v as [Dayjs, Dayjs] | null)}
            format="DD.MM.YYYY"
          />
        </div>
      )}

      <Row gutter={16}>
        <Col xs={12} md={8}>
          <Card>
            <Statistic title="Пациентов пришло" value={stats?.visitsCount ?? 0} />
          </Card>
        </Col>
        <Col xs={12} md={8}>
          <Card>
            <Statistic title="Из них новых" value={stats?.newPatientsCount ?? 0} />
          </Card>
        </Col>
      </Row>

      <Card title="Визиты за период" style={{ marginTop: 24 }}>
        <Table<PatientStatsVisitRow>
          rowKey="visitId"
          dataSource={stats?.visits ?? []}
          scroll={{ x: true }}
          pagination={{ pageSize: 10 }}
          columns={[
            {
              title: 'Дата',
              dataIndex: 'createdAt',
              render: (v) => dayjs(v).format('DD.MM.YYYY HH:mm'),
            },
            { title: 'Пациент', dataIndex: 'patientName' },
            { title: 'Телефон', dataIndex: 'phone', render: (v) => v ?? '—' },
            { title: 'Врач', dataIndex: 'doctorName' },
            {
              title: 'Статус',
              dataIndex: 'status',
              render: (v: VisitStatus) => (
                <Tag color={v === VisitStatus.COMPLETED ? 'green' : v === VisitStatus.CALLED ? 'blue' : 'default'}>
                  {STATUS_LABEL[v]}
                </Tag>
              ),
            },
            {
              title: 'Скидка',
              dataIndex: 'discountApplied',
              render: (v) => (v ? <Tag color="gold">-50%</Tag> : null),
            },
            {
              title: 'Оплачено',
              dataIndex: 'amountPaid',
              render: (v: number) => (
                <Tag color={v > 0 ? 'green' : 'default'}>{v > 0 ? `${v} с.` : 'Не оплачено'}</Tag>
              ),
            },
            {
              title: '',
              render: (_, row) => (
                <Button
                  size="small"
                  icon={<DollarOutlined />}
                  onClick={() => setActiveVisit({ id: row.visitId, doctorId: row.doctorId })}
                >
                  Услуги / оплата
                </Button>
              ),
            },
          ]}
        />
      </Card>

      <Card
        title="Поиск пациентов"
        style={{ marginTop: 24 }}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setAddPatientOpen(true)}>
            Добавить пациента
          </Button>
        }
      >
        <Input.Search
          placeholder="Имя, фамилия или телефон"
          allowClear
          enterButton={<SearchOutlined />}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 400, marginBottom: 16 }}
        />
        <Table<Patient>
          rowKey="id"
          dataSource={patients}
          scroll={{ x: true }}
          columns={[
            { title: 'Имя', dataIndex: 'firstName' },
            { title: 'Фамилия', dataIndex: 'lastName' },
            { title: 'Телефон', dataIndex: 'phone', render: (v) => v ?? '—' },
            { title: 'Год рождения', dataIndex: 'birthYear' },
            { title: 'Адрес', dataIndex: 'address' },
            {
              title: 'Последний визит',
              dataIndex: 'lastVisitAt',
              render: (v) => (v ? dayjs(v).format('DD.MM.YYYY') : '—'),
            },
          ]}
        />
      </Card>

      <PatientFormModal
        open={addPatientOpen}
        onClose={() => setAddPatientOpen(false)}
        onCreated={() => {
          setAddPatientOpen(false);
          reloadPatients();
        }}
      />

      {activeVisit && (
        <VisitServicesModal
          visitId={activeVisit.id}
          visitDoctorId={activeVisit.doctorId}
          doctors={doctors}
          services={services}
          onClose={() => setActiveVisit(null)}
          onChanged={reloadStats}
        />
      )}
    </div>
  );
}
