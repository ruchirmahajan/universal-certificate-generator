/**
 * CreateBatchPage Component
 * Create a new certificate batch with CSV upload
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDropzone } from 'react-dropzone';
import Papa from 'papaparse';
import { ArrowLeft, Upload, FileSpreadsheet, AlertCircle, X } from 'lucide-react';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import { Template } from '../types';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Select,
  Textarea,
  LoadingSpinner,
  Table,
} from '../components/ui';
import toast from 'react-hot-toast';

interface RecipientData {
  recipientName: string;
  recipientEmail: string;
  [key: string]: string;
}

const CreateBatchPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrg();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    templateId: '',
  });
  const [recipients, setRecipients] = useState<RecipientData[]>([]);
  const [csvError, setCsvError] = useState<string | null>(null);

  // Fetch templates
  useEffect(() => {
    const fetchTemplates = async () => {
      if (!currentOrg) return;

      try {
        setIsLoading(true);
        const response = await api.get(`/organizations/${currentOrg.id}/templates`);
        setTemplates(response.data.templates || []);
      } catch {
        toast.error('Failed to load templates');
      } finally {
        setIsLoading(false);
      }
    };

    fetchTemplates();
  }, [currentOrg]);

  // CSV file drop handler
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setCsvError(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const data = results.data as RecipientData[];

        // Validate required columns
        if (data.length > 0) {
          const hasRequiredColumns =
            data[0].recipientName !== undefined && data[0].recipientEmail !== undefined;

          if (!hasRequiredColumns) {
            setCsvError('CSV must have "recipientName" and "recipientEmail" columns');
            return;
          }
        }

        // Validate email format
        const invalidEmails = data.filter(
          (row) => row.recipientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.recipientEmail)
        );

        if (invalidEmails.length > 0) {
          setCsvError(`${invalidEmails.length} rows have invalid email addresses`);
        }

        setRecipients(data);
        toast.success(`Loaded ${data.length} recipients`);
      },
      error: () => {
        setCsvError('Failed to parse CSV file');
      },
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.ms-excel': ['.csv'],
    },
    maxFiles: 1,
  });

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleRemoveRecipient = (index: number) => {
    setRecipients((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreate = async () => {
    if (!currentOrg) return;

    // Validate
    if (!formData.name.trim()) {
      toast.error('Batch name is required');
      return;
    }

    if (!formData.templateId) {
      toast.error('Please select a template');
      return;
    }

    if (recipients.length === 0) {
      toast.error('Add at least one recipient');
      return;
    }

    try {
      setIsCreating(true);

      // Create batch
      const batchResponse = await api.post(`/organizations/${currentOrg.id}/batches`, {
        name: formData.name,
        description: formData.description,
        templateId: formData.templateId,
        recipientsData: recipients,
      });

      toast.success('Batch created successfully');
      navigate(`/batches/${batchResponse.data.batch.id}`);
    } catch {
      toast.error('Failed to create batch');
    } finally {
      setIsCreating(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center space-x-4">
        <button
          onClick={() => navigate('/batches')}
          className="text-gray-400 hover:text-gray-600"
        >
          <ArrowLeft className="h-6 w-6" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Create Batch</h1>
          <p className="mt-1 text-sm text-gray-500">
            Set up a new certificate batch with recipients
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Batch details */}
        <Card>
          <CardHeader>
            <CardTitle>Batch Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Batch Name"
              name="name"
              value={formData.name}
              onChange={handleFormChange}
              placeholder="e.g., April 2024 Graduates"
            />
            <Textarea
              label="Description"
              name="description"
              value={formData.description}
              onChange={handleFormChange}
              placeholder="Optional description"
            />
            <Select
              label="Template"
              name="templateId"
              value={formData.templateId}
              onChange={handleFormChange}
              placeholder="Select a template"
              options={templates.map((t) => ({ value: t.id, label: t.name }))}
            />
          </CardContent>
        </Card>

        {/* CSV upload */}
        <Card>
          <CardHeader>
            <CardTitle>Recipients</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Dropzone */}
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                isDragActive
                  ? 'border-primary-500 bg-primary-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}
            >
              <input {...getInputProps()} />
              <Upload className="h-10 w-10 text-gray-400 mx-auto mb-3" />
              {isDragActive ? (
                <p className="text-primary-600">Drop the CSV file here...</p>
              ) : (
                <>
                  <p className="text-gray-600">Drag & drop a CSV file here, or click to select</p>
                  <p className="text-sm text-gray-400 mt-1">
                    CSV must have "recipientName" and "recipientEmail" columns
                  </p>
                </>
              )}
            </div>

            {/* CSV error */}
            {csvError && (
              <div className="flex items-center space-x-2 text-red-600 text-sm">
                <AlertCircle className="h-4 w-4" />
                <span>{csvError}</span>
              </div>
            )}

            {/* Sample format */}
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex items-center space-x-2 mb-2">
                <FileSpreadsheet className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Sample CSV format</span>
              </div>
              <code className="text-xs text-gray-600 block">
                recipientName,recipientEmail,courseName,date
                <br />
                John Doe,john@example.com,React Basics,2024-01-15
                <br />
                Jane Smith,jane@example.com,React Basics,2024-01-15
              </code>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recipients table */}
      {recipients.length > 0 && (
        <Card>
          <CardHeader className="flex items-center justify-between">
            <CardTitle>Recipients ({recipients.length})</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setRecipients([])}>
              Clear All
            </Button>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto">
              <Table
                columns={[
                  { key: 'recipientName', header: 'Name' },
                  { key: 'recipientEmail', header: 'Email' },
                  ...Object.keys(recipients[0] || {})
                    .filter((key) => key !== 'recipientName' && key !== 'recipientEmail' && key !== '_index')
                    .map((key) => ({ key, header: key })),
                  {
                    key: 'actions',
                    header: '',
                    render: (item: { _index: number; recipientName: string; recipientEmail: string }) => (
                      <button
                        onClick={() => handleRemoveRecipient(item._index)}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    ),
                  },
                ]}
                data={recipients.map((r, i) => ({ ...r, _index: i }))}
                keyExtractor={(item) => `${item.recipientEmail}-${item._index}`}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex justify-end space-x-3">
        <Button variant="secondary" onClick={() => navigate('/batches')}>
          Cancel
        </Button>
        <Button
          variant="primary"
          onClick={handleCreate}
          isLoading={isCreating}
          disabled={!formData.name || !formData.templateId || recipients.length === 0}
        >
          Create Batch
        </Button>
      </div>
    </div>
  );
};

export default CreateBatchPage;
