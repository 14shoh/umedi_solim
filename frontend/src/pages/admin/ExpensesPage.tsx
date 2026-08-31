import { useEffect, useState } from 'react';
import {
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { doctorsApi, expensesApi } from '../../api/endpoints';
import { Doctor, Expense } from '../../types';

export function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const reload = () => expensesApi.list().then(setExpenses);

  useEffect(() => {
    reload();
    doctorsApi.list().then(setDoctors);
  }, []);

  const doctorName = (id: number | null) =>
    id ? doctors.find((d) => d.id === id)?.fullName ?? `#${id}` : null;

  const create = async () => {
    const values = await form.validateFields();
    await expensesApi.create({
      ...values,
      date: values.date ? values.date.toISOString() : undefined,
    });
    message.success('Расход добавлен');
    setOpen(false);
    form.resetFields();
    reload();
  };

  const remove = async (id: number) => {
    await expensesApi.remove(id);
    reload();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Расходы
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Добавить расход
        </Button>
      </Space>

      <Table<Expense>
        rowKey="id"
        dataSource={expenses}
        scroll={{ x: true }}
        columns={[
          { title: 'Дата', dataIndex: 'date', render: (v) => dayjs(v).format('DD.MM.YYYY') },
          { title: 'Описание', dataIndex: 'description' },
          { title: 'Категория', dataIndex: 'category' },
          { title: 'Сумма', dataIndex: 'amount', render: (v) => `${v} с.` },
          {
            title: 'Тип',
            dataIndex: 'doctorId',
            render: (id) =>
              id ? <Tag color="purple">Личный: {doctorName(id)}</Tag> : <Tag color="blue">Общий (клиника)</Tag>,
          },
          {
            title: '',
            render: (_, e) => (
              <Popconfirm title="Удалить расход?" onConfirm={() => remove(e.id)}>
                <Button danger icon={<DeleteOutlined />} />
              </Popconfirm>
            ),
          },
        ]}
      />

      <Modal
        title="Новый расход"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={create}
        okText="Добавить"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="description" label="Описание" rules={[{ required: true }]}>
            <Input placeholder="Аренда кабинета, расходные материалы..." />
          </Form.Item>
          <Form.Item name="category" label="Категория">
            <Input placeholder="Аренда / материалы / прочее" />
          </Form.Item>
          <Form.Item name="amount" label="Сумма (сомони)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="date" label="Дата" initialValue={dayjs()}>
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="doctorId" label="Персональный расход врача (необязательно)">
            <Select
              allowClear
              placeholder="Общий расход клиники"
              options={doctors.map((d) => ({ value: d.id, label: d.fullName }))}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
