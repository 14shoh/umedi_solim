import { useEffect, useState } from 'react';
import {
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  message,
  Popconfirm,
} from 'antd';
import { EditOutlined, PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import { servicesApi } from '../../api/endpoints';
import { Service } from '../../types';

export function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const reload = () => servicesApi.list(true).then(setServices);

  useEffect(() => {
    reload();
  }, []);

  const openCreate = () => {
    setEditingService(null);
    form.resetFields();
    setOpen(true);
  };

  const openEdit = (service: Service) => {
    setEditingService(service);
    form.setFieldsValue({
      name: service.name,
      category: service.category,
      price: Number(service.price),
      doctorSharePercent: Number(service.doctorSharePercent),
      discountEligible: service.discountEligible,
    });
    setOpen(true);
  };

  const save = async () => {
    const values = await form.validateFields();
    if (editingService) {
      await servicesApi.update(editingService.id, values);
      message.success('Изменения сохранены');
    } else {
      await servicesApi.create(values);
      message.success('Услуга добавлена');
    }
    setOpen(false);
    form.resetFields();
    reload();
  };

  const remove = async (id: number) => {
    await servicesApi.remove(id);
    reload();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Каталог услуг
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          Добавить услугу
        </Button>
      </Space>

      <Table<Service>
        rowKey="id"
        dataSource={services}
        scroll={{ x: true }}
        columns={[
          { title: 'Название', dataIndex: 'name' },
          { title: 'Категория', dataIndex: 'category' },
          { title: 'Цена', dataIndex: 'price', render: (v) => `${v} с.` },
          {
            title: 'Доля врача (при супервизии)',
            dataIndex: 'doctorSharePercent',
            render: (v) => (Number(v) > 0 ? <Tag color="cyan">{Number(v)}%</Tag> : '—'),
          },
          {
            title: 'Скидка постоянным',
            dataIndex: 'discountEligible',
            render: (v) => (v ? <Tag color="gold">50% при повторе</Tag> : '—'),
          },
          {
            title: 'Статус',
            dataIndex: 'active',
            render: (v) => <Tag color={v ? 'green' : 'default'}>{v ? 'Активна' : 'Отключена'}</Tag>,
          },
          {
            title: '',
            render: (_, s) => (
              <Space>
                <Button icon={<EditOutlined />} onClick={() => openEdit(s)}>
                  Изменить
                </Button>
                <Popconfirm title="Отключить услугу?" onConfirm={() => remove(s.id)}>
                  <Button danger icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        title={editingService ? `Изменить — ${editingService.name}` : 'Новая услуга'}
        open={open}
        onCancel={() => setOpen(false)}
        onOk={save}
        okText={editingService ? 'Сохранить' : 'Создать'}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="Название" rules={[{ required: true }]}>
            <Input placeholder="Массаж" />
          </Form.Item>
          <Form.Item name="category" label="Категория">
            <Input placeholder="Процедуры" />
          </Form.Item>
          <Form.Item name="price" label="Цена (сомони)" rules={[{ required: true }]}>
            <InputNumber min={0} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item
            name="doctorSharePercent"
            label="Доля врача при супервизии"
            initialValue={0}
            tooltip={
              'Если эту услугу выполняет исполнитель (УЗИ, массаж и т.д.) и при регистрации визита ' +
              'выбран врач-супервайзер — он получит именно этот процент от оплаты за услугу, ' +
              'независимо от собственного дохода исполнителя. Оставьте 0, если доля врачу не положена.'
            }
          >
            <InputNumber min={0} max={100} style={{ width: '100%' }} addonAfter="%" />
          </Form.Item>
          <Form.Item
            name="discountEligible"
            label="Скидка 50% постоянным пациентам"
            valuePropName="checked"
            initialValue={false}
            tooltip={
              'Если включено, при повторном визите пациента в течение окна скидки (по умолчанию 10 дней) ' +
              'на ЭТУ услугу автоматически применится скидка 50%. Включайте только для консультации/' +
              'обследования у врача — на процедуры (УЗИ, массаж и т.д.) скидка обычно не действует.'
            }
          >
            <Switch checkedChildren="Вкл" unCheckedChildren="Выкл" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
