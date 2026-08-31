import { useEffect } from 'react';
import { Col, Form, Input, InputNumber, Modal, Row, message } from 'antd';
import { patientsApi } from '../api/endpoints';
import { Patient } from '../types';

interface PatientFormModalProps {
  open: boolean;
  initialPhone?: string;
  onClose: () => void;
  onCreated: (patient: Patient) => void;
}

/** Standalone patient creation, separate from searching for an existing one. */
export function PatientFormModal({
  open,
  initialPhone,
  onClose,
  onCreated,
}: PatientFormModalProps) {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open) {
      form.resetFields();
      if (initialPhone) {
        form.setFieldsValue({ phone: initialPhone });
      }
    }
  }, [open, initialPhone, form]);

  const submit = async () => {
    const values = await form.validateFields();
    const { patient, isNew } = await patientsApi.create(values);
    if (!isNew) {
      message.warning('Пациент с таким телефоном уже есть в базе — использована существующая запись.');
    } else {
      message.success('Пациент добавлен');
    }
    onCreated(patient);
  };

  return (
    <Modal title="Новый пациент" open={open} onCancel={onClose} onOk={submit} okText="Добавить">
      <Form form={form} layout="vertical">
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              label="Имя"
              name="firstName"
              rules={[{ required: true, message: 'Введите имя' }]}
            >
              <Input autoFocus />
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
        <Row gutter={16}>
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
        <Form.Item
          label="Телефон"
          name="phone"
          tooltip="Необязательно. Если указан, по нему в будущем можно будет найти пациента и не создавать дубликат."
        >
          <Input placeholder="+992 90 000 00 00" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
