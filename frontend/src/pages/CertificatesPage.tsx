/**
 * CertificatesPage Component
 * List all certificates with search and filtering
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { Search, Download, Mail, MailCheck, ExternalLink } from 'lucide-react';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import { Certificate } from '../types';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Input,
  LoadingSpinner,
  EmptyState,
  Badge,
} from '../components/ui';
import toast from 'react-hot-toast';

const CertificatesPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrg();
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [filteredCerts, setFilteredCerts] = useState<Certificate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const fetchCertificates = async () => {
      if (!currentOrg) return;

      try {
        setIsLoading(true);
        const response = await api.get(`/organizations/${currentOrg.id}/certificates`);
        setCertificates(response.data.certificates || []);
        setFilteredCerts(response.data.certificates || []);
      } catch {
        toast.error('Failed to load certificates');
      } finally {
        setIsLoading(false);
      }
    };

    fetchCertificates();
  }, [currentOrg]);

  useEffect(() => {
    const query = searchQuery.toLowerCase();
    const filtered = certificates.filter(
      (cert) =>
        cert.recipientName.toLowerCase().includes(query) ||
        cert.recipientEmail.toLowerCase().includes(query) ||
        cert.certificateId.toLowerCase().includes(query)
    );
    setFilteredCerts(filtered);
  }, [searchQuery, certificates]);

  const handleDownload = (cert: Certificate) => {
    if (!cert.pdfUrl) {
      toast.error('PDF not available');
      return;
    }
    window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}${cert.pdfUrl}`, '_blank');
  };

  const handleVerify = (cert: Certificate) => {
    navigate(`/verify/${cert.certificateId}`);
  };

  const handleSendEmail = async (cert: Certificate) => {
    if (!currentOrg) return;

    try {
      await api.post(`/organizations/${currentOrg.id}/certificates/${cert.id}/send`);
      toast.success('Email sent successfully');
      // Update local state
      setCertificates((prev) =>
        prev.map((c) => (c.id === cert.id ? { ...c, emailStatus: 'sent' as const } : c))
      );
    } catch {
      toast.error('Failed to send email');
    }
  };

  if (!currentOrg) {
    return (
      <EmptyState
        title="No organization selected"
        description="Select an organization to view certificates."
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
          <h1 className="text-2xl font-bold text-gray-900">Certificates</h1>
          <p className="mt-1 text-sm text-gray-500">
            View and manage all generated certificates
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by name, email, or certificate ID..."
          className="pl-10"
        />
      </div>

      {/* Certificates table */}
      {filteredCerts.length === 0 ? (
        <EmptyState
          title={searchQuery ? 'No matching certificates' : 'No certificates yet'}
          description={
            searchQuery
              ? 'Try a different search term.'
              : 'Create a batch and generate certificates to see them here.'
          }
          action={
            searchQuery
              ? undefined
              : {
                  label: 'Create Batch',
                  onClick: () => navigate('/batches/new'),
                }
          }
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>
              {searchQuery
                ? `Found ${filteredCerts.length} certificate(s)`
                : `All Certificates (${filteredCerts.length})`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Recipient
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Certificate ID
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Email Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredCerts.map((cert) => (
                    <tr key={cert.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{cert.recipientName}</div>
                        <div className="text-sm text-gray-500">{cert.recipientEmail}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <code className="text-xs bg-gray-100 px-2 py-1 rounded">{cert.certificateId}</code>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge
                          variant={
                            cert.emailStatus === 'sent'
                              ? 'success'
                              : cert.emailStatus === 'failed'
                              ? 'danger'
                              : 'default'
                          }
                        >
                          <span className="flex items-center space-x-1">
                            {cert.emailStatus === 'sent' ? (
                              <MailCheck className="h-3 w-3" />
                            ) : (
                              <Mail className="h-3 w-3" />
                            )}
                            <span>{cert.emailStatus}</span>
                          </span>
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {format(new Date(cert.createdAt), 'MMM d, yyyy')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-3">
                          {cert.pdfUrl && (
                            <button
                              onClick={() => handleDownload(cert)}
                              className="text-gray-400 hover:text-gray-600"
                              title="Download PDF"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleVerify(cert)}
                            className="text-gray-400 hover:text-gray-600"
                            title="View Verification Page"
                          >
                            <ExternalLink className="h-4 w-4" />
                          </button>
                          {cert.emailStatus !== 'sent' && (
                            <button
                              onClick={() => handleSendEmail(cert)}
                              className="text-gray-400 hover:text-primary-600"
                              title="Send Email"
                            >
                              <Mail className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default CertificatesPage;
