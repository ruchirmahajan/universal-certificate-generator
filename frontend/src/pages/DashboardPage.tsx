/**
 * DashboardPage Component
 * Analytics overview with stats cards and charts
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Award,
  FileText,
  Send,
  Eye,
  TrendingUp,
  Plus,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from 'recharts';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  LoadingSpinner,
  EmptyState,
} from '../components/ui';
import toast from 'react-hot-toast';

interface AnalyticsData {
  overview: {
    totalCertificates: number;
    certificatesLast30Days: number;
    totalVerifications: number;
    verificationsLast30Days: number;
  };
  charts: {
    certificatesByMonth: { month: string; count: number }[];
    verificationsByMonth: { month: string; count: number }[];
  };
  topTemplates: { id: string; name: string; certificateCount: number }[];
  recentCertificates: {
    id: string;
    certificateId: string;
    recipientName: string;
    templateName: string;
    createdAt: string;
  }[];
  batchStats: { draft: number; processing: number; completed: number; failed: number };
}

// Stats card component
const StatCard: React.FC<{
  title: string;
  value: number;
  icon: React.ReactNode;
  trend?: string;
}> = ({ title, value, icon, trend }) => (
  <Card>
    <CardContent className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-1 text-3xl font-semibold text-gray-900">
            {value.toLocaleString()}
          </p>
          {trend && (
            <p className="mt-1 text-sm text-green-600 flex items-center">
              <TrendingUp className="h-4 w-4 mr-1" />
              {trend}
            </p>
          )}
        </div>
        <div className="p-3 bg-primary-50 rounded-lg">{icon}</div>
      </div>
    </CardContent>
  </Card>
);

const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrg();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      if (!currentOrg) return;

      try {
        setIsLoading(true);
        const response = await api.get(`/organizations/${currentOrg.id}/analytics/overview`);
        setAnalytics(response.data);
      } catch {
        toast.error('Failed to load analytics');
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, [currentOrg]);

  if (!currentOrg) {
    return (
      <EmptyState
        title="No organization selected"
        description="Create or select an organization to get started."
        action={{
          label: 'Create Organization',
          onClick: () => navigate('/org/new'),
        }}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-500">
            Overview of your certificate generation activity
          </p>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => navigate('/batches/new')}
        >
          New Batch
        </Button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Certificates"
          value={analytics?.overview?.totalCertificates || 0}
          icon={<Award className="h-6 w-6 text-primary-600" />}
        />
        <StatCard
          title="Templates"
          value={analytics?.topTemplates?.length || 0}
          icon={<FileText className="h-6 w-6 text-primary-600" />}
        />
        <StatCard
          title="Last 30 Days"
          value={analytics?.overview?.certificatesLast30Days || 0}
          icon={<Send className="h-6 w-6 text-primary-600" />}
        />
        <StatCard
          title="Verifications"
          value={analytics?.overview?.totalVerifications || 0}
          icon={<Eye className="h-6 w-6 text-primary-600" />}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Certificates over time */}
        <Card>
          <CardHeader>
            <CardTitle>Certificates Generated</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics?.charts?.certificatesByMonth && analytics.charts.certificatesByMonth.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.charts.certificatesByMonth}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="count"
                      stroke="#2563eb"
                      fill="#3b82f6"
                      fillOpacity={0.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                No data available
              </div>
            )}
          </CardContent>
        </Card>

        {/* Verifications over time */}
        <Card>
          <CardHeader>
            <CardTitle>Certificate Verifications</CardTitle>
          </CardHeader>
          <CardContent>
            {analytics?.charts?.verificationsByMonth && analytics.charts.verificationsByMonth.length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.verificationsByMonth}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="count" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64 flex items-center justify-center text-gray-500">
                No data available
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent certificates */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Certificates</CardTitle>
        </CardHeader>
        <CardContent>
          {analytics?.recentCertificates && analytics.recentCertificates.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Recipient
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Template
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {analytics.recentCertificates.map((cert) => (
                    <tr key={cert.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {cert.recipientName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {cert.templateName}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(cert.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              No certificates generated yet
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardPage;
