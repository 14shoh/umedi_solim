import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Form,
  Input,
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
import { doctorsApi, usersApi } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { Doctor, Role, StaffType } from '../../types';

const STAFF_TYPE_LABEL: Record<StaffType, string> = {
  [StaffType.DOCTOR]: 'Доктор',
  [StaffType.SPECIALIST]: 'Специалист',
};

const ROLE_LABEL: Record<Role, string> = {
  [Role.SUPER_ADMIN]: 'Главный админ',
  [Role.ADMIN]: 'Админ-ресепшн',
  [Role.DOCTOR]: 'Врач',
  [Role.SPECIALIST]: 'Исполнитель',
};

interface UserRow {
  id: number;
  email: string;
  role: Role;
  fullName: string | null;
  doctorId: number | null;
  active: boolean;
}

export function AdminsPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();

  const reload = () => usersApi.list().then(setUsers);

  useEffect(() => {
    if (user?.role !== Role.SUPER_ADMIN) return;
    reload();
    doctorsApi.list().then(setDoctors);
  }, [user]);

  if (user?.role !== Role.SUPER_ADMIN) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Доступ ограничен"
        description="Управление учётными записями доступно только главному администратору."
      />
    );
  }

  const create = async () => {
    const values = await form.validateFields();
    await usersApi.create(values);
    message.success('Учётная запись создана');
    setOpen(false);
    form.resetFields();
    reload();
  };

  const remove = async (id: number) => {
    await usersApi.remove(id);
    reload();
  };

  return (
    <div>
      <Space style={{ marginBottom: 16, justifyContent: 'space-between', width: '100%' }}>
        <Typography.Title level={3} style={{ margin: 0 }}>
          Пользователи системы
        </Typography.Title>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setOpen(true)}>
          Новая учётная запись
        </Button>
      </Space>

      <Table<UserRow>
        rowKey="id"
        dataSource={users}
        scroll={{ x: true }}
        columns={[
          { title: 'Email', dataIndex: 'email' },
          { title: 'ФИО', dataIndex: 'fullName' },
          {
            title: 'Роль',
            dataIndex: 'role',
            render: (v: Role) => {
              const color =
                v === Role.SUPER_ADMIN
                  ? 'red'
                  : v === Role.ADMIN
                    ? 'green'
                    : v === Role.DOCTOR
                      ? 'geekblue'
                      : 'purple';
              return <Tag color={color}>{ROLE_LABEL[v]}</Tag>;
            },
          },
          {
            title: 'Профиль',
            dataIndex: 'doctorId',
            render: (doctorId: number | null) => {
              if (!doctorId) return null;
              const staff = doctors.find((d) => d.id === doctorId);
              if (!staff) return null;
              return (
                <Tag color={staff.type === StaffType.DOCTOR ? 'geekblue' : 'purple'}>
                  {staff.fullName} · {STAFF_TYPE_LABEL[staff.type]}
                </Tag>
              );
            },
          },
          {
            title: '',
            render: (_, row) =>
              row.id !== user.id ? (
                <Popconfirm title="Удалить учётную запись?" onConfirm={() => remove(row.id)}>
                  <Button danger icon={<DeleteOutlined />} />
                </Popconfirm>
              ) : null,
          },
        ]}
      />

      <Modal
        title="Новая учётная запись"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={create}
        okText="Создать"
      >
        <Form form={form} layout="vertical">
          <Form.Item name="email" label="Email" rules={[{ required: true, type: 'email' }]}>
            <Input />
          </Form.Item>
          <Form.Item
            name="password"
            label="Пароль"
            rules={[{ required: true, min: 8, message: 'Минимум 8 символов' }]}
          >
            <Input.Password />
          </Form.Item>
          <Form.Item name="fullName" label="ФИО">
            <Input />
          </Form.Item>
          <Form.Item
            name="role"
            label="Роль"
            rules={[{ required: true, message: 'Выберите роль' }]}
            initialValue={Role.ADMIN}
          >
            <Select
              onChange={() => form.setFieldValue('doctorId', undefined)}
              options={[
                { value: Role.ADMIN, label: 'Админ-ресепшн' },
                { value: Role.DOCTOR, label: 'Врач (консультация, обследование)' },
                { value: Role.SPECIALIST, label: 'Исполнитель (УЗИ, массаж и т.д.)' },
                { value: Role.SUPER_ADMIN, label: 'Главный администратор' },
              ]}
            />
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(prev, cur) => prev.role !== cur.role}>
            {({ getFieldValue }) => {
              const role = getFieldValue('role');
              if (role !== Role.DOCTOR && role !== Role.SPECIALIST) return null;
              const wantedType = role === Role.DOCTOR ? StaffType.DOCTOR : StaffType.SPECIALIST;
              return (
                <Form.Item
                  name="doctorId"
                  label={role === Role.DOCTOR ? 'Какой врач' : 'Какой специалист'}
                  rules={[{ required: true, message: 'Выберите профиль' }]}
                  preserve={false}
                >
                  <Select
                    placeholder={role === Role.DOCTOR ? 'Выберите врача' : 'Выберите специалиста'}
                    showSearch
                    optionFilterProp="label"
                    options={doctors
                      .filter((d) => d.type === wantedType)
                      .map((d) => ({ value: d.id, label: d.fullName }))}
                  />
                </Form.Item>
              );
            }}
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
