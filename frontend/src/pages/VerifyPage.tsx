/**
 * VerifyPage Component
 * Public certificate verification page
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { format } from 'date-fns';
import { CheckCircle, XCircle, Award, ArrowLeft, Download, Building2 } from 'lucide-react';
import api from '../services/api';
import { Card, CardContent, Button, LoadingSpinner } from '../components/ui';

interface VerificationResult {
  valid: boolean;
  certificate?: {
    id: string;
    certificateId: string;
    recipientName: string;
    recipientEmail: string;
    issuedAt: string;
    pdfUrl?: string;
    batch?: {
      name: string;
      template?: {
        name: string;
      };
    };
    organization?: {
      name: string;
      logoUrl?: string;
    };
    customData?: Record<string, string>;
  };
  message?: string;
}

const VerifyPage: React.FC = () => {
  const { certificateId } = useParams();
  const [result, setResult] = useState<VerificationResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const verify = async () => {
      if (!certificateId) return;

      try {
        setIsLoading(true);
        const response = await api.get(`/public/verify/${certificateId}`);
        setResult(response.data);
      } catch {
        setResult({ valid: false, message: 'Certificate not found' });
      } finally {
        setIsLoading(false);
      }
    };

    verify();
  }, [certificateId]);

  const handleDownload = () => {
    if (!result?.certificate?.pdfUrl) return;
    window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}${result.certificate.pdfUrl}`, '_blank');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center space-x-2">
            <Award className="h-8 w-8 text-primary-600" />
            <span className="text-xl font-bold text-gray-900">CertGen</span>
          </Link>
          <Link
            to="/login"
            className="text-sm text-gray-600 hover:text-gray-900"
          >
            Sign in
          </Link>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-2xl mx-auto px-4 py-12">
        <Card className="overflow-hidden">
          {/* Status banner */}
          <div
            className={`px-6 py-4 ${
              result?.valid ? 'bg-green-500' : 'bg-red-500'
            }`}
          >
            <div className="flex items-center space-x-3 text-white">
              {result?.valid ? (
                <>
                  <CheckCircle className="h-8 w-8" />
                  <div>
                    <h2 className="text-xl font-bold">Certificate Verified</h2>
                    <p className="text-sm opacity-90">This certificate is authentic and valid</p>
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="h-8 w-8" />
                  <div>
                    <h2 className="text-xl font-bold">Verification Failed</h2>
                    <p className="text-sm opacity-90">{result?.message || 'Certificate not found'}</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Certificate details */}
          {result?.valid && result.certificate && (
            <CardContent className="p-6 space-y-6">
              {/* Organization info */}
              {result.certificate.organization && (
                <div className="flex items-center space-x-4 pb-4 border-b border-gray-200">
                  {result.certificate.organization.logoUrl ? (
                    <img
                      src={result.certificate.organization.logoUrl}
                      alt={result.certificate.organization.name}
                      className="h-12 w-12 object-contain"
                    />
                  ) : (
                    <div className="h-12 w-12 bg-gray-100 rounded-lg flex items-center justify-center">
                      <Building2 className="h-6 w-6 text-gray-400" />
                    </div>
                  )}
                  <div>
                    <p className="text-sm text-gray-500">Issued by</p>
                    <p className="font-semibold text-gray-900">
                      {result.certificate.organization.name}
                    </p>
                  </div>
                </div>
              )}

              {/* Recipient info */}
              <div className="text-center py-4">
                <p className="text-sm text-gray-500 mb-2">This certifies that</p>
                <p className="text-2xl font-bold text-gray-900">
                  {result.certificate.recipientName}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  {result.certificate.recipientEmail}
                </p>
              </div>

              {/* Certificate details */}
              <div className="grid grid-cols-2 gap-4 py-4 border-t border-b border-gray-200">
                <div>
                  <p className="text-xs text-gray-500 uppercase">Certificate ID</p>
                  <p className="font-mono text-sm text-gray-900">{result.certificate.certificateId}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Issue Date</p>
                  <p className="text-sm text-gray-900">
                    {format(new Date(result.certificate.issuedAt), 'MMMM d, yyyy')}
                  </p>
                </div>
                {result.certificate.batch?.template?.name && (
                  <div className="col-span-2">
                    <p className="text-xs text-gray-500 uppercase">Certificate Type</p>
                    <p className="text-sm text-gray-900">{result.certificate.batch.template.name}</p>
                  </div>
                )}
              </div>

              {/* Custom data */}
              {result.certificate.customData && Object.keys(result.certificate.customData).length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 uppercase">Additional Details</p>
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(result.certificate.customData).map(([key, value]) => (
                      <div key={key}>
                        <p className="text-xs text-gray-400 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</p>
                        <p className="text-sm text-gray-900">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Download button */}
              {result.certificate.pdfUrl && (
                <div className="pt-4">
                  <Button
                    variant="primary"
                    className="w-full"
                    leftIcon={<Download className="h-4 w-4" />}
                    onClick={handleDownload}
                  >
                    Download Certificate
                  </Button>
                </div>
              )}
            </CardContent>
          )}

          {/* Not found */}
          {!result?.valid && (
            <CardContent className="p-6 text-center">
              <p className="text-gray-500 mb-4">
                The certificate ID you provided could not be found in our system. Please check the ID and try again.
              </p>
              <Link to="/">
                <Button variant="secondary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to Home
                </Button>
              </Link>
            </CardContent>
          )}
        </Card>

        {/* Verification info */}
        <div className="mt-8 text-center text-sm text-gray-500">
          <p>
            This verification was performed on {format(new Date(), 'MMMM d, yyyy')} at{' '}
            {format(new Date(), 'h:mm a')}
          </p>
          <p className="mt-2">
            Certificate verification is provided by CertGen - Universal Certificate Generator
          </p>
        </div>
      </main>
    </div>
  );
};

export default VerifyPage;
