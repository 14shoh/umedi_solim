import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Form,
  Input,
  Modal,
  Segmented,
  Select,
  Table,
  Tag,
  Typography,
  InputNumber,
  Space,
  message,
} from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { doctorsApi, servicesApi } from '../../api/endpoints';
import { CommissionMode, Doctor, Service, StaffType } from '../../types';

const TYPE_LABEL: Record<StaffType, string> = {
  [StaffType.DOCTOR]: 'Доктор',
  [StaffType.SPECIALIST]: 'Специалист',
};

type TypeFilter = 'ALL' | StaffType;

export function DoctorsPage() {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();

  const reload = () => doctorsApi.list(true).then(setDoctors);
  const filteredDoctors = useMemo(
    () => (typeFilter === 'ALL' ? doctors : doctors.filter((d) => d.type === typeFilter)),
    [doctors, typeFilter],
  );

  useEffect(() => {
    reload();
    servicesApi.list().then(setServices);
  }, []);

  const openCreate = () => {
    setEditingDoctor(null);
    form.resetFields();
    setModalOpen(true);
  };

  const openEdit = (doctor: Doctor) => {
    setEditingDoctor(doctor);
    form.setFieldsValue({
      fullName: doctor.fullName,
      type: doctor.type,
      specialties: doctor.specialties,
      serviceIds: doctor.services.filter((s) => s.active).map((s) => s.id),
      roomNumber: doctor.roomNumber,
      commissionMode: doctor.commissionMode,
      commissionPercent: Number(doctor.commissionPercent),
    });
    setModalOpen(true);
  };

  const saveDoctor = async () => {
    const values = await form.validateFields();
    if (editingDoctor) {
      await doctorsApi.update(editingDoctor.id, values);
      message.success('Изменения сохранены');
    } else {
      await doctorsApi.create(values);
      message.success('Добавлено');
    }
    setModalOpen(false);
    form.resetFields();
    reload();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Врачи и специалисты
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить
        </Button>
      </Space>

      <Segmented
        value={typeFilter}
        onChange={(v) => setTypeFilter(v as TypeFilter)}
        options={[
          { label: 'Все', value: 'ALL' },
          { label: 'Доктора (консультация, обследование)', value: StaffType.DOCTOR },
          { label: 'Специалисты (УЗИ, массаж и т.д.)', value: StaffType.SPECIALIST },
        ]}
        style={{ marginBottom: 16 }}
      />

      <Table<Doctor>
        rowKey="id"
        dataSource={filteredDoctors}
        scroll={{ x: true }}
        columns={[
          { title: 'ФИО', dataIndex: 'fullName' },
          {
            title: 'Тип',
            dataIndex: 'type',
            render: (v: StaffType) => (
              <Tag color={v === StaffType.DOCTOR ? 'geekblue' : 'purple'}>{TYPE_LABEL[v]}</Tag>
            ),
          },
          { title: 'Специализации', dataIndex: 'specialties' },
          {
            title: 'Услуги',
            render: (_, d) =>
              d.services.some((s) => s.active) ? (
                d.services.filter((s) => s.active).map((s) => <Tag key={s.id}>{s.name}</Tag>)
              ) : (
                <Tag color="red">Не выбраны</Tag>
              ),
          },
          { title: 'Кабинет', dataIndex: 'roomNumber' },
          {
            title: 'Комиссия',
            render: (_, d) => <Tag color="cyan">{Number(d.commissionPercent)}% от общего дохода</Tag>,
          },
          {
            title: 'Режим',
            dataIndex: 'commissionMode',
            render: (v) => (
              <Tag color={v === CommissionMode.NET ? 'blue' : 'gold'}>
                {v === CommissionMode.NET ? 'Чистая (net)' : 'Валовая (gross)'}
              </Tag>
            ),
          },
          {
            title: 'Статус',
            dataIndex: 'active',
            render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Активен' : 'Неактивен'}</Tag>,
          },
          {
            title: '',
            render: (_, doctor) => (
              <Button icon={<EditOutlined />} onClick={() => openEdit(doctor)}>
                Изменить
              </Button>
            ),
          },
        ]}
      />

      <Modal
        title={editingDoctor ? `Изменить — ${editingDoctor.fullName}` : 'Новый врач или специалист'}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={saveDoctor}
        okText={editingDoctor ? 'Сохранить' : 'Создать'}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="fullName" label="ФИО" rules={[{ required: true }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="type"
            label="Тип"
            rules={[{ required: true }]}
            initialValue={StaffType.DOCTOR}
            tooltip="Доктор — только консультация и обследование. Специалист — процедуры (УЗИ, массаж и т.д.). На расчёт комиссии тип не влияет — оба получают процент от своего общего дохода."
          >
            <Select
              options={[
                { value: StaffType.DOCTOR, label: 'Доктор (консультация, обследование)' },
                { value: StaffType.SPECIALIST, label: 'Специалист (УЗИ, массаж и т.д.)' },
              ]}
            />
          </Form.Item>
          <Form.Item name="specialties" label="Специализация (текст для регистратуры)">
            <Input placeholder="гинеколог" />
          </Form.Item>
          <Form.Item
            name="serviceIds"
            label="Какие услуги оказывает"
            rules={[{ required: true, message: 'Выберите хотя бы одну услугу' }]}
            tooltip="При регистрации визита к этому человеку будут предложены только эти услуги."
          >
            <Select
              mode="multiple"
              optionFilterProp="label"
              placeholder="Выберите услуги"
              options={services.map((s) => ({ value: s.id, label: s.name }))}
            />
          </Form.Item>
          <Form.Item name="roomNumber" label="Номер кабинета">
            <Input />
          </Form.Item>
          <Form.Item name="commissionMode" label="Режим комиссии" initialValue={CommissionMode.GROSS}>
            <Select
              options={[
                { value: CommissionMode.GROSS, label: 'Валовая (gross) — % от всего дохода' },
                { value: CommissionMode.NET, label: 'Чистая (net) — % после вычета личных расходов' },
              ]}
            />
          </Form.Item>
          <Form.Item
            name="commissionPercent"
            label="Процент от общего дохода"
            rules={[{ required: true, message: 'Укажите процент' }]}
            tooltip="Например: за месяц принял пациентов/сделал процедур на 6000 сомони, при ставке 30% начисляется 1800 сомони — от всего дохода, а не по отдельным услугам."
            initialValue={0}
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} addonAfter="%" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
