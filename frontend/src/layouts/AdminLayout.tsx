import { useState } from 'react';
import { Layout, Menu, Button, Typography, Grid } from 'antd';
import {
  DashboardOutlined,
  UserAddOutlined,
  TeamOutlined,
  MedicineBoxOutlined,
  WalletOutlined,
  BarChartOutlined,
  SafetyCertificateOutlined,
  LogoutOutlined,
  MenuOutlined,
  UsergroupAddOutlined,
  FieldTimeOutlined,
} from '@ant-design/icons';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Role } from '../types';

const { Header, Sider, Content } = Layout;
const { useBreakpoint } = Grid;

// Reception (ADMIN) works only with patients: registering visits and looking
// patients up. Financial/management screens are for SUPER_ADMIN only.
const items = [
  {
    key: '/admin',
    icon: <DashboardOutlined />,
    label: <Link to="/admin">Дашборд</Link>,
    roles: [Role.SUPER_ADMIN],
  },
  {
    key: '/admin/register-visit',
    icon: <UserAddOutlined />,
    label: <Link to="/admin/register-visit">Регистрация визита</Link>,
  },
  {
    key: '/admin/patients',
    icon: <UsergroupAddOutlined />,
    label: <Link to="/admin/patients">Пациенты</Link>,
  },
  {
    key: '/admin/queue',
    icon: <FieldTimeOutlined />,
    label: <Link to="/admin/queue">Общая очередь</Link>,
  },
  {
    key: '/admin/doctors',
    icon: <TeamOutlined />,
    label: <Link to="/admin/doctors">Врачи и специалисты</Link>,
    roles: [Role.SUPER_ADMIN],
  },
  {
    key: '/admin/services',
    icon: <MedicineBoxOutlined />,
    label: <Link to="/admin/services">Услуги</Link>,
    roles: [Role.SUPER_ADMIN],
  },
  {
    key: '/admin/expenses',
    icon: <WalletOutlined />,
    label: <Link to="/admin/expenses">Расходы</Link>,
    roles: [Role.SUPER_ADMIN],
  },
  {
    key: '/admin/reports',
    icon: <BarChartOutlined />,
    label: <Link to="/admin/reports">Отчёты</Link>,
    roles: [Role.SUPER_ADMIN],
  },
  {
    key: '/admin/admins',
    icon: <SafetyCertificateOutlined />,
    label: <Link to="/admin/admins">Пользователи</Link>,
    roles: [Role.SUPER_ADMIN],
  },
];

export function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const screens = useBreakpoint();
  const [collapsed, setCollapsed] = useState(!screens.md);

  const visibleItems = items.filter((i) => !i.roles || i.roles.includes(user!.role));

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        onCollapse={setCollapsed}
        breakpoint="md"
        collapsedWidth={screens.md ? 64 : 0}
      >
        <div
          style={{
            color: '#fff',
            textAlign: 'center',
            padding: 16,
            fontWeight: 600,
            fontSize: collapsed ? 14 : 18,
          }}
        >
          {collapsed ? 'К' : 'Клиника'}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={visibleItems}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: '#fff',
            padding: '0 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Button
            type="text"
            icon={<MenuOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            className="responsive-hide-mobile"
          />
          <Typography.Text strong>{user?.fullName ?? user?.email}</Typography.Text>
          <Button icon={<LogoutOutlined />} onClick={logout}>
            Выйти
          </Button>
        </Header>
        <Content style={{ margin: 16, minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
