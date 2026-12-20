import DashboardShell from '../components/DashboardShell';
export default function AdminLayout({ children }) {
  return <DashboardShell roleLabel="Admin Console">{children}</DashboardShell>;
}
