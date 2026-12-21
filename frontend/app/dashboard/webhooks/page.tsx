'use client';
import { useEffect, useState } from 'react';
import { webhooksApi } from '@/lib/api';

const WEBHOOK_EVENTS = [
  'invocation.completed', 'reward.distributed', 'stake.placed',
  'stake.withdrawn', 'proposal.finalized', 'proposal.created',
  'node.task.completed', 'agent.created',
];

export default function WebhooksPage() {
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);

  const fetchWebhooks = async () => {
    try {
      const res = await webhooksApi.list();
      if (res.success) setWebhooks(res.data || []);
    } catch {
      setError('Failed to load webhooks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWebhooks();
  }, []);

  const toggleEvent = (e: string) => {
    setSelectedEvents(prev =>
      prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e]
    );
  };

  const handleCreate = async () => {
    setError('');
    if (!name.trim() || !url.trim()) {
      setError('Name and endpoint URL are required');
      return;
    }
    setSaving(true);
    try {
      const res = await webhooksApi.create({
        name: name.trim(),
        url: url.trim(),
        events: selectedEvents,
      });
      if (res.success) {
        setName('');
        setUrl('');
        setSelectedEvents([]);
        setShowForm(false);
        await fetchWebhooks();
      } else {
        setError(res.message || 'Failed to create webhook');
      }
    } catch {
      setError('Failed to create webhook');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this webhook?')) return;
    await webhooksApi.delete(id);
    await fetchWebhooks();
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Webhooks</h1>
          <p className="text-zinc-400 text-sm mt-1">
            Get notified when events happen on your account
          </p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          className="bg-purple-600 text-white font-medium px-4 py-2 
                     rounded-lg hover:bg-purple-500 transition text-sm">
          + Add Webhook
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Add webhook form */}
      {showForm && (
        <div className="bg-[#111111] border border-[#1E1E1E] 
                        rounded-xl p-6 space-y-4">
          <h3 className="text-white font-medium">New Webhook</h3>
          <div>
            <label className="text-zinc-400 text-sm block mb-1">Name</label>
            <input value={name} onChange={e => setName(e.target.value)}
              placeholder="Slack notifications"
              className="w-full bg-[#1A1A1A] border border-[#2A2A2A] 
                         text-white rounded-lg px-4 py-3
                         focus:outline-none focus:border-purple-500/50"/>
          </div>
          <div>
            <label className="text-zinc-400 text-sm block mb-1">
              Endpoint URL
            </label>
            <input value={url} onChange={e => setUrl(e.target.value)}
              placeholder="https://hooks.slack.com/..."
              className="w-full bg-[#1A1A1A] border border-[#2A2A2A] 
                         text-white rounded-lg px-4 py-3
                         focus:outline-none focus:border-purple-500/50"/>
          </div>
          <div>
            <label className="text-zinc-400 text-sm block mb-2">
              Events to subscribe
            </label>
            <div className="flex flex-wrap gap-2">
              {WEBHOOK_EVENTS.map(e => (
                <button key={e} type="button" onClick={() => toggleEvent(e)}
                  className={`px-3 py-1.5 rounded-lg text-xs 
                              font-medium transition ${
                    selectedEvents.includes(e)
                      ? 'bg-purple-600 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}>
                  {e}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleCreate}
              disabled={saving || !name.trim() || !url.trim()}
              className="bg-purple-600 text-white font-medium px-6 
                         py-2 rounded-lg hover:bg-purple-500 transition 
                         text-sm disabled:opacity-50">
              {saving ? 'Creating...' : 'Create Webhook'}
            </button>
            <button type="button" onClick={() => setShowForm(false)}
              className="border border-zinc-700 text-zinc-300 px-6 py-2 
                         rounded-lg hover:border-zinc-500 transition text-sm">
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Info banner */}
      <div className="bg-blue-500/10 border border-blue-500/20 
                      rounded-xl p-5">
        <h3 className="text-blue-400 font-medium mb-2">
          Webhook Security
        </h3>
        <p className="text-zinc-400 text-sm">
          All webhook payloads are signed with HMAC-SHA256 using 
          your webhook secret. Verify the{' '}
          <code className="bg-zinc-800 px-1 rounded text-xs">
            X-Webhook-Signature
          </code>{' '}
          header on your server.
        </p>
      </div>

      {/* Webhook List */}
      {loading ? (
        <div className="bg-[#111111] border border-[#1E1E1E] rounded-xl h-32 animate-pulse" />
      ) : webhooks.length === 0 && !showForm ? (
        <div className="text-center py-16 bg-[#111111] border 
                        border-[#1E1E1E] rounded-xl">
          <p className="text-4xl mb-4">🔗</p>
          <h3 className="text-white font-semibold mb-2">
            No webhooks yet
          </h3>
          <p className="text-zinc-400 text-sm">
            Add a webhook to receive real-time event notifications
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {webhooks.map(wh => {
            let parsedEvents: string[] = [];
            try {
              parsedEvents = typeof wh.events === 'string' ? JSON.parse(wh.events) : (wh.events || []);
            } catch {}
            return (
              <div key={wh.id} className="bg-[#111111] border border-[#1E1E1E] rounded-xl p-5 flex items-start justify-between gap-4">
                <div className="space-y-2 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-white font-semibold">{wh.name}</span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${wh.isActive ? 'bg-green-500/20 text-green-400' : 'bg-zinc-800 text-zinc-400'}`}>
                      {wh.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-zinc-400 text-xs font-mono truncate">{wh.url}</p>
                  {parsedEvents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {parsedEvents.map((ev: string) => (
                        <span key={ev} className="text-[11px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded">
                          {ev}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(wh.id)}
                  className="text-xs text-red-400 hover:text-red-300 border border-red-500/30 px-3 py-1.5 rounded-lg shrink-0"
                >
                  Delete
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
