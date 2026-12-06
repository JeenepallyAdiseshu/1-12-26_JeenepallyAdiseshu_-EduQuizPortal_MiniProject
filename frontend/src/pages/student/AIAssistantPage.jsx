import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Loader2, Send, Sparkles, Trash2 } from 'lucide-react';
import { Avatar, PageHead } from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { api, extractErrorMessage } from '../../lib/api';

const QUICK_PROMPTS = [
  'Explain Python decorators with a simple example',
  'What is the difference between WHERE and HAVING in SQL?',
  'Explain overfitting vs underfitting in Machine Learning',
  'Give me 3 practice questions on Java OOP',
];

const WELCOME_MSG = {
  role: 'assistant',
  text: 'Hi! I am your EduQuiz AI Learning Assistant powered by Google Gemini. Ask me about programming concepts, missed quiz answers, examples, or study tips!',
};

function renderInlineMarkdown(text) {
  const parts = String(text).split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          style={{
            background: 'rgba(102, 88, 216, 0.12)',
            padding: '1px 5px',
            borderRadius: 4,
            fontFamily: 'ui-monospace, Consolas, monospace',
            fontSize: '0.9em',
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}

function FormattedMessage({ text }) {
  const blocks = String(text || '').split(/(```[\s\S]*?```)/g);
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {blocks.map((block, bIdx) => {
        if (block.startsWith('```') && block.endsWith('```')) {
          const code = block.replace(/^```[a-zA-Z0-9_-]*\n?/, '').replace(/\n?```$/, '');
          return (
            <pre
              key={bIdx}
              style={{
                margin: 0,
                padding: '10px 12px',
                borderRadius: 8,
                background: '#1d2236',
                color: '#f4f5fa',
                overflowX: 'auto',
                fontSize: 12,
                lineHeight: 1.5,
              }}
            >
              <code>{code}</code>
            </pre>
          );
        }
        return block
          .split('\n')
          .filter((line, i, arr) => line.trim() !== '' || (i > 0 && arr[i - 1].trim() !== ''))
          .map((line, lIdx) => {
            const trimmed = line.trim();
            if (!trimmed) return null;
            if (trimmed === '---') {
              return <hr key={`${bIdx}-${lIdx}`} style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%' }} />;
            }
            if (trimmed.startsWith('### ')) {
              return (
                <b key={`${bIdx}-${lIdx}`} style={{ fontSize: 14, color: 'var(--text-heading)' }}>
                  {renderInlineMarkdown(trimmed.slice(4))}
                </b>
              );
            }
            if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
              return (
                <div key={`${bIdx}-${lIdx}`} style={{ paddingLeft: 12 }}>
                  • {renderInlineMarkdown(trimmed.slice(2))}
                </div>
              );
            }
            return <div key={`${bIdx}-${lIdx}`}>{renderInlineMarkdown(line)}</div>;
          });
      })}
    </div>
  );
}

export function AIAssistantPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const location = useLocation();

  const [subject, setSubject] = useState(location.state?.subject || 'General');
  const [subjects, setSubjects] = useState(['General', 'Python', 'Java', 'SQL', 'Artificial Intelligence', 'Machine Learning', 'Computer Science']);
  const [messages, setMessages] = useState([WELCOME_MSG]);
  const [input, setInput] = useState(location.state?.starterPrompt || '');
  const [contextQuestion] = useState(location.state?.contextQuestion || '');
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState('');

  const bottomRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getChatHistory(), api.getSubjects()])
      .then(([hist, subs]) => {
        if (!active) return;
        if (hist && hist.length > 0) {
          setMessages(
            hist.map((m) => ({
              role: m.role === 'user' ? 'user' : 'assistant',
              text: m.message,
            }))
          );
        }
        if (subs?.length) {
          setSubjects(Array.from(new Set(['General', ...subs.map((s) => s.name)])));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (textToSend) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || sending) return;

    setError('');
    const historyForBackend = messages.slice(-10);
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setInput('');
    setSending(true);

    try {
      const res = await api.sendChatMessage({
        message: clean,
        subject: subject === 'General' ? null : subject,
        context_question: contextQuestion || null,
        history: historyForBackend,
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.reply }]);
    } catch (err) {
      const msg = extractErrorMessage(err, 'AI Assistant could not respond right now.');
      setError(msg);
      notify(msg, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    try {
      await api.clearChatHistory();
      setMessages([WELCOME_MSG]);
      notify('Chat history cleared.');
    } catch (err) {
      notify(extractErrorMessage(err, 'Could not clear history.'), 'error');
    }
  };

  return (
    <>
      <PageHead
        tag="GEMINI AI STUDY COMPANION"
        title="AI Learning Assistant"
        desc="Ask questions in plain language, understand missed quiz answers, and get beginner-friendly examples."
        action={
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <select
              className="select"
              style={{ width: 190 }}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s} value={s}>
                  Topic: {s}
                </option>
              ))}
            </select>
            <button type="button" className="btn secondary" onClick={handleClear}>
              <Trash2 size={14} /> Clear Chat
            </button>
          </div>
        }
      />

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="btn sm soft"
            disabled={sending}
            onClick={() => sendMessage(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {error && (
        <div className="form-error" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      <div className="chat-shell">
        <div className="chat-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="ai-banner-icon" style={{ width: 34, height: 34 }}>
              <Sparkles size={17} />
            </div>
            <div>
              <b style={{ display: 'block', fontSize: 14 }}>EduQuiz AI Tutor</b>
              <small style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                {loadingHistory ? 'Loading history...' : 'Connected via FastAPI + Google Gemini'}
              </small>
            </div>
          </div>
          <span className="pill neutral" style={{ fontSize: 11 }}>
            AI responses may occasionally be imperfect — verify with course notes
          </span>
        </div>

        <div className="chat-body">
          {messages.map((m, idx) => (
            <div className={`chat-msg ${m.role === 'user' ? 'user' : ''}`} key={idx}>
              {m.role === 'user' ? (
                <Avatar name={profile?.full_name || 'Student'} />
              ) : (
                <div className="ai-banner-icon" style={{ width: 32, height: 32 }}>
                  <Sparkles size={15} />
                </div>
              )}
              <div className="chat-bubble">
                {m.role === 'user' ? m.text : <FormattedMessage text={m.text} />}
              </div>
            </div>
          ))}
          {sending && (
            <div className="chat-msg">
              <div className="ai-banner-icon" style={{ width: 32, height: 32 }}>
                <Loader2 size={15} className="spin" />
              </div>
              <div className="chat-bubble">Thinking through an explanation...</div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          className="chat-compose"
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
        >
          <input
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a programming question, request an example, or paste a tricky concept..."
            disabled={sending}
          />
          <button type="submit" className="btn primary" disabled={sending || !input.trim()}>
            <Send size={15} /> Send
          </button>
        </form>
      </div>
    </>
  );
}
