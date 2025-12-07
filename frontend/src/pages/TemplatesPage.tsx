/**
 * TemplatesPage Component
 * List and manage certificate templates
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit, Trash2, Copy, FileText } from 'lucide-react';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import { Template } from '../types';
import {
  Card,
  CardContent,
  Button,
  LoadingSpinner,
  EmptyState,
  Badge,
  Modal,
} from '../components/ui';
import toast from 'react-hot-toast';

const TemplatesPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrg();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);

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

  const handleDelete = async () => {
    if (!selectedTemplate || !currentOrg) return;

    try {
      await api.delete(`/organizations/${currentOrg.id}/templates/${selectedTemplate.id}`);
      setTemplates((prev) => prev.filter((t) => t.id !== selectedTemplate.id));
      toast.success('Template deleted successfully');
      setDeleteModalOpen(false);
      setSelectedTemplate(null);
    } catch {
      toast.error('Failed to delete template');
    }
  };

  const handleDuplicate = async (template: Template) => {
    if (!currentOrg) return;

    try {
      const response = await api.post(`/organizations/${currentOrg.id}/templates`, {
        name: `${template.name} (Copy)`,
        description: template.description,
        backgroundType: template.backgroundType,
        backgroundColor: template.backgroundColor,
        backgroundImageUrl: template.backgroundImageUrl,
        width: template.width,
        height: template.height,
        fieldsConfig: template.fieldsConfig,
      });
      setTemplates((prev) => [...prev, response.data.template]);
      toast.success('Template duplicated successfully');
    } catch {
      toast.error('Failed to duplicate template');
    }
  };

  if (!currentOrg) {
    return (
      <EmptyState
        title="No organization selected"
        description="Select an organization to view templates."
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
          <h1 className="text-2xl font-bold text-gray-900">Templates</h1>
          <p className="mt-1 text-sm text-gray-500">
            Design and manage your certificate templates
          </p>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => navigate('/templates/new')}
        >
          New Template
        </Button>
      </div>

      {/* Templates grid */}
      {templates.length === 0 ? (
        <EmptyState
          title="No templates yet"
          description="Create your first certificate template to get started."
          icon={<FileText className="h-12 w-12" />}
          action={{
            label: 'Create Template',
            onClick: () => navigate('/templates/new'),
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((template) => (
            <Card key={template.id} className="hover:shadow-md transition-shadow">
              {/* Template preview */}
              <div
                className="h-40 rounded-t-lg flex items-center justify-center"
                style={{
                  backgroundColor:
                    template.backgroundType === 'color'
                      ? template.backgroundColor || '#f3f4f6'
                      : '#f3f4f6',
                  backgroundImage:
                    template.backgroundType === 'image' && template.backgroundImageUrl
                      ? `url(${template.backgroundImageUrl})`
                      : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                {template.backgroundType === 'color' && !template.backgroundImageUrl && (
                  <FileText className="h-16 w-16 text-gray-400" />
                )}
              </div>

              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-semibold text-gray-900">{template.name}</h3>
                    {template.description && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                        {template.description}
                      </p>
                    )}
                  </div>
                  {template.isDefault && <Badge variant="info">Default</Badge>}
                </div>

                <div className="flex items-center justify-between mt-4">
                  <span className="text-xs text-gray-400">
                    {template.width} × {template.height}
                  </span>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleDuplicate(template)}
                      className="p-1 text-gray-400 hover:text-gray-600"
                      title="Duplicate"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => navigate(`/templates/${template.id}`)}
                      className="p-1 text-gray-400 hover:text-gray-600"
                      title="Edit"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        setSelectedTemplate(template);
                        setDeleteModalOpen(true);
                      }}
                      className="p-1 text-gray-400 hover:text-red-600"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Delete confirmation modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete Template"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-gray-600">
            Are you sure you want to delete "{selectedTemplate?.name}"? This action cannot be
            undone.
          </p>
          <div className="flex justify-end space-x-3">
            <Button variant="secondary" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default TemplatesPage;
