/**
 * SettingsPage Component
 * Organization settings and team management
 */

import React, { useState, useEffect } from 'react';
import { Save, UserPlus, Trash2, Mail } from 'lucide-react';
import { useOrg } from '../context/OrgContext';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Textarea,
  LoadingSpinner,
  Badge,
  Modal,
  Select,
} from '../components/ui';
import toast from 'react-hot-toast';

interface Member {
  id: string;
  userId: string;
  role: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

const roleOptions = [
  { value: 'owner', label: 'Owner' },
  { value: 'admin', label: 'Admin' },
  { value: 'editor', label: 'Editor' },
  { value: 'viewer', label: 'Viewer' },
];

const SettingsPage: React.FC = () => {
  const { currentOrg, setCurrentOrg } = useOrg();
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    logoUrl: '',
    primaryColor: '#2563eb',
    website: '',
  });
  const [members, setMembers] = useState<Member[]>([]);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteData, setInviteData] = useState({
    email: '',
    role: 'viewer',
  });
  const [isInviting, setIsInviting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      if (!currentOrg) return;

      try {
        setIsLoading(true);
        const [orgResponse, membersResponse] = await Promise.all([
          api.get(`/organizations/${currentOrg.id}`),
          api.get(`/organizations/${currentOrg.id}/members`),
        ]);

        const org = orgResponse.data.organization;
        setFormData({
          name: org.name || '',
          description: org.description || '',
          logoUrl: org.logoUrl || '',
          primaryColor: org.primaryColor || '#2563eb',
          website: org.website || '',
        });
        setMembers(membersResponse.data.members || []);
      } catch {
        toast.error('Failed to load settings');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [currentOrg]);

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!currentOrg) return;

    if (!formData.name.trim()) {
      toast.error('Organization name is required');
      return;
    }

    try {
      setIsSaving(true);
      const response = await api.put(`/organizations/${currentOrg.id}`, formData);
      setCurrentOrg(response.data.organization);
      toast.success('Settings saved successfully');
    } catch {
      toast.error('Failed to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const handleInvite = async () => {
    if (!currentOrg) return;

    if (!inviteData.email.trim()) {
      toast.error('Email is required');
      return;
    }

    try {
      setIsInviting(true);
      await api.post(`/organizations/${currentOrg.id}/invite`, inviteData);
      toast.success('Invitation sent successfully');
      setInviteModalOpen(false);
      setInviteData({ email: '', role: 'viewer' });
      // Refresh members
      const response = await api.get(`/organizations/${currentOrg.id}/members`);
      setMembers(response.data.members || []);
    } catch {
      toast.error('Failed to send invitation');
    } finally {
      setIsInviting(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!currentOrg) return;

    try {
      await api.delete(`/organizations/${currentOrg.id}/members/${memberId}`);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      toast.success('Member removed');
    } catch {
      toast.error('Failed to remove member');
    }
  };

  const handleRoleChange = async (memberId: string, newRole: string) => {
    if (!currentOrg) return;

    try {
      await api.put(`/organizations/${currentOrg.id}/members/${memberId}`, { role: newRole });
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, role: newRole } : m))
      );
      toast.success('Role updated');
    } catch {
      toast.error('Failed to update role');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!currentOrg) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">No organization selected</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your organization settings and team members
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Organization details */}
        <Card>
          <CardHeader>
            <CardTitle>Organization Details</CardTitle>
            <CardDescription>Basic information about your organization</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              label="Organization Name"
              name="name"
              value={formData.name}
              onChange={handleFormChange}
              placeholder="Acme Inc."
            />
            <Textarea
              label="Description"
              name="description"
              value={formData.description}
              onChange={handleFormChange}
              placeholder="A brief description of your organization"
            />
            <Input
              label="Website"
              name="website"
              value={formData.website}
              onChange={handleFormChange}
              placeholder="https://example.com"
            />
            <Input
              label="Logo URL"
              name="logoUrl"
              value={formData.logoUrl}
              onChange={handleFormChange}
              placeholder="https://example.com/logo.png"
            />
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Brand Color
              </label>
              <input
                type="color"
                name="primaryColor"
                value={formData.primaryColor}
                onChange={handleFormChange}
                className="h-10 w-full rounded-lg cursor-pointer"
              />
            </div>
            <Button
              variant="primary"
              leftIcon={<Save className="h-4 w-4" />}
              onClick={handleSave}
              isLoading={isSaving}
            >
              Save Changes
            </Button>
          </CardContent>
        </Card>

        {/* Team members */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <div>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>Manage who has access to this organization</CardDescription>
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<UserPlus className="h-4 w-4" />}
              onClick={() => setInviteModalOpen(true)}
            >
              Invite
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-sm font-medium text-primary-700">
                        {member.user.name?.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-900">
                        {member.user.name}
                        {member.user.id === user?.id && (
                          <span className="ml-2 text-xs text-gray-500">(You)</span>
                        )}
                      </p>
                      <p className="text-xs text-gray-500">{member.user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    {member.role === 'owner' ? (
                      <Badge variant="info">Owner</Badge>
                    ) : (
                      <>
                        <select
                          value={member.role}
                          onChange={(e) => handleRoleChange(member.id, e.target.value)}
                          className="text-sm border-gray-300 rounded-md"
                          disabled={member.user.id === user?.id}
                        >
                          {roleOptions.filter((r) => r.value !== 'owner').map((r) => (
                            <option key={r.value} value={r.value}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                        {member.user.id !== user?.id && (
                          <button
                            onClick={() => handleRemoveMember(member.id)}
                            className="text-gray-400 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Invite modal */}
      <Modal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        title="Invite Team Member"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            value={inviteData.email}
            onChange={(e) => setInviteData((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="colleague@example.com"
          />
          <Select
            label="Role"
            value={inviteData.role}
            onChange={(e) => setInviteData((prev) => ({ ...prev, role: e.target.value }))}
            options={roleOptions.filter((r) => r.value !== 'owner')}
          />
          <div className="flex justify-end space-x-3">
            <Button variant="secondary" onClick={() => setInviteModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              leftIcon={<Mail className="h-4 w-4" />}
              onClick={handleInvite}
              isLoading={isInviting}
            >
              Send Invitation
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default SettingsPage;
