import { useEffect, useRef, useState } from "react";
import { HeartPulse, MessageCircle, Send, X } from "lucide-react";
import { visitApi } from "../api/visitApi";
import "./MedicalChatWidget.css";

const INITIAL_MESSAGE = {
  role: "assistant",
  text: "Hi! I'm AlagaLink AI, your medical & health companion. Ask me anything about symptoms, health, wellness, or Makati health services."
};

function renderFormattedText(text) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}

export default function MedicalChatWidget({ session }) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      const container = messagesEndRef.current?.parentElement;
      if (container) container.scrollTop = container.scrollHeight;
    }
  }, [messages, busy, isOpen]);

  async function handleSend(event) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;

    const nextUserMessage = { role: "user", text };
    const historyToSend = messages.slice(-10);

    setMessages((prev) => [...prev, nextUserMessage]);
    setInput("");
    setBusy(true);

    try {
      const data = await visitApi(session.token, "smart-assistant/chat", {
        method: "POST",
        body: JSON.stringify({
          message: text,
          history: historyToSend
        })
      });

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: data.reply }
      ]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: error.message || "The AI provider is unavailable. Please try again later."
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="medical-chat-root">
      {isOpen ? (
        <section
          className="medical-chat-window"
          aria-label="AlagaLink AI Medical Chat"
        >
          <header className="medical-chat-header">
            <div className="medical-chat-brand">
              <div className="medical-chat-avatar" aria-hidden="true">
                <HeartPulse size={22} />
              </div>
              <div>
                <h3>AlagaLink AI</h3>
                <p>Medical companion</p>
                <span>Powered by Gemini AI</span>
              </div>
            </div>

            <button
              type="button"
              className="medical-chat-close"
              aria-label="Close chat"
              onClick={() => setIsOpen(false)}
            >
              <X size={20} />
            </button>
          </header>

          <div className="medical-chat-messages" aria-live="polite">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`medical-chat-bubble ${
                  msg.role === "user" ? "user" : "assistant"
                }`}
              >
                {renderFormattedText(msg.text)}
              </div>
            ))}

            {busy && (
              <div className="medical-chat-bubble assistant typing">
                AlagaLink AI is replying…
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form className="medical-chat-input-bar" onSubmit={handleSend}>
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Message AlagaLink AI..."
              maxLength={1000}
              disabled={busy}
            />
            <button
              type="submit"
              className="medical-chat-send"
              aria-label="Send message"
              disabled={busy || !input.trim()}
            >
              <Send size={18} />
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          className="medical-chat-launcher"
          onClick={() => setIsOpen(true)}
          aria-label="Open AlagaLink AI chat"
        >
          <MessageCircle size={22} />
          <span>Ask AlagaLink AI</span>
        </button>
      )}
    </div>
  );
}
