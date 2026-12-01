import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Col,
  Form,
  Input,
  InputNumber,
  List,
  Row,
  Select,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { PlusOutlined, SearchOutlined, UndoOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { doctorsApi, patientsApi, paymentsApi, servicesApi, visitsApi } from '../../api/endpoints';
import { Doctor, Patient, Service, StaffType } from '../../types';

const DISCOUNT_WINDOW_DAYS = 10;

const PROVIDER_TYPE_LABEL: Record<StaffType, string> = {
  [StaffType.DOCTOR]: 'Врач',
  [StaffType.SPECIALIST]: 'Исполнитель',
};

export function RegisterVisitPage() {
  const [form] = Form.useForm();
  const [addForm] = Form.useForm();
  const watchedServiceId = Form.useWatch('serviceId', form);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Patient[]>([]);
  const [searched, setSearched] = useState(false);
  const [found, setFound] = useState<Patient | null>(null);
  const [adding, setAdding] = useState(false);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [lastQueueNumber, setLastQueueNumber] = useState<number | null>(null);
  const [provider, setProvider] = useState<Doctor | null>(null);
  const [supervisingDoctor, setSupervisingDoctor] = useState<Doctor | null>(null);

  const supervisorOptions = useMemo(
    () => doctors.filter((d) => d.type === StaffType.DOCTOR),
    [doctors],
  );
  const providerServices = useMemo(
    () => services.filter((s) => provider?.services.some((ps) => ps.id === s.id)),
    [services, provider],
  );
  const selectedService = useMemo(
    () => services.find((s) => s.id === watchedServiceId) ?? null,
    [services, watchedServiceId],
  );

  useEffect(() => {
    doctorsApi.list().then(setDoctors);
    servicesApi.list().then(setServices);
  }, []);

  const isReturningSoon = useMemo(() => {
    if (!found?.lastVisitAt) return false;
    return dayjs().diff(dayjs(found.lastVisitAt), 'day') <= DISCOUNT_WINDOW_DAYS;
  }, [found]);

  const handleSearch = async () => {
    if (query.trim().length < 2) return;
    const result = await patientsApi.search(query.trim());
    setResults(result);
    setSearched(true);
  };

  const changePatient = () => {
    setFound(null);
    setQuery('');
    setResults([]);
    setSearched(false);
    addForm.resetFields();
  };

  const resetAll = () => {
    changePatient();
    setProvider(null);
    setSupervisingDoctor(null);
    form.resetFields();
  };

  const pickProvider = (doctor: Doctor) => {
    setProvider(doctor);
    const own = services.filter((s) => doctor.services.some((ds) => ds.id === s.id));
    // With a single service there is nothing to choose.
    form.setFieldsValue({ serviceId: own.length === 1 ? own[0].id : undefined });
  };

  const handleAddPatient = async (values: {
    firstName: string;
    lastName: string;
    birthYear?: number;
    address?: string;
    phone?: string;
  }) => {
    setAdding(true);
    try {
      const { patient, isNew } = await patientsApi.create(values);
      if (!isNew) {
        message.warning('Пациент с таким телефоном уже есть в базе — выбрана существующая запись.');
      }
      setFound(patient);
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось добавить пациента');
    } finally {
      setAdding(false);
    }
  };

  const onFinish = async (values: { serviceId: number; paidNow: boolean }) => {
    if (!found) {
      message.error('Выберите пациента');
      return;
    }
    if (!provider) {
      message.error('Выберите врача или исполнителя');
      return;
    }
    setSubmitting(true);
    try {
      const visit = await visitsApi.create({
        patientId: found.id,
        doctorId: provider.id,
        serviceId: values.serviceId,
        supervisingDoctorId: supervisingDoctor?.id,
      });

      if (values.paidNow) {
        const visitServices = await visitsApi.getServices(visit.id);
        const primaryService = visitServices[0];
        if (primaryService) {
          await paymentsApi.create({ visitServiceId: primaryService.id });
        }
      }

      setLastQueueNumber(visit.queueNumber);
      message.success(
        `Визит создан. Номер в очереди: ${visit.queueNumber}${
          values.paidNow ? ' — оплата принята' : ' — без оплаты'
        }`,
      );
      resetAll();
    } catch (e: any) {
      message.error(e?.response?.data?.message ?? 'Не удалось создать визит');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <Typography.Title level={3}>Регистрация визита</Typography.Title>

      {lastQueueNumber !== null && (
        <Alert
          type="success"
          showIcon
          closable
          message={`Последний зарегистрированный номер в очереди: ${lastQueueNumber}`}
          style={{ marginBottom: 16 }}
        />
      )}

      {!found && (
        <Row gutter={16}>
          <Col xs={24} md={12}>
            <Card title="Найти пациента" style={{ marginBottom: 16 }}>
              <Input.Search
                placeholder="Имя, фамилия или телефон"
                enterButton={<SearchOutlined />}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onSearch={handleSearch}
                style={{ marginBottom: 12 }}
              />
              {searched &&
                (results.length > 0 ? (
                  <List
                    dataSource={results}
                    renderItem={(p) => (
                      <List.Item
                        actions={[
                          <Button key="pick" type="link" onClick={() => setFound(p)}>
                            Выбрать
                          </Button>,
                        ]}
                      >
                        <List.Item.Meta
                          title={`${p.firstName} ${p.lastName}`}
                          description={`${p.phone ?? 'телефон не указан'}${p.birthYear ? ` · ${p.birthYear} г.р.` : ''}`}
                        />
                      </List.Item>
                    )}
                  />
                ) : (
                  <Typography.Text type="secondary">
                    Ничего не найдено — добавьте нового пациента справа.
                  </Typography.Text>
                ))}
            </Card>
          </Col>

          <Col xs={24} md={12}>
            <Card title="Новый пациент" style={{ marginBottom: 16 }}>
              <Form form={addForm} layout="vertical" onFinish={handleAddPatient}>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item
                      label="Имя"
                      name="firstName"
                      rules={[{ required: true, message: 'Введите имя' }]}
                    >
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item
                      label="Фамилия"
                      name="lastName"
                      rules={[{ required: true, message: 'Введите фамилию' }]}
                    >
                      <Input />
                    </Form.Item>
                  </Col>
                </Row>
                <Form.Item label="Телефон (необязательно)" name="phone">
                  <Input placeholder="+992 90 000 00 00" />
                </Form.Item>
                <Row gutter={12}>
                  <Col span={12}>
                    <Form.Item label="Год рождения" name="birthYear">
                      <InputNumber style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item label="Адрес" name="address">
                      <Input />
                    </Form.Item>
                  </Col>
                </Row>
                <Button
                  type="primary"
                  htmlType="submit"
                  icon={<PlusOutlined />}
                  block
                  loading={adding}
                >
                  Добавить и выбрать
                </Button>
              </Form>
            </Card>
          </Col>
        </Row>
      )}

      {found && (
        <Card style={{ maxWidth: 640 }}>
          <Alert
            type="info"
            showIcon
            message={`Пациент: ${found.firstName} ${found.lastName}${found.phone ? ` (${found.phone})` : ''}`}
            description={
              isReturningSoon
                ? `Повторный визит в течение ${DISCOUNT_WINDOW_DAYS} дней — скидка 50% применится, если выбранная ниже услуга это поддерживает (консультация/обследование).`
                : undefined
            }
            action={
              <Button size="small" icon={<UndoOutlined />} onClick={changePatient}>
                Изменить
              </Button>
            }
            style={{ marginBottom: 16 }}
          />

          <Form form={form} layout="vertical" onFinish={onFinish}>
            <Form.Item label="Кто принимает" required>
              {provider ? (
                <Alert
                  type="info"
                  showIcon
                  message={`${PROVIDER_TYPE_LABEL[provider.type]}: ${provider.fullName}${
                    provider.specialties ? ` — ${provider.specialties}` : ''
                  }`}
                  action={
                    <Button
                      size="small"
                      icon={<UndoOutlined />}
                      onClick={() => {
                        setProvider(null);
                        setSupervisingDoctor(null);
                        form.resetFields(['serviceId']);
                      }}
                    >
                      Изменить
                    </Button>
                  }
                />
              ) : (
                <Table<Doctor>
                  size="small"
                  rowKey="id"
                  dataSource={doctors}
                  pagination={false}
                  columns={[
                    { title: 'ФИО', dataIndex: 'fullName' },
                    {
                      title: 'Тип',
                      dataIndex: 'type',
                      render: (t: StaffType) => (
                        <Tag color={t === StaffType.DOCTOR ? 'geekblue' : 'purple'}>
                          {PROVIDER_TYPE_LABEL[t]}
                        </Tag>
                      ),
                    },
                    { title: 'Специализация', dataIndex: 'specialties' },
                    { title: 'Кабинет', dataIndex: 'roomNumber' },
                    {
                      title: '',
                      render: (_, d) => (
                        <Button size="small" type="link" onClick={() => pickProvider(d)}>
                          Выбрать
                        </Button>
                      ),
                    },
                  ]}
                  locale={{ emptyText: 'Нет врачей или исполнителей' }}
                />
              )}
            </Form.Item>

            <Form.Item
              label="Услуга"
              name="serviceId"
              rules={[{ required: true, message: 'Выберите услугу' }]}
              extra={
                isReturningSoon ? (
                  selectedService ? (
                    <Typography.Text type={selectedService.discountEligible ? 'success' : 'secondary'}>
                      {selectedService.discountEligible
                        ? 'Скидка 50% будет применена к этой услуге.'
                        : 'Скидка не действует на эту услугу (только консультация/обследование).'}
                    </Typography.Text>
                  ) : (
                    <Typography.Text type="secondary">
                      Выберите услугу, чтобы узнать, действует ли скидка.
                    </Typography.Text>
                  )
                ) : undefined
              }
            >
              <Select
                placeholder={provider ? 'Выберите услугу' : 'Сначала выберите, кто принимает'}
                disabled={!provider}
                notFoundContent="Для этого специалиста не выбраны услуги (страница «Врачи и специалисты»)"
                options={providerServices.map((s) => ({
                  value: s.id,
                  label: `${s.name} — ${s.price} сомони`,
                }))}
              />
            </Form.Item>

            {provider?.type === StaffType.SPECIALIST && (
              <Form.Item label="Врач, который тоже получит долю (необязательно)">
                {supervisingDoctor ? (
                  <Alert
                    type="info"
                    showIcon
                    message={`Врач: ${supervisingDoctor.fullName}`}
                    description={
                      selectedService
                        ? `Получит ${Number(selectedService.doctorSharePercent)}% от оплаты за «${selectedService.name}» (настроено в каталоге услуг) — независимо от дохода исполнителя.`
                        : 'Сначала выберите услугу выше, чтобы увидеть процент врача.'
                    }
                    action={
                      <Button
                        size="small"
                        icon={<UndoOutlined />}
                        onClick={() => setSupervisingDoctor(null)}
                      >
                        Изменить
                      </Button>
                    }
                  />
                ) : (
                  <>
                    {selectedService && (
                      <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                        Доля врача за «{selectedService.name}»:{' '}
                        {Number(selectedService.doctorSharePercent)}%
                      </Typography.Text>
                    )}
                    <Table<Doctor>
                      size="small"
                      rowKey="id"
                      dataSource={supervisorOptions}
                      pagination={false}
                      columns={[
                        { title: 'ФИО', dataIndex: 'fullName' },
                        { title: 'Специализация', dataIndex: 'specialties' },
                        {
                          title: '',
                          render: (_, d) => (
                            <Button size="small" type="link" onClick={() => setSupervisingDoctor(d)}>
                              Выбрать
                            </Button>
                          ),
                        },
                      ]}
                      locale={{ emptyText: 'Нет врачей' }}
                    />
                  </>
                )}
              </Form.Item>
            )}
            <Form.Item name="paidNow" valuePropName="checked" initialValue={true}>
              <Checkbox>Пациент оплатил сейчас (иначе оплату можно принять позже на странице «Пациенты»)</Checkbox>
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
              Зарегистрировать визит
            </Button>
          </Form>
        </Card>
      )}
    </div>
  );
}
