import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { Avatar, EmptyState, ErrorState, Loading, TextArea } from '../components/ui.jsx';
import { SendIcon } from '../components/Icons.jsx';
import { timeAgo } from '../lib/format.js';

export default function Messages() {
  const { id } = useParams();
  const auth = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [conversations, setConversations] = useState([]);
  const [thread, setThread] = useState(null);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [error, setError] = useState(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try {
      const response = await api.get('/conversations');
      setConversations(response.items || []);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThread = useCallback(
    async (conversationId) => {
      if (!conversationId) {
        setThread(null);
        return;
      }
      setThreadLoading(true);
      try {
        const response = await api.get(`/conversations/${conversationId}`);
        setThread(response);
        await api.post(`/conversations/${conversationId}/read`);
        setConversations((current) =>
          current.map((item) => (item.id === conversationId ? { ...item, unread: 0 } : item)),
        );
      } catch (requestError) {
        toast.error('Could not open conversation', requestError.message);
        navigate('/messages', { replace: true });
      } finally {
        setThreadLoading(false);
      }
    },
    [navigate, toast],
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    loadThread(id);
  }, [id, loadThread]);

  useEffect(() => {
    if (!id) return undefined;
    const timer = setInterval(() => loadThread(id), 20_000);
    return () => clearInterval(timer);
  }, [id, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' });
  }, [thread?.messages?.length]);

  const send = async (event) => {
    event.preventDefault();
    if (!body.trim() || !id) return;
    setSending(true);
    try {
      const response = await api.post(`/conversations/${id}/messages`, { body: body.trim() });
      setBody('');
      setThread((current) =>
        current ? { ...current, messages: [...current.messages, response.message] } : current,
      );
      loadConversations();
    } catch (requestError) {
      toast.error('Message not sent', requestError.message);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="container section">
        <Loading rows={3} label="Loading conversations" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="container section">
        <ErrorState error={error} onRetry={loadConversations} />
      </div>
    );
  }

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <span className="eyebrow">Messages</span>
          <h1>Conversations</h1>
          <p>
            Every conversation is tied to a submission where possible, so terms never float free of the
            song they concern.
          </p>
        </div>
      </div>

      <div className="chat-layout">
        <div className="chat-list">
          <div className="chat-list-head">
            <span className="mono-label">Threads</span>
            <span className="pill-count">{conversations.length}</span>
          </div>
          <div className="chat-items">
            {conversations.length ? (
              conversations.map((conversation) => {
                const other = conversation.participants[0];
                return (
                  <Link
                    key={conversation.id}
                    to={`/messages/${conversation.id}`}
                    className={`chat-item ${conversation.id === id ? 'active' : ''}`}
                  >
                    <Avatar name={other?.name || 'Unknown'} src={other?.avatarUrl} size="sm" />
                    <div style={{ minWidth: 0 }}>
                      <div className="chat-item-name">{other?.name || 'Unknown'}</div>
                      <div className="chat-item-preview">
                        {conversation.lastMessagePreview || conversation.subject}
                      </div>
                    </div>
                    <div>
                      {conversation.unread > 0 ? (
                        <span className="chat-unread">{conversation.unread}</span>
                      ) : (
                        <span className="field-hint">{timeAgo(conversation.lastMessageAt)}</span>
                      )}
                    </div>
                  </Link>
                );
              })
            ) : (
              <p className="field-hint" style={{ padding: 'var(--space-4)' }}>
                No conversations yet. A label opens one by expressing interest; artists can start one from a
                label&apos;s profile.
              </p>
            )}
          </div>
        </div>

        <div className="chat-panel">
          {!id ? (
            <div style={{ padding: 'var(--space-8)' }}>
              <EmptyState
                title="Select a conversation"
                description="Interest from a label opens a thread here automatically, with the submission attached."
              />
            </div>
          ) : threadLoading && !thread ? (
            <div style={{ padding: 'var(--space-6)' }}>
              <Loading rows={2} label="Loading thread" />
            </div>
          ) : thread ? (
            <>
              <div className="chat-head">
                <div style={{ minWidth: 0 }}>
                  <strong style={{ fontSize: 'var(--text-sm)' }}>{thread.subject}</strong>
                  <div className="field-hint">
                    {thread.conversation.participants.map((participant) => participant.name).join(', ')}
                  </div>
                </div>
                {thread.submission ? (
                  <Link
                    to={
                      auth.isArtist
                        ? `/artist/submissions/${thread.submission.id}`
                        : `/label/submissions/${thread.submission.id}`
                    }
                    className="btn btn-sm btn-secondary"
                  >
                    Open submission
                  </Link>
                ) : null}
              </div>

              <div className="chat-messages">
                {thread.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`bubble ${message.mine ? 'bubble-mine' : ''} ${
                      message.kind === 'system' ? 'bubble-system' : ''
                    }`}
                  >
                    <div className="bubble-body">{message.body}</div>
                    <div className="bubble-meta">
                      {message.mine ? 'You' : message.sender.name} · {timeAgo(message.createdAt)}
                      {message.kind === 'proposal' ? ' · proposal' : ''}
                    </div>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>

              <form className="chat-compose" onSubmit={send}>
                <label className="visually-hidden" htmlFor="message-body">
                  Message
                </label>
                <TextArea
                  id="message-body"
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="Write a message…"
                  maxLength={4000}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      send(event);
                    }
                  }}
                />
                <button type="submit" className="btn btn-primary" disabled={sending || !body.trim()}>
                  <SendIcon /> {sending ? 'Sending' : 'Send'}
                </button>
              </form>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
