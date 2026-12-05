import { useEffect, useRef, useState } from "react";
import { HeartPulse, Send } from "lucide-react";
import { visitApi } from "../api/visitApi";
import "./SmartAssistant.css";

const examples = [
  "Ano gagawin kapag may sugat?",
  "May dental checkup ba sa Poblacion?",
  "Paano mag-book para sa anak ko?"
];

const INITIAL_MESSAGE = {
  role: "assistant",
  text: "Hi! I'm AlagaLink AI, your medical & health companion. Ask me anything about symptoms, first aid, wellness, or Makati health services. (For emergencies, please go to the nearest emergency department.)"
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

export default function SmartAssistant({ session, onOpenBooking }) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [busy, setBusy] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const container = messagesEndRef.current?.parentElement;
      if (container) container.scrollTop = container.scrollHeight;
  }, [messages, busy]);

  async function sendMessage(textToSend) {
    const text = textToSend.trim();
    if (!text || busy) return;

    const history = messages.slice(-10).map((m) => ({
      role: m.role,
      text: m.text
    }));

    setMessages((current) => [...current, { role: "user", text }]);
    setQuestion("");
    setBusy(true);

    try {
      const answer = await visitApi(session.token, "smart-assistant", {
        method: "POST",
        body: JSON.stringify({ question: text, history })
      });

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: answer.message,
          facilities: answer.facilities || [],
          slots: answer.slots || []
        }
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: error.message || "The AI provider is unavailable. Please try again later.",
          isError: true
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  function ask(event) {
    event.preventDefault();
    sendMessage(question);
  }

  return (
    <section className="assistant-chat-page" aria-label="Ask AlagaLink">
      <header className="assistant-chat-header">
        <div className="assistant-chat-brand">
          <div className="assistant-chat-avatar" aria-hidden="true">
            <HeartPulse size={22} />
          </div>
          <div>
            <h3>AlagaLink AI</h3>
            <p>Medical companion · Powered by Gemini AI</p>
          </div>
        </div>
      </header>

      <div className="assistant-chat-messages" aria-live="polite">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`assistant-chat-bubble ${msg.role}${msg.isError ? " error" : ""}`}
          >
            <div>{renderFormattedText(msg.text)}</div>

            {msg.facilities && msg.facilities.length > 0 && (
              <div className="assistant-chat-attachments">
                {msg.facilities.map((facility) => (
                  <article className="assistant-facility-card" key={facility.name}>
                    <h4>{facility.name}</h4>
                    <p>{facility.address}</p>
                    <p>Contact: {facility.phone} · Hours: {facility.hours}</p>
                  </article>
                ))}
              </div>
            )}

            {msg.slots && msg.slots.length > 0 && (
              <div className="assistant-chat-attachments">
                <strong>Available timeslots:</strong>
                <ul className="assistant-slots-list">
                  {msg.slots.map((slot) => (
                    <li key={slot.schedule_id}>
                      <strong>{slot.service_name}</strong> · {slot.facility_name} ·{" "}
                      {slot.appointment_date}, {slot.start_time}–{slot.end_time} PHT ·{" "}
                      {slot.remaining_slots} left
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="assistant-example-chip"
                  onClick={onOpenBooking}
                >
                  Open Find a Health Visit
                </button>
              </div>
            )}
          </div>
        ))}

        {messages.length === 1 && !busy && (
          <div className="assistant-chat-examples" aria-label="Example questions">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                className="assistant-example-chip"
                onClick={() => sendMessage(example)}
              >
                {example}
              </button>
            ))}
          </div>
        )}

        {busy && (
          <div className="assistant-chat-bubble assistant typing">
            AlagaLink AI is replying…
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <form className="assistant-chat-input-bar" onSubmit={ask}>
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="Message AlagaLink AI..."
          maxLength={400}
          disabled={busy}
          required
        />
        <button
          type="submit"
          className="assistant-chat-send"
          aria-label="Send message"
          disabled={busy || !question.trim()}
        >
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}
