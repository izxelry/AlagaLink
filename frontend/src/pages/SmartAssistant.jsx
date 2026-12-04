import { useState } from "react";
import { visitApi } from "../api/visitApi";
import "./HealthCenters.css";

const examples = [
  "May dental checkup ba sa Poblacion?",
  "Paano mag-book para sa anak ko?"
];

export default function SmartAssistant({ session, onOpenBooking }) {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);

  async function ask(event) {
    event.preventDefault();
    const text = question.trim();
    if (text.length < 3 || busy) return;

    setBusy(true);
    setQuestion("");

    try {
      const answer = await visitApi(session.token, "smart-assistant", {
        method: "POST",
        body: JSON.stringify({ question: text })
      });

      setMessages((current) => [...current, { question: text, answer }]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { question: text, error: error.message }
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Ask AlagaLink">
      <div className="center-form-container">
        <p className="center-detail">
          Ask about medical concerns, symptoms, wellness, AlagaLink services,
          facilities, hours, or booking in English, Filipino, or Taglish.
        </p>
        <p className="center-detail">
          Your question is sent to Google Gemini. Leave out names, addresses,
          Yellow Card numbers, and medical records.
        </p>
        <p className="center-detail">
          For an emergency, contact emergency services or go to the nearest
          emergency department.
        </p>

        <form onSubmit={ask}>
          <div className="center-form-grid">
            <label>
              Your question
              <input
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="e.g. May dental checkup ba sa Poblacion?"
                minLength={3}
                maxLength={400}
                disabled={busy}
                required
              />
            </label>
          </div>

          <div className="center-form-actions">
            <button
              type="submit"
              className="add-center-button"
              disabled={busy || question.trim().length < 3}
            >
              {busy ? "Searching…" : "Ask AlagaLink"}
            </button>
          </div>
        </form>

        {messages.length === 0 && !busy && (
          <div className="center-form-actions" aria-label="Example questions">
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                className="cancel-center-button"
                onClick={() => setQuestion(example)}
              >
                {example}
              </button>
            ))}
          </div>
        )}
      </div>

      <div aria-live="polite">
        {messages.map(({ question: text, answer, error }, index) => (
          <article className="center-form-container" key={index}>
            <p><strong>You:</strong> {text}</p>

            {error ? (
              <p className="center-error" role="alert">{error}</p>
            ) : (
              <>
                <p style={{ whiteSpace: "pre-wrap" }}>
                  <strong>AlagaLink:</strong> {answer.message}
                </p>

                {answer.facilities.length > 0 && (
                  <div className="health-center-grid">
                    {answer.facilities.map((facility) => (
                      <article className="health-center-card" key={facility.name}>
                        <h3>{facility.name}</h3>
                        <p className="center-detail">{facility.address}</p>
                        <p className="center-detail">Contact: {facility.phone}</p>
                        <p className="center-detail">Listed hours: {facility.hours}</p>
                      </article>
                    ))}
                  </div>
                )}

                {answer.slots.length > 0 && (
                  <>
                    <h3>Available timeslots</h3>
                    <ul>
                      {answer.slots.map((slot) => (
                        <li key={slot.schedule_id}>
                          <strong>{slot.service_name}</strong> · {slot.facility_name} ·{" "}
                          {slot.appointment_date}, {slot.start_time}–{slot.end_time} PHT ·{" "}
                          {slot.remaining_slots} left
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      className="add-center-button"
                      onClick={onOpenBooking}
                    >
                      Open Find a Health Visit
                    </button>
                  </>
                )}
              </>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}