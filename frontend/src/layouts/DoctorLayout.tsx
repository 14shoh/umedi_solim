import { Layout, Menu, Button, Typography } from 'antd';
import { FieldTimeOutlined, HistoryOutlined, LogoutOutlined } from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

const { Header, Content, Footer } = Layout;

const items = [
  { key: '/doctor', icon: <FieldTimeOutlined />, label: <Link to="/doctor">Моя очередь</Link> },
  {
    key: '/doctor/history',
    icon: <HistoryOutlined />,
    label: <Link to="/doctor/history">История и заработок</Link>,
  },
];

export function DoctorLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header
        style={{
          background: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          flexWrap: 'wrap',
          height: 'auto',
          paddingTop: 8,
          paddingBottom: 8,
        }}
      >
        <Typography.Title level={4} style={{ margin: 0 }}>
          {user?.fullName ?? 'Сотрудник'}
        </Typography.Title>
        <Menu
          mode="horizontal"
          selectedKeys={[location.pathname]}
          items={items}
          style={{ flex: 1, minWidth: 260, border: 'none' }}
        />
        <Button icon={<LogoutOutlined />} onClick={logout}>
          Выйти
        </Button>
      </Header>
      <Content style={{ margin: 16 }}>
        <Outlet />
      </Content>
      <Footer style={{ textAlign: 'center' }}>Клиника — панель исполнителя</Footer>
    </Layout>
  );
}
