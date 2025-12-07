/**
 * TemplateDesignerPage Component
 * Create and edit certificate templates with visual preview
 */

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, Plus, Trash2, Eye } from 'lucide-react';
import { useOrg } from '../context/OrgContext';
import api from '../services/api';
import { Template, TemplateFieldConfig } from '../types';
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
  Modal,
} from '../components/ui';
import toast from 'react-hot-toast';

// Default field configuration
const createField = (overrides: Partial<TemplateFieldConfig> = {}): TemplateFieldConfig => ({
  id: `field_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
  type: 'text',
  key: '',
  label: '',
  x: 50,
  y: 50,
  fontSize: 24,
  fontFamily: 'Helvetica',
  fontColor: '#000000',
  textAlign: 'center',
  isBold: false,
  isItalic: false,
  ...overrides,
});

const fontFamilies = [
  { value: 'Helvetica', label: 'Helvetica' },
  { value: 'Times-Roman', label: 'Times New Roman' },
  { value: 'Courier', label: 'Courier' },
];

const textAlignOptions = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' },
  { value: 'right', label: 'Right' },
];

const TemplateDesignerPage: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const { currentOrg } = useOrg();
  const isEditing = Boolean(id);

  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    backgroundType: 'color' as 'color' | 'image',
    backgroundColor: '#ffffff',
    backgroundImageUrl: '',
    width: 842, // A4 landscape width in points
    height: 595, // A4 landscape height in points
  });
  const [fields, setFields] = useState<TemplateFieldConfig[]>([
    createField({ key: 'recipientName', label: 'Recipient Name', y: 250, fontSize: 32, isBold: true }),
    createField({ key: 'courseName', label: 'Course Name', y: 320, fontSize: 24 }),
    createField({ key: 'date', label: 'Date', y: 400, fontSize: 18 }),
  ]);
  const [selectedFieldIndex, setSelectedFieldIndex] = useState<number | null>(null);

  useEffect(() => {
    const fetchTemplate = async () => {
      if (!id || !currentOrg) return;

      try {
        setIsLoading(true);
        const response = await api.get(`/organizations/${currentOrg.id}/templates/${id}`);
        const template: Template = response.data.template;
        setFormData({
          name: template.name,
          description: template.description || '',
          backgroundType: template.backgroundType,
          backgroundColor: template.backgroundColor || '#ffffff',
          backgroundImageUrl: template.backgroundImageUrl || '',
          width: template.width,
          height: template.height,
        });
        setFields(template.fieldsConfig || []);
      } catch {
        toast.error('Failed to load template');
        navigate('/templates');
      } finally {
        setIsLoading(false);
      }
    };

    fetchTemplate();
  }, [id, currentOrg, navigate]);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFieldChange = (index: number, field: Partial<TemplateFieldConfig>) => {
    setFields((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], ...field };
      return updated;
    });
  };

  const addField = () => {
    setFields((prev) => [
      ...prev,
      createField({ key: `field_${Date.now()}`, label: `Field ${prev.length + 1}` }),
    ]);
    setSelectedFieldIndex(fields.length);
  };

  const removeField = (index: number) => {
    setFields((prev) => prev.filter((_, i) => i !== index));
    setSelectedFieldIndex(null);
  };

  const handleSave = async () => {
    if (!currentOrg) return;

    // Validate
    if (!formData.name.trim()) {
      toast.error('Template name is required');
      return;
    }

    if (fields.length === 0) {
      toast.error('Add at least one field to the template');
      return;
    }

    try {
      setIsSaving(true);
      const payload = {
        ...formData,
        fieldsConfig: fields,
      };

      if (isEditing) {
        await api.put(`/organizations/${currentOrg.id}/templates/${id}`, payload);
        toast.success('Template updated successfully');
      } else {
        await api.post(`/organizations/${currentOrg.id}/templates`, payload);
        toast.success('Template created successfully');
      }
      navigate('/templates');
    } catch {
      toast.error(isEditing ? 'Failed to update template' : 'Failed to create template');
    } finally {
      setIsSaving(false);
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
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/templates')}
            className="text-gray-400 hover:text-gray-600"
          >
            <ArrowLeft className="h-6 w-6" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {isEditing ? 'Edit Template' : 'Create Template'}
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              Design your certificate layout
            </p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <Button
            variant="secondary"
            leftIcon={<Eye className="h-4 w-4" />}
            onClick={() => setPreviewOpen(true)}
          >
            Preview
          </Button>
          <Button
            variant="primary"
            leftIcon={<Save className="h-4 w-4" />}
            onClick={handleSave}
            isLoading={isSaving}
          >
            Save Template
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left panel - Settings */}
        <div className="lg:col-span-1 space-y-6">
          {/* Basic info */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                label="Template Name"
                name="name"
                value={formData.name}
                onChange={handleFormChange}
                placeholder="e.g., Course Completion Certificate"
              />
              <Textarea
                label="Description"
                name="description"
                value={formData.description}
                onChange={handleFormChange}
                placeholder="Optional description"
              />
            </CardContent>
          </Card>

          {/* Background settings */}
          <Card>
            <CardHeader>
              <CardTitle>Background</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Select
                label="Background Type"
                name="backgroundType"
                value={formData.backgroundType}
                onChange={handleFormChange}
                options={[
                  { value: 'color', label: 'Solid Color' },
                  { value: 'image', label: 'Image' },
                ]}
              />
              {formData.backgroundType === 'color' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Background Color
                  </label>
                  <input
                    type="color"
                    name="backgroundColor"
                    value={formData.backgroundColor}
                    onChange={handleFormChange}
                    className="h-10 w-full rounded-lg cursor-pointer"
                  />
                </div>
              ) : (
                <Input
                  label="Image URL"
                  name="backgroundImageUrl"
                  value={formData.backgroundImageUrl}
                  onChange={handleFormChange}
                  placeholder="https://example.com/background.jpg"
                />
              )}
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Width (pt)"
                  name="width"
                  type="number"
                  value={formData.width.toString()}
                  onChange={handleFormChange}
                />
                <Input
                  label="Height (pt)"
                  name="height"
                  type="number"
                  value={formData.height.toString()}
                  onChange={handleFormChange}
                />
              </div>
            </CardContent>
          </Card>

          {/* Fields list */}
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Fields</CardTitle>
              <Button variant="ghost" size="sm" onClick={addField} leftIcon={<Plus className="h-4 w-4" />}>
                Add Field
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {fields.map((field, index) => (
                  <div
                    key={index}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedFieldIndex === index
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                    onClick={() => setSelectedFieldIndex(index)}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{field.label || field.key}</span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeField(index);
                        }}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <span className="text-xs text-gray-500">{`{${field.key}}`}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right panel - Preview & Field editor */}
        <div className="lg:col-span-2 space-y-6">
          {/* Canvas preview */}
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className="relative border border-gray-300 rounded-lg overflow-hidden mx-auto"
                style={{
                  width: '100%',
                  maxWidth: '600px',
                  aspectRatio: `${formData.width} / ${formData.height}`,
                  backgroundColor:
                    formData.backgroundType === 'color' ? formData.backgroundColor : '#f3f4f6',
                  backgroundImage:
                    formData.backgroundType === 'image' && formData.backgroundImageUrl
                      ? `url(${formData.backgroundImageUrl})`
                      : 'none',
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                }}
              >
                {fields.map((field, index) => (
                  <div
                    key={index}
                    className={`absolute cursor-pointer transition-all ${
                      selectedFieldIndex === index ? 'ring-2 ring-primary-500' : ''
                    }`}
                    style={{
                      left: `${(field.x / formData.width) * 100}%`,
                      top: `${(field.y / formData.height) * 100}%`,
                      transform: 'translate(-50%, -50%)',
                      fontSize: `${((field.fontSize || 24) / formData.width) * 100 * 6}px`,
                      fontFamily: field.fontFamily,
                      color: field.fontColor,
                      fontWeight: field.isBold ? 'bold' : 'normal',
                      fontStyle: field.isItalic ? 'italic' : 'normal',
                      textAlign: field.textAlign as React.CSSProperties['textAlign'],
                      whiteSpace: 'nowrap',
                    }}
                    onClick={() => setSelectedFieldIndex(index)}
                  >
                    {`{${field.key}}`}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Field editor */}
          {selectedFieldIndex !== null && fields[selectedFieldIndex] && (
            <Card>
              <CardHeader>
                <CardTitle>Edit Field: {fields[selectedFieldIndex].label}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Key"
                    value={fields[selectedFieldIndex].key}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, { key: e.target.value })
                    }
                    helperText="Used in data mapping"
                  />
                  <Input
                    label="Label"
                    value={fields[selectedFieldIndex].label}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, { label: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="X Position"
                    type="number"
                    value={fields[selectedFieldIndex].x.toString()}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, { x: parseInt(e.target.value) || 0 })
                    }
                  />
                  <Input
                    label="Y Position"
                    type="number"
                    value={fields[selectedFieldIndex].y.toString()}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, { y: parseInt(e.target.value) || 0 })
                    }
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <Input
                    label="Font Size"
                    type="number"
                    value={(fields[selectedFieldIndex].fontSize || 24).toString()}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, {
                        fontSize: parseInt(e.target.value) || 12,
                      })
                    }
                  />
                  <Select
                    label="Font Family"
                    value={fields[selectedFieldIndex].fontFamily}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, { fontFamily: e.target.value })
                    }
                    options={fontFamilies}
                  />
                  <Select
                    label="Text Align"
                    value={fields[selectedFieldIndex].textAlign}
                    onChange={(e) =>
                      handleFieldChange(selectedFieldIndex, {
                        textAlign: e.target.value as 'left' | 'center' | 'right',
                      })
                    }
                    options={textAlignOptions}
                  />
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Font Color
                    </label>
                    <input
                      type="color"
                      value={fields[selectedFieldIndex].fontColor}
                      onChange={(e) =>
                        handleFieldChange(selectedFieldIndex, { fontColor: e.target.value })
                      }
                      className="h-10 w-full rounded-lg cursor-pointer"
                    />
                  </div>
                  <label className="flex items-center space-x-2 mt-6">
                    <input
                      type="checkbox"
                      checked={fields[selectedFieldIndex].isBold}
                      onChange={(e) =>
                        handleFieldChange(selectedFieldIndex, { isBold: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-gray-300 text-primary-600"
                    />
                    <span className="text-sm font-medium text-gray-700">Bold</span>
                  </label>
                  <label className="flex items-center space-x-2 mt-6">
                    <input
                      type="checkbox"
                      checked={fields[selectedFieldIndex].isItalic}
                      onChange={(e) =>
                        handleFieldChange(selectedFieldIndex, { isItalic: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-gray-300 text-primary-600"
                    />
                    <span className="text-sm font-medium text-gray-700">Italic</span>
                  </label>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Preview modal */}
      <Modal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title="Template Preview"
        size="full"
      >
        <div
          className="relative border border-gray-300 rounded-lg overflow-hidden mx-auto"
          style={{
            width: '100%',
            maxWidth: '800px',
            aspectRatio: `${formData.width} / ${formData.height}`,
            backgroundColor:
              formData.backgroundType === 'color' ? formData.backgroundColor : '#f3f4f6',
            backgroundImage:
              formData.backgroundType === 'image' && formData.backgroundImageUrl
                ? `url(${formData.backgroundImageUrl})`
                : 'none',
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {fields.map((field, index) => (
            <div
              key={index}
              className="absolute"
              style={{
                left: `${(field.x / formData.width) * 100}%`,
                top: `${(field.y / formData.height) * 100}%`,
                transform: 'translate(-50%, -50%)',
                fontSize: `${((field.fontSize || 24) / formData.width) * 100 * 8}px`,
                fontFamily: field.fontFamily,
                color: field.fontColor,
                fontWeight: field.isBold ? 'bold' : 'normal',
                fontStyle: field.isItalic ? 'italic' : 'normal',
                textAlign: field.textAlign as React.CSSProperties['textAlign'],
                whiteSpace: 'nowrap',
              }}
            >
              {field.label || field.key}
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
};

export default TemplateDesignerPage;
