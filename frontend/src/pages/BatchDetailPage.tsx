/**
 * BatchDetailPage Component
 * View and manage a specific batch with certificate generation
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Play,
  Send,
  Download,
  CheckCircle,
  Clock,
  AlertCircle,
  Mail,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import { Batch, Certificate } from '../types';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  LoadingSpinner,
  Badge,
  Modal,
} from '../components/ui';
import toast from 'react-hot-toast';

const statusConfig: Record<string, { variant: 'default' | 'success' | 'warning' | 'danger' | 'info'; icon: React.ReactNode }> = {
  draft: { variant: 'default', icon: <Clock className="h-3 w-3" /> },
  processing: { variant: 'warning', icon: <RefreshCw className="h-3 w-3 animate-spin" /> },
  completed: { variant: 'success', icon: <CheckCircle className="h-3 w-3" /> },
  failed: { variant: 'danger', icon: <AlertCircle className="h-3 w-3" /> },
};

const emailStatusConfig: Record<string, { variant: 'default' | 'success' | 'warning' | 'danger' | 'info' }> = {
  pending: { variant: 'default' },
  sent: { variant: 'success' },
  failed: { variant: 'danger' },
};

const BatchDetailPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentOrg } = useOrg();
  const [batch, setBatch] = useState<Batch | null>(null);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [selectedCertIds, setSelectedCertIds] = useState<string[]>([]);

  const fetchBatch = async () => {
    if (!id || !currentOrg) return;

    try {
      setIsLoading(true);
      const [batchResponse, certsResponse] = await Promise.all([
        api.get(`/organizations/${currentOrg.id}/batches/${id}`),
        api.get(`/organizations/${currentOrg.id}/batches/${id}/certificates`),
      ]);
      setBatch(batchResponse.data.batch);
      setCertificates(certsResponse.data.certificates || []);
    } catch {
      toast.error('Failed to load batch');
      navigate('/batches');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBatch();
  }, [id, currentOrg]);

  const handleGenerate = async () => {
    if (!id || !currentOrg) return;

    try {
      setIsGenerating(true);
      await api.post(`/organizations/${currentOrg.id}/batches/${id}/generate`);
      toast.success('Certificate generation started');
      
      // Poll for completion
      const pollInterval = setInterval(async () => {
        const response = await api.get(`/organizations/${currentOrg.id}/batches/${id}`);
        const updatedBatch = response.data.batch;
        setBatch(updatedBatch);
        
        if (updatedBatch.status !== 'processing') {
          clearInterval(pollInterval);
          setIsGenerating(false);
          fetchBatch(); // Refresh certificates
          
          if (updatedBatch.status === 'completed') {
            toast.success('Certificates generated successfully');
          } else if (updatedBatch.status === 'failed') {
            toast.error('Certificate generation failed');
          }
        }
      }, 2000);
    } catch {
      toast.error('Failed to start generation');
      setIsGenerating(false);
    }
  };

  const handleSendEmails = async () => {
    if (!id || !currentOrg) return;

    try {
      setIsSending(true);
      const certIds = selectedCertIds.length > 0 ? selectedCertIds : certificates.map((c) => c.id);
      
      await Promise.all(
        certIds.map((certId) =>
          api.post(`/organizations/${currentOrg.id}/certificates/${certId}/send`)
        )
      );
      
      toast.success(`Sent ${certIds.length} certificate(s)`);
      setSendModalOpen(false);
      setSelectedCertIds([]);
      fetchBatch();
    } catch {
      toast.error('Failed to send emails');
    } finally {
      setIsSending(false);
    }
  };

  const handleDownload = async (cert: Certificate) => {
    if (!cert.pdfUrl) {
      toast.error('PDF not available');
      return;
    }

    // Open PDF in new tab
    window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}${cert.pdfUrl}`, '_blank');
  };

  const handleSelectAll = () => {
    if (selectedCertIds.length === certificates.length) {
      setSelectedCertIds([]);
    } else {
      setSelectedCertIds(certificates.map((c) => c.id));
    }
  };

  const handleSelectCert = (certId: string) => {
    setSelectedCertIds((prev) =>
      prev.includes(certId) ? prev.filter((id) => id !== certId) : [...prev, certId]
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!batch) {
    return null;
  }

  const status = statusConfig[batch.status] || statusConfig.draft;
  const generatedCount = certificates.filter((c) => c.pdfUrl).length;
  const sentCount = certificates.filter((c) => c.emailStatus === 'sent').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/batches')}
            className="text-gray-400 hover:text-gray-600"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl font-bold text-gray-900">{batch.name}</h1>
              <Badge variant={status.variant}>
                <span className="flex items-center space-x-1">
                  {status.icon}
                  <span>{batch.status}</span>
                </span>
              </Badge>
            </div>
            {batch.description && (
              <p className="mt-1 text-sm text-gray-500">{batch.description}</p>
            )}
          </div>
        </div>
        <div className="flex items-center space-x-3">
          {batch.status === 'draft' && (
            <Button
              variant="primary"
              leftIcon={<Play className="h-4 w-4" />}
              onClick={handleGenerate}
              isLoading={isGenerating}
            >
              Generate Certificates
            </Button>
          )}
          {batch.status === 'completed' && (
            <Button
              variant="primary"
              leftIcon={<Send className="h-4 w-4" />}
              onClick={() => setSendModalOpen(true)}
            >
              Send Emails
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-gray-900">{certificates.length}</div>
            <div className="text-sm text-gray-500">Total Recipients</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">{generatedCount}</div>
            <div className="text-sm text-gray-500">Generated</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-blue-600">{sentCount}</div>
            <div className="text-sm text-gray-500">Emails Sent</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-sm text-gray-700">{batch.template?.name || 'N/A'}</div>
            <div className="text-sm text-gray-500">Template</div>
          </CardContent>
        </Card>
      </div>

      {/* Certificates table */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Certificates</CardTitle>
          <div className="text-sm text-gray-500">
            Created: {format(new Date(batch.createdAt), 'MMM d, yyyy h:mm a')}
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedCertIds.length === certificates.length && certificates.length > 0}
                      onChange={handleSelectAll}
                      className="h-4 w-4 rounded border-gray-300 text-primary-600"
                    />
                  </th>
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
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {certificates.map((cert) => {
                  const emailStatus = emailStatusConfig[cert.emailStatus] || emailStatusConfig.pending;
                  return (
                    <tr key={cert.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedCertIds.includes(cert.id)}
                          onChange={() => handleSelectCert(cert.id)}
                          className="h-4 w-4 rounded border-gray-300 text-primary-600"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{cert.recipientName}</div>
                        <div className="text-sm text-gray-500">{cert.recipientEmail}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <code className="text-xs bg-gray-100 px-2 py-1 rounded">{cert.certificateId}</code>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant={emailStatus.variant}>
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
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          {cert.pdfUrl && (
                            <button
                              onClick={() => handleDownload(cert)}
                              className="text-gray-400 hover:text-gray-600"
                              title="Download PDF"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Send emails modal */}
      <Modal
        isOpen={sendModalOpen}
        onClose={() => setSendModalOpen(false)}
        title="Send Certificate Emails"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            {selectedCertIds.length > 0
              ? `Send ${selectedCertIds.length} selected certificate(s) via email?`
              : `Send all ${certificates.length} certificate(s) via email?`}
          </p>
          <div className="flex justify-end space-x-3">
            <Button variant="secondary" onClick={() => setSendModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              leftIcon={<Send className="h-4 w-4" />}
              onClick={handleSendEmails}
              isLoading={isSending}
            >
              Send Emails
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BatchDetailPage;
