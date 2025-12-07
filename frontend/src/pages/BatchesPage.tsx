/**
 * BatchesPage Component
 * List and manage certificate batches
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, FolderOpen, Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import { Batch } from '../types';
import {
  Card,
  CardContent,
  Button,
  LoadingSpinner,
  EmptyState,
  Badge,
} from '../components/ui';
import toast from 'react-hot-toast';

const statusConfig: Record<string, { variant: 'default' | 'success' | 'warning' | 'danger' | 'info'; icon: React.ReactNode }> = {
  draft: { variant: 'default', icon: <Clock className="h-3 w-3" /> },
  processing: { variant: 'warning', icon: <Clock className="h-3 w-3" /> },
  completed: { variant: 'success', icon: <CheckCircle className="h-3 w-3" /> },
  failed: { variant: 'danger', icon: <AlertCircle className="h-3 w-3" /> },
};

const BatchesPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrg();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchBatches = async () => {
      if (!currentOrg) return;

      try {
        setIsLoading(true);
        const response = await api.get(`/organizations/${currentOrg.id}/batches`);
        setBatches(response.data.batches || []);
      } catch {
        toast.error('Failed to load batches');
      } finally {
        setIsLoading(false);
      }
    };

    fetchBatches();
  }, [currentOrg]);

  if (!currentOrg) {
    return (
      <EmptyState
        title="No organization selected"
        description="Select an organization to view batches."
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
          <h1 className="text-2xl font-bold text-gray-900">Batches</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage certificate batches and recipients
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

      {/* Batches list */}
      {batches.length === 0 ? (
        <EmptyState
          title="No batches yet"
          description="Create your first batch to start generating certificates."
          icon={<FolderOpen className="h-12 w-12" />}
          action={{
            label: 'Create Batch',
            onClick: () => navigate('/batches/new'),
          }}
        />
      ) : (
        <div className="space-y-4">
          {batches.map((batch) => {
            const status = statusConfig[batch.status] || statusConfig.draft;
            return (
              <Card
                key={batch.id}
                className="hover:shadow-md transition-shadow cursor-pointer"
                onClick={() => navigate(`/batches/${batch.id}`)}
              >
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h3 className="text-lg font-semibold text-gray-900">{batch.name}</h3>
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
                      <div className="mt-3 flex items-center space-x-6 text-sm text-gray-500">
                        <span>Template: {batch.template?.name || 'N/A'}</span>
                        <span>Created: {format(new Date(batch.createdAt), 'MMM d, yyyy')}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-bold text-gray-900">
                        {batch._count?.certificates || 0}
                      </div>
                      <div className="text-sm text-gray-500">certificates</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default BatchesPage;
